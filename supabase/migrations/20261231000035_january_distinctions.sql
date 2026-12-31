-- =====================================================================
-- Chess IR — les distinctions de janvier (janvier 2027, lot 3)
-- =====================================================================
-- Règles de Germain (31/12) :
--   Le Mur        défendre son masque 3 fois (duels où l'on est défié,
--                 gagnés ou nuls : on garde sa place)
--   La Série      5 victoires de suite au classement général
--   Le Tombeur    battre un joueur noté au moins 200 de plus que soi
--                 (notes au tirage)
--   L'Ascension   gagner 50 points de note depuis son premier match du mois
--   Le Régulier   jouer tous ses matchs du mois sans forfait : connu le
--                 31, décerné par l'organisateur (ou au lot 5)
--   Le Podium     finir dans les 3 premiers : décerné au lot 5
-- Seul Le Mur tient compte des duels. Les matchs comptent à partir du début
-- de la saison (réglage tokens_start, le 3 janvier).
-- Fair-play : une distinction permanente, donnée seulement par l'organisateur.
-- Calculées à chaque résultat validé, comme celles de décembre
-- (award_badges appelle désormais aussi award_january_badges).
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

insert into public.achievements (code, kind, name, description, icon, sort_order, edition) values
  ('wall',      'distinction', 'Le Mur',       'Défendre son masque 3 fois.', 'castle', 40, 'jan2027'),
  ('series',    'distinction', 'La Série',     '5 victoires de suite au classement général.', 'flame', 41, 'jan2027'),
  ('slayer',    'distinction', 'Le Tombeur',   'Battre un joueur noté au moins 200 points de plus que soi.', 'swords', 42, 'jan2027'),
  ('ascent',    'distinction', 'L''Ascension', 'Gagner 50 points de note dans le mois.', 'trending-up', 43, 'jan2027'),
  ('regular',   'distinction', 'Le Régulier',  'Jouer tous ses matchs du mois, sans forfait.', 'moon', 44, 'jan2027'),
  ('podium',    'distinction', 'Le Podium',    'Finir le mois dans les 3 premiers.', 'crown', 45, 'jan2027'),
  ('fair_play', 'distinction', 'Fair-play',    'Un beau geste, salué par l''organisateur.', 'handshake', 46, null)
on conflict (code) do nothing;

create or replace function public.award_january_badges(p_participant uuid, p_match uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_since date := (select value::date from public.app_settings where key = 'tokens_start');
  v_tournament uuid;
  v_last5 text;
  v_first integer;
  v_now integer;
begin
  if v_since is null then return; end if;
  select tournament_id, rating into v_tournament, v_now from public.participants where id = p_participant;

  -- Le Mur : défié dans un duel, et toujours là après.
  if (select count(*) from public.matches m join public.rounds r on r.id = m.round_id
       where m.black_id = p_participant and m.stage = 'duel' and m.status = 'validated'
         and m.result in ('black_win', 'draw') and r.play_date >= v_since) >= 3 then
    perform public.grant_achievement(p_participant, 'wall', null, p_match);
  end if;

  -- La Série : les 5 derniers matchs du classement général, tous gagnés.
  select string_agg(case when (m.result = 'white_win') = (m.white_id = p_participant) and m.result <> 'draw' then 'W' else 'x' end,
                    '' order by r.play_date desc, m.validated_at desc)
    into v_last5
    from (select m.* from public.matches m join public.rounds r on r.id = m.round_id
           where p_participant in (m.white_id, m.black_id) and m.stage is null and m.status = 'validated'
             and r.play_date >= v_since
           order by r.play_date desc, m.validated_at desc limit 5) m
    join public.rounds r on r.id = m.round_id;
  if v_last5 = 'WWWWW' then perform public.grant_achievement(p_participant, 'series', null, p_match); end if;

  -- Le Tombeur : une victoire contre un joueur noté au moins 200 de plus (au tirage).
  if exists (select 1 from public.matches m join public.rounds r on r.id = m.round_id
              where m.stage is null and m.status = 'validated' and r.play_date >= v_since
                and ((m.white_id = p_participant and m.result = 'white_win' and m.black_rating_at_draw - m.white_rating_at_draw >= 200)
                  or (m.black_id = p_participant and m.result = 'black_win' and m.white_rating_at_draw - m.black_rating_at_draw >= 200))) then
    perform public.grant_achievement(p_participant, 'slayer', null, p_match);
  end if;

  -- L'Ascension : +50 depuis la note de son premier match du mois.
  select case when m.white_id = p_participant then m.white_rating_at_draw else m.black_rating_at_draw end into v_first
    from public.matches m join public.rounds r on r.id = m.round_id
   where p_participant in (m.white_id, m.black_id) and m.stage is null and m.tournament_id = v_tournament
     and r.play_date >= v_since
   order by r.play_date, m.id limit 1;
  if v_first is not null and v_now - v_first >= 50 then
    perform public.grant_achievement(p_participant, 'ascent', null, p_match);
  end if;
end $$;
revoke all on function public.award_january_badges(uuid, uuid) from public, anon, authenticated;

-- Copie d'award_badges (migration 14 de décembre), avec janvier à la fin.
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
  perform public.award_january_badges(p_participant, p_match);
end $$;
