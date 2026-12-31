-- =====================================================================
-- Chess IR — le joueur s'inscrit lui-même à la saison (janvier 2027)
-- =====================================================================
-- Jusqu'ici, seul l'organisateur ajoutait les participants. Désormais :
--
-- * L'organisateur ouvre les inscriptions d'un championnat
--   (tournaments.registration_open, fonction set_registration_open).
-- * Le joueur appelle join_season : il entre « active » s'il était encore
--   actif à la fin du championnat précédent (il paie dans la semaine), sinon
--   « pending » : inscrit, mais hors tirage et hors classement tant que sa
--   cotisation n'est pas vérifiée.
-- * Le numéro WhatsApp est obligatoire. Il ne va PAS dans profiles, que tout
--   joueur connecté peut lire, mais dans player_contacts : chacun lit le sien,
--   l'organisateur lit tout, et un joueur ne voit celui de son adversaire que
--   par opponent_phone, pendant leur match.
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement. Elle
-- ignore les joueurs « pending » (tirage et démarrage ne prennent que les
-- « active », et le classement les écarte désormais).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Nouvel état de participation et ouverture des inscriptions
-- ---------------------------------------------------------------------
alter table public.participants drop constraint if exists participants_status_check;
alter table public.participants add constraint participants_status_check
  check (status in ('active', 'suspended', 'pending'));  -- pending = inscrit, cotisation à vérifier

alter table public.tournaments add column if not exists registration_open boolean not null default false;

create or replace function public.set_registration_open(p_tournament uuid, p_open boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.tournaments set registration_open = coalesce(p_open, false)
  where id = p_tournament and status <> 'finished';
  if not found then raise exception 'Championnat introuvable ou terminé'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Numéros WhatsApp
-- ---------------------------------------------------------------------
-- Format enregistré : international, « + » puis 8 à 15 chiffres.
-- Saisie acceptée : « 6XX XX XX XX » (mobile camerounais), 2376…, 002376…,
-- +2376…, ou tout numéro étranger complet commençant par « + » ou « 00 ».
create or replace function public.normalize_phone(p_raw text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  v text := regexp_replace(coalesce(p_raw, ''), '[\s.\-()/]', '', 'g');
begin
  if v like '00%' then v := '+' || substr(v, 3); end if;
  if v ~ '^6[0-9]{8}$' then return '+237' || v; end if;
  if v ~ '^2376[0-9]{8}$' then return '+' || v; end if;
  if v like '+237%' then
    -- Un numéro camerounais doit être un mobile complet (9 chiffres commençant par 6).
    return case when v ~ '^\+2376[0-9]{8}$' then v end;
  end if;
  if v ~ '^\+[1-9][0-9]{7,14}$' then return v; end if;
  return null;
end $$;

create table if not exists public.player_contacts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  phone      text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now()
);
alter table public.player_contacts enable row level security;
revoke all on public.player_contacts from anon;
revoke insert, update, delete, truncate on public.player_contacts from authenticated;
drop policy if exists "lecture du sien ou organisateur" on public.player_contacts;
create policy "lecture du sien ou organisateur" on public.player_contacts
  for select to authenticated using (profile_id = auth.uid() or public.is_admin());

-- Le joueur enregistre ou corrige son propre numéro (seule écriture possible).
create or replace function public.set_my_phone(p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_phone text := public.normalize_phone(p_phone);
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if v_phone is null then raise exception 'Numéro WhatsApp invalide'; end if;
  insert into public.player_contacts (profile_id, phone) values (auth.uid(), v_phone)
  on conflict (profile_id) do update set phone = excluded.phone, updated_at = now();
  return v_phone;
end $$;

-- Le numéro de l'adversaire, seulement pour un joueur du match, tant que le
-- match n'est pas terminé et que sa semaine est ouverte. Sinon : rien.
create or replace function public.opponent_phone(p_match uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_opponent uuid;
begin
  select case when pw.profile_id = auth.uid() then pb.profile_id else pw.profile_id end
    into v_opponent
  from public.matches m
  join public.participants pw on pw.id = m.white_id
  join public.participants pb on pb.id = m.black_id
  join public.rounds r on r.id = m.round_id
  join public.weeks w on w.id = r.week_id
  where m.id = p_match
    and auth.uid() in (pw.profile_id, pb.profile_id)
    and m.status not in ('validated', 'unplayed')
    and w.status = 'active';
  if v_opponent is null then return null; end if;
  return (select phone from public.player_contacts where profile_id = v_opponent);
end $$;

-- ---------------------------------------------------------------------
-- 3. Participer à la saison
-- ---------------------------------------------------------------------
-- « Joueur de décembre » : encore actif à la fin du dernier championnat terminé.
create or replace function public.is_returning_player(p_profile uuid, p_tournament uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.participants p
    where p.profile_id = p_profile and p.status = 'active'
      and p.tournament_id = (
        select t.id from public.tournaments t
        where t.status = 'finished' and t.id <> p_tournament
        order by t.finished_at desc nulls last limit 1
      )
  );
$$;

-- Ce que l'écran d'accueil doit savoir pour guider le joueur.
create or replace function public.my_season(p_tournament uuid)
returns table (registration_open boolean, status text, has_phone boolean, is_returning boolean, previous_rank int)
language plpgsql stable security definer set search_path = '' as $$
declare v_prev uuid;
begin
  if auth.uid() is null then return; end if;
  select t.id into v_prev from public.tournaments t
  where t.status = 'finished' and t.id <> p_tournament
  order by t.finished_at desc nulls last limit 1;

  return query
  select t.registration_open,
         (select p.status from public.participants p where p.tournament_id = p_tournament and p.profile_id = auth.uid()),
         exists (select 1 from public.player_contacts c where c.profile_id = auth.uid()),
         public.is_returning_player(auth.uid(), p_tournament),
         -- Rang final parmi les joueurs restés actifs, comme le classement affiché.
         (select r.rk from (
            select s.profile_id,
                   rank() over (order by s.points desc, s.wins desc, s.buchholz desc)::int as rk
            from public.standings s
            where s.tournament_id = v_prev and s.participant_status = 'active'
          ) r where r.profile_id = auth.uid())
  from public.tournaments t where t.id = p_tournament;
end $$;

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

  -- L'appeler deux fois ne crée rien de plus (et ne réactive pas un joueur suspendu).
  select status into v_existing from public.participants
  where tournament_id = p_tournament and profile_id = auth.uid();
  if v_existing is not null then return v_existing; end if;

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

revoke execute on function public.set_registration_open(uuid, boolean), public.set_my_phone(text),
  public.opponent_phone(uuid), public.my_season(uuid), public.join_season(uuid),
  public.is_returning_player(uuid, uuid) from public, anon;
grant execute on function public.set_registration_open(uuid, boolean), public.set_my_phone(text),
  public.opponent_phone(uuid), public.my_season(uuid), public.join_season(uuid) to authenticated;
-- is_returning_player reste interne : un joueur n'a pas à interroger le passé d'un autre.

-- ---------------------------------------------------------------------
-- 4. Le classement écarte les joueurs « pending »
-- ---------------------------------------------------------------------
-- Copie de la vue de 20261129000010_rating.sql, avec ce seul filtre en plus.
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
