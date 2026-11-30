-- =====================================================================
-- Chess IR — DECEMBER CROWN, phase 4 : La Course aux Couronnes (26 → 31/12)
-- =====================================================================
-- Prolonge la semaine de Noël jusqu'au 31/12 (journées 6 à 11) :
--   6-7  (sam. 26, dim. 27) manches à tickets ;
--   8-10 (lun. 28 → mer. 30) défis contre le porteur de la couronne ;
--   11   (jeu. 31) revanche éventuelle du champion, puis le Choc des Couronnes.
-- Le porteur peut jouer plusieurs défis le même jour (2 par jour côté Challengers).
-- Badges : désactivation de 4 anciens (sans toucher à l'historique) et 7 nouveaux titres.
-- =====================================================================

alter table public.rounds drop constraint rounds_number_check;
alter table public.rounds add constraint rounds_number_check check (number between 1 and 12);

alter table public.matches drop constraint matches_event_check;
alter table public.matches add constraint matches_event_check check (event in ('kings', 'challengers', 'clash'));
alter table public.matches drop constraint matches_stage_check;
alter table public.matches add constraint matches_stage_check
  check (stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement', 'tiebreak', 'ticket', 'challenge', 'revenge', 'clash'));

-- ---------------------------------------------------------------------
-- Passage à la phase des couronnes (pendant la semaine de Noël, qui reste ouverte)
-- ---------------------------------------------------------------------
create or replace function public.start_crowns(p_tournament uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.tournaments set phase = 'crowns'
   where id = p_tournament and status = 'active' and phase = 'christmas';
  if not found then raise exception 'Les Tournois de Noël doivent être en cours'; end if;
end $$;

-- ---------------------------------------------------------------------
-- Ajout de matchs (journées 1 à 11). Le Choc des Couronnes (event = 'clash')
-- oppose deux joueurs de compétitions différentes. Hors tickets et étapes de
-- tableau, un même joueur peut jouer plusieurs fois le même jour (porteur de couronne).
-- ---------------------------------------------------------------------
create or replace function public.add_christmas_matches(p_week uuid, p_round smallint, p_matches jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_w public.weeks;
  v_round uuid;
  v_m jsonb;
  v_white public.participants;
  v_black public.participants;
  v_event text;
  v_stage text;
  v_profile uuid;
  v_label text;
begin
  perform public.assert_admin();
  select * into v_w from public.weeks where id = p_week for update;
  if not found or v_w.kind <> 'christmas' or v_w.status <> 'active' then raise exception 'Semaine de Noël introuvable ou clôturée'; end if;
  if p_round not between 1 and 11 then raise exception 'Journée invalide'; end if;

  select id into v_round from public.rounds where week_id = p_week and number = p_round;
  if v_round is null then
    insert into public.rounds (week_id, number, play_date) values (p_week, p_round, v_w.start_date + (p_round - 1))
    returning id into v_round;
  end if;

  for v_m in select * from jsonb_array_elements(coalesce(p_matches, '[]')) loop
    select * into v_white from public.participants where id = (v_m ->> 'white')::uuid;
    select * into v_black from public.participants where id = (v_m ->> 'black')::uuid;
    v_event := v_m ->> 'event';
    v_stage := v_m ->> 'stage';
    if v_white.id is null or v_black.id is null or v_white.id = v_black.id
       or v_white.tournament_id <> v_w.tournament_id or v_black.tournament_id <> v_w.tournament_id then
      raise exception 'Match invalide';
    end if;
    if v_event = 'clash' then
      if v_white.christmas_event is null or v_black.christmas_event is null or v_white.christmas_event = v_black.christmas_event then
        raise exception 'Le Choc des Couronnes oppose un joueur de chaque compétition';
      end if;
    elsif v_white.christmas_event is distinct from v_event or v_black.christmas_event is distinct from v_event then
      raise exception 'Match invalide : les deux joueurs doivent être qualifiés dans cette compétition';
    end if;
    if v_stage not in ('tiebreak', 'challenge', 'revenge', 'clash') and exists (
      select 1 from public.matches where round_id = v_round and stage not in ('tiebreak', 'challenge', 'revenge', 'clash')
         and (white_id in (v_white.id, v_black.id) or black_id in (v_white.id, v_black.id))
    ) then
      raise exception 'Un joueur ne peut jouer qu''un match par journée (journée %)', p_round;
    end if;
    insert into public.matches (tournament_id, round_id, white_id, black_id, event, stage, leg, tie_key)
    values (v_w.tournament_id, v_round, v_white.id, v_black.id, v_event, v_stage,
            nullif(v_m ->> 'leg', '')::smallint, v_m ->> 'tie_key');

    v_label := case v_event when 'kings' then 'Couronne des Rois' when 'clash' then 'Choc des Couronnes'
                            else 'Couronne des Challengers' end || ' · ' ||
               case v_stage when 'qf' then 'quart de finale' when 'sf' then 'demi-finale' when 'semi' then 'demi-finale'
                            when 'final' then 'FINALE' when 'placement' then 'match de classement'
                            when 'tiebreak' then 'partie décisive (blitz)' when 'ticket' then 'manche à tickets'
                            when 'challenge' then 'défi pour la couronne' when 'revenge' then 'revanche du champion'
                            when 'clash' then 'le grand match du 31' else 'tour ' || p_round end;
    if v_event in ('kings', 'challengers') and v_stage in ('qf', 'sf', 'final', 'swiss', 'semi', 'placement') then
      v_label := replace(replace(v_label, 'Couronne des Rois', 'Tournoi des Rois'), 'Couronne des Challengers', 'Coupe des Challengers');
    end if;
    for v_profile in select profile_id from public.participants where id in (v_white.id, v_black.id) loop
      perform public.notify(v_profile, 'draw_published', v_label, 'Votre adversaire est connu : bonne partie !', '/matchs');
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Badges : désactivation (historique conservé) et nouveaux titres
-- ---------------------------------------------------------------------
alter table public.achievements add column active boolean not null default true;
update public.achievements set active = false where code in ('best_progress', 'first_climb', 'win_streak', 'beat_leader');

insert into public.achievements (code, kind, name, description, icon, sort_order) values
  ('king_of_chessir',      'distinction', 'Roi de Chess IR',          'Vainqueur du Tournoi des Rois (25 décembre).', 'crown', 5),
  ('challengers_champion', 'distinction', 'Champion des Challengers', 'Vainqueur de la Coupe des Challengers (25 décembre).', 'swords', 6),
  ('team_champions',       'distinction', 'Champions d''équipe',      'Membre de l''équipe championne de la Guerre des Équipes.', 'flag', 7),
  ('clash_winner',         'distinction', 'Vainqueur du Choc',        'Vainqueur du Choc des Couronnes du 31 décembre.', 'flame', 8),
  ('golden_ticket',        'badge', 'Ticket d''or',            'Gagner un ticket pour défier un porteur de couronne.', 'ticket', 17),
  ('regicide',             'badge', 'Régicide',                'Prendre une couronne à son porteur.', 'sword', 18),
  ('held_the_king',        'badge', 'A tenu tête au Roi',      'Faire match nul contre un porteur de couronne.', 'shield', 19)
on conflict (code) do nothing;

-- Un badge désactivé n'est plus attribué (ceux déjà obtenus restent visibles).
create or replace function public.grant_achievement(
  p_participant uuid, p_code text, p_week uuid default null, p_match uuid default null,
  p_awarded_by uuid default null, p_note text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_ach public.achievements;
  v_profile uuid;
  v_rows int;
begin
  select * into v_ach from public.achievements where code = p_code;
  if not found then raise exception 'Distinction inconnue : %', p_code; end if;
  if not v_ach.active then return false; end if;
  insert into public.player_achievements (participant_id, achievement_id, week_id, match_id, awarded_by, note)
  values (p_participant, v_ach.id, p_week, p_match, p_awarded_by, p_note)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    select profile_id into v_profile from public.participants where id = p_participant;
    perform public.notify(v_profile, 'achievement',
      case when v_ach.kind = 'badge' then 'Badge débloqué : ' else 'Distinction : ' end || v_ach.name,
      v_ach.description, '/profil/recompenses');
  end if;
  return v_rows > 0;
end $$;

revoke all on function public.start_crowns(uuid) from public, anon;
grant execute on function public.start_crowns(uuid) to authenticated;
