-- =====================================================================
-- Chess IR — le podium, les prix et la fin de la saison (janvier 2027, lot 5)
-- =====================================================================
-- Règles de Germain (31/12) :
-- * L'organisateur publie le podium quand tout est joué (les 12 combats du
--   Roi compris). Une seule page : les 3 premiers du classement général,
--   puis les 5 distinctions et leur gagnant.
-- * Le gagnant d'une distinction est le meilleur dans la distinction, parmi
--   ceux qui l'ont : Le Mur, le plus de défenses ; La Série, la plus longue
--   série ; Le Tombeur, le plus gros écart de note battu ; L'Ascension, la
--   plus forte montée ; Le Régulier, le mieux classé. À égalité, le mieux
--   classé.
-- * À la publication, l'app décerne Le Régulier (tous ses matchs du mois
--   joués, sans forfait) et Le Podium (les 3 premiers).
-- * Les prix : les 3 premières places, et la Prime du Roi, partagée entre
--   les Ombres qui l'ont battu (sinon elle est pour lui). Pas de montant dans
--   l'app : ils sont annoncés au début du mois.
-- * Le joueur donne son numéro Mobile Money dans l'app. Seul l'organisateur
--   le lit, et il est effacé à « Terminer la saison ». L'organisateur envoie
--   à la main, note la référence, et le joueur confirme qu'il a reçu.
-- * « Terminer la saison » demande que tout soit joué et tous les prix
--   envoyés. Le classement est figé, les Ombres sont gardées.
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

create table public.podiums (
  tournament_id uuid primary key references public.tournaments (id) on delete cascade,
  published_at timestamptz not null default now()
);
alter table public.podiums enable row level security;
create policy podiums_read on public.podiums for select using (true);

create table public.podium_winners (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  code text not null check (code in ('wall', 'series', 'slayer', 'ascent', 'regular')),
  participant_id uuid not null references public.participants (id) on delete cascade,
  primary key (tournament_id, code)
);
alter table public.podium_winners enable row level security;
create policy podium_winners_read on public.podium_winners for select using (true);

create table public.prizes (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  kind text not null check (kind in ('place', 'king')),
  place smallint check (place between 1 and 3),
  shares smallint not null default 1 check (shares >= 1),
  sent_at timestamptz,
  reference text,
  received_at timestamptz,
  unique (tournament_id, participant_id, kind),
  check ((kind = 'place') = (place is not null))
);
alter table public.prizes enable row level security;
create policy prizes_own on public.prizes for select
  using (exists (select 1 from public.participants p where p.id = participant_id and p.profile_id = auth.uid()));

-- Le numéro Mobile Money : le joueur écrit et relit le sien, l'organisateur
-- le lit par organizer_prizes. Effacé à la fin de la saison.
create table public.prize_accounts (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  operator text not null check (operator in ('mtn', 'orange')),
  number text not null check (number ~ '^6[0-9]{8}$'),
  account_name text not null check (length(trim(account_name)) between 2 and 80),
  primary key (tournament_id, profile_id)
);
alter table public.prize_accounts enable row level security;
create policy prize_accounts_own on public.prize_accounts for select using (profile_id = auth.uid());

-- Le classement général, dans l'ordre de l'app (rang, puis la note).
create or replace function public.podium_order(p_tournament uuid)
returns table (participant_id uuid, pos integer)
language sql stable security definer set search_path = '' as $$
  select s.participant_id, (row_number() over (order by s.rank, s.rating desc nulls last, s.participant_id))::integer
    from public.standings s
   where s.tournament_id = p_tournament and s.participant_status <> 'pending'
$$;
revoke all on function public.podium_order(uuid) from public, anon, authenticated;

-- Les matchs pas encore réglés (ni validés, ni déclarés non joués).
create or replace function public.season_pending(p_tournament uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.matches
   where tournament_id = p_tournament and status not in ('validated', 'unplayed')
$$;
grant execute on function public.season_pending(uuid) to authenticated;

-- Le Régulier : au moins un match général depuis tokens_start, aucun non joué,
-- et aucun perdu par une décision de l'organisateur sans déclaration (un forfait).
create or replace function public.is_regular(p_participant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with mine as (
    select m.* from public.matches m join public.rounds r on r.id = m.round_id
     where p_participant in (m.white_id, m.black_id) and m.black_id is not null and m.stage is null
       and r.play_date >= (select value::date from public.app_settings where key = 'tokens_start'))
  select exists (select 1 from mine)
     and not exists (select 1 from mine where status <> 'validated')
     and not exists (
       select 1 from mine m
        where m.declared_by is null
          and ((m.white_id = p_participant and m.result = 'black_win') or (m.black_id = p_participant and m.result = 'white_win'))
          and exists (select 1 from public.match_results x where x.match_id = m.id and x.action = 'admin_set'))
$$;
revoke all on function public.is_regular(uuid) from public, anon, authenticated;

-- La mesure de chaque distinction, pour choisir le meilleur.
create or replace function public.distinction_score(p_participant uuid, p_code text)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare
  v_since date := (select value::date from public.app_settings where key = 'tokens_start');
  v_score integer;
begin
  if p_code = 'wall' then
    select count(*) into v_score from public.matches m join public.rounds r on r.id = m.round_id
     where m.black_id = p_participant and m.stage = 'duel' and m.status = 'validated'
       and m.result in ('black_win', 'draw') and r.play_date >= v_since;
  elsif p_code = 'series' then
    -- La plus longue suite de victoires (îlots entre deux matchs non gagnés).
    select coalesce(max(n), 0) into v_score from (
      select count(*) as n from (
        select won, sum(case when won then 0 else 1 end) over (order by r.play_date, m.validated_at) as island
          from public.matches m join public.rounds r on r.id = m.round_id
          cross join lateral (select m.result <> 'draw' and (m.result = 'white_win') = (m.white_id = p_participant) as won) w
         where p_participant in (m.white_id, m.black_id) and m.stage is null and m.status = 'validated'
           and r.play_date >= v_since) g
       where won group by island) s;
  elsif p_code = 'slayer' then
    select coalesce(max(case when m.white_id = p_participant then m.black_rating_at_draw - m.white_rating_at_draw
                             else m.white_rating_at_draw - m.black_rating_at_draw end), 0) into v_score
      from public.matches m join public.rounds r on r.id = m.round_id
     where m.stage is null and m.status = 'validated' and r.play_date >= v_since
       and ((m.white_id = p_participant and m.result = 'white_win') or (m.black_id = p_participant and m.result = 'black_win'));
  elsif p_code = 'ascent' then
    v_score := public.rating_gain(p_participant);
  else
    v_score := 0;
  end if;
  return coalesce(v_score, 0);
end $$;
revoke all on function public.distinction_score(uuid, text) from public, anon, authenticated;

-- La note gagnée depuis le premier match du mois.
create or replace function public.rating_gain(p_participant uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select p.rating - (
    select case when m.white_id = p.id then m.white_rating_at_draw else m.black_rating_at_draw end
      from public.matches m join public.rounds r on r.id = m.round_id
     where p.id in (m.white_id, m.black_id) and m.stage is null and m.tournament_id = p.tournament_id
       and r.play_date >= (select value::date from public.app_settings where key = 'tokens_start')
     order by r.play_date, m.id limit 1)
    from public.participants p where p.id = p_participant
$$;
revoke all on function public.rating_gain(uuid) from public, anon, authenticated;

-- L'organisateur publie le podium, une fois.
create or replace function public.publish_podium(p_tournament uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_pending integer;
  v_code text;
  v_p record;
  v_winners uuid[];
  v_king uuid;
begin
  perform public.assert_admin();
  perform pg_advisory_xact_lock(hashtext('publish_podium:' || p_tournament));
  if not exists (select 1 from public.tournaments where id = p_tournament and status = 'active') then
    raise exception 'La saison n''est pas en cours';
  end if;
  if exists (select 1 from public.podiums where tournament_id = p_tournament) then
    raise exception 'Le podium est déjà publié';
  end if;
  v_pending := public.season_pending(p_tournament);
  if v_pending > 0 then
    raise exception 'Règle d''abord les % matchs en attente', v_pending;
  end if;

  -- Le Régulier et Le Podium.
  for v_p in select p.id from public.participants p
              where p.tournament_id = p_tournament and p.status = 'active' loop
    if public.is_regular(v_p.id) then perform public.grant_achievement(v_p.id, 'regular'); end if;
  end loop;
  for v_p in select participant_id, pos from public.podium_order(p_tournament) where pos <= 3 loop
    perform public.grant_achievement(v_p.participant_id, 'podium');
    insert into public.prizes (tournament_id, participant_id, kind, place) values (p_tournament, v_p.participant_id, 'place', v_p.pos);
  end loop;

  -- Le gagnant de chaque distinction.
  foreach v_code in array array['wall', 'series', 'slayer', 'ascent', 'regular'] loop
    insert into public.podium_winners (tournament_id, code, participant_id)
    select p_tournament, v_code, pa.participant_id
      from public.player_achievements pa
      join public.achievements a on a.id = pa.achievement_id and a.code = v_code
      join public.participants p on p.id = pa.participant_id and p.tournament_id = p_tournament
      left join public.podium_order(p_tournament) o on o.participant_id = pa.participant_id
     order by case when v_code = 'regular' then 0 else public.distinction_score(pa.participant_id, v_code) end desc,
              o.pos nulls last
     limit 1;
  end loop;

  -- La Prime du Roi : les Ombres qui l'ont battu, sinon le Roi.
  select array_agg(m.white_id) into v_winners
    from public.king_bouts k join public.matches m on m.id = k.match_id
   where k.tournament_id = p_tournament and m.status = 'validated' and m.result = 'white_win';
  if v_winners is not null then
    insert into public.prizes (tournament_id, participant_id, kind, shares)
    select p_tournament, w, 'king', cardinality(v_winners) from unnest(v_winners) w;
  else
    select m.black_id into v_king from public.king_bouts k join public.matches m on m.id = k.match_id
     where k.tournament_id = p_tournament limit 1;
    if v_king is not null then
      insert into public.prizes (tournament_id, participant_id, kind) values (p_tournament, v_king, 'king');
    end if;
  end if;

  insert into public.podiums (tournament_id) values (p_tournament);
  for v_p in select distinct profile_id from public.participants where tournament_id = p_tournament loop
    perform public.notify(v_p.profile_id, 'standings_updated', 'Le podium est là',
      'Les 3 premiers et les distinctions du mois.', '/podium');
  end loop;
end $$;
grant execute on function public.publish_podium(uuid) to authenticated;

-- Le joueur primé donne son numéro (ou le change, tant que rien n'est envoyé).
create or replace function public.save_prize_account(p_tournament uuid, p_operator text, p_number text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.prizes z join public.participants p on p.id = z.participant_id
                  where z.tournament_id = p_tournament and p.profile_id = auth.uid()) then
    raise exception 'Tu n''as pas de prix cette saison';
  end if;
  if exists (select 1 from public.prizes z join public.participants p on p.id = z.participant_id
              where z.tournament_id = p_tournament and p.profile_id = auth.uid() and z.sent_at is not null) then
    raise exception 'Ton prix est déjà envoyé';
  end if;
  insert into public.prize_accounts (tournament_id, profile_id, operator, number, account_name)
  values (p_tournament, auth.uid(), p_operator, regexp_replace(p_number, '\D', '', 'g'), trim(p_name))
  on conflict (tournament_id, profile_id) do update
    set operator = excluded.operator, number = excluded.number, account_name = excluded.account_name;
end $$;
grant execute on function public.save_prize_account(uuid, text, text, text) to authenticated;

-- L'organisateur : tous les prix, avec le numéro quand il est donné.
create or replace function public.organizer_prizes(p_tournament uuid)
returns table (id uuid, participant_id uuid, display_name text, kind text, place smallint, shares smallint,
               operator text, number text, account_name text, sent_at timestamptz, reference text, received_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return query
  select z.id, z.participant_id, pr.display_name, z.kind, z.place, z.shares,
         a.operator, a.number, a.account_name, z.sent_at, z.reference, z.received_at
    from public.prizes z
    join public.participants p on p.id = z.participant_id
    join public.profiles pr on pr.id = p.profile_id
    left join public.prize_accounts a on a.tournament_id = z.tournament_id and a.profile_id = p.profile_id
   where z.tournament_id = p_tournament
   order by z.kind desc, z.place, pr.display_name;
end $$;
grant execute on function public.organizer_prizes(uuid) to authenticated;

create or replace function public.mark_prize_sent(p_prize uuid, p_reference text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_profile uuid;
begin
  perform public.assert_admin();
  if coalesce(trim(p_reference), '') = '' then raise exception 'La référence du transfert est obligatoire'; end if;
  select p.profile_id into v_profile from public.prizes z join public.participants p on p.id = z.participant_id
   where z.id = p_prize;
  if v_profile is null then raise exception 'Prix introuvable'; end if;
  if not exists (select 1 from public.prizes z join public.prize_accounts a
                   on a.tournament_id = z.tournament_id and a.profile_id = v_profile where z.id = p_prize) then
    raise exception 'Le numéro n''est pas encore donné';
  end if;
  update public.prizes set sent_at = now(), reference = trim(p_reference) where id = p_prize and sent_at is null;
  if not found then raise exception 'Ce prix est déjà envoyé'; end if;
  perform public.notify(v_profile, 'decision', 'Ton prix est envoyé', 'Vérifie ton compte Mobile Money.', '/prix');
end $$;
grant execute on function public.mark_prize_sent(uuid, text) to authenticated;

create or replace function public.confirm_prize(p_prize uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.prizes z set received_at = now()
   from public.participants p
   where z.id = p_prize and p.id = z.participant_id and p.profile_id = auth.uid()
     and z.sent_at is not null and z.received_at is null;
  if not found then raise exception 'Rien à confirmer'; end if;
end $$;
grant execute on function public.confirm_prize(uuid) to authenticated;

-- « Demander le numéro manquant » : prévient les primés qui ne l'ont pas donné.
create or replace function public.nudge_prize_numbers(p_tournament uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_profile uuid;
  v_count integer := 0;
begin
  perform public.assert_admin();
  for v_profile in
    select distinct p.profile_id from public.prizes z join public.participants p on p.id = z.participant_id
     where z.tournament_id = p_tournament
       and not exists (select 1 from public.prize_accounts a where a.tournament_id = p_tournament and a.profile_id = p.profile_id)
  loop
    perform public.notify(v_profile, 'decision', 'Où t''envoyer tes prix ?', 'Donne ton numéro Mobile Money.', '/prix');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
grant execute on function public.nudge_prize_numbers(uuid) to authenticated;

-- « Terminer la saison » : tout joué, tous les prix envoyés. Les numéros sont effacés.
create or replace function public.end_season(p_tournament uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_pending integer := public.season_pending(p_tournament);
  v_week uuid;
begin
  perform public.assert_admin();
  if not exists (select 1 from public.podiums where tournament_id = p_tournament) then
    raise exception 'Publie d''abord le podium';
  end if;
  if v_pending > 0 then raise exception 'Règle d''abord les % matchs en attente', v_pending; end if;
  if exists (select 1 from public.prizes where tournament_id = p_tournament and sent_at is null) then
    raise exception 'Envoie d''abord tous les prix';
  end if;
  for v_week in select id from public.weeks where tournament_id = p_tournament and status = 'active' loop
    perform public.close_week(v_week);
  end loop;
  delete from public.prize_accounts where tournament_id = p_tournament;
  perform public.finish_tournament(p_tournament);
end $$;
grant execute on function public.end_season(uuid) to authenticated;
