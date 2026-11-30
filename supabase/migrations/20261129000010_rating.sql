-- =====================================================================
-- Chess IR — Note Chess IR (Elo interne, par participant et par tournoi)
-- =====================================================================
-- Sert aux appariements (note proche), à la formation des équipes et aux
-- qualifications de DECEMBER CROWN. Le classement à points (3/1/0) reste
-- inchangé et affiché à côté.
--
-- - Valeur de départ, fixée à l'inscription : moyenne de la meilleure et de
--   l'actuelle cote Chess.com dans la cadence du tournoi (Rapide par défaut),
--   à défaut l'une des deux, puis l'Elo initial, puis l'Elo déclaré, puis 400
--   (cote de départ Chess.com d'un débutant : joueur sans aucune partie classée).
-- - Mise à jour Elo (K = 32) à chaque match validé ; un résultat annulé ou
--   corrigé par l'admin retire d'abord l'effet précédent (journal rating_changes).
-- - Les tournois existants (novembre) ne sont pas modifiés : leur note reste vide.
-- =====================================================================

alter table public.participants
  add column rating        integer check (rating between 100 and 3500),
  add column rating_games  integer not null default 0;

-- Journal des variations : une ligne par match validé (permet d'annuler proprement).
create table public.rating_changes (
  match_id      uuid primary key references public.matches (id) on delete cascade,
  white_id      uuid not null references public.participants (id) on delete cascade,
  black_id      uuid not null references public.participants (id) on delete cascade,
  white_before  integer not null,
  black_before  integer not null,
  white_delta   integer not null,
  black_delta   integer not null,
  created_at    timestamptz not null default now()
);
alter table public.rating_changes enable row level security;
revoke all on public.rating_changes from anon;
revoke insert, update, delete, truncate on public.rating_changes from authenticated;
create policy "lecture" on public.rating_changes for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- Note de départ d'un joueur pour un tournoi
-- ---------------------------------------------------------------------
create or replace function public.starting_rating(p_profile uuid, p_tournament uuid, p_initial_elo integer)
returns integer language sql stable security definer set search_path = '' as $$
  with cadence as (
    select coalesce((select chesscom_time_classes[1] from public.tournaments where id = p_tournament), 'rapid') as tc
  ), cc as (
    select (c.ratings -> (select tc from cadence) ->> 'best')::int    as best,
           (c.ratings -> (select tc from cadence) ->> 'current')::int as cur
      from public.chesscom_profiles c where c.profile_id = p_profile
  )
  select greatest(100, least(3500, coalesce(
    (select case when best is not null and cur is not null then round((best + cur) / 2.0)::int
                 else coalesce(best, cur) end from cc),
    p_initial_elo,
    (select declared_elo from public.profiles where id = p_profile),
    400)));
$$;

create or replace function public.set_starting_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.rating is null then
    new.rating := public.starting_rating(new.profile_id, new.tournament_id, new.initial_elo);
  end if;
  return new;
end $$;

create trigger participants_starting_rating
  before insert on public.participants
  for each row execute function public.set_starting_rating();

-- ---------------------------------------------------------------------
-- Mise à jour Elo à la validation d'un match (et annulation si le résultat change)
-- ---------------------------------------------------------------------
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
  -- 1. Un résultat validé qui change ou disparaît : on retire son effet.
  if old.status = 'validated' and (new.status <> 'validated' or new.result is distinct from old.result) then
    select * into v_old from public.rating_changes where match_id = old.id;
    if found then
      update public.participants set rating = rating - v_old.white_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.white_id;
      update public.participants set rating = rating - v_old.black_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.black_id;
      delete from public.rating_changes where match_id = old.id;
    end if;
  end if;

  -- 2. Nouveau résultat validé : calcul Elo (K = 32).
  if new.status = 'validated' and new.result is not null
     and (old.status <> 'validated' or new.result is distinct from old.result) then
    select rating into v_w from public.participants where id = new.white_id;
    select rating into v_b from public.participants where id = new.black_id;
    if v_w is null or v_b is null then return new; end if; -- tournoi sans note (novembre)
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

create trigger matches_rating
  after update of status, result on public.matches
  for each row execute function public.apply_rating_change();

-- ---------------------------------------------------------------------
-- Classement : la note est ajoutée en fin de vue (colonnes existantes inchangées)
-- ---------------------------------------------------------------------
create or replace view public.standings with (security_invoker = true) as
with games as (
  select participant_id,
         count(outcome)                         as played,
         count(*) filter (where outcome = 'W')  as wins,
         count(*) filter (where outcome = 'D')  as draws,
         count(*) filter (where outcome = 'L')  as losses,
         coalesce(sum(points), 0)               as game_points
  from public.participant_games
  group by participant_id
), bye_totals as (
  select participant_id, count(*) as byes, sum(points) as bye_points
  from public.byes group by participant_id
), totals as (
  select p.id as participant_id, p.tournament_id, p.profile_id, p.status as participant_status,
         coalesce(g.played, 0)::int  as played,
         coalesce(g.wins, 0)::int    as wins,
         coalesce(g.draws, 0)::int   as draws,
         coalesce(g.losses, 0)::int  as losses,
         coalesce(b.byes, 0)::int    as byes,
         (coalesce(g.game_points, 0) + coalesce(b.bye_points, 0))::int as points
  from public.participants p
  left join games g      on g.participant_id = p.id
  left join bye_totals b on b.participant_id = p.id
), buchholz as (
  select pg.participant_id, sum(t.points)::int as buchholz
  from public.participant_games pg
  join totals t on t.participant_id = pg.opponent_id
  where pg.outcome is not null
  group by pg.participant_id
)
select t.*,
       coalesce(bh.buchholz, 0) as buchholz,
       rank() over (partition by t.tournament_id
                    order by t.points desc, t.wins desc, coalesce(bh.buchholz, 0) desc)::int as rank,
       pr.display_name, pr.avatar_color, pr.chesscom_username,
       pa.rating
from totals t
join public.profiles pr on pr.id = t.profile_id
join public.participants pa on pa.id = t.participant_id
left join buchholz bh on bh.participant_id = t.participant_id;

revoke all on function public.starting_rating(uuid, uuid, integer) from public, anon;
revoke all on function public.set_starting_rating() from public, anon, authenticated;
revoke all on function public.apply_rating_change() from public, anon, authenticated;
grant execute on function public.starting_rating(uuid, uuid, integer) to authenticated;
