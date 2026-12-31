-- =====================================================================
-- Fin de saison (lot 5) : le vote de l'élu de chaque équipe.
--
-- Du samedi qui clôt la semaine des équipes (son dernier soir) au dimanche midi, chaque équipe
-- vote entre ses deux Éveillés les mieux classés au général. Les candidats
-- ne votent pas. À égalité ou sans vote, le mieux classé est élu ; un seul
-- Éveillé est élu d'office ; une équipe sans Éveillé n'a pas d'élu.
-- Le vote est secret : chacun ne voit que son propre bulletin, et le nombre
-- de bulletins de son équipe.
--
-- Pas de tâche programmée : à partir de midi, le premier qui ouvre l'app
-- (ou l'organisateur) déclenche le dépouillement, une seule fois.
-- =====================================================================

create table public.election_votes (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  voter_id      uuid not null references public.profiles (id) on delete cascade,
  candidate_id  uuid not null references public.profiles (id) on delete cascade,
  voted_at      timestamptz not null default now(),
  primary key (tournament_id, voter_id)
);
alter table public.election_votes enable row level security;
create policy "son bulletin" on public.election_votes for select to authenticated using (voter_id = auth.uid());

create table public.elected (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  team_number   smallint not null check (team_number between 1 and 6),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  votes         smallint not null,
  voters        smallint not null,
  by_default    boolean not null,  -- un seul Éveillé : élu d'office
  decided_at    timestamptz not null default now(),
  primary key (tournament_id, team_number)
);
alter table public.elected enable row level security;
create policy "élus visibles" on public.elected for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- Les heures du vote, comptées depuis le dernier soir des équipes (samedi D) :
-- ouverture le samedi D à 23 h (après les parties du soir), fin le dimanche D + 1 à midi.
-- ---------------------------------------------------------------------
create or replace function public.election_window(p_tournament uuid, out opens timestamptz, out closes timestamptz)
language sql stable security definer set search_path = '' as $$
  select public.ticket_local_time(p_tournament, max(r.play_date), time '23:00'),
         public.ticket_local_time(p_tournament, max(r.play_date) + 1, time '12:00')
  from public.weeks w join public.rounds r on r.week_id = w.id
  where w.tournament_id = p_tournament and w.kind = 'teams';
$$;

-- Les candidats : par équipe, les deux Éveillés (ni Ombre ni Roi) les mieux classés au général.
create or replace function public.election_candidates(p_tournament uuid)
returns table (team_number smallint, profile_id uuid, seat int)
language sql stable security definer set search_path = '' as $$
  select x.number, x.profile_id, x.seat::int from (
    select t.number, p.profile_id,
           row_number() over (partition by t.number order by s.rank nulls last, p.rating desc nulls last, p.id) as seat
    from public.teams t
    join public.participants p on p.team_id = t.id and p.status = 'active'
    left join public.standings s on s.participant_id = p.id
    where t.tournament_id = p_tournament
      and not exists (select 1 from public.shadows sh where sh.tournament_id = p_tournament and sh.profile_id = p.profile_id)
  ) x where x.seat <= 2;
$$;

-- Mon équipe (numéro), ou null.
create or replace function public.my_team_number(p_tournament uuid)
returns smallint language sql stable security definer set search_path = '' as $$
  select t.number from public.participants p join public.teams t on t.id = p.team_id
  where p.tournament_id = p_tournament and p.profile_id = auth.uid() and p.status = 'active';
$$;

-- Bulletins déposés et votants possibles, par équipe (le vote reste secret).
create or replace function public.election_turnout(p_tournament uuid)
returns table (team_number smallint, cast_votes int, voters int)
language sql stable security definer set search_path = '' as $$
  select t.number,
         (select count(*)::int from public.election_votes v
            join public.participants vp on vp.profile_id = v.voter_id and vp.tournament_id = p_tournament
           where v.tournament_id = p_tournament and vp.team_id = t.id),
         (select count(*)::int from public.participants p
           where p.team_id = t.id and p.status = 'active'
             and p.profile_id not in (select c.profile_id from public.election_candidates(p_tournament) c where c.team_number = t.number))
  from public.teams t where t.tournament_id = p_tournament;
$$;

-- Le décompte : par équipe, le candidat qui a le plus de voix, puis le mieux classé.
create or replace function public.election_tally(p_tournament uuid)
returns table (team_number smallint, profile_id uuid, votes int, candidates int)
language sql stable security definer set search_path = '' as $$
  select distinct on (c.team_number) c.team_number, c.profile_id,
         (select count(*)::int from public.election_votes v where v.tournament_id = p_tournament and v.candidate_id = c.profile_id),
         (count(*) over (partition by c.team_number))::int
  from public.election_candidates(p_tournament) c
  order by c.team_number,
           (select count(*) from public.election_votes v where v.tournament_id = p_tournament and v.candidate_id = c.profile_id) desc,
           c.seat;
$$;

-- L'organisateur voit qui passe dans une équipe dont tous les votants ont voté (maquette OrgaVote).
create or replace function public.election_leaders(p_tournament uuid)
returns table (team_number smallint, profile_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l''organisateur'; end if;
  return query
    select t.team_number, t.profile_id from public.election_tally(p_tournament) t
    join public.election_turnout(p_tournament) tu on tu.team_number = t.team_number
    where tu.cast_votes >= tu.voters;
end $$;

create or replace function public.cast_vote(p_tournament uuid, p_candidate uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_team smallint := public.my_team_number(p_tournament);
  v_w record;
begin
  select * into v_w from public.election_window(p_tournament);
  if v_w.opens is null or now() < v_w.opens then raise exception 'Le vote n''est pas encore ouvert'; end if;
  if now() >= v_w.closes then raise exception 'Le vote est terminé depuis dimanche midi'; end if;
  if v_team is null then raise exception 'Tu n''es dans aucune équipe'; end if;
  if exists (select 1 from public.election_candidates(p_tournament) c where c.profile_id = auth.uid()) then
    raise exception 'Les candidats ne votent pas';
  end if;
  if not exists (select 1 from public.election_candidates(p_tournament) c where c.team_number = v_team and c.profile_id = p_candidate) then
    raise exception 'Ce joueur n''est pas candidat dans ton équipe';
  end if;
  insert into public.election_votes (tournament_id, voter_id, candidate_id) values (p_tournament, auth.uid(), p_candidate)
  on conflict (tournament_id, voter_id) do update set candidate_id = excluded.candidate_id, voted_at = now();
end $$;

-- Le dépouillement : après midi, une seule fois.
create or replace function public.settle_election(p_tournament uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w record;
  v_team record;
  v_pick record;
  v_name text;
  v_member uuid;
begin
  select * into v_w from public.election_window(p_tournament);
  if v_w.closes is null or now() < v_w.closes then return; end if;
  perform pg_advisory_xact_lock(hashtext('election' || p_tournament::text));
  if exists (select 1 from public.elected where tournament_id = p_tournament) then return; end if;

  for v_team in select t.number, t.id, tu.voters from public.teams t
                join public.election_turnout(p_tournament) tu on tu.team_number = t.number
                where t.tournament_id = p_tournament order by t.number loop
    select x.profile_id, x.votes, x.candidates into v_pick from public.election_tally(p_tournament) x where x.team_number = v_team.number;
    if v_pick.profile_id is null then continue; end if;  -- pas d'Éveillé : pas d'élu
    insert into public.elected (tournament_id, team_number, profile_id, votes, voters, by_default)
    values (p_tournament, v_team.number, v_pick.profile_id, v_pick.votes, v_team.voters, v_pick.candidates = 1);
    select display_name into v_name from public.profiles where id = v_pick.profile_id;
    perform public.notify(v_pick.profile_id, 'decision', public.team_name(v_team.number) || ' t''a choisi',
      'Ce soir, tu défies une Ombre basse. Classe tes cibles avant 15 h.', '/');
    for v_member in select p.profile_id from public.participants p where p.team_id = v_team.id and p.status = 'active' and p.profile_id <> v_pick.profile_id loop
      perform public.notify(v_member, 'decision', v_name || ' est votre élu', 'Il défie une Ombre basse ce soir, 22 h.', '/');
    end loop;
  end loop;
end $$;

-- L'organisateur relance ceux de son choix qui n'ont pas encore voté.
create or replace function public.nudge_voters(p_tournament uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_n int := 0;
  v_profile uuid;
begin
  if not public.is_admin() then raise exception 'Réservé à l''organisateur'; end if;
  for v_profile in
    select p.profile_id from public.participants p join public.teams t on t.id = p.team_id
    where t.tournament_id = p_tournament and p.status = 'active'
      and p.profile_id not in (select c.profile_id from public.election_candidates(p_tournament) c)
      and p.profile_id not in (select v.voter_id from public.election_votes v where v.tournament_id = p_tournament)
  loop
    perform public.notify(v_profile, 'decision', 'Ton équipe attend ton vote', 'Choisis votre élu avant dimanche midi.', '/vote');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

revoke all on function public.election_window(uuid), public.election_candidates(uuid), public.my_team_number(uuid),
  public.election_turnout(uuid), public.election_tally(uuid), public.election_leaders(uuid), public.cast_vote(uuid, uuid), public.settle_election(uuid), public.nudge_voters(uuid) from public, anon;
-- Le décompte reste côté serveur : il dévoilerait le vote.
revoke all on function public.election_tally(uuid) from authenticated;
grant execute on function public.election_window(uuid), public.election_candidates(uuid), public.my_team_number(uuid),
  public.election_turnout(uuid), public.election_leaders(uuid), public.cast_vote(uuid, uuid), public.settle_election(uuid), public.nudge_voters(uuid) to authenticated;
grant select on public.election_votes, public.elected to authenticated;
