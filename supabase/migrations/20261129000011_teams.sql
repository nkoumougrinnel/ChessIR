-- =====================================================================
-- Chess IR — DECEMBER CROWN, phase 2 : La Guerre des Équipes
-- =====================================================================
-- - Phase du tournoi (qualifications → équipes → tournois de Noël → couronnes).
-- - Équipes (4 de 5), rang de chaque joueur dans son équipe (1 = capitaine,
--   6 = remplaçant), statut « cotisation payée ».
-- - Semaines « équipes » : chaque joueur affronte le joueur de même rang des
--   autres équipes ; la publication le vérifie côté serveur.
-- La formation des équipes (chapeaux) est calculée par l'application, puis
-- validée ici, comme le tirage hebdomadaire.
-- =====================================================================

alter table public.tournaments
  add column phase text not null default 'qualifications'
    check (phase in ('qualifications', 'teams', 'christmas', 'crowns'));

create table public.teams (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  number        smallint not null check (number between 1 and 8),
  name          text not null check (char_length(trim(name)) between 2 and 30),
  created_at    timestamptz not null default now(),
  unique (tournament_id, number)
);
create unique index teams_name_idx on public.teams (tournament_id, lower(trim(name)));

alter table public.participants
  add column team_id   uuid references public.teams (id) on delete set null,
  add column team_rank smallint check (team_rank between 1 and 6),
  add column fee_paid  boolean not null default false;

alter table public.weeks
  add column kind text not null default 'swiss' check (kind in ('swiss', 'teams'));

alter table public.teams enable row level security;
revoke all on public.teams from anon;
revoke insert, update, delete, truncate on public.teams from authenticated;
create policy "lecture" on public.teams for select to authenticated using (true);
alter publication supabase_realtime add table public.teams;

-- ---------------------------------------------------------------------
-- Phase du tournoi
-- ---------------------------------------------------------------------
create or replace function public.set_tournament_phase(p_tournament uuid, p_phase text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  if p_phase not in ('qualifications', 'teams', 'christmas', 'crowns') then raise exception 'Phase inconnue'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'Clôturez d''abord la semaine en cours';
  end if;
  if p_phase = 'teams' and (select count(*) from public.teams where tournament_id = p_tournament) < 2 then
    raise exception 'Formez d''abord les équipes';
  end if;
  update public.tournaments set phase = p_phase where id = p_tournament and status = 'active';
  if not found then raise exception 'Le championnat n''est pas en cours'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Enregistrement des équipes (calculées par l'application)
--   p_teams = [{ "number": 1, "name": "Équipe 1", "members": [{ "id": <participant>, "rank": 1 }, …] }, …]
-- ---------------------------------------------------------------------
create or replace function public.save_teams(p_tournament uuid, p_teams jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_team jsonb;
  v_member jsonb;
  v_team_id uuid;
  v_seen uuid[] := '{}';
  v_ranks smallint[];
  v_pid uuid;
  v_rank smallint;
  v_active uuid[];
begin
  perform public.assert_admin();
  if (select status from public.tournaments where id = p_tournament) is distinct from 'active' then
    raise exception 'Le championnat n''est pas en cours';
  end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'teams') then
    raise exception 'La phase des équipes a commencé : les équipes ne peuvent plus être modifiées';
  end if;
  if jsonb_array_length(coalesce(p_teams, '[]')) < 2 then raise exception 'Il faut au moins 2 équipes'; end if;

  select array_agg(id) into v_active from public.participants where tournament_id = p_tournament and status = 'active';

  update public.participants set team_id = null, team_rank = null where tournament_id = p_tournament;
  delete from public.teams where tournament_id = p_tournament;

  for v_team in select * from jsonb_array_elements(p_teams) loop
    insert into public.teams (tournament_id, number, name)
    values (p_tournament, (v_team ->> 'number')::smallint,
            coalesce(nullif(trim(v_team ->> 'name'), ''), 'Équipe ' || (v_team ->> 'number')))
    returning id into v_team_id;
    v_ranks := '{}';
    for v_member in select * from jsonb_array_elements(coalesce(v_team -> 'members', '[]')) loop
      v_pid := (v_member ->> 'id')::uuid;
      v_rank := (v_member ->> 'rank')::smallint;
      if not (v_pid = any (v_active)) or v_pid = any (v_seen) or v_rank = any (v_ranks) or v_rank not between 1 and 6 then
        raise exception 'Composition d''équipe invalide';
      end if;
      v_seen := v_seen || v_pid;
      v_ranks := v_ranks || v_rank;
      update public.participants set team_id = v_team_id, team_rank = v_rank where id = v_pid;
    end loop;
  end loop;

  if cardinality(v_seen) <> cardinality(v_active) then
    raise exception 'Chaque participant actif doit être dans une équipe';
  end if;
end $$;

-- Nom d'équipe : l'administrateur ou le capitaine (rang 1) de l'équipe.
create or replace function public.rename_team(p_team uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text := trim(coalesce(p_name, ''));
begin
  if not public.is_admin() and not exists (
    select 1 from public.participants
     where team_id = p_team and team_rank = 1 and status = 'active' and profile_id = auth.uid()
  ) then
    raise exception 'Seul le capitaine ou l''administrateur peut nommer l''équipe' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 30 then raise exception 'Le nom doit contenir entre 2 et 30 caractères'; end if;
  update public.teams set name = v_name where id = p_team;
  if not found then raise exception 'Équipe introuvable'; end if;
exception when unique_violation then
  raise exception 'Ce nom est déjà pris par une autre équipe';
end $$;

-- Cotisation (suivi manuel par l'administrateur).
create or replace function public.set_fee_paid(p_participant uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.participants set fee_paid = coalesce(p_paid, false) where id = p_participant;
  if not found then raise exception 'Participant introuvable'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Publication d'une semaine : tirage suisse (inchangé) ou semaine « équipes »
-- (p_draw.kind = 'teams') : mêmes rangs, jamais deux coéquipiers, pas d'exempt ;
-- seuls les titulaires (rangs 1 à 5) jouent, le remplaçant (rang 6) non.
-- ---------------------------------------------------------------------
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
  if extract(isodow from p_start_date) <> 1 then raise exception 'La semaine doit commencer un lundi'; end if;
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
    values (v_week, i, p_start_date + (i - 1) * 2)  -- lundi, mercredi, vendredi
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

revoke all on function public.set_tournament_phase(uuid, text) from public, anon;
revoke all on function public.save_teams(uuid, jsonb) from public, anon;
revoke all on function public.rename_team(uuid, text) from public, anon;
revoke all on function public.set_fee_paid(uuid, boolean) from public, anon;
grant execute on function public.set_tournament_phase(uuid, text) to authenticated;
grant execute on function public.save_teams(uuid, jsonb) to authenticated;
grant execute on function public.rename_team(uuid, text) to authenticated;
grant execute on function public.set_fee_paid(uuid, boolean) to authenticated;
