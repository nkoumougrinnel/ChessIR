-- =====================================================================
-- Fin de saison (lot 5) : le Roi descend, du vendredi 29 au dimanche 31.
--
-- * Le Roi affronte les 12 Ombres, de la 12e à la 1re, quatre par soir
--   (22 h, 22 h 15, 22 h 30, 22 h 45). Blitz de 5 minutes, l'Ombre a les Blancs.
-- * Chaque combat est un match ordinaire (stage 'king') : défi Chess.com,
--   détection, déclaration, confirmation, décision de l'organisateur. Il ne
--   compte ni pour le classement ni pour la note, et aucun masque ne change.
-- * Le Roi devient participant (statut 'king') pour pouvoir jouer : il reste
--   hors tirage, hors classement et hors inscriptions (tout cela ne prend que
--   les participants 'active', et le classement écarte déjà la place 0).
-- * Seule une victoire de l'Ombre bat le Roi : une nulle, le Roi tient.
--   Les Ombres qui l'ont battu se partagent la Prime ; sinon elle est pour lui.
-- * L'organisateur crée les 12 combats d'un bouton (à partir du jeudi), lance
--   chaque combat (l'Ombre, le Roi et ceux qui ont demandé sont prévenus),
--   et peut retarder la suite de 10 minutes. Roi absent : on reporte.
-- =====================================================================

alter table public.participants drop constraint if exists participants_status_check;
alter table public.participants add constraint participants_status_check
  check (status in ('active', 'suspended', 'pending', 'king'));

alter table public.matches drop constraint if exists matches_stage_check;
alter table public.matches add constraint matches_stage_check check (stage in (
  'qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge', 'revenge',
  'clash', 'rr', 'third', 'survival', 'barrage', 'duel', 'team', 'king'
));

-- Le classement ignore les combats du Roi, comme les duels.
create or replace view public.participant_games with (security_invoker = true) as
 SELECT m.id AS match_id,
    m.tournament_id,
    w.id AS week_id,
    w.number AS week_number,
    r.number AS round_number,
    r.play_date,
    s.participant_id,
    s.opponent_id,
    s.color,
    m.status,
    m.result,
    m.declared_result,
    m.declared_by,
    s.own_rank_at_draw,
    s.opponent_rank_at_draw,
        CASE
            WHEN (m.stage = 'team'::text) THEN
            CASE
                WHEN ((m.leg = 2) AND (tie.done = 2) AND (tie.score <> (1)::numeric)) THEN
                CASE
                    WHEN (tie.score > (1)::numeric) THEN 'W'::text
                    ELSE 'L'::text
                END
                WHEN ((m.leg = 3) AND (tie.done = 2) AND (tie.score = (1)::numeric) AND (tie.decider IS NOT NULL)) THEN
                CASE
                    WHEN (tie.decider = (1)::numeric) THEN 'W'::text
                    WHEN (tie.decider = 0.5) THEN 'D'::text
                    ELSE 'L'::text
                END
                ELSE NULL::text
            END
            WHEN ((m.status = 'validated'::text) AND ((m.stage IS NULL) OR (m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text, 'king'::text])))) THEN
            CASE
                WHEN (m.result = 'draw'::text) THEN 'D'::text
                WHEN ((m.result = 'white_win'::text) = (s.color = 'white'::text)) THEN 'W'::text
                ELSE 'L'::text
            END
            ELSE NULL::text
        END AS outcome,
        CASE
            WHEN (m.stage = 'team'::text) THEN
            CASE
                WHEN ((m.leg = 2) AND (tie.done = 2) AND (tie.score <> (1)::numeric)) THEN
                CASE
                    WHEN (tie.score > (1)::numeric) THEN 3
                    ELSE 0
                END
                WHEN ((m.leg = 3) AND (tie.done = 2) AND (tie.score = (1)::numeric) AND (tie.decider IS NOT NULL)) THEN
                CASE
                    WHEN (tie.decider = (1)::numeric) THEN 3
                    WHEN (tie.decider = 0.5) THEN 1
                    ELSE 0
                END
                ELSE NULL::integer
            END
            WHEN ((m.status = 'validated'::text) AND ((m.stage IS NULL) OR (m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text, 'king'::text])))) THEN
            CASE
                WHEN (m.result = 'draw'::text) THEN 1
                WHEN ((m.result = 'white_win'::text) = (s.color = 'white'::text)) THEN 3
                ELSE 0
            END
            ELSE NULL::integer
        END AS points,
    m.stage
   FROM ((((matches m
     JOIN rounds r ON ((r.id = m.round_id)))
     JOIN weeks w ON ((w.id = r.week_id)))
     CROSS JOIN LATERAL ( VALUES (m.white_id,m.black_id,'white'::text,m.white_rank_at_draw,m.black_rank_at_draw), (m.black_id,m.white_id,'black'::text,m.black_rank_at_draw,m.white_rank_at_draw)) s(participant_id, opponent_id, color, own_rank_at_draw, opponent_rank_at_draw))
     LEFT JOIN LATERAL ( SELECT count(*) FILTER (WHERE ((o.leg = ANY (ARRAY[1, 2])) AND (o.status = 'validated'::text))) AS done,
            sum(
                CASE
                    WHEN (o.result = 'draw'::text) THEN 0.5
                    WHEN ((o.result = 'white_win'::text) = (o.white_id = s.participant_id)) THEN (1)::numeric
                    ELSE (0)::numeric
                END) FILTER (WHERE ((o.leg = ANY (ARRAY[1, 2])) AND (o.status = 'validated'::text))) AS score,
            sum(
                CASE
                    WHEN (o.result = 'draw'::text) THEN 0.5
                    WHEN ((o.result = 'white_win'::text) = (o.white_id = s.participant_id)) THEN (1)::numeric
                    ELSE (0)::numeric
                END) FILTER (WHERE ((o.leg = 3) AND (o.status = 'validated'::text))) AS decider
           FROM matches o
          WHERE ((m.stage = 'team'::text) AND (o.stage = 'team'::text) AND (o.round_id = m.round_id) AND (o.tie_key = m.tie_key))) tie ON (true));

-- Un combat du Roi ne change pas la note.
CREATE OR REPLACE FUNCTION public.apply_rating_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_old public.rating_changes;
  v_w integer;
  v_b integer;
  v_expected numeric;
  v_score numeric;
  v_delta integer;
  v_week_number integer;
  v_k smallint;
begin
  if new.stage in ('tiebreak', 'duel', 'king') then return new; end if;  -- ni départage, ni duel, ni combat du Roi ne changent la note

  -- Retrait de l'effet précédent (correction ou remise à jouer), avec les écarts enregistrés.
  if old.status = 'validated' and (new.status <> 'validated' or new.result is distinct from old.result) then
    select * into v_old from public.rating_changes where match_id = old.id;
    if found then
      update public.participants set rating = rating - v_old.white_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.white_id;
      update public.participants set rating = rating - v_old.black_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.black_id;
      delete from public.rating_changes where match_id = old.id;
    end if;
  end if;

  if new.status = 'validated' and new.result is not null
     and (old.status <> 'validated' or new.result is distinct from old.result) then
    select rating into v_w from public.participants where id = new.white_id;
    select rating into v_b from public.participants where id = new.black_id;
    if v_w is null or v_b is null then return new; end if;

    select w.number into v_week_number
      from public.rounds r join public.weeks w on w.id = r.week_id
     where r.id = new.round_id;
    v_k := 32;
    if v_week_number = 1 then v_k := 60; end if;

    v_expected := 1 / (1 + power(10, (v_b - v_w) / 400.0));
    v_score := case new.result when 'white_win' then 1 when 'draw' then 0.5 else 0 end;
    v_delta := round(v_k * (v_score - v_expected));
    update public.participants set rating = greatest(100, rating + v_delta), rating_games = rating_games + 1 where id = new.white_id;
    update public.participants set rating = greatest(100, rating - v_delta), rating_games = rating_games + 1 where id = new.black_id;
    insert into public.rating_changes (match_id, white_id, black_id, white_before, black_before, white_delta, black_delta, k_factor)
    values (new.id, new.white_id, new.black_id, v_w, v_b, v_delta, -v_delta, v_k);
  end if;
  return new;
end $function$

;
-- Un combat du Roi se joue même si la semaine est clôturée.
CREATE OR REPLACE FUNCTION public.close_week(p_week uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_w public.weeks;
  v_prev uuid;
  v_r record;
  v_best int;
  v_profile uuid;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.status <> 'active' then raise exception 'Semaine introuvable ou déjà clôturée'; end if;
  perform 1 from public.tournaments where id = v_w.tournament_id for update;

  if exists (select 1 from public.matches m join public.rounds r on r.id = m.round_id
             where r.week_id = p_week and m.status in ('pending','disputed') and coalesce(m.stage, '') not in ('duel', 'king')) then
    raise exception 'Des résultats sont en attente ou contestés : arbitrez-les avant de clôturer';
  end if;

  -- Les matchs jamais déclarés sont marqués « non joué » : 0 point, aucun vainqueur.
  -- L'administrateur peut toujours corriger ensuite.
  insert into public.match_results (match_id, action, actor_id, comment)
  select m.id, 'admin_unplayed', auth.uid(), 'Non déclaré à la clôture de la semaine'
  from public.matches m join public.rounds r on r.id = m.round_id
  where r.week_id = p_week and m.status = 'scheduled' and coalesce(m.stage, '') not in ('duel', 'king');
  update public.matches m set status = 'unplayed'
  from public.rounds r where r.id = m.round_id and r.week_id = p_week and m.status = 'scheduled'
    and coalesce(m.stage, '') not in ('duel', 'king');  -- un duel du samedi ou un combat du Roi se joue même si la semaine est clôturée

  update public.weeks set status = 'closed', closed_at = now() where id = p_week;

  insert into public.standings_snapshots (week_id, participant_id, rank, points)
  select p_week, participant_id, rank, points from public.standings where tournament_id = v_w.tournament_id;

  select id into v_prev from public.weeks
  where tournament_id = v_w.tournament_id and number = v_w.number - 1;

  -- Champion de la semaine (ex aequo possibles).
  select max(points) into v_best from public.week_standings where week_id = p_week;
  if v_best > 0 then
    for v_r in select participant_id from public.week_standings where week_id = p_week and points = v_best loop
      perform public.grant_achievement(v_r.participant_id, 'week_champion', p_week);
    end loop;
  end if;

  -- Chevalier surprise : plus grand écart de classement (≥ 3 places) battu,
  -- ou, en semaine 1, écart d'Elo déclaré ≥ 200.
  for v_r in
    with wins as (
      select pg.participant_id, pg.match_id,
             coalesce(pg.own_rank_at_draw - pg.opponent_rank_at_draw, 0) as rank_gap,
             coalesce(op.initial_elo - me.initial_elo, 0) as elo_gap
      from public.participant_games pg
      join public.participants me on me.id = pg.participant_id
      join public.participants op on op.id = pg.opponent_id
      where pg.week_id = p_week and pg.outcome = 'W'
    ), eligible as (
      select *, case when rank_gap >= 3 then rank_gap * 1000 + elo_gap
                     when elo_gap >= 200 then elo_gap else null end as surprise
      from wins
    )
    select participant_id, match_id from eligible
    where surprise is not null and surprise = (select max(surprise) from eligible)
  loop
    perform public.grant_achievement(v_r.participant_id, 'surprise_knight', p_week, v_r.match_id);
  end loop;

  -- Meilleure progression et première remontée (comparaison avec la semaine précédente).
  if v_prev is not null then
    select max(o.rank - n.rank) into v_best
    from public.standings_snapshots n
    join public.standings_snapshots o on o.participant_id = n.participant_id and o.week_id = v_prev
    where n.week_id = p_week;
    for v_r in
      select n.participant_id, o.rank - n.rank as gain
      from public.standings_snapshots n
      join public.standings_snapshots o on o.participant_id = n.participant_id and o.week_id = v_prev
      where n.week_id = p_week and o.rank > n.rank
    loop
      perform public.grant_achievement(v_r.participant_id, 'first_climb', null);
      if v_r.gain = v_best then
        perform public.grant_achievement(v_r.participant_id, 'best_progress', p_week);
      end if;
    end loop;
  end if;

  -- Série gagnante : plus longue série de victoires en cours (≥ 3).
  for v_r in
    with ordered as (
      select participant_id, outcome,
             row_number() over (partition by participant_id order by week_number desc, round_number desc) as rn
      from public.participant_games
      where tournament_id = v_w.tournament_id and outcome is not null
    ), streaks as (
      select participant_id,
             coalesce(min(rn) filter (where outcome <> 'W') - 1, max(rn)) as streak
      from ordered group by participant_id
    )
    select participant_id from streaks
    where streak >= 3 and streak = (select max(streak) from streaks)
  loop
    perform public.grant_achievement(v_r.participant_id, 'win_streak', p_week);
  end loop;

  for v_profile in select profile_id from public.participants where tournament_id = v_w.tournament_id loop
    perform public.notify(v_profile, 'standings_updated', 'Semaine ' || v_w.number || ' clôturée',
      'Le classement et les distinctions de la semaine sont disponibles.', '/classement');
  end loop;
end $function$

;

create table public.king_bouts (
  match_id      uuid primary key references public.matches (id) on delete cascade,
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  place         smallint not null check (place between 1 and 12),
  starts_at     timestamptz not null,
  launched_at   timestamptz,
  unique (tournament_id, place)
);
alter table public.king_bouts enable row level security;
create policy "combats visibles" on public.king_bouts for select to authenticated using (true);
grant select on public.king_bouts to authenticated;

-- « Me prévenir au début » : ceux qui veulent être prévenus de chaque combat lancé.
create table public.king_watchers (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  primary key (tournament_id, profile_id)
);
alter table public.king_watchers enable row level security;
create policy "sa demande" on public.king_watchers for select to authenticated using (profile_id = auth.uid());
create policy "se faire prévenir" on public.king_watchers for insert to authenticated with check (profile_id = auth.uid());
create policy "ne plus être prévenu" on public.king_watchers for delete to authenticated using (profile_id = auth.uid());
grant select, insert, delete on public.king_watchers to authenticated;

-- Le premier soir du Roi : cinq jours après le dimanche des élus (le vendredi).
create or replace function public.king_first_night(p_tournament uuid)
returns date language sql stable security definer set search_path = '' as $$
  select w.play_date + 5 from public.title_window(p_tournament, 'elus') w;
$$;

create or replace function public.prepare_king_bouts(p_tournament uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_first date := public.king_first_night(p_tournament);
  v_king uuid;
  v_king_part uuid;
  v_shadow record;
  v_date date;
  v_slot int;
  v_match uuid;
  v_starts timestamptz;
  v_n int := 0;
  v_slot_minutes constant int := 15;
  v_per_night constant int := 4;
begin
  if not public.is_admin() then raise exception 'Réservé à l''organisateur'; end if;
  if v_first is null then raise exception 'La semaine des équipes n''est pas encore publiée'; end if;
  if exists (select 1 from public.king_bouts where tournament_id = p_tournament) then raise exception 'Les combats du Roi sont déjà prêts'; end if;
  select profile_id into v_king from public.shadows where tournament_id = p_tournament and place = 0;
  if v_king is null then raise exception 'Pas de Roi cette saison'; end if;

  -- Le Roi devient participant pour jouer, sans entrer dans le tirage ni le classement.
  select id into v_king_part from public.participants where tournament_id = p_tournament and profile_id = v_king;
  if v_king_part is null then
    insert into public.participants (tournament_id, profile_id, status, initial_elo, rating)
    select p_tournament, v_king, 'king', coalesce(max(o.rating), 1500), coalesce(max(o.rating), 1500)
    from public.participants o where o.profile_id = v_king
    returning id into v_king_part;
  else
    update public.participants set status = 'king' where id = v_king_part;
  end if;

  for v_shadow in
    select s.place, pa.id as participant_id, s.profile_id
    from public.shadows s join public.participants pa on pa.tournament_id = s.tournament_id and pa.profile_id = s.profile_id
    where s.tournament_id = p_tournament and s.place between 1 and 12
    order by s.place desc
  loop
    -- 12e, 11e, 10e, 9e le vendredi ; 8e à 5e le samedi ; 4e à 1re le dimanche.
    v_date := v_first + (12 - v_shadow.place) / v_per_night;
    v_slot := (12 - v_shadow.place) % v_per_night;
    v_starts := public.ticket_local_time(p_tournament, v_date, time '22:00') + make_interval(mins => v_slot * v_slot_minutes);
    insert into public.matches (tournament_id, round_id, white_id, black_id, stage)
    values (p_tournament, public.title_round(p_tournament, v_date), v_shadow.participant_id, v_king_part, 'king')
    returning id into v_match;
    insert into public.king_bouts (match_id, tournament_id, place, starts_at) values (v_match, p_tournament, v_shadow.place, v_starts);
    perform public.notify(v_shadow.profile_id, 'challenge', 'Le Roi descend',
      'Ton combat : ' || case extract(dow from v_date)::int when 5 then 'vendredi' when 6 then 'samedi' else 'dimanche' end
        || ' à ' || to_char(v_starts at time zone (select timezone from public.tournaments where id = p_tournament), 'HH24" h "MI')
        || '. Blitz de 5 minutes, tu as les Blancs.', '/');
    v_n := v_n + 1;
  end loop;
  perform public.notify(v_king, 'challenge', 'Tu descends défendre ta couronne',
    v_n || ' Ombres à repousser, du vendredi au dimanche. Tu as toujours les Noirs.', '/');
  return v_n;
end $$;

-- Lancer un combat : l'Ombre, le Roi et ceux qui l'ont demandé sont prévenus.
create or replace function public.launch_king_bout(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_b public.king_bouts;
  v_shadow uuid;
  v_king uuid;
  v_title text;
  v_w uuid;
begin
  if not public.is_admin() then raise exception 'Réservé à l''organisateur'; end if;
  select * into v_b from public.king_bouts where match_id = p_match for update;
  if not found then raise exception 'Combat introuvable'; end if;
  if v_b.launched_at is not null then raise exception 'Ce combat est déjà lancé'; end if;
  update public.king_bouts set launched_at = now() where match_id = p_match;
  select pw.profile_id, pb.profile_id into v_shadow, v_king
  from public.matches m join public.participants pw on pw.id = m.white_id join public.participants pb on pb.id = m.black_id
  where m.id = p_match;
  v_title := (select display_name from public.profiles where id = v_shadow) || ' contre le Roi';
  perform public.notify(v_shadow, 'challenge', 'À toi : bats le Roi', 'Ton combat commence. Défie-le sur Chess.com, tu as les Blancs.', '/');
  perform public.notify(v_king, 'challenge', v_title, 'Le combat commence : tu as les Noirs.', '/');
  for v_w in select profile_id from public.king_watchers where tournament_id = v_b.tournament_id and profile_id not in (v_shadow, v_king) loop
    perform public.notify(v_w, 'challenge', v_title, 'Le combat commence. Regarde-le en direct.', '/');
  end loop;
end $$;

-- Retarder de 10 minutes ce combat et les suivants du même soir (Roi en retard, combat reporté).
create or replace function public.delay_king_bouts(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_b public.king_bouts;
  v_delay constant interval := interval '10 minutes';
begin
  if not public.is_admin() then raise exception 'Réservé à l''organisateur'; end if;
  select * into v_b from public.king_bouts where match_id = p_match;
  if not found then raise exception 'Combat introuvable'; end if;
  update public.king_bouts k set starts_at = k.starts_at + v_delay
  where k.tournament_id = v_b.tournament_id and k.launched_at is null
    and (12 - k.place) / 4 = (12 - v_b.place) / 4   -- le même soir (quatre combats par soir)
    and k.place <= v_b.place;                       -- ce combat et ceux d'après
end $$;

revoke all on function public.king_first_night(uuid), public.prepare_king_bouts(uuid), public.launch_king_bout(uuid), public.delay_king_bouts(uuid) from public, anon;
grant execute on function public.king_first_night(uuid), public.prepare_king_bouts(uuid), public.launch_king_bout(uuid), public.delay_king_bouts(uuid) to authenticated;
