-- =====================================================================
-- Chess IR — choisir son Ombre avec un ticket (janvier 2027, lot 2)
-- =====================================================================
-- Le joueur qui a un ticket choisit l'Ombre qu'il défie ce soir-là.
--
-- * Cibles possibles selon le ticket : Inter basses → 7e à 9e ; Inter
--   hautes → une haute jusqu'à 3 places au-dessus ; Frontière → 4e à 6e ;
--   Éveil → une Ombre basse (7e à 12e).
-- * Le premier qui choisit obtient l'Ombre (index unique par soir). Les
--   choix d'un même soir passent un par un (verrou), pour un message clair.
-- * Un seul duel par joueur et par soir : on ne vise pas une Ombre qui
--   attaque déjà, ou qui peut encore le faire avec son ticket ; un joueur
--   déjà défié ne peut plus attaquer.
-- * Frontière choisit jusqu'à 10 h, les Éveillés de 10 h à midi.
-- * Les duels du soir sont visibles de tous ; ceux des Éveillés à midi
--   seulement, sauf pour les deux joueurs concernés et l'organisateur.
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement.
-- =====================================================================

alter table public.tickets
  add column target_place   smallint check (target_place between 1 and 12),
  add column target_profile uuid references public.profiles (id) on delete set null,
  add column chosen_at      timestamptz,
  add constraint tickets_choice_whole check ((target_place is null) = (chosen_at is null));
create unique index tickets_one_attacker_per_target on public.tickets (tournament_id, play_date, target_place)
  where target_place is not null;

-- Heure locale du jour de duel (10 h pour Frontière, midi pour les autres).
create or replace function public.ticket_local_time(p_tournament uuid, p_date date, p_time time)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select (p_date + p_time) at time zone t.timezone from public.tournaments t where t.id = p_tournament;
$$;

-- Les places qu'un ticket peut viser, sans tenir compte de qui est libre.
create or replace function public.ticket_reach(p_kind text, p_place smallint)
returns int[] language sql immutable set search_path = '' as $$
  select case p_kind
    when 'inter_low' then array[7, 8, 9]
    when 'border' then array[4, 5, 6]
    when 'awake' then array[7, 8, 9, 10, 11, 12]
    when 'inter_high' then (select coalesce(array_agg(g), '{}') from generate_series(greatest(1, p_place - 3), p_place - 1) g)
    else '{}'::int[] end;
$$;

-- Pour l'écran du joueur : chaque place visée par son ticket, libre ou non, et pourquoi.
create or replace function public.ticket_targets(p_ticket uuid)
returns table (place smallint, profile_id uuid, available boolean, reason text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_k public.tickets;
  v_my_place smallint;
begin
  select * into v_k from public.tickets where id = p_ticket and profile_id = auth.uid();
  if not found then raise exception 'Ticket introuvable'; end if;
  select s.place into v_my_place from public.shadows s where s.tournament_id = v_k.tournament_id and s.profile_id = v_k.profile_id;

  return query
  select s.place, s.profile_id,
         r.reason is null,
         r.reason
  from public.shadows s
  cross join lateral (
    select case
      when s.profile_id = v_k.profile_id then 'self'
      when exists (select 1 from public.tickets o where o.tournament_id = v_k.tournament_id and o.play_date = v_k.play_date
                     and o.target_place = s.place) then 'taken'
      when exists (select 1 from public.tickets o where o.tournament_id = v_k.tournament_id and o.play_date = v_k.play_date
                     and o.profile_id = s.profile_id and (o.target_place is not null or o.choose_until > now())) then 'attacking'
    end as reason
  ) r
  where s.tournament_id = v_k.tournament_id and s.place = any (public.ticket_reach(v_k.kind, v_my_place))
  order by s.place;
end $$;

-- Le joueur choisit l'Ombre qu'il défie avec son ticket.
create or replace function public.choose_ticket(p_ticket uuid, p_place smallint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_k public.tickets;
  v_target uuid;
  v_my_place smallint;
  v_reason text;
  v_me text;
begin
  select * into v_k from public.tickets where id = p_ticket and profile_id = auth.uid();
  if not found then raise exception 'Ticket introuvable'; end if;
  perform pg_advisory_xact_lock(hashtext(v_k.tournament_id::text || v_k.play_date::text));
  select * into v_k from public.tickets where id = p_ticket;

  if v_k.target_place is not null then raise exception 'Tu as déjà choisi ton Ombre'; end if;
  if now() >= v_k.choose_until then raise exception 'Ton ticket a expiré'; end if;
  if v_k.kind = 'awake' and now() < public.ticket_local_time(v_k.tournament_id, v_k.play_date, time '10:00') then
    raise exception 'Les tickets Frontière choisissent jusqu''à 10 h. Reviens à 10 h.';
  end if;
  if exists (select 1 from public.tickets o where o.tournament_id = v_k.tournament_id and o.play_date = v_k.play_date
             and o.target_profile = auth.uid()) then
    raise exception 'Tu es déjà défié ce soir : un seul duel par soir';
  end if;

  select s.place into v_my_place from public.shadows s where s.tournament_id = v_k.tournament_id and s.profile_id = auth.uid();
  if not (p_place = any (public.ticket_reach(v_k.kind, v_my_place))) then
    raise exception 'Ton ticket ne permet pas de défier cette place';
  end if;
  select t.profile_id, t.reason into v_target, v_reason from public.ticket_targets(p_ticket) t where t.place = p_place;
  if v_target is null then raise exception 'Cette place est libre : personne à défier'; end if;
  if v_reason = 'taken' then raise exception 'Quelqu''un l''a choisie juste avant toi'; end if;
  if v_reason = 'attacking' then raise exception 'Cette Ombre attaque ce soir : choisis-en une autre'; end if;
  if v_reason is not null then raise exception 'Tu ne peux pas défier cette place'; end if;

  update public.tickets set target_place = p_place, target_profile = v_target, chosen_at = now() where id = p_ticket;

  select display_name into v_me from public.profiles where id = auth.uid();
  perform public.notify(v_target, 'ticket', v_me || ' te défie',
    'Pour ta place, la ' || p_place || case when p_place = 1 then 're' else 'e' end
      || ', ' || case extract(dow from v_k.play_date)::int when 3 then 'mercredi' else 'samedi' end
      || ' à 22 h. Une nulle te laisse ton masque.',
    '/ombres/' || p_place);
end $$;

-- Les duels choisis d'un soir, pour tous ; ceux des Éveillés visibles à midi.
create or replace function public.night_duels(p_tournament uuid, p_date date)
returns table (kind text, attacker uuid, attacker_place smallint, target uuid, target_place smallint)
language sql stable security definer set search_path = '' as $$
  select k.kind, k.profile_id, s.place, k.target_profile, k.target_place
  from public.tickets k
  left join public.shadows s on s.tournament_id = k.tournament_id and s.profile_id = k.profile_id
  where k.tournament_id = p_tournament and k.play_date = p_date and k.target_place is not null
    and (k.kind <> 'awake'
         or now() >= public.ticket_local_time(p_tournament, p_date, time '12:00')
         or auth.uid() in (k.profile_id, k.target_profile)
         or public.is_admin())
  order by k.target_place;
$$;

revoke all on function public.ticket_local_time(uuid, date, time) from public, anon;
revoke all on function public.ticket_reach(text, smallint) from public, anon;
revoke all on function public.ticket_targets(uuid) from public, anon;
revoke all on function public.choose_ticket(uuid, smallint) from public, anon;
revoke all on function public.night_duels(uuid, date) from public, anon;
grant execute on function public.ticket_local_time(uuid, date, time) to authenticated;
grant execute on function public.ticket_reach(text, smallint) to authenticated;
grant execute on function public.ticket_targets(uuid) to authenticated;
grant execute on function public.choose_ticket(uuid, smallint) to authenticated;
grant execute on function public.night_duels(uuid, date) to authenticated;
