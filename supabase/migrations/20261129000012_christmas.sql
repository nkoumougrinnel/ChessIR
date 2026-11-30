-- =====================================================================
-- Chess IR — DECEMBER CROWN, phase 3 : Les Tournois de Noël (21 → 25/12)
-- =====================================================================
-- - Une semaine « christmas » de 5 jours de jeu (rondes 1 à 5, une par jour).
-- - Deux compétitions en parallèle : Tournoi des Rois (8, élimination directe en
--   aller-retour, finale sèche) et Coupe des Challengers (12, 3 tours par note,
--   puis demies et matchs de classement, finale).
-- - Chaque match porte sa compétition, son étape, sa manche et sa « confrontation »
--   (tie_key) pour relier aller, retour et partie décisive.
-- - Égalité sur une confrontation : partie décisive en BLITZ (stage = 'tiebreak'),
--   qui ne rapporte aucun point au classement et ne modifie pas la note Chess IR.
-- Les tableaux sont calculés par l'application, les matchs ajoutés jour par jour.
-- =====================================================================

alter table public.rounds drop constraint rounds_number_check;
alter table public.rounds add constraint rounds_number_check check (number between 1 and 7);

alter table public.weeks drop constraint weeks_kind_check;
alter table public.weeks add constraint weeks_kind_check check (kind in ('swiss', 'teams', 'christmas'));

alter table public.matches
  add column event   text check (event in ('kings', 'challengers')),
  add column stage   text check (stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak')),
  add column leg     smallint check (leg in (1, 2)),
  add column tie_key text check (char_length(tie_key) <= 20);

alter table public.participants
  add column christmas_event text check (christmas_event in ('kings', 'challengers')),
  add column christmas_seed  smallint check (christmas_seed between 1 and 30);

-- ---------------------------------------------------------------------
-- Parties décisives : visibles dans l'historique, mais sans points ni effet sur la note.
-- ---------------------------------------------------------------------
create or replace view public.participant_games with (security_invoker = true) as
select
  m.id                 as match_id,
  m.tournament_id,
  w.id                 as week_id,
  w.number             as week_number,
  r.number             as round_number,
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
  case when m.status = 'validated' and m.stage is distinct from 'tiebreak' then
    case when m.result = 'draw' then 'D'
         when (m.result = 'white_win') = (s.color = 'white') then 'W'
         else 'L' end
  end as outcome,
  case when m.status = 'validated' and m.stage is distinct from 'tiebreak' then
    case when m.result = 'draw' then 1
         when (m.result = 'white_win') = (s.color = 'white') then 3
         else 0 end
  end as points
from public.matches m
join public.rounds r on r.id = m.round_id
join public.weeks  w on w.id = r.week_id
cross join lateral (values
  (m.white_id, m.black_id, 'white', m.white_rank_at_draw, m.black_rank_at_draw),
  (m.black_id, m.white_id, 'black', m.black_rank_at_draw, m.white_rank_at_draw)
) as s (participant_id, opponent_id, color, own_rank_at_draw, opponent_rank_at_draw);

create or replace function public.apply_rating_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old public.rating_changes;
  v_w integer;
  v_b integer;
  v_expected numeric;
  v_score numeric;
  v_delta integer;
begin
  -- Partie décisive en blitz : aucune incidence sur la note (cadence différente).
  if new.stage = 'tiebreak' then return new; end if;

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
    v_expected := 1 / (1 + power(10, (v_b - v_w) / 400.0));
    v_score := case new.result when 'white_win' then 1 when 'draw' then 0.5 else 0 end;
    v_delta := round(32 * (v_score - v_expected));
    update public.participants set rating = greatest(100, rating + v_delta), rating_games = rating_games + 1 where id = new.white_id;
    update public.participants set rating = greatest(100, rating - v_delta), rating_games = rating_games + 1 where id = new.black_id;
    insert into public.rating_changes (match_id, white_id, black_id, white_before, black_before, white_delta, black_delta)
    values (new.id, new.white_id, new.black_id, v_w, v_b, v_delta, -v_delta);
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Lancement : qualification (Rois / Challengers, ordre = tête de série) et semaine de Noël
-- ---------------------------------------------------------------------
create or replace function public.start_christmas(p_tournament uuid, p_start_date date, p_kings jsonb, p_challengers jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_week uuid;
  v_number int;
  v_id uuid;
  v_i int := 0;
  v_all uuid[] := '{}';
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status <> 'active' then raise exception 'Le championnat n''est pas en cours'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'Clôturez d''abord la semaine en cours';
  end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'christmas') then
    raise exception 'Les Tournois de Noël ont déjà commencé';
  end if;
  if extract(isodow from p_start_date) <> 1 then raise exception 'La semaine doit commencer un lundi'; end if;
  if jsonb_array_length(coalesce(p_kings, '[]')) < 2 or jsonb_array_length(coalesce(p_challengers, '[]')) < 2 then
    raise exception 'Il faut au moins 2 joueurs par compétition';
  end if;

  update public.participants set christmas_event = null, christmas_seed = null where tournament_id = p_tournament;
  for v_id in select (value #>> '{}')::uuid from jsonb_array_elements(p_kings) loop
    v_i := v_i + 1;
    update public.participants set christmas_event = 'kings', christmas_seed = v_i
     where id = v_id and tournament_id = p_tournament and status = 'active';
    if not found or v_id = any (v_all) then raise exception 'Qualification invalide'; end if;
    v_all := v_all || v_id;
  end loop;
  v_i := 0;
  for v_id in select (value #>> '{}')::uuid from jsonb_array_elements(p_challengers) loop
    v_i := v_i + 1;
    update public.participants set christmas_event = 'challengers', christmas_seed = v_i
     where id = v_id and tournament_id = p_tournament and status = 'active';
    if not found or v_id = any (v_all) then raise exception 'Qualification invalide'; end if;
    v_all := v_all || v_id;
  end loop;

  select coalesce(max(number), 0) + 1 into v_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_number, p_start_date, auth.uid(), 'christmas') returning id into v_week;
  update public.tournaments set phase = 'christmas' where id = p_tournament;
  return v_week;
end $$;

-- ---------------------------------------------------------------------
-- Ajout de matchs à une journée de Noël (crée la ronde si besoin)
--   p_matches = [{ white, black, event, stage, leg, tie_key }, …]
-- Hors parties décisives, un joueur ne joue qu'une fois par journée.
-- ---------------------------------------------------------------------
create or replace function public.add_christmas_matches(p_week uuid, p_round smallint, p_matches jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w public.weeks;
  v_round uuid;
  v_m jsonb;
  v_white public.participants;
  v_black public.participants;
  v_event text;
  v_stage text;
  v_profile uuid;
  v_label text;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.kind <> 'christmas' or v_w.status <> 'active' then raise exception 'Semaine de Noël introuvable ou clôturée'; end if;
  if p_round not between 1 and 5 then raise exception 'Journée invalide'; end if;

  select id into v_round from public.rounds where week_id = p_week and number = p_round;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (p_week, p_round, v_w.start_date + (p_round - 1))
    returning id into v_round;
  end if;

  for v_m in select * from jsonb_array_elements(coalesce(p_matches, '[]')) loop
    select * into v_white from public.participants where id = (v_m ->> 'white')::uuid;
    select * into v_black from public.participants where id = (v_m ->> 'black')::uuid;
    v_event := v_m ->> 'event';
    v_stage := v_m ->> 'stage';
    if v_white.id is null or v_black.id is null or v_white.id = v_black.id
       or v_white.tournament_id <> v_w.tournament_id or v_black.tournament_id <> v_w.tournament_id
       or v_white.christmas_event is distinct from v_event or v_black.christmas_event is distinct from v_event then
      raise exception 'Match invalide : les deux joueurs doivent être qualifiés dans cette compétition';
    end if;
    if v_stage is distinct from 'tiebreak' and exists (
      select 1 from public.matches where round_id = v_round and stage is distinct from 'tiebreak'
         and (white_id in (v_white.id, v_black.id) or black_id in (v_white.id, v_black.id))
    ) then
      raise exception 'Un joueur ne peut jouer qu''un match par journée (journée %)', p_round;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, event, stage, leg, tie_key)
    values (v_w.tournament_id, v_round, v_white.id, v_black.id, v_event, v_stage,
            nullif(v_m ->> 'leg', '')::smallint, v_m ->> 'tie_key');

    v_label := case v_event when 'kings' then 'Tournoi des Rois' else 'Coupe des Challengers' end || ' · ' ||
               case v_stage when 'qf' then 'quart de finale' when 'sf' then 'demi-finale' when 'semi' then 'demi-finale'
                            when 'final' then 'FINALE' when 'placement' then 'match de classement'
                            when 'tiebreak' then 'partie décisive (blitz)' else 'tour ' || p_round end;
    for v_profile in select profile_id from public.participants where id in (v_white.id, v_black.id) loop
      perform public.notify(v_profile, 'draw_published', v_label, 'Votre adversaire est connu : bonne partie !', '/matchs');
    end loop;
  end loop;
end $$;

revoke all on function public.start_christmas(uuid, date, jsonb, jsonb) from public, anon;
revoke all on function public.add_christmas_matches(uuid, smallint, jsonb) from public, anon;
grant execute on function public.start_christmas(uuid, date, jsonb, jsonb) to authenticated;
grant execute on function public.add_christmas_matches(uuid, smallint, jsonb) to authenticated;
