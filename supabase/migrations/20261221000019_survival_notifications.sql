-- =====================================================================
-- Chess IR — notifications de la Survie, plus parlantes
-- =====================================================================
-- * Au tirage : chaque joueur reçoit le nom de son adversaire, sa couleur,
--   et « ⚡ Exploit possible » quand l'adversaire est noté 300+ au-dessus.
--   Le lien ouvre directement le match.
-- * Après une défaite validée : alerte « plus qu'un cœur », ou annonce de
--   l'élimination (avec la suite : la Coupe des Challengers).
-- Aucune donnée existante n'est modifiée.
-- =====================================================================

create or replace function public.add_christmas_round(p_week uuid, p_round smallint, p_play_date date, p_matches jsonb, p_bye uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w public.weeks;
  v_t public.tournaments;
  v_round uuid;
  v_m jsonb;
  v_white public.participants;
  v_black public.participants;
  v_event text;
  v_stage text;
  v_profile uuid;
  v_label text;
  v_alive uuid[];
  v_id uuid;
  v_wr int;
  v_br int;
  v_body text;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.kind <> 'christmas' or v_w.status <> 'active' then raise exception 'Semaine de Noël introuvable ou clôturée'; end if;
  select * into v_t from public.tournaments where id = v_w.tournament_id;
  if p_round not between 1 and 20 then raise exception 'Ronde invalide'; end if;
  if p_play_date < v_w.start_date or p_play_date > v_w.start_date + 10 then raise exception 'Date hors de la semaine de Noël'; end if;

  select id into v_round from public.rounds where week_id = p_week and number = p_round;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (p_week, p_round, p_play_date) returning id into v_round;
  end if;

  select coalesce(array_agg(s.participant_id), '{}') into v_alive
    from public.survival_table(v_w.tournament_id) s where s.hearts > 0;

  for v_m in select * from jsonb_array_elements(coalesce(p_matches, '[]')) loop
    select * into v_white from public.participants where id = (v_m ->> 'white')::uuid;
    select * into v_black from public.participants where id = (v_m ->> 'black')::uuid;
    v_event := v_m ->> 'event';
    v_stage := v_m ->> 'stage';
    if v_white.id is null or v_black.id is null or v_white.id = v_black.id
       or v_white.tournament_id <> v_w.tournament_id or v_black.tournament_id <> v_w.tournament_id
       or v_white.status <> 'active' or v_black.status <> 'active' then
      raise exception 'Match invalide';
    end if;
    if v_event = 'survival' then
      if v_stage <> 'survival' then raise exception 'Match de Survie invalide'; end if;
      if not (v_white.id = any (v_alive)) or not (v_black.id = any (v_alive)) then
        raise exception 'Un joueur éliminé ne joue plus de match de Survie';
      end if;
    elsif v_event = 'clash' then
      if v_white.christmas_event is null or v_black.christmas_event is null or v_white.christmas_event = v_black.christmas_event then
        raise exception 'Le Choc des Couronnes oppose des joueurs de compétitions différentes';
      end if;
    elsif v_white.christmas_event is distinct from v_event or v_black.christmas_event is distinct from v_event then
      raise exception 'Match invalide : les deux joueurs doivent être qualifiés dans cette compétition';
    end if;
    if v_stage not in ('tiebreak', 'challenge', 'revenge', 'clash') and exists (
      select 1 from public.matches where round_id = v_round and stage not in ('tiebreak', 'challenge', 'revenge', 'clash')
         and (white_id in (v_white.id, v_black.id) or black_id in (v_white.id, v_black.id))
    ) then
      raise exception 'Un joueur ne peut jouer qu''un match par ronde (ronde %)', p_round;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, event, stage, leg, tie_key)
    values (v_w.tournament_id, v_round, v_white.id, v_black.id, v_event, v_stage,
            nullif(v_m ->> 'leg', '')::smallint, v_m ->> 'tie_key')
    returning id, white_rating_at_draw, black_rating_at_draw into v_id, v_wr, v_br;

    v_label := case v_event
      when 'survival' then 'La Survie · tour ' || p_round
      when 'kings' then case when v_stage in ('ticket', 'challenge', 'revenge') then 'Couronne des Rois' else 'Tournoi des Rois' end
      when 'challengers' then case when v_stage in ('ticket', 'challenge', 'revenge') then 'Couronne des Challengers' else 'Coupe des Challengers' end
      else 'Choc des Couronnes' end;
    if v_event <> 'survival' then
      v_label := v_label || ' · ' ||
        case v_stage when 'qf' then 'quart de finale' when 'sf' then 'demi-finale' when 'final' then 'FINALE'
                     when 'third' then 'match pour la 3e place' when 'barrage' then 'barrage'
                     when 'tiebreak' then 'partie de départage' when 'ticket' then 'manche à tickets'
                     when 'challenge' then 'défi pour la couronne' when 'revenge' then 'revanche du champion'
                     when 'clash' then 'le grand match du 31' else 'match' end;
    end if;
    -- Une notification personnelle par joueur : adversaire, couleur, exploit possible.
    v_body := 'Contre ' || (select display_name from public.profiles where id = v_black.profile_id) || ', avec les Blancs.';
    if v_event = 'survival' and v_wr is not null and v_br is not null and v_br - v_wr >= 300 then
      v_body := v_body || ' ⚡ Exploit possible : gagne et récupère un cœur.';
    end if;
    perform public.notify(v_white.profile_id, 'draw_published', v_label, v_body, '/matchs/' || v_id);
    v_body := 'Contre ' || (select display_name from public.profiles where id = v_white.profile_id) || ', avec les Noirs.';
    if v_event = 'survival' and v_wr is not null and v_br is not null and v_wr - v_br >= 300 then
      v_body := v_body || ' ⚡ Exploit possible : gagne et récupère un cœur.';
    end if;
    perform public.notify(v_black.profile_id, 'draw_published', v_label, v_body, '/matchs/' || v_id);
  end loop;

  -- Exempt de la Survie : aucun cœur perdu, aucune victoire ; points d'exempt du championnat.
  if p_bye is not null then
    if not (p_bye = any (v_alive)) then raise exception 'L''exempt doit être un joueur encore en vie'; end if;
    if exists (select 1 from public.matches where round_id = v_round and p_bye in (white_id, black_id)) then
      raise exception 'L''exempt ne peut pas jouer cette ronde';
    end if;
    insert into public.byes (round_id, participant_id, points) values (v_round, p_bye, v_t.bye_points);
    select profile_id into v_profile from public.participants where id = p_bye;
    perform public.notify(v_profile, 'draw_published', 'La Survie · tour ' || p_round, 'Tu es exempt ce tour : aucun cœur perdu.', '/matchs');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Défaite en Survie : dernier cœur ou élimination
-- ---------------------------------------------------------------------
create or replace function public.notify_survival_loss() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_loser uuid;
  v_hearts int;
  v_profile uuid;
begin
  if new.stage <> 'survival' or new.status <> 'validated' or new.result is null or new.result = 'draw' then return new; end if;
  if old.status = 'validated' and old.result is not distinct from new.result then return new; end if;
  v_loser := case when new.result = 'white_win' then new.black_id else new.white_id end;
  select s.hearts into v_hearts from public.survival_table(new.tournament_id) s where s.participant_id = v_loser;
  select profile_id into v_profile from public.participants where id = v_loser;
  if v_hearts = 0 then
    perform public.notify(v_profile, 'standings_updated', '💔 Éliminé de la Survie',
      'Tu joueras la Coupe des Challengers jeudi 24 : rien n''est perdu !', '/classement');
  elsif v_hearts = 1 then
    perform public.notify(v_profile, 'standings_updated', '⚠️ Plus qu''un cœur',
      'Prochaine défaite = élimination. ⚡ Un exploit te rendrait un cœur.', '/classement');
  end if;
  return new;
end $$;

create trigger matches_survival_loss after update on public.matches
  for each row execute function public.notify_survival_loss();
