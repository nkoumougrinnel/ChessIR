-- =====================================================================
-- Chess IR — la boutique et le joker de report (janvier 2027, lot 3)
-- =====================================================================
-- * Cinq articles, payés en jetons (cahier du lot 3) :
--     phrase   phrase de défi       6   l'adversaire la lit quand on le défie
--     frame    cadre de photo       8   autour de sa photo
--     poster   décor d'affiche     10   sa moitié des affiches partagées
--     victory  entrée de victoire  12   l'animation que voit le perdant
--     joker    joker de report     15   un match au lendemain, 22 h
-- * Un achat vaut pour le mois en cours (heure de Yaoundé) : on ne prend
--   chaque article qu'une fois par mois, donc un seul joker par mois.
-- * Rien ici n'aide à gagner un match. Un jeton ne redevient jamais argent.
-- * Le prix passe par token_moves (« Boutique, cadre de photo », −8).
-- * Phrase : 40 lettres au plus. L'organisateur peut la retirer, sans
--   remboursement.
-- * Joker : sur un match du classement général seulement (pas un duel),
--   le jour du match, avant 18 h. Le match passe au lendemain à 22 h,
--   comme un report de l'organisateur ; l'adversaire est prévenu.
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

alter table public.token_moves drop constraint if exists token_moves_reason_check;
alter table public.token_moves add constraint token_moves_reason_check
  check (reason in ('on_time', 'win', 'streak', 'bet', 'bet_result', 'purchase'));

alter table public.match_results drop constraint if exists match_results_action_check;
alter table public.match_results add constraint match_results_action_check check (action in (
  'declare', 'confirm', 'contest', 'admin_set', 'admin_unplayed', 'admin_reset', 'detect',
  'link_game', 'unlink_game', 'admin_postpone', 'joker'));

create table public.shop_purchases (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  item        text not null check (item in ('phrase', 'frame', 'poster', 'victory', 'joker')),
  month       date not null check (extract(day from month) = 1),
  variant     text check (variant is null or char_length(variant) between 1 and 40),
  price       integer not null check (price > 0),
  used_match  uuid references public.matches (id) on delete set null,
  used_at     timestamptz,
  removed_at  timestamptz,
  removed_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (profile_id, item, month)
);
alter table public.shop_purchases enable row level security;
create policy shop_purchases_read on public.shop_purchases for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
revoke all on public.shop_purchases from public, anon, authenticated;
grant select on public.shop_purchases to authenticated;

create or replace function public.shop_price(p_item text)
returns integer language sql immutable as $$
  select case p_item when 'phrase' then 6 when 'frame' then 8 when 'poster' then 10
                     when 'victory' then 12 when 'joker' then 15 end;
$$;

create or replace function public.shop_label(p_item text)
returns text language sql immutable as $$
  select case p_item when 'phrase' then 'phrase de défi' when 'frame' then 'cadre de photo'
                     when 'poster' then 'décor d''affiche' when 'victory' then 'entrée de victoire'
                     when 'joker' then 'joker de report' end;
$$;

-- Le premier jour du mois en cours, à Yaoundé.
create or replace function public.shop_month()
returns date language sql stable as $$
  select date_trunc('month', now() at time zone 'Africa/Douala')::date;
$$;

-- Les décors du mois de chacun (phrase, cadre, affiche, entrée de victoire) :
-- ils se voient par les autres joueurs, c'est leur raison d'être.
create or replace function public.month_cosmetics()
returns table (profile_id uuid, item text, variant text)
language sql stable security definer set search_path = '' as $$
  select s.profile_id, s.item, s.variant from public.shop_purchases s
   where s.month = public.shop_month() and s.item <> 'joker' and s.removed_at is null;
$$;

-- Acheter un article pour le mois en cours.
create or replace function public.buy_item(p_item text, p_variant text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_price integer := public.shop_price(p_item);
  v_variant text := nullif(trim(coalesce(p_variant, '')), '');
  v_balance integer;
begin
  if v_me is null then raise exception 'Connexion requise'; end if;
  if v_price is null then raise exception 'Article inconnu'; end if;
  if p_item = 'phrase' and (v_variant is null or char_length(v_variant) > 40) then
    raise exception 'Écris ta phrase, 40 lettres au plus';
  end if;
  if p_item = 'poster' and v_variant not in ('orage', 'soleil', 'etoiles') then
    raise exception 'Choisis un décor';
  end if;
  if p_item not in ('phrase', 'poster') then v_variant := null; end if;

  perform pg_advisory_xact_lock(hashtext('tokens:' || v_me::text));
  if exists (select 1 from public.shop_purchases where profile_id = v_me and item = p_item and month = public.shop_month()) then
    raise exception 'Tu as déjà cet article ce mois-ci';
  end if;
  select coalesce(sum(amount), 0) into v_balance from public.token_moves where profile_id = v_me;
  if v_balance < v_price then raise exception 'Il te manque % jeton(s)', v_price - v_balance; end if;

  insert into public.shop_purchases (profile_id, item, month, variant, price)
  values (v_me, p_item, public.shop_month(), v_variant, v_price);
  insert into public.token_moves (profile_id, amount, reason, label)
  values (v_me, -v_price, 'purchase', 'Boutique, ' || public.shop_label(p_item));
end $$;

-- Retirer une phrase blessante (organisateur). Pas de remboursement.
create or replace function public.remove_phrase(p_purchase uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_profile uuid;
begin
  perform public.assert_admin();
  update public.shop_purchases set removed_at = now(), removed_by = auth.uid()
   where id = p_purchase and item = 'phrase' and removed_at is null
  returning profile_id into v_profile;
  if v_profile is null then raise exception 'Phrase introuvable'; end if;
  perform public.notify(v_profile, 'result_corrected', 'Phrase de défi retirée',
    'L''organisateur a retiré ta phrase de défi.', '/boutique/phrase');
end $$;

-- Les phrases du mois, pour l'organisateur.
create or replace function public.month_phrases()
returns table (id uuid, profile_id uuid, variant text, removed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query select s.id, s.profile_id, s.variant, s.removed_at from public.shop_purchases s
                where s.item = 'phrase' and s.month = public.shop_month() order by s.created_at desc;
end $$;

-- Déplacer un match pas joué au lendemain, 22 h (report de l'organisateur ou joker).
create or replace function public.shift_to_next_day(p_match uuid)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_date date;
  v_busy text;
begin
  select * into v_m from public.matches where id = p_match for update;
  if not found then raise exception 'Match introuvable'; end if;
  if v_m.status <> 'scheduled' then raise exception 'Seul un match pas encore joué se reporte'; end if;
  select r.play_date + 1 into v_date from public.rounds r where r.id = v_m.round_id;

  select pr.display_name into v_busy
  from public.matches o
  join public.rounds r on r.id = o.round_id
  join public.participants p on p.id in (o.white_id, o.black_id)
  join public.profiles pr on pr.id = p.profile_id
  where o.tournament_id = v_m.tournament_id and o.id <> v_m.id and r.play_date = v_date
    and p.id in (v_m.white_id, v_m.black_id)
  limit 1;
  if v_busy is not null then raise exception '% joue déjà ce soir-là', v_busy; end if;

  perform set_config('chessir.move_round', 'on', true);
  update public.matches set round_id = public.duel_round(v_m.tournament_id, v_date) where id = p_match;
  perform set_config('chessir.move_round', 'off', true);
  return v_date;
end $$;

-- Le report de l'organisateur (migration 31) passe désormais par shift_to_next_day.
create or replace function public.postpone_match(p_match uuid, p_comment text default null)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_date date;
  v_profile uuid;
  v_body text;
begin
  perform public.assert_admin();
  select * into v_m from public.matches where id = p_match;
  v_date := public.shift_to_next_day(p_match);
  insert into public.match_results (match_id, action, actor_id, comment)
  values (p_match, 'admin_postpone', auth.uid(), nullif(trim(coalesce(p_comment, '')), ''));
  v_body := 'Votre match se joue demain à 22 h.' || coalesce(' ' || nullif(trim(coalesce(p_comment, '')), ''), '');
  for v_profile in select profile_id from public.participants where id in (v_m.white_id, v_m.black_id) loop
    perform public.notify(v_profile, 'draw_published', 'Match reporté à demain', v_body, '/matchs/' || p_match);
  end loop;
  return v_date;
end $$;

-- Utiliser son joker du mois sur son match du soir.
create or replace function public.use_joker(p_match uuid)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_m public.matches;
  v_joker public.shop_purchases;
  v_play date;
  v_tz text;
  v_date date;
  v_me_name text;
  v_other uuid;
begin
  if v_me is null then raise exception 'Connexion requise'; end if;
  select * into v_m from public.matches where id = p_match;
  if not found or not exists (select 1 from public.participants where id in (v_m.white_id, v_m.black_id) and profile_id = v_me) then
    raise exception 'Ce n''est pas ton match';
  end if;
  if v_m.stage is not null then raise exception 'Le joker ne sert que pour un match du classement général'; end if;
  select r.play_date, t.timezone into v_play, v_tz
    from public.rounds r join public.tournaments t on t.id = v_m.tournament_id where r.id = v_m.round_id;
  if v_play <> (now() at time zone v_tz)::date then raise exception 'Le joker sert le jour du match'; end if;
  if now() >= (v_play + time '18:00') at time zone v_tz then raise exception 'Trop tard : le joker se demande avant 18 h'; end if;

  select * into v_joker from public.shop_purchases
   where profile_id = v_me and item = 'joker' and month = public.shop_month() for update;
  if not found then raise exception 'Tu n''as pas de joker ce mois-ci'; end if;
  if v_joker.used_at is not null then raise exception 'Tu as déjà utilisé ton joker ce mois-ci'; end if;

  v_date := public.shift_to_next_day(p_match);
  update public.shop_purchases set used_at = now(), used_match = p_match where id = v_joker.id;
  insert into public.match_results (match_id, action, actor_id) values (p_match, 'joker', v_me);

  select display_name into v_me_name from public.profiles where id = v_me;
  select profile_id into v_other from public.participants
   where id in (v_m.white_id, v_m.black_id) and profile_id <> v_me;
  perform public.notify(v_other, 'draw_published', 'Match reporté à demain',
    v_me_name || ' a utilisé son joker : votre match se joue demain à 22 h.', '/matchs/' || p_match);
  return v_date;
end $$;

revoke all on function public.shop_price(text) from public, anon;
revoke all on function public.shop_label(text) from public, anon;
revoke all on function public.shift_to_next_day(uuid) from public, anon, authenticated;
revoke all on function public.month_cosmetics() from public, anon;
revoke all on function public.buy_item(text, text) from public, anon;
revoke all on function public.remove_phrase(uuid) from public, anon;
revoke all on function public.month_phrases() from public, anon;
revoke all on function public.use_joker(uuid) from public, anon;
grant execute on function public.month_cosmetics() to authenticated;
grant execute on function public.buy_item(text, text) to authenticated;
grant execute on function public.remove_phrase(uuid) to authenticated;
grant execute on function public.month_phrases() to authenticated;
grant execute on function public.use_joker(uuid) to authenticated;
