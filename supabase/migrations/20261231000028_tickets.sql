-- =====================================================================
-- Chess IR — les tickets pour un duel (janvier 2027, lot 2)
-- =====================================================================
-- Un ticket donne le droit de défier une Ombre, un mercredi ou un samedi.
-- Le type dépend de la place du joueur, il ne le choisit pas :
--
--   type        qui                 qui on défie                     soir      nombre
--   inter_low   Ombres 10 à 12      Ombres 7 à 9                     mercredi  2
--   inter_high  Ombres 2 à 6        une haute, 3 places au-dessus    mercredi  1
--   border      Ombres 7 à 9        Ombres 4 à 6                     samedi    2
--   awake       Éveillés            une Ombre basse encore libre     samedi    4
--
-- * Il faut au moins 2 victoires sur ses 3 derniers matchs ordinaires, et 3
--   pour viser une Ombre haute (inter_high, border). Le mercredi 6, seuls
--   deux matchs ont été joués : la même règle demande donc de les avoir
--   gagnés tous les deux, et personne n'a 3 victoires pour viser une haute.
-- * À nombre de victoires égal : d'abord celui qui n'a pas eu de ticket la
--   semaine d'avant, puis celui qui a battu le plus fort par rapport à lui
--   (écart de note au tirage), puis un tirage au sort stable (même
--   proposition à chaque ouverture de l'écran).
-- * L'app propose, l'organisateur vérifie, peut changer, puis envoie
--   (send_tickets). Pas de tâche planifiée : sans envoi, pas de ticket.
-- * Le ticket se choisit avant midi le jour du duel, 10 h pour Frontière,
--   qui choisit avant les Éveillés. L'heure limite est écrite à l'envoi.
-- * Le duel ne compte ni pour le classement ni pour la note (lot 2, suite).
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement.
-- =====================================================================

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'draw_published', 'result_to_confirm', 'result_confirmed', 'result_disputed', 'standings_updated',
  'achievement', 'result_corrected', 'game_detected', 'chesscom_username_invalid', 'challenge', 'live', 'fee',
  'ticket'
));

create table public.tickets (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  play_date     date not null,
  kind          text not null check (kind in ('inter_low', 'inter_high', 'border', 'awake')),
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  wins          smallint not null,   -- « Gagné avec 2 victoires sur 3 matchs »
  played        smallint not null,
  choose_until  timestamptz not null,
  sent_at       timestamptz not null default now(),
  sent_by       uuid references public.profiles (id) on delete set null,
  unique (tournament_id, play_date, profile_id)
);
create index tickets_night_idx on public.tickets (tournament_id, play_date);

alter table public.tickets enable row level security;
revoke all on public.tickets from anon;
revoke insert, update, delete, truncate on public.tickets from authenticated;
grant select on public.tickets to authenticated;
create policy "son ticket, ou l'organisateur" on public.tickets for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());

-- Combien de tickets de chaque type, au plus.
create or replace function public.ticket_quota(p_kind text)
returns int language sql immutable set search_path = '' as $$
  select case p_kind when 'inter_low' then 2 when 'inter_high' then 1 when 'border' then 2 when 'awake' then 4 else 0 end;
$$;

-- Victoires demandées sur les 3 derniers matchs : 3 pour viser une Ombre haute.
create or replace function public.ticket_wins_needed(p_kind text)
returns int language sql immutable set search_path = '' as $$
  select case when p_kind in ('inter_high', 'border') then 3 else 2 end;
$$;

-- Les candidats d'un soir de duel, classés par type ; « proposed » marque ceux
-- que l'app retient. Réservé à l'organisateur.
create or replace function public.ticket_candidates(p_tournament uuid, p_play_date date)
returns table (kind text, profile_id uuid, place smallint, wins int, played int,
               had_ticket_last_week boolean, best_margin int, rank int, proposed boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_dow int := extract(dow from p_play_date);  -- 0 = dimanche
  v_week_start date := p_play_date - extract(dow from p_play_date)::int;
begin
  perform public.assert_admin();
  if v_dow not in (3, 6) then raise exception 'Les duels se jouent le mercredi ou le samedi'; end if;

  return query
  with players as (
    -- Les joueurs actifs, avec leur place d'Ombre (null = Éveillé). Le Roi ne joue pas.
    select p.id as participant_id, p.profile_id, s.place
    from public.participants p
    left join public.shadows s on s.tournament_id = p.tournament_id and s.profile_id = p.profile_id
    where p.tournament_id = p_tournament and p.status = 'active' and s.place is distinct from 0
  ), kinds as (
    select pl.*, case
        when v_dow = 3 and pl.place between 10 and 12 then 'inter_low'
        when v_dow = 3 and pl.place between 2 and 6 then 'inter_high'
        when v_dow = 6 and pl.place between 7 and 9 then 'border'
        when v_dow = 6 and pl.place is null then 'awake'
      end as kind
    from players pl
  ), last3 as (
    -- Les 3 derniers matchs ordinaires validés avant le soir du duel.
    select k.profile_id, m.result, m.white_id = k.participant_id as is_white,
           m.white_rating_at_draw, m.black_rating_at_draw,
           row_number() over (partition by k.profile_id order by r.play_date desc, m.validated_at desc) as n
    from kinds k
    join public.matches m on k.participant_id in (m.white_id, m.black_id)
    join public.rounds r on r.id = m.round_id
    where k.kind is not null and m.tournament_id = p_tournament and m.stage is null
      and m.status = 'validated' and r.play_date < p_play_date
  ), form as (
    select l.profile_id,
           count(*)::int as played,
           count(*) filter (where (l.result = 'white_win' and l.is_white) or (l.result = 'black_win' and not l.is_white))::int as wins,
           max(case when (l.result = 'white_win' and l.is_white) then l.black_rating_at_draw - l.white_rating_at_draw
                    when (l.result = 'black_win' and not l.is_white) then l.white_rating_at_draw - l.black_rating_at_draw end)::int as best_margin
    from last3 l where l.n <= 3
    group by l.profile_id
  ), eligible as (
    select k.kind, k.profile_id, k.place, f.wins, f.played, f.best_margin,
           exists (select 1 from public.tickets t
                   where t.tournament_id = p_tournament and t.profile_id = k.profile_id
                     and t.play_date between v_week_start - 7 and v_week_start - 1) as had_ticket_last_week
    from kinds k join form f on f.profile_id = k.profile_id
    where k.kind is not null and f.wins >= public.ticket_wins_needed(k.kind)
  ), ranked as (
    select e.*, row_number() over (
             partition by e.kind
             order by e.wins desc, e.had_ticket_last_week, e.best_margin desc nulls last,
                      md5(e.profile_id::text || p_play_date::text)
           )::int as rank
    from eligible e
  )
  select r.kind, r.profile_id, r.place, r.wins, r.played, r.had_ticket_last_week, r.best_margin, r.rank,
         r.rank <= public.ticket_quota(r.kind)
  from ranked r
  order by r.kind, r.rank;
end $$;

-- L'organisateur envoie les tickets d'un soir, une seule fois. Chaque joueur
-- doit être candidat, et chaque type reste sous son nombre maximum.
create or replace function public.send_tickets(p_tournament uuid, p_play_date date, p_profiles uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_t public.tournaments;
  v_c record;
  v_until timestamptz;
  v_count int := 0;
  v_day text := case extract(dow from p_play_date)::int when 3 then 'mercredi' else 'samedi' end;
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament;
  if not found or v_t.status = 'finished' then raise exception 'Championnat introuvable ou terminé'; end if;
  if p_play_date < (now() at time zone v_t.timezone)::date then raise exception 'Ce soir de duel est passé'; end if;
  if exists (select 1 from public.tickets where tournament_id = p_tournament and play_date = p_play_date) then
    raise exception 'Les tickets de ce soir sont déjà envoyés';
  end if;
  if coalesce(cardinality(p_profiles), 0) = 0 then raise exception 'Aucun ticket à envoyer'; end if;
  if cardinality(p_profiles) <> (select count(distinct x) from unnest(p_profiles) x) then
    raise exception 'Un joueur ne reçoit qu''un ticket par soir';
  end if;

  for v_c in
    select c.* from public.ticket_candidates(p_tournament, p_play_date) c where c.profile_id = any (p_profiles)
  loop
    v_until := ((p_play_date + case when v_c.kind = 'border' then time '10:00' else time '12:00' end)
                at time zone v_t.timezone);
    insert into public.tickets (tournament_id, play_date, kind, profile_id, wins, played, choose_until, sent_by)
    values (p_tournament, p_play_date, v_c.kind, v_c.profile_id, v_c.wins, v_c.played, v_until, auth.uid());
    perform public.notify(v_c.profile_id, 'ticket', 'Tu as gagné un ticket',
      'Un duel contre une Ombre, ' || v_day || ' à 22 h. Choisis-la avant '
        || case when v_c.kind = 'border' then '10 h' else 'midi' end || '.',
      '/ticket');
    v_count := v_count + 1;
  end loop;

  if v_count <> cardinality(p_profiles) then raise exception 'Un des joueurs n''a pas droit à un ticket ce soir'; end if;
  if exists (select 1 from public.tickets where tournament_id = p_tournament and play_date = p_play_date
             group by kind having count(*) > public.ticket_quota(kind)) then
    raise exception 'Trop de tickets pour un même type';
  end if;
  return v_count;
end $$;

revoke all on function public.ticket_candidates(uuid, date) from public, anon;
revoke all on function public.send_tickets(uuid, date, uuid[]) from public, anon;
revoke all on function public.ticket_quota(text) from public, anon;
revoke all on function public.ticket_wins_needed(text) from public, anon;
grant execute on function public.ticket_candidates(uuid, date) to authenticated;
grant execute on function public.send_tickets(uuid, date, uuid[]) to authenticated;
grant execute on function public.ticket_quota(text) to authenticated;
grant execute on function public.ticket_wins_needed(text) to authenticated;
