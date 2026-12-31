-- =====================================================================
-- Chess IR — la cotisation de janvier (500 FCFA par MTN ou Orange Money)
-- =====================================================================
-- L'app ne prélève rien : le joueur envoie l'argent au numéro de
-- l'organisateur, puis indique les 4 derniers chiffres de la référence
-- reçue par SMS. L'organisateur vérifie et répond « Reçu » ou « Non ».
--
-- Les paiements vivent dans une table à part, et non dans
-- participants.fee_paid : cette colonne est lisible par tous les joueurs
-- connectés, alors qu'un joueur ne doit voir que son propre paiement.
-- L'ancienne colonne reste pour décembre (l'ancienne app la lit encore).
--
-- Les numéros de réception sont des réglages de l'organisateur : ils ne
-- sont jamais écrits dans le code (le dépôt est public).
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Réglages : les deux numéros de réception
-- ---------------------------------------------------------------------
alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number'));

-- Copie de set_app_setting (20261231000024), les numéros de réception en plus.
create or replace function public.set_app_setting(p_key text, p_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text := nullif(trim(coalesce(p_value, '')), '');
begin
  perform public.assert_admin();
  if p_key = 'whatsapp_group_url' and v is not null and v !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$' then
    raise exception 'Lien de groupe WhatsApp invalide (attendu : https://chat.whatsapp.com/...)';
  end if;
  if p_key in ('organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number') and v is not null then
    v := public.normalize_phone(v);
    if v is null then raise exception 'Numéro invalide'; end if;
  end if;
  insert into public.app_settings (key, value, updated_by, updated_at)
  values (p_key, v, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- ---------------------------------------------------------------------
-- Notifications : un type de plus
-- ---------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'draw_published', 'result_to_confirm', 'result_confirmed', 'result_disputed', 'standings_updated',
  'achievement', 'result_corrected', 'game_detected', 'chesscom_username_invalid', 'challenge', 'live', 'fee'
));

-- ---------------------------------------------------------------------
-- Les paiements
-- ---------------------------------------------------------------------
create table public.fee_payments (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  -- Vides quand l'organisateur marque payé à la main (espèces…).
  operator      text check (operator in ('mtn', 'orange')),
  reference     text check (reference ~ '^[0-9]{4}$'),
  status        text not null check (status in ('declared', 'refused', 'paid')),
  declared_at   timestamptz,
  decided_at    timestamptz,
  decided_by    uuid references public.profiles (id) on delete set null,
  primary key (tournament_id, profile_id)
);

alter table public.fee_payments enable row level security;

-- Chacun ne lit que son paiement ; l'organisateur lit tout. Aucune écriture
-- directe : tout passe par les fonctions ci-dessous.
create policy fee_payments_read on public.fee_payments
  for select to authenticated using (profile_id = auth.uid() or public.is_admin());

revoke all on public.fee_payments from public, anon, authenticated;
grant select on public.fee_payments to authenticated;

-- ---------------------------------------------------------------------
-- Le joueur déclare (ou corrige) son paiement
-- ---------------------------------------------------------------------
create or replace function public.declare_fee(p_tournament uuid, p_operator text, p_reference text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ref text := trim(coalesce(p_reference, ''));
  v_status text;
  v_name text;
  v_admin uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_operator is null or p_operator not in ('mtn', 'orange') then raise exception 'Choisis MTN ou Orange'; end if;
  if v_ref !~ '^[0-9]{4}$' then raise exception 'La référence, ce sont les 4 derniers chiffres du SMS'; end if;
  if not exists (
    select 1 from public.participants p join public.tournaments t on t.id = p.tournament_id
    where p.tournament_id = p_tournament and p.profile_id = auth.uid()
      and p.status in ('active', 'pending') and t.status <> 'finished'
  ) then
    raise exception 'Participe d''abord à la saison';
  end if;

  select status into v_status from public.fee_payments
  where tournament_id = p_tournament and profile_id = auth.uid() for update;
  if v_status = 'paid' then raise exception 'Ta cotisation est déjà réglée'; end if;

  insert into public.fee_payments (tournament_id, profile_id, operator, reference, status, declared_at)
  values (p_tournament, auth.uid(), p_operator, v_ref, 'declared', now())
  on conflict (tournament_id, profile_id) do update
    set operator = excluded.operator, reference = excluded.reference, status = 'declared',
        declared_at = now(), decided_at = null, decided_by = null;

  select display_name into v_name from public.profiles where id = auth.uid();
  for v_admin in select id from public.profiles where role = 'admin' and is_active loop
    perform public.notify(v_admin, 'fee', 'Cotisation à vérifier',
      v_name || ' a envoyé 500 FCFA (' || case p_operator when 'mtn' then 'MTN' else 'Orange' end || ', réf. ' || v_ref || ').',
      '/admin/cotisations');
  end loop;
end $$;

-- Payé : la cotisation est réglée, et un nouveau joueur entre au tirage.
create or replace function public.fee_mark_paid(p_tournament uuid, p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.participants set status = 'active'
  where tournament_id = p_tournament and profile_id = p_profile and status = 'pending';
  perform public.notify(p_profile, 'fee', 'Cotisation reçue', 'Merci ! Ta cotisation est réglée.', '/');
end $$;
revoke all on function public.fee_mark_paid(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- L'organisateur répond « Reçu » ou « Non »
-- ---------------------------------------------------------------------
create or replace function public.decide_fee(p_tournament uuid, p_profile uuid, p_received boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_row public.fee_payments;
begin
  perform public.assert_admin();
  select * into v_row from public.fee_payments
  where tournament_id = p_tournament and profile_id = p_profile for update;
  if not found or v_row.status <> 'declared' then raise exception 'Aucun paiement à vérifier pour ce joueur'; end if;

  update public.fee_payments
  set status = case when p_received then 'paid' else 'refused' end, decided_at = now(), decided_by = auth.uid()
  where tournament_id = p_tournament and profile_id = p_profile;

  if p_received then
    perform public.fee_mark_paid(p_tournament, p_profile);
  else
    perform public.notify(p_profile, 'fee', 'Paiement introuvable',
      'L''organisateur n''a pas trouvé la référence ' || v_row.reference || '. Vérifie le SMS et corrige-la.', '/cotisation');
  end if;
end $$;

-- « Marquer payé » à la main (espèces, paiement vu ailleurs), ou l'annuler.
create or replace function public.set_fee_paid_by_hand(p_tournament uuid, p_profile uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  if not exists (select 1 from public.participants where tournament_id = p_tournament and profile_id = p_profile) then
    raise exception 'Ce joueur ne participe pas à la saison';
  end if;
  if p_paid then
    insert into public.fee_payments (tournament_id, profile_id, status, decided_at, decided_by)
    values (p_tournament, p_profile, 'paid', now(), auth.uid())
    on conflict (tournament_id, profile_id) do update set status = 'paid', decided_at = now(), decided_by = auth.uid();
    perform public.fee_mark_paid(p_tournament, p_profile);
  else
    -- Le joueur repasse « à payer » ; sa participation ne change pas.
    delete from public.fee_payments where tournament_id = p_tournament and profile_id = p_profile;
  end if;
end $$;

-- « Rappeler ceux qui n'ont pas payé » : une notification à chacun, rien de public.
create or replace function public.remind_unpaid_fees(p_tournament uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_profile uuid; v_count integer := 0;
begin
  perform public.assert_admin();
  for v_profile in
    select p.profile_id from public.participants p
    where p.tournament_id = p_tournament and p.status in ('active', 'pending')
      and not exists (
        select 1 from public.fee_payments f
        where f.tournament_id = p_tournament and f.profile_id = p.profile_id and f.status in ('declared', 'paid')
      )
  loop
    perform public.notify(v_profile, 'fee', 'Cotisation à payer',
      '500 FCFA par MTN ou Orange Money, pour rester au tirage.', '/cotisation');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.declare_fee(uuid, text, text) from public, anon;
revoke all on function public.decide_fee(uuid, uuid, boolean) from public, anon;
revoke all on function public.set_fee_paid_by_hand(uuid, uuid, boolean) from public, anon;
revoke all on function public.remind_unpaid_fees(uuid) from public, anon;
grant execute on function public.declare_fee(uuid, text, text) to authenticated;
grant execute on function public.decide_fee(uuid, uuid, boolean) to authenticated;
grant execute on function public.set_fee_paid_by_hand(uuid, uuid, boolean) to authenticated;
grant execute on function public.remind_unpaid_fees(uuid) to authenticated;
