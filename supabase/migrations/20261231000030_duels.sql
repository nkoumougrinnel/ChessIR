-- =====================================================================
-- Chess IR — le duel pour un masque (janvier 2027, lot 2)
-- =====================================================================
-- Quand le joueur choisit son Ombre, le duel devient un match (stage
-- 'duel') le soir du ticket, à 22 h : défi, direct, résultat, contestation
-- et décision de l'organisateur marchent comme pour un match ordinaire.
--
-- * Le défiant a les Blancs. S'il gagne, les deux échangent leurs places ;
--   un Éveillé qui gagne prend la place, l'Ombre battue redevient Éveillée.
--   Une nulle laisse le masque à l'Ombre. Pas de revanche automatique.
-- * Absences, par la décision de l'organisateur : Ombre absente → victoire
--   du défiant (elle perd son masque) ; défiant absent → victoire de
--   l'Ombre ; les deux absents → « non joué », l'Ombre garde son masque.
-- * Un duel ne compte ni pour le classement ni pour la note.
-- * Une correction qui retire la victoire du défiant remet les places
--   comme avant, si personne ne les a changées depuis.
--
-- Sans risque pour l'ancienne version de l'app : les duels n'existent pas
-- encore, et les définitions reprises ne changent que pour eux.
-- =====================================================================

alter table public.matches drop constraint if exists matches_stage_check;
alter table public.matches add constraint matches_stage_check check (stage in (
  'qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge', 'revenge',
  'clash', 'rr', 'third', 'survival', 'barrage', 'duel'
));

alter table public.tickets
  add column match_id       uuid references public.matches (id) on delete set null,
  add column attacker_place smallint check (attacker_place between 1 and 12);  -- null = Éveillé

-- ---------------------------------------------------------------------
-- Un duel ne donne ni résultat compté ni points (comme une partie de départage) :
-- le classement, le classement de la semaine et les distinctions l'ignorent.
-- La colonne stage est ajoutée à la fin, pour que l'écran reconnaisse un duel.
-- ---------------------------------------------------------------------
create or replace view public.participant_games with (security_invoker = true) as
SELECT m.id AS match_id,
    m.tournament_id,
    w.id AS week_id,
    w.number AS week_number,
    r.number AS round_number,
    r.play_date,
    s.participant_id,
    s.opponent_id,
    s.color,
    m.status,
    m.result,
    m.declared_result,
    m.declared_by,
    s.own_rank_at_draw,
    s.opponent_rank_at_draw,
        CASE
            WHEN m.status = 'validated'::text AND (m.stage IS NULL OR m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text])) THEN
            CASE
                WHEN m.result = 'draw'::text THEN 'D'::text
                WHEN (m.result = 'white_win'::text) = (s.color = 'white'::text) THEN 'W'::text
                ELSE 'L'::text
            END
            ELSE NULL::text
        END AS outcome,
        CASE
            WHEN m.status = 'validated'::text AND (m.stage IS NULL OR m.stage <> ALL (ARRAY['tiebreak'::text, 'duel'::text])) THEN
            CASE
                WHEN m.result = 'draw'::text THEN 1
                WHEN (m.result = 'white_win'::text) = (s.color = 'white'::text) THEN 3
                ELSE 0
            END
            ELSE NULL::integer
        END AS points,
    m.stage
   FROM matches m
     JOIN rounds r ON r.id = m.round_id
     JOIN weeks w ON w.id = r.week_id
     CROSS JOIN LATERAL ( VALUES (m.white_id,m.black_id,'white'::text,m.white_rank_at_draw,m.black_rank_at_draw), (m.black_id,m.white_id,'black'::text,m.black_rank_at_draw,m.white_rank_at_draw)) s(participant_id, opponent_id, color, own_rank_at_draw, opponent_rank_at_draw);

-- ---------------------------------------------------------------------
-- La note ne bouge pas après un duel. (Reprise à l'identique, sauf la 1re condition.)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_rating_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_old public.rating_changes;
  v_w integer;
  v_b integer;
  v_expected numeric;
  v_score numeric;
  v_delta integer;
  v_week_number integer;
  v_k smallint;
begin
  if new.stage in ('tiebreak', 'duel') then return new; end if;  -- ni départage ni duel ne changent la note

  -- Retrait de l'effet précédent (correction ou remise à jouer), avec les écarts enregistrés.
  if old.status = 'validated' and (new.status <> 'validated' or new.result is distinct from old.result) then
    select * into v_old from public.rating_changes where match_id = old.id;
    if found then
      update public.participants set rating = rating - v_old.white_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.white_id;
      update public.participants set rating = rating - v_old.black_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.black_id;
      delete from public.rating_changes where match_id = old.id;
    end if;
  end if;

  if new.status = 'validated' and new.result is not null
     and (old.status <> 'validated' or new.result is distinct from old.result) then
    select rating into v_w from public.participants where id = new.white_id;
    select rating into v_b from public.participants where id = new.black_id;
    if v_w is null or v_b is null then return new; end if;

    select w.number into v_week_number
      from public.rounds r join public.weeks w on w.id = r.week_id
     where r.id = new.round_id;
    v_k := 32;
    if v_week_number = 1 then v_k := 60; end if;

    v_expected := 1 / (1 + power(10, (v_b - v_w) / 400.0));
    v_score := case new.result when 'white_win' then 1 when 'draw' then 0.5 else 0 end;
    v_delta := round(v_k * (v_score - v_expected));
    update public.participants set rating = greatest(100, rating + v_delta), rating_games = rating_games + 1 where id = new.white_id;
    update public.participants set rating = greatest(100, rating - v_delta), rating_games = rating_games + 1 where id = new.black_id;
    insert into public.rating_changes (match_id, white_id, black_id, white_before, black_before, white_delta, black_delta, k_factor)
    values (new.id, new.white_id, new.black_id, v_w, v_b, v_delta, -v_delta, v_k);
  end if;
  return new;
end $function$;

-- ---------------------------------------------------------------------
-- La clôture d'une semaine laisse les duels tranquilles : un duel du samedi se
-- joue le soir même, même si la semaine est clôturée l'après-midi.
-- (Reprise à l'identique, sauf les trois conditions sur le duel.)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.close_week(p_week uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_w public.weeks;
  v_prev uuid;
  v_r record;
  v_best int;
  v_profile uuid;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.status <> 'active' then raise exception 'Semaine introuvable ou déjà clôturée'; end if;
  perform 1 from public.tournaments where id = v_w.tournament_id for update;

  if exists (select 1 from public.matches m join public.rounds r on r.id = m.round_id
             where r.week_id = p_week and m.status in ('pending','disputed') and m.stage is distinct from 'duel') then
    raise exception 'Des résultats sont en attente ou contestés : arbitrez-les avant de clôturer';
  end if;

  -- Les matchs jamais déclarés sont marqués « non joué » : 0 point, aucun vainqueur.
  -- L'administrateur peut toujours corriger ensuite.
  insert into public.match_results (match_id, action, actor_id, comment)
  select m.id, 'admin_unplayed', auth.uid(), 'Non déclaré à la clôture de la semaine'
  from public.matches m join public.rounds r on r.id = m.round_id
  where r.week_id = p_week and m.status = 'scheduled' and m.stage is distinct from 'duel';
  update public.matches m set status = 'unplayed'
  from public.rounds r where r.id = m.round_id and r.week_id = p_week and m.status = 'scheduled'
    and m.stage is distinct from 'duel';  -- un duel du samedi se joue même si la semaine est clôturée

  update public.weeks set status = 'closed', closed_at = now() where id = p_week;

  insert into public.standings_snapshots (week_id, participant_id, rank, points)
  select p_week, participant_id, rank, points from public.standings where tournament_id = v_w.tournament_id;

  select id into v_prev from public.weeks
  where tournament_id = v_w.tournament_id and number = v_w.number - 1;

  -- Champion de la semaine (ex aequo possibles).
  select max(points) into v_best from public.week_standings where week_id = p_week;
  if v_best > 0 then
    for v_r in select participant_id from public.week_standings where week_id = p_week and points = v_best loop
      perform public.grant_achievement(v_r.participant_id, 'week_champion', p_week);
    end loop;
  end if;

  -- Chevalier surprise : plus grand écart de classement (≥ 3 places) battu,
  -- ou, en semaine 1, écart d'Elo déclaré ≥ 200.
  for v_r in
    with wins as (
      select pg.participant_id, pg.match_id,
             coalesce(pg.own_rank_at_draw - pg.opponent_rank_at_draw, 0) as rank_gap,
             coalesce(op.initial_elo - me.initial_elo, 0) as elo_gap
      from public.participant_games pg
      join public.participants me on me.id = pg.participant_id
      join public.participants op on op.id = pg.opponent_id
      where pg.week_id = p_week and pg.outcome = 'W'
    ), eligible as (
      select *, case when rank_gap >= 3 then rank_gap * 1000 + elo_gap
                     when elo_gap >= 200 then elo_gap else null end as surprise
      from wins
    )
    select participant_id, match_id from eligible
    where surprise is not null and surprise = (select max(surprise) from eligible)
  loop
    perform public.grant_achievement(v_r.participant_id, 'surprise_knight', p_week, v_r.match_id);
  end loop;

  -- Meilleure progression et première remontée (comparaison avec la semaine précédente).
  if v_prev is not null then
    select max(o.rank - n.rank) into v_best
    from public.standings_snapshots n
    join public.standings_snapshots o on o.participant_id = n.participant_id and o.week_id = v_prev
    where n.week_id = p_week;
    for v_r in
      select n.participant_id, o.rank - n.rank as gain
      from public.standings_snapshots n
      join public.standings_snapshots o on o.participant_id = n.participant_id and o.week_id = v_prev
      where n.week_id = p_week and o.rank > n.rank
    loop
      perform public.grant_achievement(v_r.participant_id, 'first_climb', null);
      if v_r.gain = v_best then
        perform public.grant_achievement(v_r.participant_id, 'best_progress', p_week);
      end if;
    end loop;
  end if;

  -- Série gagnante : plus longue série de victoires en cours (≥ 3).
  for v_r in
    with ordered as (
      select participant_id, outcome,
             row_number() over (partition by participant_id order by week_number desc, round_number desc) as rn
      from public.participant_games
      where tournament_id = v_w.tournament_id and outcome is not null
    ), streaks as (
      select participant_id,
             coalesce(min(rn) filter (where outcome <> 'W') - 1, max(rn)) as streak
      from ordered group by participant_id
    )
    select participant_id from streaks
    where streak >= 3 and streak = (select max(streak) from streaks)
  loop
    perform public.grant_achievement(v_r.participant_id, 'win_streak', p_week);
  end loop;

  for v_profile in select profile_id from public.participants where tournament_id = v_w.tournament_id loop
    perform public.notify(v_profile, 'standings_updated', 'Semaine ' || v_w.number || ' clôturée',
      'Le classement et les distinctions de la semaine sont disponibles.', '/classement');
  end loop;
end $function$;

-- ---------------------------------------------------------------------
-- Le tour d'un soir de duel : dans la semaine du soir (même clôturée),
-- numéro 10 + jour (13 le mercredi, 16 le samedi), pour ne pas gêner les
-- tours 1 à 3 du tirage.
-- ---------------------------------------------------------------------
create or replace function public.duel_round(p_tournament uuid, p_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_week uuid;
  v_round uuid;
  v_number smallint := 10 + extract(dow from p_date)::smallint;
begin
  select w.id into v_week from public.weeks w
  where w.tournament_id = p_tournament and p_date between w.start_date and w.start_date + 6
  order by w.number desc limit 1;
  if v_week is null then raise exception 'Le tirage de cette semaine n''est pas encore publié'; end if;
  select r.id into v_round from public.rounds r where r.week_id = v_week and r.number = v_number;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (v_week, v_number, p_date) returning id into v_round;
  end if;
  return v_round;
end $$;

-- ---------------------------------------------------------------------
-- choose_ticket : comme avant, puis le duel devient un match (défiant
-- avec les Blancs). Reprise de la version précédente, avec la fin ajoutée.
-- ---------------------------------------------------------------------
create or replace function public.choose_ticket(p_ticket uuid, p_place smallint)
returns void language plpgsql security definer set search_path = '' as $$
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
      || ' à 22 h. Une nulle te laisse ton masque.',
    '/matchs/' || v_match);
end $$;

-- ---------------------------------------------------------------------
-- L'échange des places après un duel gagné par le défiant (p_forward),
-- ou son retour en arrière après une correction.
-- ---------------------------------------------------------------------
create or replace function public.apply_duel_swap(p_match uuid, p_forward boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_k public.tickets;
  v_attacker_name text;
  v_target_name text;
  v_place_label text;
begin
  select * into v_k from public.tickets where match_id = p_match;
  if not found then return; end if;
  perform 1 from public.shadows where tournament_id = v_k.tournament_id for update;
  v_place_label := 'la ' || v_k.target_place || case when v_k.target_place = 1 then 're' else 'e' end;

  if p_forward then
    -- La cible doit encore tenir la place disputée.
    if not exists (select 1 from public.shadows where tournament_id = v_k.tournament_id
                   and place = v_k.target_place and profile_id = v_k.target_profile) then return; end if;
    delete from public.shadows where tournament_id = v_k.tournament_id and profile_id in (v_k.profile_id, v_k.target_profile);
    insert into public.shadows (tournament_id, place, profile_id) values (v_k.tournament_id, v_k.target_place, v_k.profile_id);
    if v_k.attacker_place is not null then
      insert into public.shadows (tournament_id, place, profile_id) values (v_k.tournament_id, v_k.attacker_place, v_k.target_profile);
    end if;
    select display_name into v_attacker_name from public.profiles where id = v_k.profile_id;
    select display_name into v_target_name from public.profiles where id = v_k.target_profile;
    perform public.notify(v_k.profile_id, 'result_confirmed', 'Tu prends ' || v_place_label,
      'Tu as battu ' || v_target_name || ' : son masque est à toi.', '/ombres/' || v_k.target_place);
    perform public.notify(v_k.target_profile, 'result_confirmed', v_attacker_name || ' a pris ta place',
      case when v_k.attacker_place is null then 'Tu redeviens Éveillé. Gagne des matchs pour revenir avec un ticket.'
           else 'Tu portes maintenant le masque de la ' || v_k.attacker_place || 'e.' end,
      '/ombres');
  else
    -- Retour en arrière seulement si personne n'a changé ces places depuis.
    if not exists (select 1 from public.shadows where tournament_id = v_k.tournament_id
                   and place = v_k.target_place and profile_id = v_k.profile_id) then return; end if;
    if v_k.attacker_place is not null and not exists (
         select 1 from public.shadows where tournament_id = v_k.tournament_id
         and place = v_k.attacker_place and profile_id = v_k.target_profile) then return; end if;
    if v_k.attacker_place is null and exists (
         select 1 from public.shadows where tournament_id = v_k.tournament_id and profile_id = v_k.target_profile) then return; end if;
    delete from public.shadows where tournament_id = v_k.tournament_id and profile_id in (v_k.profile_id, v_k.target_profile);
    insert into public.shadows (tournament_id, place, profile_id) values (v_k.tournament_id, v_k.target_place, v_k.target_profile);
    if v_k.attacker_place is not null then
      insert into public.shadows (tournament_id, place, profile_id) values (v_k.tournament_id, v_k.attacker_place, v_k.profile_id);
    end if;
  end if;
end $$;

create or replace function public.on_duel_result()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_was boolean := old.status = 'validated' and old.result = 'white_win';
  v_is boolean := new.status = 'validated' and new.result = 'white_win';
begin
  if new.stage is distinct from 'duel' or v_was = v_is then return new; end if;
  perform public.apply_duel_swap(new.id, v_is);
  return new;
end $$;

drop trigger if exists matches_duel_result on public.matches;
create trigger matches_duel_result after update of status, result on public.matches
  for each row execute function public.on_duel_result();

revoke all on function public.duel_round(uuid, date) from public, anon, authenticated;
revoke all on function public.apply_duel_swap(uuid, boolean) from public, anon, authenticated;
revoke all on function public.on_duel_result() from public, anon, authenticated;
revoke all on function public.choose_ticket(uuid, smallint) from public, anon;
grant execute on function public.choose_ticket(uuid, smallint) to authenticated;
