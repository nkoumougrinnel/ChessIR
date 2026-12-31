-- =====================================================================
-- Chess IR — décisions de l'organisateur sur un joueur (janvier 2027)
-- =====================================================================
-- * Suspendre un joueur (suspend_participant) : il n'est plus tiré au sort,
--   il perd son masque d'Ombre (la place reste libre), ses résultats restent.
--   La raison est obligatoire : il la reçoit en notification.
-- * Le réintégrer (reinstate_participant) : il revient au tirage suivant,
--   sans son ancien masque. Le Roi ne peut pas être réintégré ainsi.
-- * Changer son pseudo Chess.com : la fonction chesscom-sync vérifie et
--   enregistre le pseudo, puis record_username_change trace la décision et
--   prévient le joueur avec la raison.
-- * Chaque geste est noté dans organizer_decisions, lisible par
--   l'organisateur et par le joueur concerné.
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement.
-- =====================================================================

create table if not exists public.organizer_decisions (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in ('suspend', 'reinstate', 'chesscom_username')),
  comment       text,
  -- Ce qui a changé : la place d'Ombre perdue (« 7 »), l'ancien pseudo…
  detail        text,
  actor_id      uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists organizer_decisions_tournament on public.organizer_decisions (tournament_id, created_at desc);
alter table public.organizer_decisions enable row level security;
revoke all on public.organizer_decisions from anon;
revoke insert, update, delete, truncate on public.organizer_decisions from authenticated;
grant select on public.organizer_decisions to authenticated;
drop policy if exists "lecture organisateur ou joueur concerné" on public.organizer_decisions;
create policy "lecture organisateur ou joueur concerné" on public.organizer_decisions
  for select to authenticated using (public.is_admin() or profile_id = auth.uid());

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'draw_published', 'result_to_confirm', 'result_confirmed', 'result_disputed', 'standings_updated',
  'achievement', 'result_corrected', 'game_detected', 'chesscom_username_invalid', 'challenge', 'live', 'fee',
  'ticket', 'bet', 'decision'
));

-- La raison d'une décision : obligatoire, sans espaces autour, 280 caractères au plus.
create or replace function public.decision_reason(p_reason text)
returns text language plpgsql immutable set search_path = '' as $$
declare v text := trim(coalesce(p_reason, ''));
begin
  if length(v) < 3 then raise exception 'Écris la raison : le joueur la verra'; end if;
  if length(v) > 280 then raise exception 'La raison est trop longue (280 caractères au plus)'; end if;
  return v;
end $$;

create or replace function public.suspend_participant(p_participant uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := public.decision_reason(p_reason);
  v_p public.participants;
  v_place smallint;
begin
  perform public.assert_admin();
  select * into v_p from public.participants where id = p_participant for update;
  if not found then raise exception 'Joueur introuvable'; end if;
  if v_p.status = 'suspended' then raise exception 'Ce joueur est déjà suspendu'; end if;

  update public.participants set status = 'suspended' where id = p_participant;
  -- Le Roi garde sa place : seule une Ombre (1 à 12) perd son masque.
  delete from public.shadows
  where tournament_id = v_p.tournament_id and profile_id = v_p.profile_id and place > 0
  returning place into v_place;

  insert into public.organizer_decisions (tournament_id, profile_id, kind, comment, detail, actor_id)
  values (v_p.tournament_id, v_p.profile_id, 'suspend', v_reason, v_place::text, auth.uid());
  perform public.notify(v_p.profile_id, 'decision', 'Ta participation est suspendue',
    case when v_place is null then '' else 'Tu perds ton masque d''Ombre. ' end || 'Raison : ' || v_reason, '/profil');
end $$;

create or replace function public.reinstate_participant(p_participant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.participants;
begin
  perform public.assert_admin();
  select * into v_p from public.participants where id = p_participant for update;
  if not found then raise exception 'Joueur introuvable'; end if;
  if v_p.status <> 'suspended' then raise exception 'Ce joueur n''est pas suspendu'; end if;
  if public.is_king(v_p.profile_id, v_p.tournament_id) then raise exception 'Le Roi ne joue pas le tirage'; end if;

  update public.participants set status = 'active' where id = p_participant;
  insert into public.organizer_decisions (tournament_id, profile_id, kind, actor_id)
  values (v_p.tournament_id, v_p.profile_id, 'reinstate', auth.uid());
  perform public.notify(v_p.profile_id, 'decision', 'Tu reviens dans la saison',
    'Tu es de nouveau au tirage, à partir du prochain.', '/');
end $$;

-- Appelée juste après le changement de pseudo par chesscom-sync (qui le vérifie).
create or replace function public.record_username_change(p_profile uuid, p_old text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := public.decision_reason(p_reason);
  v_new text;
  v_t uuid;
begin
  perform public.assert_admin();
  select chesscom_username into v_new from public.profiles where id = p_profile;
  if not found then raise exception 'Joueur introuvable'; end if;
  if v_new is not distinct from nullif(trim(p_old), '') then raise exception 'Le pseudo n''a pas changé'; end if;
  select t.id into v_t from public.tournaments t where t.status <> 'finished' order by t.created_at desc limit 1;

  insert into public.organizer_decisions (tournament_id, profile_id, kind, comment, detail, actor_id)
  values (v_t, p_profile, 'chesscom_username', v_reason, nullif(trim(p_old), ''), auth.uid());
  perform public.notify(p_profile, 'decision', 'Ton pseudo Chess.com a changé',
    'Nouveau pseudo : ' || coalesce(v_new, '—') || '. Raison : ' || v_reason, '/profil/reglages');
end $$;

revoke all on function public.decision_reason(text) from public, anon;
revoke all on function public.suspend_participant(uuid, text) from public, anon;
revoke all on function public.reinstate_participant(uuid) from public, anon;
revoke all on function public.record_username_change(uuid, text, text) from public, anon;
grant execute on function public.suspend_participant(uuid, text) to authenticated;
grant execute on function public.reinstate_participant(uuid) to authenticated;
grant execute on function public.record_username_change(uuid, text, text) to authenticated;
