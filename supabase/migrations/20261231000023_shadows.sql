-- =====================================================================
-- Chess IR — le Roi et les 12 Ombres (janvier 2027)
-- =====================================================================
-- 13 places par championnat : 0 = le Roi, 1 à 12 = les Ombres.
-- Le masque suit la PLACE, pas le joueur : la table dit seulement qui occupe
-- quelle place, et depuis quand.
--
-- * Une place par joueur, un joueur par place (contraintes d'unicité).
-- * Lecture pour les joueurs connectés ; écriture uniquement par set_shadows,
--   réservée à l'organisateur.
-- * propose_shadows remplit une proposition depuis le classement final du
--   championnat précédent : le 1er devient le Roi, puis les 12 suivants
--   parmi les inscrits (un absent cède sa place au suivant).
-- * Le Roi ne joue ni le classement général ni le tirage : sa participation
--   éventuelle est suspendue, la vue standings l'écarte et join_season le refuse.
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement.
-- =====================================================================

create table if not exists public.shadows (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  place         smallint not null check (place between 0 and 12),  -- 0 = le Roi
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  since         timestamptz not null default now(),
  primary key (tournament_id, place),
  unique (tournament_id, profile_id)
);
alter table public.shadows enable row level security;
revoke all on public.shadows from anon;
revoke insert, update, delete, truncate on public.shadows from authenticated;
grant select on public.shadows to authenticated;
drop policy if exists "lecture pour les connectés" on public.shadows;
create policy "lecture pour les connectés" on public.shadows for select to authenticated using (true);

create or replace function public.is_king(p_profile uuid, p_tournament uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shadows
                 where tournament_id = p_tournament and place = 0 and profile_id = p_profile);
$$;

-- Proposition : place → joueur, depuis le classement final du championnat précédent.
create or replace function public.propose_shadows(p_tournament uuid)
returns table (place smallint, profile_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare v_prev uuid;
begin
  perform public.assert_admin();
  select t.id into v_prev from public.tournaments t
  where t.status = 'finished' and t.id <> p_tournament
  order by t.finished_at desc nulls last limit 1;
  if v_prev is null then return; end if;

  return query
  with ranked as (
    select s.profile_id, row_number() over (order by s.points desc, s.wins desc, s.buchholz desc, s.rating desc nulls last) as rk
    from public.standings s
    where s.tournament_id = v_prev and s.participant_status = 'active'
  ), king as (
    select r.profile_id from ranked r where r.rk = 1
  ), candidates as (
    -- Après le Roi, seuls les inscrits au nouveau championnat (actifs ou en attente).
    select r.profile_id, row_number() over (order by r.rk) as n
    from ranked r
    where r.rk > 1
      and exists (select 1 from public.participants p
                  where p.tournament_id = p_tournament and p.profile_id = r.profile_id
                    and p.status in ('active', 'pending'))
  )
  select 0::smallint, k.profile_id from king k
  union all
  select c.n::smallint, c.profile_id from candidates c where c.n <= 12
  order by 1;
end $$;

-- Nommer ou corriger les 13 places d'un coup.
-- p_places : tableau JSON de 13 éléments (place 0 à 12), chacun un id de profil ou null (place vide).
create or replace function public.set_shadows(p_tournament uuid, p_places jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_place int;
  v_profile uuid;
  v_ids uuid[] := '{}';
begin
  perform public.assert_admin();
  if not exists (select 1 from public.tournaments where id = p_tournament and status <> 'finished') then
    raise exception 'Championnat introuvable ou terminé';
  end if;
  if jsonb_typeof(p_places) <> 'array' or jsonb_array_length(p_places) <> 13 then
    raise exception 'Il faut 13 places : le Roi et les 12 Ombres';
  end if;

  for v_place in 0..12 loop
    v_profile := nullif(p_places ->> v_place, '')::uuid;
    if v_profile is null then continue; end if;
    if v_profile = any (v_ids) then raise exception 'Un joueur ne peut occuper qu''une seule place'; end if;
    if not exists (select 1 from public.profiles where id = v_profile and is_active) then
      raise exception 'Joueur introuvable ou compte suspendu';
    end if;
    v_ids := v_ids || v_profile;
  end loop;

  -- Places libérées ou changées de titulaire.
  delete from public.shadows s
  where s.tournament_id = p_tournament
    and s.profile_id is distinct from nullif(p_places ->> s.place::int, '')::uuid;

  for v_place in 0..12 loop
    v_profile := nullif(p_places ->> v_place, '')::uuid;
    if v_profile is null then continue; end if;
    -- Le titulaire inchangé garde sa date « depuis ».
    insert into public.shadows (tournament_id, place, profile_id)
    values (p_tournament, v_place, v_profile)
    on conflict (tournament_id, place) do nothing;
  end loop;

  -- Le Roi ne joue pas le classement général : sa participation est suspendue.
  update public.participants p set status = 'suspended'
  from public.shadows s
  where s.tournament_id = p_tournament and s.place = 0
    and p.tournament_id = p_tournament and p.profile_id = s.profile_id
    and p.status <> 'suspended';
end $$;

revoke execute on function public.propose_shadows(uuid), public.set_shadows(uuid, jsonb), public.is_king(uuid, uuid) from public, anon;
grant execute on function public.propose_shadows(uuid), public.set_shadows(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Le Roi ne s'inscrit pas à la saison
-- ---------------------------------------------------------------------
-- Copie de join_season (20261231000022), avec ce seul refus en plus.
create or replace function public.join_season(p_tournament uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_profile public.profiles;
  v_existing text;
  v_status text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if not found or not v_profile.is_active then raise exception 'Compte désactivé'; end if;

  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status = 'finished' then raise exception 'Championnat introuvable ou terminé'; end if;

  select status into v_existing from public.participants
  where tournament_id = p_tournament and profile_id = auth.uid();
  if v_existing is not null then return v_existing; end if;

  if public.is_king(auth.uid(), p_tournament) then
    raise exception 'Tu es le Roi : tu ne joues pas le classement, les Ombres t''attendent à la fin du mois';
  end if;
  if not v_t.registration_open then raise exception 'Les inscriptions ne sont pas ouvertes'; end if;
  if v_profile.chesscom_username is null then raise exception 'Ajoute ton pseudo Chess.com avant de participer'; end if;
  if not exists (select 1 from public.player_contacts where profile_id = auth.uid()) then
    raise exception 'Ajoute ton numéro WhatsApp avant de participer';
  end if;

  v_status := case when public.is_returning_player(auth.uid(), p_tournament) then 'active' else 'pending' end;
  insert into public.participants (tournament_id, profile_id, initial_elo, status)
  values (p_tournament, auth.uid(), v_profile.declared_elo, v_status);
  return v_status;
end $$;

-- ---------------------------------------------------------------------
-- Le classement écarte aussi le Roi
-- ---------------------------------------------------------------------
-- Copie de la vue de 20261231000022_season_registration.sql, avec ce filtre en plus.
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
  where p.status <> 'pending'  -- inscrit mais cotisation pas encore vérifiée : hors classement
    and not exists (select 1 from public.shadows sh  -- le Roi ne joue pas le classement général
                    where sh.tournament_id = p.tournament_id and sh.place = 0 and sh.profile_id = p.profile_id)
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
