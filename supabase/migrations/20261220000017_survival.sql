-- =====================================================================
-- Chess IR — DECEMBER CROWN : semaine de Noël « la Survie »
-- =====================================================================
-- Remplace les Tournois de Noël à trois niveaux (les Princes ne sont plus
-- utilisés ; « princes » reste accepté par les contraintes pour l'historique).
--
-- * Survie (21 → 23/12) : 6 tours (rondes 1 à 6, 2 par jour), 3 cœurs par joueur.
--   Défaite −1 cœur ; victoire contre un joueur noté au moins 300 points de plus
--   (notes figées au tirage) = exploit, +1 cœur (plafond 3) ; 0 cœur = éliminé.
--   Les cœurs ne sont PAS stockés : ils sont recalculés à partir des matchs
--   validés, donc une correction de l'admin se répercute toute seule.
-- * Répartition (mercredi soir) : 8 Rois, les autres Challengers (christmas_event).
-- * Élimination directe (24-25/12) : rondes 7 à 10 ; Course aux Couronnes : 11 à 16.
-- * Chaque ronde a désormais une date explicite (plusieurs rondes par jour).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Contraintes
-- ---------------------------------------------------------------------
alter table public.rounds drop constraint rounds_number_check;
alter table public.rounds add constraint rounds_number_check check (number between 1 and 20);

alter table public.matches drop constraint matches_event_check;
alter table public.matches add constraint matches_event_check
  check (event in ('kings', 'princes', 'challengers', 'clash', 'survival'));
alter table public.matches drop constraint matches_stage_check;
alter table public.matches add constraint matches_stage_check
  check (stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge',
                   'revenge', 'clash', 'rr', 'third', 'survival', 'barrage'));

-- ---------------------------------------------------------------------
-- Notes figées au moment du tirage (verdict « exploit » stable)
-- ---------------------------------------------------------------------
alter table public.matches add column white_rating_at_draw integer, add column black_rating_at_draw integer;

create or replace function public.freeze_draw_ratings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.white_rating_at_draw is null then
    select rating into new.white_rating_at_draw from public.participants where id = new.white_id;
  end if;
  if new.black_rating_at_draw is null then
    select rating into new.black_rating_at_draw from public.participants where id = new.black_id;
  end if;
  return new;
end $$;

create trigger matches_freeze_draw_ratings before insert on public.matches
  for each row execute function public.freeze_draw_ratings();

-- ---------------------------------------------------------------------
-- Calcul de la Survie (cœurs, élimination, victoires, note gagnée)
-- ---------------------------------------------------------------------
create or replace function public.survival_table(p_tournament uuid)
returns table (
  participant_id uuid,
  hearts smallint,
  eliminated_round smallint,
  played smallint,
  wins smallint,
  draws smallint,
  losses smallint,
  exploits smallint,
  rating_gain integer
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_p record;
  v_m record;
  v_h int;
  v_elim int;
  v_n int; v_w int; v_d int; v_l int; v_x int; v_gain int;
  v_win boolean;
  v_my int; v_their int;
begin
  for v_p in
    select p.id from public.participants p where p.tournament_id = p_tournament and p.status = 'active'
  loop
    v_h := 3; v_elim := null; v_n := 0; v_w := 0; v_d := 0; v_l := 0; v_x := 0; v_gain := 0;
    for v_m in
      select m.*, r.number as round_number,
             coalesce(case when rc.white_id = v_p.id then rc.white_delta else rc.black_delta end, 0) as delta
        from public.matches m
        join public.rounds r on r.id = m.round_id
        left join public.rating_changes rc on rc.match_id = m.id
       where m.tournament_id = p_tournament and m.stage = 'survival' and m.status = 'validated'
         and v_p.id in (m.white_id, m.black_id)
       order by r.number
    loop
      exit when v_h = 0;
      v_n := v_n + 1;
      v_gain := v_gain + v_m.delta;
      if v_m.result = 'draw' then
        v_d := v_d + 1;
      else
        v_win := (v_m.result = 'white_win') = (v_m.white_id = v_p.id);
        if v_win then
          v_w := v_w + 1;
          v_my := case when v_m.white_id = v_p.id then v_m.white_rating_at_draw else v_m.black_rating_at_draw end;
          v_their := case when v_m.white_id = v_p.id then v_m.black_rating_at_draw else v_m.white_rating_at_draw end;
          if v_my is not null and v_their is not null and v_their - v_my >= 300 then
            v_x := v_x + 1;
            v_h := least(3, v_h + 1);
          end if;
        else
          v_l := v_l + 1;
          v_h := v_h - 1;
          if v_h = 0 then v_elim := v_m.round_number; end if;
        end if;
      end if;
    end loop;
    participant_id := v_p.id; hearts := v_h; eliminated_round := v_elim; played := v_n;
    wins := v_w; draws := v_d; losses := v_l; exploits := v_x; rating_gain := v_gain;
    return next;
  end loop;
end $$;

grant execute on function public.survival_table(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Lancement de la Survie : semaine de Noël, sans groupes
-- ---------------------------------------------------------------------
create or replace function public.start_survival(p_tournament uuid, p_start_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_week uuid;
  v_number int;
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status <> 'active' then raise exception 'Le championnat n''est pas en cours'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'Clôturez d''abord la semaine en cours';
  end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'christmas') then
    raise exception 'La semaine de Noël a déjà commencé';
  end if;
  if extract(isodow from p_start_date) <> 1 then raise exception 'La semaine doit commencer un lundi'; end if;
  update public.participants set christmas_event = null, christmas_seed = null where tournament_id = p_tournament;
  select coalesce(max(number), 0) + 1 into v_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_number, p_start_date, auth.uid(), 'christmas') returning id into v_week;
  update public.tournaments set phase = 'christmas' where id = p_tournament;
  return v_week;
end $$;

-- ---------------------------------------------------------------------
-- Ajout de matchs à une ronde datée (+ exempt éventuel)
-- ---------------------------------------------------------------------
create or replace function public.add_christmas_round(p_week uuid, p_round smallint, p_play_date date, p_matches jsonb, p_bye uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w public.weeks;
  v_t public.tournaments;
  v_round uuid;
  v_m jsonb;
  v_white public.participants;
  v_black public.participants;
  v_event text;
  v_stage text;
  v_profile uuid;
  v_label text;
  v_alive uuid[];
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.kind <> 'christmas' or v_w.status <> 'active' then raise exception 'Semaine de Noël introuvable ou clôturée'; end if;
  select * into v_t from public.tournaments where id = v_w.tournament_id;
  if p_round not between 1 and 20 then raise exception 'Ronde invalide'; end if;
  if p_play_date < v_w.start_date or p_play_date > v_w.start_date + 10 then raise exception 'Date hors de la semaine de Noël'; end if;

  select id into v_round from public.rounds where week_id = p_week and number = p_round;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (p_week, p_round, p_play_date) returning id into v_round;
  end if;

  select coalesce(array_agg(s.participant_id), '{}') into v_alive
    from public.survival_table(v_w.tournament_id) s where s.hearts > 0;

  for v_m in select * from jsonb_array_elements(coalesce(p_matches, '[]')) loop
    select * into v_white from public.participants where id = (v_m ->> 'white')::uuid;
    select * into v_black from public.participants where id = (v_m ->> 'black')::uuid;
    v_event := v_m ->> 'event';
    v_stage := v_m ->> 'stage';
    if v_white.id is null or v_black.id is null or v_white.id = v_black.id
       or v_white.tournament_id <> v_w.tournament_id or v_black.tournament_id <> v_w.tournament_id
       or v_white.status <> 'active' or v_black.status <> 'active' then
      raise exception 'Match invalide';
    end if;
    if v_event = 'survival' then
      if v_stage <> 'survival' then raise exception 'Match de Survie invalide'; end if;
      if not (v_white.id = any (v_alive)) or not (v_black.id = any (v_alive)) then
        raise exception 'Un joueur éliminé ne joue plus de match de Survie';
      end if;
    elsif v_event = 'clash' then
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
      raise exception 'Un joueur ne peut jouer qu''un match par ronde (ronde %)', p_round;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, event, stage, leg, tie_key)
    values (v_w.tournament_id, v_round, v_white.id, v_black.id, v_event, v_stage,
            nullif(v_m ->> 'leg', '')::smallint, v_m ->> 'tie_key');

    v_label := case v_event
      when 'survival' then 'La Survie · tour ' || p_round
      when 'kings' then case when v_stage in ('ticket', 'challenge', 'revenge') then 'Couronne des Rois' else 'Tournoi des Rois' end
      when 'challengers' then case when v_stage in ('ticket', 'challenge', 'revenge') then 'Couronne des Challengers' else 'Coupe des Challengers' end
      else 'Choc des Couronnes' end;
    if v_event <> 'survival' then
      v_label := v_label || ' · ' ||
        case v_stage when 'qf' then 'quart de finale' when 'sf' then 'demi-finale' when 'final' then 'FINALE'
                     when 'third' then 'match pour la 3e place' when 'barrage' then 'barrage'
                     when 'tiebreak' then 'partie de départage' when 'ticket' then 'manche à tickets'
                     when 'challenge' then 'défi pour la couronne' when 'revenge' then 'revanche du champion'
                     when 'clash' then 'le grand match du 31' else 'match' end;
    end if;
    for v_profile in select profile_id from public.participants where id in (v_white.id, v_black.id) loop
      perform public.notify(v_profile, 'draw_published', v_label, 'Votre adversaire est connu : bonne partie !', '/matchs');
    end loop;
  end loop;

  -- Exempt de la Survie : aucun cœur perdu, aucune victoire ; points d'exempt du championnat.
  if p_bye is not null then
    if not (p_bye = any (v_alive)) then raise exception 'L''exempt doit être un joueur encore en vie'; end if;
    if exists (select 1 from public.matches where round_id = v_round and p_bye in (white_id, black_id)) then
      raise exception 'L''exempt ne peut pas jouer cette ronde';
    end if;
    insert into public.byes (round_id, participant_id, points) values (v_round, p_bye, v_t.bye_points);
    select profile_id into v_profile from public.participants where id = p_bye;
    perform public.notify(v_profile, 'draw_published', 'La Survie · tour ' || p_round, 'Tu es exempt ce tour : aucun cœur perdu.', '/matchs');
  end if;
end $$;

revoke all on function public.start_survival(uuid, date) from public, anon;
grant execute on function public.start_survival(uuid, date) to authenticated;
revoke all on function public.add_christmas_round(uuid, smallint, date, jsonb, uuid) from public, anon;
grant execute on function public.add_christmas_round(uuid, smallint, date, jsonb, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Répartition du mercredi soir : 8 Rois, les autres Challengers (ordre = têtes de série)
-- ---------------------------------------------------------------------
create or replace function public.assign_christmas_groups(p_tournament uuid, p_kings jsonb, p_challengers jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_i int;
  v_all uuid[] := '{}';
  v_list record;
begin
  perform public.assert_admin();
  if not exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'christmas' and status = 'active') then
    raise exception 'La semaine de Noël n''est pas en cours';
  end if;
  if jsonb_array_length(coalesce(p_kings, '[]')) <> 8 then raise exception 'Il faut exactement 8 Rois'; end if;
  update public.participants set christmas_event = null, christmas_seed = null where tournament_id = p_tournament;
  for v_list in select * from (values ('kings', p_kings), ('challengers', p_challengers)) as l(event, ids) loop
    v_i := 0;
    for v_id in select (value #>> '{}')::uuid from jsonb_array_elements(v_list.ids) loop
      v_i := v_i + 1;
      update public.participants set christmas_event = v_list.event, christmas_seed = v_i
       where id = v_id and tournament_id = p_tournament and status = 'active';
      if not found or v_id = any (v_all) then raise exception 'Répartition invalide'; end if;
      v_all := v_all || v_id;
    end loop;
  end loop;
end $$;

revoke all on function public.assign_christmas_groups(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.assign_christmas_groups(uuid, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Notification « Cœur récupéré » quand un exploit de Survie est validé
-- ---------------------------------------------------------------------
create or replace function public.notify_survival_exploit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_winner uuid;
  v_my int;
  v_their int;
  v_before int := 3;
  v_r record;
  v_round int;
  v_profile uuid;
begin
  if new.stage <> 'survival' or new.status <> 'validated' or new.result is null or new.result = 'draw' then return new; end if;
  if old.status = 'validated' and old.result is not distinct from new.result then return new; end if;
  v_winner := case when new.result = 'white_win' then new.white_id else new.black_id end;
  v_my := case when v_winner = new.white_id then new.white_rating_at_draw else new.black_rating_at_draw end;
  v_their := case when v_winner = new.white_id then new.black_rating_at_draw else new.white_rating_at_draw end;
  if v_my is null or v_their is null or v_their - v_my < 300 then return new; end if;
  -- Cœurs avant ce match (pour ne rien annoncer si le joueur était déjà à 3).
  select number into v_round from public.rounds where id = new.round_id;
  for v_r in
    select m.result, m.white_id, m.white_rating_at_draw, m.black_rating_at_draw
      from public.matches m join public.rounds r on r.id = m.round_id
     where m.tournament_id = new.tournament_id and m.stage = 'survival' and m.status = 'validated'
       and v_winner in (m.white_id, m.black_id) and r.number < v_round
     order by r.number
  loop
    if v_r.result = 'draw' then continue; end if;
    if (v_r.result = 'white_win') = (v_r.white_id = v_winner) then
      if (case when v_r.white_id = v_winner then v_r.black_rating_at_draw - v_r.white_rating_at_draw
               else v_r.white_rating_at_draw - v_r.black_rating_at_draw end) >= 300 then
        v_before := least(3, v_before + 1);
      end if;
    else
      v_before := v_before - 1;
    end if;
  end loop;
  if v_before < 3 and v_before > 0 then
    select profile_id into v_profile from public.participants where id = v_winner;
    perform public.notify(v_profile, 'achievement', '❤️‍🩹 Cœur récupéré !', 'Exploit en Survie : tu reprends un cœur.', '/classement');
  end if;
  return new;
end $$;

create trigger matches_survival_exploit after update on public.matches
  for each row execute function public.notify_survival_exploit();
