-- =====================================================================
-- Chess IR — l'heure des matchs, réglable (janvier 2027)
-- =====================================================================
-- Règle de Germain (01/01) : la nouvelle heure vaut dès le prochain tirage.
-- * Chaque soir (rounds) garde son heure de début et sa limite, en minutes
--   depuis minuit. Un soir créé prend le réglage en cours (valeur par
--   défaut des colonnes) : les soirs déjà publiés ne bougent pas.
-- * Réglages match_start et match_deadline ('HH:MM'), 22:00 et 22:45 tant
--   qu'ils ne sont pas donnés. set_match_hours les change et prévient les
--   joueurs de la saison.
-- * Le jeton « joué à l'heure » suit la limite du soir du match.
-- * Les messages qui annonçaient « 22 h » disent l'heure du soir (report,
--   joker) ou l'heure en cours (duels, équipes, élu).
-- * Les combats du Roi et les fenêtres de choix des duels gardent leurs
--   propres horaires.
-- Les fonctions reprises sont identiques, à l'heure près.
-- =====================================================================

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number',
                 'tokens_start', 'bets_enabled', 'tokens_enabled', 'shop_enabled', 'joker_enabled',
                 'match_start', 'match_deadline'));

-- Le réglage en minutes depuis minuit (22:00 = 1320, 22:45 = 1365 par défaut).
create or replace function public.match_minutes(p_which text)
returns smallint language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select (split_part(value, ':', 1)::int * 60 + split_part(value, ':', 2)::int)::smallint
       from public.app_settings where key = 'match_' || p_which and value ~ '^\d{2}:\d{2}$'),
    case when p_which = 'start' then 1320 else 1365 end)::smallint
$$;
grant execute on function public.match_minutes(text) to authenticated, anon;

-- « 22 h », « 21 h 30 ».
create or replace function public.hour_label(p_minutes integer)
returns text language sql immutable set search_path = '' as $$
  select (p_minutes / 60) || ' h' || case when p_minutes % 60 = 0 then '' else ' ' || lpad((p_minutes % 60)::text, 2, '0') end
$$;
create or replace function public.match_hour_label()
returns text language sql stable security definer set search_path = '' as $$
  select public.hour_label(public.match_minutes('start'))
$$;
revoke all on function public.match_hour_label() from public, anon, authenticated;

alter table public.rounds
  add column start_minutes smallint not null default public.match_minutes('start'),
  add column deadline_minutes smallint not null default public.match_minutes('deadline'),
  add constraint rounds_hours_check check (start_minutes between 0 and 1439 and deadline_minutes > start_minutes and deadline_minutes <= start_minutes + 180);

-- L'heure d'un match, celle de son soir.
create or replace function public.round_hour_label(p_match uuid)
returns text language sql stable security definer set search_path = '' as $$
  select public.hour_label(r.start_minutes) from public.matches m join public.rounds r on r.id = m.round_id where m.id = p_match
$$;
revoke all on function public.round_hour_label(uuid) from public, anon, authenticated;

-- L'organisateur change l'heure : elle vaut dès le prochain tirage, et la saison est prévenue.
create or replace function public.set_match_hours(p_start text, p_deadline text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_start integer;
  v_deadline integer;
  v_profile uuid;
begin
  perform public.assert_admin();
  if p_start !~ '^\d{2}:\d{2}$' or p_deadline !~ '^\d{2}:\d{2}$' then raise exception 'Heure invalide (attendu : 22:00)'; end if;
  v_start := split_part(p_start, ':', 1)::int * 60 + split_part(p_start, ':', 2)::int;
  v_deadline := split_part(p_deadline, ':', 1)::int * 60 + split_part(p_deadline, ':', 2)::int;
  if v_start >= 1440 or split_part(p_start, ':', 2)::int >= 60 or split_part(p_deadline, ':', 2)::int >= 60 then raise exception 'Heure invalide'; end if;
  if v_deadline <= v_start or v_deadline > v_start + 180 then
    raise exception 'La limite vient après l''heure du match, au plus 3 heures après';
  end if;
  insert into public.app_settings (key, value, updated_by, updated_at) values
    ('match_start', p_start, auth.uid(), now()), ('match_deadline', p_deadline, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  for v_profile in
    select distinct p.profile_id from public.participants p join public.tournaments t on t.id = p.tournament_id
     where t.status = 'active' and p.status = 'active'
  loop
    perform public.notify(v_profile, 'decision', 'Nouvel horaire des matchs',
      'Dès le prochain tirage : ' || public.hour_label(v_start) || ', limite ' || public.hour_label(v_deadline) || '.', '/');
  end loop;
end $$;
grant execute on function public.set_match_hours(text, text) to authenticated;

CREATE OR REPLACE FUNCTION public.settle_match_tokens(p_match uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.matches;
  v_date date;
  v_tz text;
  v_deadline integer;
  v_since date := (select value::date from public.app_settings where key = 'tokens_start');
  v_side record;
  v_reason text;
  v_want integer;
  v_have integer;
  v_on_time boolean;
  v_won boolean;
  v_opponent text;
  v_label text;
begin
  -- Jetons éteints : plus aucun jeton gagné (le solde est gardé).
  if not public.feature_on('tokens_enabled') then return; end if;
  select * into v_m from public.matches where id = p_match;
  if not found or v_since is null then return; end if;
  select r.play_date, t.timezone, r.deadline_minutes into v_date, v_tz, v_deadline
    from public.rounds r join public.tournaments t on t.id = v_m.tournament_id where r.id = v_m.round_id;
  if v_date is null then return; end if;

  v_on_time := v_m.status = 'validated' and v_m.declared_at is not null
           and v_m.declared_at <= (v_date + make_interval(mins => v_deadline)) at time zone v_tz;

  for v_side in
    select p.id as participant, p.profile_id, o.display_name as opponent
      from public.participants p
      join public.participants op on op.id = case when p.id = v_m.white_id then v_m.black_id else v_m.white_id end
      join public.profiles o on o.id = op.profile_id
     where p.id in (v_m.white_id, v_m.black_id)
  loop
    v_won := v_m.status = 'validated'
         and v_m.result = case when v_side.participant = v_m.white_id then 'white_win' else 'black_win' end;
    foreach v_reason in array array['on_time', 'win', 'streak'] loop
      v_want := 0;
      if v_date >= v_since and (v_m.stage is null or v_m.stage = 'duel') then
        v_want := case v_reason
          when 'on_time' then case when v_on_time then 1 else 0 end
          when 'win' then case when v_won then 2 else 0 end
          else case when v_won and public.win_streak_at(v_side.participant, p_match, v_since) % 3 = 0 then 3 else 0 end
        end;
      end if;
      select coalesce(sum(amount), 0) into v_have
        from public.token_moves where match_id = p_match and profile_id = v_side.profile_id and reason = v_reason;
      continue when v_want = v_have;
      v_label := case v_reason
        when 'on_time' then 'Match joué à l''heure'
        when 'win' then 'Victoire contre ' || v_side.opponent
        else '3 victoires de suite'
      end;
      if v_want < v_have then v_label := 'Correction : ' || lower(left(v_label, 1)) || substr(v_label, 2); end if;
      insert into public.token_moves (profile_id, amount, reason, match_id, label)
      values (v_side.profile_id, v_want - v_have, v_reason, p_match, v_label);
    end loop;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.postpone_match(p_match uuid, p_comment text DEFAULT NULL::text)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.matches;
  v_date date;
  v_profile uuid;
  v_body text;
begin
  perform public.assert_admin();
  select * into v_m from public.matches where id = p_match;
  v_date := public.shift_to_next_day(p_match);
  insert into public.match_results (match_id, action, actor_id, comment)
  values (p_match, 'admin_postpone', auth.uid(), nullif(trim(coalesce(p_comment, '')), ''));
  v_body := 'Votre match se joue demain à ' || public.round_hour_label(v_m.id) || '.' || coalesce(' ' || nullif(trim(coalesce(p_comment, '')), ''), '');
  for v_profile in select profile_id from public.participants where id in (v_m.white_id, v_m.black_id) loop
    perform public.notify(v_profile, 'draw_published', 'Match reporté à demain', v_body, '/matchs/' || p_match);
  end loop;
  return v_date;
end $function$;

CREATE OR REPLACE FUNCTION public.use_joker(p_match uuid)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_me uuid := auth.uid();
  v_m public.matches;
  v_joker public.shop_purchases;
  v_play date;
  v_tz text;
  v_date date;
  v_me_name text;
  v_other uuid;
begin
  if not public.feature_on('joker_enabled') then raise exception 'Le joker de report est éteint'; end if;
  if v_me is null then raise exception 'Connexion requise'; end if;
  select * into v_m from public.matches where id = p_match;
  if not found or not exists (select 1 from public.participants where id in (v_m.white_id, v_m.black_id) and profile_id = v_me) then
    raise exception 'Ce n''est pas ton match';
  end if;
  if v_m.stage is not null then raise exception 'Le joker ne sert que pour un match du classement général'; end if;
  select r.play_date, t.timezone into v_play, v_tz
    from public.rounds r join public.tournaments t on t.id = v_m.tournament_id where r.id = v_m.round_id;
  if v_play <> (now() at time zone v_tz)::date then raise exception 'Le joker sert le jour du match'; end if;
  if now() >= (v_play + time '18:00') at time zone v_tz then raise exception 'Trop tard : le joker se demande avant 18 h'; end if;

  select * into v_joker from public.shop_purchases
   where profile_id = v_me and item = 'joker' and month = public.shop_month() for update;
  if not found then raise exception 'Tu n''as pas de joker ce mois-ci'; end if;
  if v_joker.used_at is not null then raise exception 'Tu as déjà utilisé ton joker ce mois-ci'; end if;

  v_date := public.shift_to_next_day(p_match);
  update public.shop_purchases set used_at = now(), used_match = p_match where id = v_joker.id;
  insert into public.match_results (match_id, action, actor_id) values (p_match, 'joker', v_me);

  select display_name into v_me_name from public.profiles where id = v_me;
  select profile_id into v_other from public.participants
   where id in (v_m.white_id, v_m.black_id) and profile_id <> v_me;
  perform public.notify(v_other, 'draw_published', 'Match reporté à demain',
    v_me_name || ' a utilisé son joker : votre match se joue demain à ' || public.round_hour_label(p_match) || '.', '/matchs/' || p_match);
  return v_date;
end $function$;

CREATE OR REPLACE FUNCTION public.send_tickets(p_tournament uuid, p_play_date date, p_profiles uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      'Un duel contre une Ombre, ' || v_day || ' à ' || public.match_hour_label() || '. Choisis-la avant '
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
end $function$;

CREATE OR REPLACE FUNCTION public.choose_ticket(p_ticket uuid, p_place smallint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_k public.tickets;
  v_target uuid;
  v_my_place smallint;
  v_reason text;
  v_me text;
  v_white uuid;
  v_black uuid;
  v_match uuid;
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

  -- Le duel devient un match, le défiant a les Blancs.
  select id into v_white from public.participants where tournament_id = v_k.tournament_id and profile_id = auth.uid();
  select id into v_black from public.participants where tournament_id = v_k.tournament_id and profile_id = v_target;
  if v_white is null or v_black is null then raise exception 'Un des deux joueurs ne participe pas à la saison'; end if;
  insert into public.matches (tournament_id, round_id, white_id, black_id, stage)
  values (v_k.tournament_id, public.duel_round(v_k.tournament_id, v_k.play_date), v_white, v_black, 'duel')
  returning id into v_match;

  update public.tickets
     set target_place = p_place, target_profile = v_target, chosen_at = now(),
         match_id = v_match, attacker_place = v_my_place
   where id = p_ticket;

  select display_name into v_me from public.profiles where id = auth.uid();
  perform public.notify(v_target, 'ticket', v_me || ' te défie',
    'Pour ta place, la ' || p_place || case when p_place = 1 then 're' else 'e' end
      || ', ' || case extract(dow from v_k.play_date)::int when 3 then 'mercredi' else 'samedi' end
      || ' à ' || public.match_hour_label() || '. Une nulle te laisse ton masque.',
    '/matchs/' || v_match);
end $function$;

CREATE OR REPLACE FUNCTION public.publish_team_week(p_tournament uuid, p_start_date date, p_teams jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_offsets constant int[] := array[0, 2, 3, 5, 6];
  -- Rencontres de chaque soir : paires (équipe à domicile, équipe à l'extérieur).
  c_schedule constant int[] := array[1,6, 2,5, 3,4,  1,5, 4,6, 2,3,  1,4, 3,5, 2,6,  1,3, 2,4, 5,6,  1,2, 3,6, 4,5];
  c_team_count constant int := 6;
  c_bye_points constant int := 3;
  v_t public.tournaments;
  v_active uuid[];
  v_seen uuid[] := '{}';
  v_team jsonb;
  v_number int;
  v_list uuid[];
  v_sizes int[] := '{}';
  v_prev int;
  v_rating int;
  v_place int;
  v_pid uuid;
  v_team_id uuid;
  v_week uuid;
  v_week_number int;
  v_round uuid;
  v_ranks jsonb;
  v_home int;
  v_away int;
  v_ph uuid;
  v_pa uuid;
  v_white uuid;
  v_black uuid;
  v_key text;
  v_profile uuid;
  v_name text;
begin
  perform public.assert_admin();
  select * into v_t from public.tournaments where id = p_tournament for update;
  if not found or v_t.status <> 'active' then raise exception 'Le championnat n''est pas en cours'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and status = 'active') then
    raise exception 'La semaine en cours doit être clôturée avant la semaine des équipes';
  end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and kind = 'teams') then
    raise exception 'La semaine des équipes est déjà publiée';
  end if;
  if extract(isodow from p_start_date) <> 7 then raise exception 'La semaine doit commencer un dimanche'; end if;
  if exists (select 1 from public.weeks where tournament_id = p_tournament and start_date >= p_start_date) then
    raise exception 'Cette semaine a déjà été jouée';
  end if;
  if jsonb_array_length(coalesce(p_teams, '[]')) <> c_team_count then raise exception 'Il faut exactement 6 équipes'; end if;

  -- Les joueurs de la semaine : actifs, sans le Roi.
  select array_agg(p.id) into v_active
  from public.participants p
  where p.tournament_id = p_tournament and p.status = 'active'
    and not exists (select 1 from public.shadows s where s.tournament_id = p_tournament and s.place = 0 and s.profile_id = p.profile_id);

  -- Vérifier chaque équipe : numéro, joueurs uniques et actifs, échiquiers par note décroissante.
  for v_team in select * from jsonb_array_elements(p_teams) loop
    v_number := (v_team ->> 'number')::int;
    if v_number is null or v_number not between 1 and c_team_count then raise exception 'Numéro d''équipe invalide'; end if;
    select coalesce(array_agg(x::uuid order by ord), '{}') into v_list
    from jsonb_array_elements_text(coalesce(v_team -> 'members', '[]')) with ordinality as e(x, ord);
    v_prev := null;
    foreach v_pid in array v_list loop
      if not (v_pid = any (coalesce(v_active, '{}'))) or v_pid = any (v_seen) then raise exception 'Composition d''équipe invalide'; end if;
      v_seen := v_seen || v_pid;
      select rating into v_rating from public.participants where id = v_pid;
      if v_prev is not null and v_rating > v_prev then raise exception 'Les échiquiers vont de la meilleure note à la moins bonne'; end if;
      v_prev := v_rating;
    end loop;
    v_sizes := v_sizes || cardinality(v_list);
  end loop;
  if (select count(distinct (e ->> 'number')) from jsonb_array_elements(p_teams) e) <> c_team_count then
    raise exception 'Chaque équipe doit apparaître une fois';
  end if;
  if cardinality(v_seen) <> cardinality(coalesce(v_active, '{}')) then raise exception 'Chaque joueur actif doit être dans une équipe'; end if;
  if (select max(x) - min(x) from unnest(v_sizes) x) > 1 then raise exception 'Les équipes ne peuvent différer que d''un joueur'; end if;

  -- Les Ombres : la n et la n + 6 dans l'équipe n.
  for v_place in 1..12 loop
    select p.id into v_pid
    from public.shadows s join public.participants p on p.tournament_id = s.tournament_id and p.profile_id = s.profile_id
    where s.tournament_id = p_tournament and s.place = v_place and p.id = any (v_active);
    if found and not exists (
      select 1 from jsonb_array_elements(p_teams) e
      where (e ->> 'number')::int = (v_place - 1) % c_team_count + 1 and e -> 'members' ? v_pid::text
    ) then
      raise exception 'L''Ombre % doit jouer dans l''équipe %', v_place, (v_place - 1) % c_team_count + 1;
    end if;
  end loop;

  -- Enregistrer les équipes (celles d'un ancien mois sont remplacées).
  update public.participants set team_id = null, team_rank = null where tournament_id = p_tournament;
  delete from public.teams where tournament_id = p_tournament;
  for v_team in select * from jsonb_array_elements(p_teams) loop
    v_number := (v_team ->> 'number')::int;
    insert into public.teams (tournament_id, number, name) values (p_tournament, v_number, public.team_name(v_number))
    returning id into v_team_id;
    update public.participants p set team_id = v_team_id, team_rank = e.ord
    from jsonb_array_elements_text(v_team -> 'members') with ordinality as e(x, ord)
    where p.id = e.x::uuid;
  end loop;

  -- La semaine et ses 5 soirs.
  select coalesce(max(number), 0) + 1 into v_week_number from public.weeks where tournament_id = p_tournament;
  insert into public.weeks (tournament_id, number, start_date, published_by, kind)
  values (p_tournament, v_week_number, p_start_date, auth.uid(), 'teams') returning id into v_week;
  select jsonb_object_agg(participant_id, rank) into v_ranks from public.standings where tournament_id = p_tournament;

  for i in 1..5 loop
    insert into public.rounds (week_id, number, play_date) values (v_week, i, p_start_date + c_offsets[i]) returning id into v_round;
    for j in 0..2 loop
      v_home := c_schedule[(i - 1) * 6 + j * 2 + 1];
      v_away := c_schedule[(i - 1) * 6 + j * 2 + 2];
      for b in 1..greatest(
        (select count(*) from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament and t.number = v_home),
        (select count(*) from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament and t.number = v_away)
      ) loop
        select p.id into v_ph from public.participants p join public.teams t on t.id = p.team_id
          where t.tournament_id = p_tournament and t.number = v_home and p.team_rank = b;
        if not found then v_ph := null; end if;
        select p.id into v_pa from public.participants p join public.teams t on t.id = p.team_id
          where t.tournament_id = p_tournament and t.number = v_away and p.team_rank = b;
        if not found then v_pa := null; end if;

        if v_ph is null or v_pa is null then
          -- Échiquier vide : le joueur présent reçoit ses 3 points.
          insert into public.byes (round_id, participant_id, points) values (v_round, coalesce(v_ph, v_pa), c_bye_points);
          continue;
        end if;
        v_key := format('n%s-%sv%s-b%s', i, v_home, v_away, b);
        -- Échiquiers impairs : l'équipe à domicile commence avec les Blancs. La 2de partie inverse.
        if b % 2 = 1 then v_white := v_ph; v_black := v_pa; else v_white := v_pa; v_black := v_ph; end if;
        insert into public.matches (tournament_id, round_id, white_id, black_id, white_rank_at_draw, black_rank_at_draw, stage, leg, tie_key)
        values (p_tournament, v_round, v_white, v_black, (v_ranks ->> v_white::text)::int, (v_ranks ->> v_black::text)::int, 'team', 1, v_key),
               (p_tournament, v_round, v_black, v_white, (v_ranks ->> v_black::text)::int, (v_ranks ->> v_white::text)::int, 'team', 2, v_key);
      end loop;
    end loop;
  end loop;

  for v_profile, v_name in
    select p.profile_id, t.name from public.participants p join public.teams t on t.id = p.team_id where t.tournament_id = p_tournament
  loop
    perform public.notify(v_profile, 'draw_published', 'Tu joues pour ' || v_name,
      'La semaine des équipes commence dimanche à ' || public.match_hour_label() || ' : deux parties de blitz par soir.', '/');
  end loop;
  return v_week;
end $function$;

CREATE OR REPLACE FUNCTION public.settle_election(p_tournament uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      perform public.notify(v_member, 'decision', v_name || ' est votre élu', 'Il défie une Ombre basse ce soir, ' || public.match_hour_label() || '.', '/');
    end loop;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.settle_title_duels(p_tournament uuid, p_round text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_w record;
  v_kind text := case p_round when 'elus' then 'elected' else 'title' end;
  v_choosers uuid[];
  v_places smallint[];
  v_c record;
  v_targets uuid[];
  v_best int;
  v_pick smallint;
  v_holder uuid;
  v_order smallint[];
  v_p smallint;
  v_rest uuid[];
  v_match uuid;
  v_name text;
  v_by_default boolean;
begin
  select * into v_w from public.title_window(p_tournament, p_round);
  if v_w.closes is null or now() < v_w.closes then return; end if;
  -- Si personne n'a ouvert l'app depuis midi, le vote n'est pas encore dépouillé.
  if p_round = 'elus' then perform public.settle_election(p_tournament); end if;
  perform pg_advisory_xact_lock(hashtext('title' || p_tournament::text || p_round));
  if exists (select 1 from public.tickets where tournament_id = p_tournament and play_date = v_w.play_date and kind = v_kind) then return; end if;
  perform 1 from public.shadows where tournament_id = p_tournament for update;

  select array_agg(c.profile_id order by c.serve) into v_choosers from public.title_choosers(p_tournament, p_round) c;
  select array_agg(t.profile_id order by t.place) into v_targets from public.title_targets(p_tournament, p_round) t;
  if v_choosers is null or v_targets is null then return; end if;

  for v_c in select c.* from public.title_choosers(p_tournament, p_round) c order by c.serve loop
    v_rest := v_choosers[v_c.serve + 1:];
    v_best := public.title_max_match(p_tournament, v_choosers[v_c.serve:], v_targets);
    select p.places into v_places from public.title_picks p
      where p.tournament_id = p_tournament and p.round = p_round and p.chooser_id = v_c.profile_id;
    -- Son ordre d'abord, puis les places restantes de la mieux placée à la moins bien placée.
    select coalesce(v_places, '{}') || coalesce(array_agg(t.place order by t.place) filter (where not t.place = any (coalesce(v_places, '{}'))), '{}')
      into v_order from public.title_targets(p_tournament, p_round) t;
    v_pick := null;
    foreach v_p in array v_order loop
      select t.profile_id into v_holder from public.title_targets(p_tournament, p_round) t where t.place = v_p;
      if v_holder = any (v_targets) and public.title_allowed(p_tournament, v_c.profile_id, v_holder)
         and 1 + public.title_max_match(p_tournament, v_rest, array_remove(v_targets, v_holder)) = v_best then
        v_pick := v_p;
        exit;
      end if;
    end loop;
    if v_pick is null then continue; end if;  -- aucun adversaire possible
    v_targets := array_remove(v_targets, v_holder);
    v_by_default := v_places is null or not (v_pick = any (v_places));

    insert into public.matches (tournament_id, round_id, white_id, black_id, stage)
    values (p_tournament, public.title_round(p_tournament, v_w.play_date),
            (select id from public.participants where tournament_id = p_tournament and profile_id = v_c.profile_id),
            (select id from public.participants where tournament_id = p_tournament and profile_id = v_holder), 'duel')
    returning id into v_match;
    insert into public.tickets (tournament_id, play_date, kind, profile_id, wins, played, choose_until,
                                target_place, target_profile, chosen_at, match_id, attacker_place)
    values (p_tournament, v_w.play_date, v_kind, v_c.profile_id, 0, 0, v_w.closes,
            v_pick, v_holder, now(), v_match, v_c.place);

    select display_name into v_name from public.profiles where id = v_holder;
    perform public.notify(v_c.profile_id, 'ticket', 'Ce soir, ' || public.match_hour_label() || ' : ' || v_name,
      case when v_by_default then 'Tu n''avais pas classé à temps : l''app a choisi la mieux placée libre.'
           else 'Ton duel pour la place de la ' || v_pick || 'e. Tu as les Blancs.' end,
      '/matchs/' || v_match);
    select display_name into v_name from public.profiles where id = v_c.profile_id;
    perform public.notify(v_holder, 'ticket', v_name || ' te défie',
      'Pour ta place, la ' || v_pick || case when v_pick = 1 then 're' else 'e' end || ', ce soir à ' || public.match_hour_label() || '. Une nulle te laisse ton masque.',
      '/matchs/' || v_match);
  end loop;
end $function$;
