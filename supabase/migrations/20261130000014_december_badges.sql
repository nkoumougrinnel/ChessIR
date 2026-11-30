-- =====================================================================
-- Chess IR — DECEMBER CROWN : badges de décembre
-- =====================================================================
-- * `achievements.edition` distingue les récompenses d'une édition (dec2026)
--   des badges permanents.
-- * 13 nouveaux badges de décembre.
-- * Attribution automatique à la validation d'un match pour ceux qui se
--   calculent en base (qualifications, équipes, partie décisive, collection) ;
--   les autres (Noël, couronnes, fidélité) sont décernés depuis l'admin › Noël.
-- * Rattrapage : les exploits déjà réalisés sont récompensés tout de suite.
-- =====================================================================

alter table public.achievements add column edition text;
update public.achievements set edition = 'dec2026'
 where code in ('king_of_chessir', 'challengers_champion', 'team_champions', 'clash_winner', 'golden_ticket', 'regicide', 'held_the_king');

insert into public.achievements (code, kind, name, description, icon, sort_order, edition) values
  ('ascension',      'badge', 'Ascension',          'Gagner 50 points de note pendant les qualifications.', 'trending-up', 20, 'dec2026'),
  ('giant_slayer',   'badge', 'Tueur de géant',     'Battre un joueur noté au moins 200 points de plus que soi.', 'mountain', 21, 'dec2026'),
  ('unbeaten_week',  'badge', 'Invaincu',           'Finir une semaine de 3 matchs sans défaite.', 'shield-check', 22, 'dec2026'),
  ('pillar',         'badge', 'Pilier',             'Gagner ses 3 duels d''une semaine de la Guerre des Équipes.', 'landmark', 23, 'dec2026'),
  ('decisive_point', 'badge', 'Point décisif',      'Gagner son duel dans une rencontre d''équipe remportée 3 à 2.', 'target', 24, 'dec2026'),
  ('flawless',       'badge', 'Sans faute',         '6 victoires sur 6 pendant la Guerre des Équipes.', 'sparkles', 25, 'dec2026'),
  ('steel_nerves',   'badge', 'Nerfs d''acier',     'Gagner une partie décisive en blitz.', 'zap', 26, 'dec2026'),
  ('xmas_outsider',  'badge', 'Outsider de Noël',   'Éliminer une tête de série mieux classée aux Tournois de Noël.', 'tree-pine', 27, 'dec2026'),
  ('finalist_25',    'badge', 'Finaliste du 25',    'Jouer une finale le 25 décembre.', 'medal', 28, 'dec2026'),
  ('unshakeable',    'badge', 'Indéboulonnable',    'Défendre sa couronne 3 fois de suite.', 'castle', 29, 'dec2026'),
  ('king_returns',   'badge', 'Retour du Roi',      'Reprendre sa couronne lors de la revanche du 31.', 'rotate-ccw', 30, 'dec2026'),
  ('loyal',          'badge', 'Fidèle au poste',    'Jouer tous ses matchs de décembre, sans forfait.', 'calendar-heart', 31, 'dec2026'),
  ('collector',      'badge', 'Collectionneur',     'Obtenir au moins 5 récompenses de décembre.', 'gem', 32, 'dec2026')
on conflict (code) do nothing;

-- Les badges de la Course aux Couronnes après ceux de Noël.
update public.achievements set sort_order = 33 where code = 'golden_ticket';
update public.achievements set sort_order = 34 where code = 'regicide';
update public.achievements set sort_order = 35 where code = 'held_the_king';

-- ---------------------------------------------------------------------
-- Collectionneur : vérifié à chaque nouvelle récompense de décembre.
-- ---------------------------------------------------------------------
create or replace function public.grant_achievement(
  p_participant uuid, p_code text, p_week uuid default null, p_match uuid default null,
  p_awarded_by uuid default null, p_note text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_ach public.achievements;
  v_profile uuid;
  v_rows int;
begin
  select * into v_ach from public.achievements where code = p_code;
  if not found then raise exception 'Distinction inconnue : %', p_code; end if;
  if not v_ach.active then return false; end if;
  insert into public.player_achievements (participant_id, achievement_id, week_id, match_id, awarded_by, note)
  values (p_participant, v_ach.id, p_week, p_match, p_awarded_by, p_note)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    select profile_id into v_profile from public.participants where id = p_participant;
    perform public.notify(v_profile, 'achievement',
      case when v_ach.kind = 'badge' then 'Badge débloqué : ' else 'Distinction : ' end || v_ach.name,
      v_ach.description, '/profil/recompenses');
    if v_ach.edition = 'dec2026' and v_ach.code <> 'collector' and (
      select count(distinct pa.achievement_id) from public.player_achievements pa
        join public.achievements a on a.id = pa.achievement_id
       where pa.participant_id = p_participant and a.edition = 'dec2026' and a.code <> 'collector'
    ) >= 5 then
      perform public.grant_achievement(p_participant, 'collector');
    end if;
  end if;
  return v_rows > 0;
end $$;

-- ---------------------------------------------------------------------
-- Badges de décembre calculés en base
-- ---------------------------------------------------------------------
create or replace function public.award_december_badges(p_participant uuid, p_match uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p public.participants;
  v_started timestamptz;
  v_gain int;
  v_rc public.rating_changes;
  v_m public.matches;
  v_kind text;
  v_my_team uuid;
  v_opp_team uuid;
  v_count int;
  v_done int;
  v_score numeric;
  v_w record;
  v_win_team uuid;
  v_winner_team uuid;
  v_winner uuid;
begin
  select * into v_p from public.participants where id = p_participant;
  if not found then return; end if;
  select coalesce(started_at, created_at) into v_started from public.tournaments where id = v_p.tournament_id;
  if v_started < '2026-11-25' or v_started > '2027-01-01' then return; end if;

  -- Ascension : +50 de note cumulés pendant les qualifications.
  select coalesce(sum(case when rc.white_id = p_participant then rc.white_delta else rc.black_delta end), 0) into v_gain
    from public.rating_changes rc
    join public.matches m on m.id = rc.match_id
    join public.rounds r on r.id = m.round_id
    join public.weeks w on w.id = r.week_id
   where w.kind = 'swiss' and m.tournament_id = v_p.tournament_id
     and p_participant in (rc.white_id, rc.black_id);
  if v_gain >= 50 then perform public.grant_achievement(p_participant, 'ascension'); end if;

  -- Invaincu : une semaine (qualifs ou équipes) d'au moins 3 matchs sans défaite.
  if exists (
    select 1 from public.participant_games pg join public.weeks w on w.id = pg.week_id
     where pg.participant_id = p_participant and pg.outcome is not null and w.kind in ('swiss', 'teams')
     group by pg.week_id having count(*) >= 3 and count(*) filter (where pg.outcome = 'L') = 0
  ) then perform public.grant_achievement(p_participant, 'unbeaten_week'); end if;

  -- Pilier : 3 victoires dans une semaine d'équipe ; Sans faute : 6 victoires sur 6.
  if exists (
    select 1 from public.participant_games pg join public.weeks w on w.id = pg.week_id
     where pg.participant_id = p_participant and w.kind = 'teams'
     group by pg.week_id having count(*) filter (where pg.outcome = 'W') >= 3
  ) then perform public.grant_achievement(p_participant, 'pillar'); end if;
  if (select count(*) filter (where pg.outcome = 'W') from public.participant_games pg join public.weeks w on w.id = pg.week_id
       where pg.participant_id = p_participant and w.kind = 'teams') >= 6 then
    perform public.grant_achievement(p_participant, 'flawless');
  end if;

  if p_match is null then return; end if;
  select * into v_m from public.matches where id = p_match;
  if not found or v_m.status <> 'validated' or v_m.result is null then return; end if;

  -- Nerfs d'acier : partie décisive gagnée.
  v_winner := null;
  if v_m.result = 'white_win' then v_winner := v_m.white_id; elsif v_m.result = 'black_win' then v_winner := v_m.black_id; end if;
  if v_m.stage = 'tiebreak' and v_winner = p_participant then
    perform public.grant_achievement(p_participant, 'steel_nerves', null, p_match);
  end if;

  -- Tueur de géant : victoire contre un adversaire noté 200 points de plus (notes avant la partie).
  select * into v_rc from public.rating_changes where match_id = p_match;
  if found and v_winner = p_participant then
    v_gain := v_rc.white_before - v_rc.black_before;
    if v_rc.white_id = p_participant then v_gain := -v_gain; end if;
    if v_gain >= 200 then
      perform public.grant_achievement(p_participant, 'giant_slayer', null, p_match);
    end if;
  end if;

  -- Point décisif : rencontre d'équipe complète remportée 3 à 2 → chaque vainqueur de l'équipe gagnante.
  select w.kind into v_kind from public.rounds r join public.weeks w on w.id = r.week_id where r.id = v_m.round_id;
  if v_kind = 'teams' then
    select team_id into v_my_team from public.participants where id = v_m.white_id;
    select team_id into v_opp_team from public.participants where id = v_m.black_id;
    select count(*), count(*) filter (where m.status = 'validated' and m.result is not null),
           sum(case when m.status <> 'validated' or m.result is null then 0
                    when m.result = 'draw' then 0.5
                    when (m.result = 'white_win') = (pw.team_id = v_my_team) then 1 else 0 end)
      into v_count, v_done, v_score
      from public.matches m
      join public.participants pw on pw.id = m.white_id
      join public.participants pb on pb.id = m.black_id
     where m.round_id = v_m.round_id
       and ((pw.team_id = v_my_team and pb.team_id = v_opp_team) or (pw.team_id = v_opp_team and pb.team_id = v_my_team));
    if v_count >= 5 and v_done = v_count and abs(v_score - (v_count - v_score)) = 1 then
      v_win_team := v_opp_team;
      if v_score > v_count - v_score then v_win_team := v_my_team; end if;
      for v_w in
        select case when m.result = 'white_win' then m.white_id else m.black_id end as winner, m.id
          from public.matches m
          join public.participants pw on pw.id = m.white_id
          join public.participants pb on pb.id = m.black_id
         where m.round_id = v_m.round_id and m.result in ('white_win', 'black_win')
           and ((pw.team_id = v_my_team and pb.team_id = v_opp_team) or (pw.team_id = v_opp_team and pb.team_id = v_my_team))
      loop
        select team_id into v_winner_team from public.participants where id = v_w.winner;
        if v_winner_team = v_win_team then
          perform public.grant_achievement(v_w.winner, 'decisive_point', null, v_w.id);
        end if;
      end loop;
    end if;
  end if;
end $$;

-- Les badges permanents appellent désormais aussi ceux de décembre.
create or replace function public.award_badges(p_participant uuid, p_match uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_played int;
  v_wins int;
  v_last3 text;
begin
  select count(outcome), count(*) filter (where outcome = 'W')
    into v_played, v_wins
  from public.participant_games where participant_id = p_participant;

  if v_played >= 1 then perform public.grant_achievement(p_participant, 'first_game'); end if;
  if v_wins >= 1 then perform public.grant_achievement(p_participant, 'first_win', null, p_match); end if;
  if v_wins >= 5 then perform public.grant_achievement(p_participant, 'five_wins', null, p_match); end if;

  select string_agg(outcome, '' order by week_number desc, round_number desc) into v_last3
  from (select outcome, week_number, round_number from public.participant_games
        where participant_id = p_participant and outcome is not null
        order by week_number desc, round_number desc limit 3) s;
  if v_last3 = 'WWW' then perform public.grant_achievement(p_participant, 'three_in_a_row', null, p_match); end if;

  if exists (select 1 from public.participant_games where participant_id = p_participant and outcome is not null
             group by week_id having count(*) >= 3) then
    perform public.grant_achievement(p_participant, 'full_week');
  end if;

  perform public.award_december_badges(p_participant, p_match);
end $$;

revoke all on function public.award_december_badges(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Rattrapage des exploits déjà réalisés
-- ---------------------------------------------------------------------
do $$
declare v_r record;
begin
  for v_r in
    select p.id as participant_id, m.id as match_id
      from public.participants p
      join public.tournaments t on t.id = p.tournament_id
      join public.matches m on m.tournament_id = t.id and p.id in (m.white_id, m.black_id)
     where coalesce(t.started_at, t.created_at) between '2026-11-25' and '2027-01-01'
       and m.status = 'validated'
     order by m.validated_at
  loop
    perform public.award_december_badges(v_r.participant_id, v_r.match_id);
  end loop;
end $$;
