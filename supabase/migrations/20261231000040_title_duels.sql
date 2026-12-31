-- =====================================================================
-- Fin de saison (lot 5) : les duels des élus (dimanche) et des titres (mercredi).
--
-- * Dimanche (lendemain du dernier soir des équipes) : chaque élu classe les
--   Ombres basses (7 à 12) avant 15 h. Les élus sont servis dans l'ordre du
--   classement des équipes, la gagnante d'abord.
-- * Mercredi (trois jours plus tard) : chaque Ombre basse classe les Ombres
--   hautes (1 à 6), du mardi 18 h au mercredi 15 h, servie par place (la 7e d'abord).
-- * Jamais contre un ancien coéquipier de la semaine des équipes, et chacun doit
--   garder un adversaire possible : on ne prend pas une cible qui priverait un
--   suivant de duel. Sans classement, l'app prend la mieux placée libre.
-- * À 15 h, le premier qui ouvre l'app déclenche l'attribution (une seule fois).
--   Chaque duel devient un ticket choisi et un match 'duel' à 22 h : le défiant a
--   les Blancs ; s'il gagne, apply_duel_swap échange les places (un élu prend le
--   masque, l'Ombre battue redevient Éveillée ; deux Ombres échangent leurs
--   masques). Une nulle ne change rien. Les paris des duels marchent aussi.
-- =====================================================================

alter table public.tickets drop constraint if exists tickets_kind_check;
alter table public.tickets add constraint tickets_kind_check
  check (kind in ('inter_low', 'inter_high', 'border', 'awake', 'elected', 'title'));

-- ---------------------------------------------------------------------
-- Le classement des équipes, comme l'app (teams/rules.ts, teamStandings) :
-- rencontres gagnées, points de parties, confrontation directe, note moyenne, numéro.
-- ---------------------------------------------------------------------
create or replace function public.team_week_order(p_tournament uuid)
returns table (team_number smallint, rank int)
language sql stable security definer set search_path = '' as $$
  with week as (
    select w.id from public.weeks w where w.tournament_id = p_tournament and w.kind = 'teams'
    order by w.start_date desc limit 1
  ),
  legs as (
    select m.tie_key, m.leg,
           substring(m.tie_key from '^n(\d+)')::int as night,
           substring(m.tie_key from '-(\d+)v')::int as home,
           substring(m.tie_key from 'v(\d+)-')::int as away,
           case when m.status <> 'validated' or m.result is null then null
                else (case m.result when 'white_win' then 1.0 when 'draw' then 0.5 else 0.0 end) end as white_pts,
           tw.number = substring(m.tie_key from '-(\d+)v')::int as home_white
    from public.matches m
    join public.rounds r on r.id = m.round_id and r.week_id = (select id from week)
    join public.participants pw on pw.id = m.white_id
    join public.teams tw on tw.id = pw.team_id
    where m.stage = 'team'
  ),
  boards as (
    select night, home, away,
           count(*) filter (where leg in (1, 2) and white_pts is not null) as done,
           sum(case when home_white then white_pts else 1 - white_pts end) filter (where leg in (1, 2)) as two,
           max(case when home_white then white_pts else 1 - white_pts end) filter (where leg = 3) as third
    from legs group by tie_key, night, home, away
  ),
  scored as (
    select night, home, away,
           case when done < 2 then null when two <> 1 then two when third is null then null else 1 + third end as h,
           case when done < 2 then null when two <> 1 then 2 - two when third is null then null else 2 - third end as a
    from boards
  ),
  -- Un échiquier vide : 1 – 1 (une exemption dans la rencontre de l'équipe ce soir-là).
  empties as (
    select r.number as night, t.number as team, count(*) as n
    from public.byes b
    join public.rounds r on r.id = b.round_id and r.week_id = (select id from week)
    join public.participants p on p.id = b.participant_id
    join public.teams t on t.id = p.team_id
    group by r.number, t.number
  ),
  meetings as (
    select s.night, s.home, s.away,
           bool_and(s.h is not null) as finished,
           coalesce(sum(s.h), 0) + coalesce((select sum(e.n) from empties e where e.night = s.night and e.team in (s.home, s.away)), 0) as hs,
           coalesce(sum(s.a), 0) + coalesce((select sum(e.n) from empties e where e.night = s.night and e.team in (s.home, s.away)), 0) as aws
    from scored s group by s.night, s.home, s.away
  ),
  done as (select * from meetings where finished),
  rows as (
    select t.number,
           (select count(*) from done d where (d.home = t.number and d.hs > d.aws) or (d.away = t.number and d.aws > d.hs)) as won,
           coalesce((select sum(case when d.home = t.number then d.hs else d.aws end) from done d where t.number in (d.home, d.away)), 0) as gp,
           coalesce((select round(avg(coalesce(p.rating, 0))) from public.participants p where p.team_id = t.id), 0) as avg_rating
    from public.teams t where t.tournament_id = p_tournament
  ),
  ranked as (
    select r.*,
           (select count(*) from done d join rows o on o.won = r.won and o.gp = r.gp and o.number <> r.number
             where (d.home = r.number and d.away = o.number and d.hs > d.aws)
                or (d.away = r.number and d.home = o.number and d.aws > d.hs)) as h2h
    from rows r
  )
  select number::smallint, (row_number() over (order by won desc, gp desc, h2h desc, avg_rating desc, number))::int
  from ranked;
$$;

-- ---------------------------------------------------------------------
-- Le calendrier : dimanche S = lendemain du dernier soir des équipes, mercredi S + 3.
-- ---------------------------------------------------------------------
create or replace function public.title_window(p_tournament uuid, p_round text,
  out play_date date, out opens timestamptz, out closes timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.day,
         case p_round when 'elus' then public.ticket_local_time(p_tournament, d.day, time '12:00')
                      else public.ticket_local_time(p_tournament, d.day - 1, time '18:00') end,
         public.ticket_local_time(p_tournament, d.day, time '15:00')
  from (select max(r.play_date) + case p_round when 'elus' then 1 else 4 end as day
        from public.weeks w join public.rounds r on r.week_id = w.id
        where w.tournament_id = p_tournament and w.kind = 'teams' and r.number <= 5) d
  where p_round in ('elus', 'titres');
$$;

-- Qui choisit, dans l'ordre où ils sont servis, avec leur place actuelle (null : Éveillé).
create or replace function public.title_choosers(p_tournament uuid, p_round text)
returns table (profile_id uuid, serve int, place smallint)
language sql stable security definer set search_path = '' as $$
  select e.profile_id, (row_number() over (order by o.rank))::int, null::smallint
  from public.elected e join public.team_week_order(p_tournament) o on o.team_number = e.team_number
  where p_round = 'elus' and e.tournament_id = p_tournament
  union all
  select s.profile_id, (row_number() over (order by s.place))::int, s.place
  from public.shadows s
  where p_round = 'titres' and s.tournament_id = p_tournament and s.place between 7 and 12;
$$;

-- Les cibles : les Ombres basses le dimanche, les hautes le mercredi.
create or replace function public.title_targets(p_tournament uuid, p_round text)
returns table (place smallint, profile_id uuid)
language sql stable security definer set search_path = '' as $$
  select s.place, s.profile_id from public.shadows s
  where s.tournament_id = p_tournament
    and s.place between case p_round when 'elus' then 7 else 1 end and case p_round when 'elus' then 12 else 6 end
  order by s.place;
$$;

-- Deux joueurs de la même équipe pendant la semaine des équipes ne se défient pas.
create or replace function public.title_allowed(p_tournament uuid, p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.participants a join public.participants b
      on b.tournament_id = a.tournament_id and b.team_id = a.team_id
    where a.tournament_id = p_tournament and a.profile_id = p_a and b.profile_id = p_b
  );
$$;

create table public.title_picks (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  round         text not null check (round in ('elus', 'titres')),
  chooser_id    uuid not null references public.profiles (id) on delete cascade,
  places        smallint[] not null,
  saved_at      timestamptz not null default now(),
  primary key (tournament_id, round, chooser_id)
);
alter table public.title_picks enable row level security;
create policy "son classement" on public.title_picks for select to authenticated using (chooser_id = auth.uid());
grant select on public.title_picks to authenticated;

create or replace function public.save_title_picks(p_tournament uuid, p_round text, p_places smallint[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w record;
  v_place smallint;
  v_holder uuid;
begin
  select * into v_w from public.title_window(p_tournament, p_round);
  if v_w.opens is null or now() < v_w.opens then raise exception 'Le choix n''est pas encore ouvert'; end if;
  if now() >= v_w.closes then raise exception 'Trop tard : l''app a choisi à 15 h'; end if;
  if not exists (select 1 from public.title_choosers(p_tournament, p_round) c where c.profile_id = auth.uid()) then
    raise exception 'Tu ne choisis pas d''adversaire ce soir';
  end if;
  if cardinality(p_places) = 0 then raise exception 'Touche au moins une Ombre'; end if;
  if cardinality(p_places) <> (select count(distinct x) from unnest(p_places) x) then raise exception 'Une Ombre est en double'; end if;
  foreach v_place in array p_places loop
    select t.profile_id into v_holder from public.title_targets(p_tournament, p_round) t where t.place = v_place;
    if v_holder is null then raise exception 'Cette place ne peut pas être défiée'; end if;
    if not public.title_allowed(p_tournament, auth.uid(), v_holder) then raise exception 'Pas contre un ancien coéquipier'; end if;
  end loop;
  insert into public.title_picks (tournament_id, round, chooser_id, places) values (p_tournament, p_round, auth.uid(), p_places)
  on conflict (tournament_id, round, chooser_id) do update set places = excluded.places, saved_at = now();
end $$;

-- Le plus grand nombre de duels possibles entre ces défiants et ces cibles (au plus 6 × 6).
create or replace function public.title_max_match(p_tournament uuid, p_choosers uuid[], p_targets uuid[])
returns int language plpgsql stable security definer set search_path = '' as $$
declare
  v_best int;
  v_t uuid;
  v_rest uuid[];
begin
  if coalesce(cardinality(p_choosers), 0) = 0 or coalesce(cardinality(p_targets), 0) = 0 then return 0; end if;
  v_rest := p_choosers[2:];
  v_best := public.title_max_match(p_tournament, v_rest, p_targets);
  foreach v_t in array p_targets loop
    if public.title_allowed(p_tournament, p_choosers[1], v_t) then
      v_best := greatest(v_best, 1 + public.title_max_match(p_tournament, v_rest, array_remove(p_targets, v_t)));
      if v_best = least(cardinality(p_choosers), cardinality(p_targets)) then return v_best; end if;
    end if;
  end loop;
  return v_best;
end $$;

-- Le soir du duel : la semaine qui contient ce jour, sinon la dernière commencée avant.
create or replace function public.title_round(p_tournament uuid, p_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_week uuid;
  v_round uuid;
  v_number smallint := 10 + extract(dow from p_date)::smallint;
begin
  select w.id into v_week from public.weeks w
  where w.tournament_id = p_tournament and w.start_date <= p_date
  order by w.start_date desc limit 1;
  if v_week is null then raise exception 'Aucune semaine pour ce soir'; end if;
  select r.id into v_round from public.rounds r where r.week_id = v_week and r.number = v_number;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (v_week, v_number, p_date) returning id into v_round;
  end if;
  return v_round;
end $$;

-- L'attribution, à 15 h : chacun à son tour prend sa première cible encore possible.
create or replace function public.settle_title_duels(p_tournament uuid, p_round text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w record;
  v_kind text := case p_round when 'elus' then 'elected' else 'title' end;
  v_choosers uuid[];
  v_places smallint[];
  v_c record;
  v_targets uuid[];
  v_best int;
  v_pick smallint;
  v_holder uuid;
  v_order smallint[];
  v_p smallint;
  v_rest uuid[];
  v_match uuid;
  v_name text;
  v_by_default boolean;
begin
  select * into v_w from public.title_window(p_tournament, p_round);
  if v_w.closes is null or now() < v_w.closes then return; end if;
  -- Si personne n'a ouvert l'app depuis midi, le vote n'est pas encore dépouillé.
  if p_round = 'elus' then perform public.settle_election(p_tournament); end if;
  perform pg_advisory_xact_lock(hashtext('title' || p_tournament::text || p_round));
  if exists (select 1 from public.tickets where tournament_id = p_tournament and play_date = v_w.play_date and kind = v_kind) then return; end if;
  perform 1 from public.shadows where tournament_id = p_tournament for update;

  select array_agg(c.profile_id order by c.serve) into v_choosers from public.title_choosers(p_tournament, p_round) c;
  select array_agg(t.profile_id order by t.place) into v_targets from public.title_targets(p_tournament, p_round) t;
  if v_choosers is null or v_targets is null then return; end if;

  for v_c in select c.* from public.title_choosers(p_tournament, p_round) c order by c.serve loop
    v_rest := v_choosers[v_c.serve + 1:];
    v_best := public.title_max_match(p_tournament, v_choosers[v_c.serve:], v_targets);
    select p.places into v_places from public.title_picks p
      where p.tournament_id = p_tournament and p.round = p_round and p.chooser_id = v_c.profile_id;
    -- Son ordre d'abord, puis les places restantes de la mieux placée à la moins bien placée.
    select coalesce(v_places, '{}') || coalesce(array_agg(t.place order by t.place) filter (where not t.place = any (coalesce(v_places, '{}'))), '{}')
      into v_order from public.title_targets(p_tournament, p_round) t;
    v_pick := null;
    foreach v_p in array v_order loop
      select t.profile_id into v_holder from public.title_targets(p_tournament, p_round) t where t.place = v_p;
      if v_holder = any (v_targets) and public.title_allowed(p_tournament, v_c.profile_id, v_holder)
         and 1 + public.title_max_match(p_tournament, v_rest, array_remove(v_targets, v_holder)) = v_best then
        v_pick := v_p;
        exit;
      end if;
    end loop;
    if v_pick is null then continue; end if;  -- aucun adversaire possible
    v_targets := array_remove(v_targets, v_holder);
    v_by_default := v_places is null or not (v_pick = any (v_places));

    insert into public.matches (tournament_id, round_id, white_id, black_id, stage)
    values (p_tournament, public.title_round(p_tournament, v_w.play_date),
            (select id from public.participants where tournament_id = p_tournament and profile_id = v_c.profile_id),
            (select id from public.participants where tournament_id = p_tournament and profile_id = v_holder), 'duel')
    returning id into v_match;
    insert into public.tickets (tournament_id, play_date, kind, profile_id, wins, played, choose_until,
                                target_place, target_profile, chosen_at, match_id, attacker_place)
    values (p_tournament, v_w.play_date, v_kind, v_c.profile_id, 0, 0, v_w.closes,
            v_pick, v_holder, now(), v_match, v_c.place);

    select display_name into v_name from public.profiles where id = v_holder;
    perform public.notify(v_c.profile_id, 'ticket', 'Ce soir, 22 h : ' || v_name,
      case when v_by_default then 'Tu n''avais pas classé à temps : l''app a choisi la mieux placée libre.'
           else 'Ton duel pour la place de la ' || v_pick || 'e. Tu as les Blancs.' end,
      '/matchs/' || v_match);
    select display_name into v_name from public.profiles where id = v_c.profile_id;
    perform public.notify(v_holder, 'ticket', v_name || ' te défie',
      'Pour ta place, la ' || v_pick || case when v_pick = 1 then 're' else 'e' end || ', ce soir à 22 h. Une nulle te laisse ton masque.',
      '/matchs/' || v_match);
  end loop;
end $$;

revoke all on function public.team_week_order(uuid), public.title_window(uuid, text), public.title_choosers(uuid, text),
  public.title_targets(uuid, text), public.title_allowed(uuid, uuid, uuid), public.save_title_picks(uuid, text, smallint[]),
  public.title_max_match(uuid, uuid[], uuid[]), public.title_round(uuid, date), public.settle_title_duels(uuid, text) from public, anon;
revoke all on function public.title_max_match(uuid, uuid[], uuid[]), public.title_round(uuid, date) from authenticated;
grant execute on function public.team_week_order(uuid), public.title_window(uuid, text), public.title_choosers(uuid, text),
  public.title_targets(uuid, text), public.title_allowed(uuid, uuid, uuid), public.save_title_picks(uuid, text, smallint[]),
  public.settle_title_duels(uuid, text) to authenticated;
