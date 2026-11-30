-- =====================================================================
-- Chess IR — DECEMBER CROWN : trois niveaux aux Tournois de Noël
-- =====================================================================
-- Rois (notes 1-4), Princes (5-8), Challengers (9 et +), qualification au 20/12.
-- Rois et Princes : mini-championnat à 4 (stage « rr »), 3e place (« third »), finale.
-- Choc du 31 : demie Princes contre Challengers, puis finale contre le Roi.
-- =====================================================================

alter table public.participants drop constraint participants_christmas_event_check;
alter table public.participants add constraint participants_christmas_event_check
  check (christmas_event in ('kings', 'princes', 'challengers'));

alter table public.matches drop constraint matches_event_check;
alter table public.matches add constraint matches_event_check check (event in ('kings', 'princes', 'challengers', 'clash'));
alter table public.matches drop constraint matches_stage_check;
alter table public.matches add constraint matches_stage_check
  check (stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge', 'revenge', 'clash', 'rr', 'third'));

-- ---------------------------------------------------------------------
-- Lancement : trois listes ordonnées (tête de série = ordre)
-- ---------------------------------------------------------------------
drop function public.start_christmas(uuid, date, jsonb, jsonb);

create function public.start_christmas(p_tournament uuid, p_start_date date, p_kings jsonb, p_princes jsonb, p_challengers jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_week uuid;
  v_number int;
  v_id uuid;
  v_i int;
  v_all uuid[] := '{}';
  v_list record;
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
  if jsonb_array_length(coalesce(p_kings, '[]')) < 2 or jsonb_array_length(coalesce(p_princes, '[]')) < 2
     or jsonb_array_length(coalesce(p_challengers, '[]')) < 2 then
    raise exception 'Il faut au moins 2 joueurs par compétition';
  end if;

  update public.participants set christmas_event = null, christmas_seed = null where tournament_id = p_tournament;
  for v_list in select * from (values ('kings', p_kings), ('princes', p_princes), ('challengers', p_challengers)) as l(event, ids) loop
    v_i := 0;
    for v_id in select (value #>> '{}')::uuid from jsonb_array_elements(v_list.ids) loop
      v_i := v_i + 1;
      update public.participants set christmas_event = v_list.event, christmas_seed = v_i
       where id = v_id and tournament_id = p_tournament and status = 'active';
      if not found or v_id = any (v_all) then raise exception 'Qualification invalide'; end if;
      v_all := v_all || v_id;
    end loop;
  end loop;

  select coalesce(max(number), 0) + 1 into v_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_number, p_start_date, auth.uid(), 'christmas') returning id into v_week;
  update public.tournaments set phase = 'christmas' where id = p_tournament;
  return v_week;
end $$;

revoke all on function public.start_christmas(uuid, date, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.start_christmas(uuid, date, jsonb, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Ajout de matchs : Princes et nouvelles étapes (libellés des notifications)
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
  v_crown boolean;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.kind <> 'christmas' or v_w.status <> 'active' then raise exception 'Semaine de Noël introuvable ou clôturée'; end if;
  if p_round not between 1 and 11 then raise exception 'Journée invalide'; end if;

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
       or v_white.tournament_id <> v_w.tournament_id or v_black.tournament_id <> v_w.tournament_id then
      raise exception 'Match invalide';
    end if;
    if v_event = 'clash' then
      if v_white.christmas_event is null or v_black.christmas_event is null or v_white.christmas_event = v_black.christmas_event then
        raise exception 'Le Choc des Couronnes oppose des joueurs de compétitions différentes';
      end if;
    elsif v_white.christmas_event is distinct from v_event or v_black.christmas_event is distinct from v_event then
      raise exception 'Match invalide : les deux joueurs doivent être qualifiés dans cette compétition';
    end if;
    if v_stage not in ('tiebreak', 'challenge', 'revenge', 'clash') and exists (
      select 1 from public.matches where round_id = v_round and stage not in ('tiebreak', 'challenge', 'revenge', 'clash')
         and (white_id in (v_white.id, v_black.id) or black_id in (v_white.id, v_black.id))
    ) then
      raise exception 'Un joueur ne peut jouer qu''un match par journée (journée %)', p_round;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, event, stage, leg, tie_key)
    values (v_w.tournament_id, v_round, v_white.id, v_black.id, v_event, v_stage,
            nullif(v_m ->> 'leg', '')::smallint, v_m ->> 'tie_key');

    v_crown := v_stage in ('ticket', 'challenge', 'revenge');
    v_label := 'Choc des Couronnes';
    if v_event = 'kings' then
      v_label := 'Tournoi des Rois';
      if v_crown then v_label := 'Couronne des Rois'; end if;
    elsif v_event = 'princes' then
      v_label := 'Tournoi des Princes';
      if v_crown then v_label := 'Couronne des Princes'; end if;
    elsif v_event = 'challengers' then
      v_label := 'Coupe des Challengers';
      if v_crown then v_label := 'Couronne des Challengers'; end if;
    end if;
    v_label := v_label || ' · ' ||
      case v_stage when 'qf' then 'quart de finale' when 'sf' then 'demi-finale' when 'semi' then 'demi-finale'
                   when 'final' then 'FINALE' when 'placement' then 'match de classement' when 'third' then 'match pour la 3e place'
                   when 'rr' then 'mini-championnat' when 'tiebreak' then 'partie décisive (blitz)' when 'ticket' then 'manche à tickets'
                   when 'challenge' then 'défi pour la couronne' when 'revenge' then 'revanche du champion'
                   when 'clash' then 'le grand match du 31' else 'tour ' || p_round end;
    for v_profile in select profile_id from public.participants where id in (v_white.id, v_black.id) loop
      perform public.notify(v_profile, 'draw_published', v_label, 'Votre adversaire est connu : bonne partie !', '/matchs');
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Titre du Tournoi des Princes
-- ---------------------------------------------------------------------
update public.achievements set sort_order = 7 where code = 'challengers_champion';
update public.achievements set sort_order = 8 where code = 'team_champions';
update public.achievements set sort_order = 9 where code = 'clash_winner';
insert into public.achievements (code, kind, name, description, icon, sort_order, edition) values
  ('princes_champion', 'distinction', 'Champion des Princes', 'Vainqueur du Tournoi des Princes (25 décembre).', 'crown', 6, 'dec2026')
on conflict (code) do nothing;
update public.achievements set description = 'Vainqueur du Tournoi des Rois (25 décembre).' where code = 'king_of_chessir';
update public.achievements set description = 'Éliminer un adversaire mieux classé en phase finale des Tournois de Noël.' where code = 'xmas_outsider';
