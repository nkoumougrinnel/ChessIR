-- =====================================================================
-- Chess IR — la semaine commence le dimanche (saison de janvier 2027)
-- =====================================================================
-- À partir de janvier, on joue dimanche, mardi et jeudi. Les trois tours
-- restent espacés de deux jours : il suffit d'accepter un départ le dimanche.
--
-- * Contrainte weeks_start_date_check : lundi OU dimanche. Le lundi reste
--   permis, car les semaines de novembre et décembre commencent un lundi et
--   ne doivent jamais être modifiées.
-- * publish_week : copie de la version de 20261129000011_teams.sql, avec ce
--   seul changement dans la vérification du jour de départ.
-- * Les fonctions de Noël (start_christmas, start_survival) gardent le lundi.
--
-- Sans risque pour l'ancienne version de l'app : elle publie un lundi, ce
-- qui reste accepté.
-- =====================================================================

alter table public.weeks drop constraint if exists weeks_start_date_check;
alter table public.weeks add constraint weeks_start_date_check
  check (extract(isodow from start_date) in (1, 7));  -- 1 = lundi (avant 2027), 7 = dimanche

create or replace function public.publish_week(p_tournament uuid, p_start_date date, p_draw jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_week uuid;
  v_round uuid;
  v_number int;
  v_active uuid[];
  v_round_json jsonb;
  v_pair jsonb;
  v_seen uuid[];
  v_bye uuid;
  v_white uuid;
  v_black uuid;
  v_profile uuid;
  v_ranks jsonb;
  v_kind text := coalesce(p_draw ->> 'kind', 'swiss');
  v_pw public.participants;
  v_pb public.participants;
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status <> 'active' then raise exception 'Le championnat n''est pas en cours'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'La semaine en cours doit être clôturée avant un nouveau tirage';
  end if;
  -- Dimanche pour les nouvelles semaines ; le lundi reste accepté (anciennes saisons, ancienne version de l'app).
  if extract(isodow from p_start_date) not in (1, 7) then raise exception 'La semaine doit commencer un dimanche'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and start_date >= p_start_date) then
    raise exception 'Cette semaine a déjà été jouée';
  end if;
  if jsonb_array_length(coalesce(p_draw -> 'rounds', '[]')) <> 3 then
    raise exception 'Le tirage doit contenir exactement 3 rondes';
  end if;
  if v_kind not in ('swiss', 'teams') then raise exception 'Type de semaine inconnu'; end if;

  if v_kind = 'teams' then
    if v_t.phase <> 'teams' then raise exception 'Le tournoi n''est pas dans la phase des équipes'; end if;
    select array_agg(id) into v_active from public.participants
    where tournament_id = p_tournament and status = 'active' and team_id is not null and team_rank between 1 and 5;
  else
    select array_agg(id) into v_active from public.participants
    where tournament_id = p_tournament and status = 'active';
  end if;
  if cardinality(coalesce(v_active, '{}')) < 2 then raise exception 'Pas assez de participants actifs'; end if;

  select coalesce(max(number), 0) + 1 into v_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_number, p_start_date, auth.uid(), v_kind) returning id into v_week;

  select jsonb_object_agg(participant_id, rank) into v_ranks
  from public.standings where tournament_id = p_tournament;

  for i in 1..3 loop
    v_round_json := p_draw -> 'rounds' -> (i - 1);
    insert into public.rounds (week_id, number, play_date)
    values (v_week, i, p_start_date + (i - 1) * 2)  -- dimanche, mardi, jeudi (lundi, mercredi, vendredi avant 2027)
    returning id into v_round;

    v_seen := '{}';
    for v_pair in select * from jsonb_array_elements(coalesce(v_round_json -> 'pairings', '[]')) loop
      v_white := (v_pair ->> 'white')::uuid;
      v_black := (v_pair ->> 'black')::uuid;
      if v_white = v_black or not (v_white = any (v_active)) or not (v_black = any (v_active))
         or v_white = any (v_seen) or v_black = any (v_seen) then
        raise exception 'Tirage invalide (ronde %)', i;
      end if;
      if v_kind = 'teams' then
        select * into v_pw from public.participants where id = v_white;
        select * into v_pb from public.participants where id = v_black;
        if v_pw.team_id = v_pb.team_id or v_pw.team_rank <> v_pb.team_rank then
          raise exception 'Rencontre invalide (ronde %) : même rang, équipes différentes', i;
        end if;
      end if;
      v_seen := v_seen || v_white || v_black;
      insert into public.matches (tournament_id, round_id, white_id, black_id, white_rank_at_draw, black_rank_at_draw)
      values (p_tournament, v_round, v_white, v_black,
              (v_ranks ->> v_white::text)::int,
              (v_ranks ->> v_black::text)::int);
    end loop;

    v_bye := nullif(v_round_json ->> 'bye', '')::uuid;
    if v_bye is not null then
      if v_kind = 'teams' then raise exception 'Pas d''exempt pendant la phase des équipes'; end if;
      if not (v_bye = any (v_active)) or v_bye = any (v_seen) then raise exception 'Exempt invalide (ronde %)', i; end if;
      v_seen := v_seen || v_bye;
      insert into public.byes (round_id, participant_id, points) values (v_round, v_bye, v_t.bye_points);
    end if;

    if cardinality(v_seen) <> cardinality(v_active) then
      raise exception 'Tirage incomplet (ronde %) : chaque participant actif doit être apparié', i;
    end if;
    if v_bye is not null and cardinality(v_active) % 2 = 0 then
      raise exception 'Exempt interdit avec un nombre pair de participants';
    end if;
  end loop;

  for v_profile in select profile_id from public.participants where id = any (v_active) loop
    perform public.notify(v_profile, 'draw_published', 'Semaine ' || v_number || ' : tirage publié',
      case when v_kind = 'teams' then 'La Guerre des Équipes continue : vos trois adversaires sont connus.'
           else 'Vos trois adversaires de la semaine sont connus.' end, '/matchs');
  end loop;
  return v_week;
end $$;
