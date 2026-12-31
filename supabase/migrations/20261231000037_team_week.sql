-- =====================================================================
-- Chess IR — janvier, lot 4 : la semaine des équipes (17 au 23 janvier)
-- =====================================================================
-- - 6 équipes, une par Ombre haute (n) avec l'Ombre basse n + 6, puis les
--   Éveillés. L'app calcule la composition ; publish_team_week la vérifie,
--   l'enregistre et crée les 5 soirs d'un seul geste (pas de pg_cron).
-- - Chaque échiquier : deux parties (leg 1 et 2, couleurs inversées), reliées
--   par tie_key. Au général, elles comptent comme UN match : 3 points à qui
--   domine (plus de 1 sur 2). À 1 – 1, une 3e partie (leg 3, Blancs au moins
--   bien noté) décide : 3 points au gagnant, 1 chacun si elle est nulle.
--   Pour l'équipe, chaque partie gagnée vaut 1 point, la 3e aussi.
-- - Échiquier vide : le joueur seul reçoit 3 points (une exemption).
--   Plusieurs exemptions par soir deviennent donc possibles.
-- - Aucun duel pour un masque pendant la semaine des équipes.
-- On ajoute ou on élargit seulement : rien ne casse l'app en ligne.
-- =====================================================================

-- Une équipe peut dépasser 6 joueurs quand la saison grandit.
alter table public.participants drop constraint if exists participants_team_rank_check;
alter table public.participants add constraint participants_team_rank_check check (team_rank >= 1);

alter table public.matches drop constraint matches_leg_check;
alter table public.matches add constraint matches_leg_check check (leg in (1, 2, 3));

alter table public.matches drop constraint matches_stage_check;
alter table public.matches add constraint matches_stage_check
  check (stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge',
                   'revenge', 'clash', 'rr', 'third', 'survival', 'barrage', 'duel', 'team'));

-- Plusieurs échiquiers vides le même soir : une exemption par joueur, plus une seule par soir.
alter table public.byes drop constraint byes_round_id_key;
alter table public.byes add constraint byes_round_participant_key unique (round_id, participant_id);

-- Les noms des équipes : le masque de leur Ombre haute (places 1 à 6).
create or replace function public.team_name(p_number int)
returns text language sql immutable set search_path = '' as $$
  select (array['Lune', 'Néant', 'Foudre', 'Flamme', 'Glace', 'Sang'])[p_number]
$$;

-- ---------------------------------------------------------------------
-- Le classement : un échiquier d'équipes compte une fois. Sur la 2de partie
-- s'il est décidé en deux parties, sur la 3e s'il a fallu la jouer.
-- Colonnes inchangées.
-- ---------------------------------------------------------------------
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
            WHEN m.stage = 'team' THEN
            CASE
                WHEN m.leg = 2 AND tie.done = 2 AND tie.score <> 1 THEN
                CASE WHEN tie.score > 1 THEN 'W' ELSE 'L' END
                WHEN m.leg = 3 AND tie.done = 2 AND tie.score = 1 AND tie.decider IS NOT NULL THEN
                CASE WHEN tie.decider = 1 THEN 'W' WHEN tie.decider = 0.5 THEN 'D' ELSE 'L' END
                ELSE NULL::text
            END
            WHEN m.status = 'validated'::text AND (m.stage IS NULL OR m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text])) THEN
            CASE
                WHEN m.result = 'draw'::text THEN 'D'::text
                WHEN (m.result = 'white_win'::text) = (s.color = 'white'::text) THEN 'W'::text
                ELSE 'L'::text
            END
            ELSE NULL::text
        END AS outcome,
        CASE
            WHEN m.stage = 'team' THEN
            CASE
                WHEN m.leg = 2 AND tie.done = 2 AND tie.score <> 1 THEN
                CASE WHEN tie.score > 1 THEN 3 ELSE 0 END
                WHEN m.leg = 3 AND tie.done = 2 AND tie.score = 1 AND tie.decider IS NOT NULL THEN
                CASE WHEN tie.decider = 1 THEN 3 WHEN tie.decider = 0.5 THEN 1 ELSE 0 END
                ELSE NULL::integer
            END
            WHEN m.status = 'validated'::text AND (m.stage IS NULL OR m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text])) THEN
            CASE
                WHEN m.result = 'draw'::text THEN 1
                WHEN (m.result = 'white_win'::text) = (s.color = 'white'::text) THEN 3
                ELSE 0
            END
            ELSE NULL::integer
        END AS points,
    m.stage
   FROM matches m
     JOIN rounds r ON r.id = m.round_id
     JOIN weeks w ON w.id = r.week_id
     CROSS JOIN LATERAL ( VALUES (m.white_id,m.black_id,'white'::text,m.white_rank_at_draw,m.black_rank_at_draw), (m.black_id,m.white_id,'black'::text,m.black_rank_at_draw,m.white_rank_at_draw)) s(participant_id, opponent_id, color, own_rank_at_draw, opponent_rank_at_draw)
     -- Les parties de l'échiquier : combien des deux premières sont validées, le score du joueur
     -- sur ces deux-là, et son score à la 3e (null tant qu'elle n'est pas validée).
     LEFT JOIN LATERAL (
       SELECT count(*) FILTER (WHERE o.leg IN (1, 2) AND o.status = 'validated') AS done,
              sum(CASE WHEN o.result = 'draw' THEN 0.5
                       WHEN (o.result = 'white_win') = (o.white_id = s.participant_id) THEN 1
                       ELSE 0 END) FILTER (WHERE o.leg IN (1, 2) AND o.status = 'validated') AS score,
              sum(CASE WHEN o.result = 'draw' THEN 0.5
                       WHEN (o.result = 'white_win') = (o.white_id = s.participant_id) THEN 1
                       ELSE 0 END) FILTER (WHERE o.leg = 3 AND o.status = 'validated') AS decider
       FROM matches o
       WHERE m.stage = 'team' AND o.stage = 'team' AND o.round_id = m.round_id AND o.tie_key = m.tie_key
     ) tie ON true;

-- ---------------------------------------------------------------------
-- Publier la semaine des équipes : composition vérifiée, 5 soirs créés.
--   p_teams = [{ "number": 1, "members": [<participant>, …] }, …]
--   members : du 1er au dernier échiquier (notes décroissantes).
-- ---------------------------------------------------------------------
create or replace function public.publish_team_week(p_tournament uuid, p_start_date date, p_teams jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c_offsets constant int[] := array[0, 2, 3, 5, 6];
  -- Rencontres de chaque soir : paires (équipe à domicile, équipe à l'extérieur).
  c_schedule constant int[] := array[1,6, 2,5, 3,4,  1,5, 4,6, 2,3,  1,4, 3,5, 2,6,  1,3, 2,4, 5,6,  1,2, 3,6, 4,5];
  c_team_count constant int := 6;
  c_bye_points constant int := 3;
  v_t public.tournaments;
  v_active uuid[];
  v_seen uuid[] := '{}';
  v_team jsonb;
  v_number int;
  v_list uuid[];
  v_sizes int[] := '{}';
  v_prev int;
  v_rating int;
  v_place int;
  v_pid uuid;
  v_team_id uuid;
  v_week uuid;
  v_week_number int;
  v_round uuid;
  v_ranks jsonb;
  v_home int;
  v_away int;
  v_ph uuid;
  v_pa uuid;
  v_white uuid;
  v_black uuid;
  v_key text;
  v_profile uuid;
  v_name text;
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status <> 'active' then raise exception 'Le championnat n''est pas en cours'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'La semaine en cours doit être clôturée avant la semaine des équipes';
  end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'teams') then
    raise exception 'La semaine des équipes est déjà publiée';
  end if;
  if extract(isodow from p_start_date) <> 7 then raise exception 'La semaine doit commencer un dimanche'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and start_date >= p_start_date) then
    raise exception 'Cette semaine a déjà été jouée';
  end if;
  if jsonb_array_length(coalesce(p_teams, '[]')) <> c_team_count then raise exception 'Il faut exactement 6 équipes'; end if;

  -- Les joueurs de la semaine : actifs, sans le Roi.
  select array_agg(p.id) into v_active
  from public.participants p
  where p.tournament_id = p_tournament and p.status = 'active'
    and not exists (select 1 from public.shadows s where s.tournament_id = p_tournament and s.place = 0 and s.profile_id = p.profile_id);

  -- Vérifier chaque équipe : numéro, joueurs uniques et actifs, échiquiers par note décroissante.
  for v_team in select * from jsonb_array_elements(p_teams) loop
    v_number := (v_team ->> 'number')::int;
    if v_number is null or v_number not between 1 and c_team_count then raise exception 'Numéro d''équipe invalide'; end if;
    select coalesce(array_agg(x::uuid order by ord), '{}') into v_list
    from jsonb_array_elements_text(coalesce(v_team -> 'members', '[]')) with ordinality as e(x, ord);
    v_prev := null;
    foreach v_pid in array v_list loop
      if not (v_pid = any (coalesce(v_active, '{}'))) or v_pid = any (v_seen) then raise exception 'Composition d''équipe invalide'; end if;
      v_seen := v_seen || v_pid;
      select rating into v_rating from public.participants where id = v_pid;
      if v_prev is not null and v_rating > v_prev then raise exception 'Les échiquiers vont de la meilleure note à la moins bonne'; end if;
      v_prev := v_rating;
    end loop;
    v_sizes := v_sizes || cardinality(v_list);
  end loop;
  if (select count(distinct (e ->> 'number')) from jsonb_array_elements(p_teams) e) <> c_team_count then
    raise exception 'Chaque équipe doit apparaître une fois';
  end if;
  if cardinality(v_seen) <> cardinality(coalesce(v_active, '{}')) then raise exception 'Chaque joueur actif doit être dans une équipe'; end if;
  if (select max(x) - min(x) from unnest(v_sizes) x) > 1 then raise exception 'Les équipes ne peuvent différer que d''un joueur'; end if;

  -- Les Ombres : la n et la n + 6 dans l'équipe n.
  for v_place in 1..12 loop
    select p.id into v_pid
    from public.shadows s join public.participants p on p.tournament_id = s.tournament_id and p.profile_id = s.profile_id
    where s.tournament_id = p_tournament and s.place = v_place and p.id = any (v_active);
    if found and not exists (
      select 1 from jsonb_array_elements(p_teams) e
      where (e ->> 'number')::int = (v_place - 1) % c_team_count + 1 and e -> 'members' ? v_pid::text
    ) then
      raise exception 'L''Ombre % doit jouer dans l''équipe %', v_place, (v_place - 1) % c_team_count + 1;
    end if;
  end loop;

  -- Enregistrer les équipes (celles d'un ancien mois sont remplacées).
  update public.participants set team_id = null, team_rank = null where tournament_id = p_tournament;
  delete from public.teams where tournament_id = p_tournament;
  for v_team in select * from jsonb_array_elements(p_teams) loop
    v_number := (v_team ->> 'number')::int;
    insert into public.teams (tournament_id, number, name) values (p_tournament, v_number, public.team_name(v_number))
    returning id into v_team_id;
    update public.participants p set team_id = v_team_id, team_rank = e.ord
    from jsonb_array_elements_text(v_team -> 'members') with ordinality as e(x, ord)
    where p.id = e.x::uuid;
  end loop;

  -- La semaine et ses 5 soirs.
  select coalesce(max(number), 0) + 1 into v_week_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_week_number, p_start_date, auth.uid(), 'teams') returning id into v_week;
  select jsonb_object_agg(participant_id, rank) into v_ranks from public.standings where tournament_id = p_tournament;

  for i in 1..5 loop
    insert into public.rounds (week_id, number, play_date) values (v_week, i, p_start_date + c_offsets[i]) returning id into v_round;
    for j in 0..2 loop
      v_home := c_schedule[(i - 1) * 6 + j * 2 + 1];
      v_away := c_schedule[(i - 1) * 6 + j * 2 + 2];
      for b in 1..greatest(
        (select count(*) from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament and t.number = v_home),
        (select count(*) from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament and t.number = v_away)
      ) loop
        select p.id into v_ph from public.participants p join public.teams t on t.id = p.team_id
          where t.tournament_id = p_tournament and t.number = v_home and p.team_rank = b;
        if not found then v_ph := null; end if;
        select p.id into v_pa from public.participants p join public.teams t on t.id = p.team_id
          where t.tournament_id = p_tournament and t.number = v_away and p.team_rank = b;
        if not found then v_pa := null; end if;

        if v_ph is null or v_pa is null then
          -- Échiquier vide : le joueur présent reçoit ses 3 points.
          insert into public.byes (round_id, participant_id, points) values (v_round, coalesce(v_ph, v_pa), c_bye_points);
          continue;
        end if;
        v_key := format('n%s-%sv%s-b%s', i, v_home, v_away, b);
        -- Échiquiers impairs : l'équipe à domicile commence avec les Blancs. La 2de partie inverse.
        if b % 2 = 1 then v_white := v_ph; v_black := v_pa; else v_white := v_pa; v_black := v_ph; end if;
        insert into public.matches (tournament_id, round_id, white_id, black_id, white_rank_at_draw, black_rank_at_draw, stage, leg, tie_key)
        values (p_tournament, v_round, v_white, v_black, (v_ranks ->> v_white::text)::int, (v_ranks ->> v_black::text)::int, 'team', 1, v_key),
               (p_tournament, v_round, v_black, v_white, (v_ranks ->> v_black::text)::int, (v_ranks ->> v_white::text)::int, 'team', 2, v_key);
      end loop;
    end loop;
  end loop;

  for v_profile, v_name in
    select p.profile_id, t.name from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament
  loop
    perform public.notify(v_profile, 'draw_published', 'Tu joues pour ' || v_name,
      'La semaine des équipes commence dimanche à 22 h : deux parties de blitz par soir.', '/');
  end loop;
  return v_week;
end $$;

revoke execute on function public.publish_team_week(uuid, date, jsonb) from public, anon;
grant execute on function public.publish_team_week(uuid, date, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Pas de duel pour un masque pendant la semaine des équipes.
-- ---------------------------------------------------------------------
create or replace function public.no_ticket_in_team_week()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.weeks w
    where w.tournament_id = new.tournament_id and w.kind = 'teams'
      and new.play_date between w.start_date and w.start_date + 6
  ) then
    raise exception 'Pas de duel pour un masque pendant la semaine des équipes';
  end if;
  return new;
end $$;

create trigger tickets_not_in_team_week before insert on public.tickets
  for each row execute function public.no_ticket_in_team_week();

-- ---------------------------------------------------------------------
-- La 3e partie : créée dès que les deux premières sont validées à 1 – 1,
-- retirée (si elle n'est pas jouée) quand une correction défait le 1 – 1.
-- Les Blancs au moins bien noté ; à note égale, au joueur qui avait les
-- Noirs à la 1re partie.
-- ---------------------------------------------------------------------
create or replace function public.team_decider()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_first public.matches;
  v_done int;
  v_score numeric;
  v_white uuid;
  v_black uuid;
  v_profile uuid;
begin
  select * into v_first from public.matches
  where round_id = new.round_id and tie_key = new.tie_key and leg = 1;
  if not found then return null; end if;
  -- Score du joueur qui avait les Blancs à la 1re partie, sur les deux premières.
  select count(*) filter (where status = 'validated'),
         sum(case when result = 'draw' then 0.5 when (result = 'white_win') = (white_id = v_first.white_id) then 1 else 0 end)
           filter (where status = 'validated')
    into v_done, v_score
  from public.matches where round_id = new.round_id and tie_key = new.tie_key and leg in (1, 2);

  if v_done = 2 and v_score = 1 then
    if exists (select 1 from public.matches where round_id = new.round_id and tie_key = new.tie_key and leg = 3) then return null; end if;
    if (select coalesce(rating, 0) from public.participants where id = v_first.white_id)
       < (select coalesce(rating, 0) from public.participants where id = v_first.black_id) then
      v_white := v_first.white_id; v_black := v_first.black_id;
    else
      v_white := v_first.black_id; v_black := v_first.white_id;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, white_rank_at_draw, black_rank_at_draw, stage, leg, tie_key)
    values (v_first.tournament_id, v_first.round_id, v_white, v_black,
            (select rank from public.standings where participant_id = v_white),
            (select rank from public.standings where participant_id = v_black),
            'team', 3, v_first.tie_key);
    for v_profile in select profile_id from public.participants where id in (v_white, v_black) loop
      perform public.notify(v_profile, 'challenge', '1 – 1 : la 3e partie décide',
        'Une dernière partie de blitz, tout de suite. Le moins bien noté a les Blancs.', '/');
    end loop;
  else
    delete from public.matches
    where round_id = new.round_id and tie_key = new.tie_key and leg = 3 and status = 'scheduled';
  end if;
  return null;
end $$;

create trigger matches_team_decider after update of status, result on public.matches
  for each row when (new.stage = 'team' and new.leg in (1, 2))
  execute function public.team_decider();
