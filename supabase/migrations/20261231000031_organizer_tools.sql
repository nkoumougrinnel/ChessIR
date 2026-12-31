-- =====================================================================
-- Chess IR — outils de l'organisateur (janvier 2027, lot 2)
-- =====================================================================
-- * Reporter un match pas joué au lendemain à 22 h (postpone_match),
--   comme le joker du lot 3, même un soir de duel. Refusé si l'un des deux
--   joue déjà ce soir-là. Le report est tracé et les deux joueurs prévenus.
-- * Relancer un match pas joué (nudge_match) : une notification aux deux
--   joueurs, le match reste ouvert.
-- * Les confrontations publiées restent verrouillées : seul postpone_match
--   peut changer le tour d'un match (drapeau de transaction).
--
-- Sans risque pour l'ancienne version de l'app : on ajoute seulement.
-- =====================================================================

alter table public.match_results drop constraint if exists match_results_action_check;
alter table public.match_results add constraint match_results_action_check check (action in (
  'declare', 'confirm', 'contest', 'admin_set', 'admin_unplayed', 'admin_reset', 'detect', 'link_game', 'unlink_game',
  'admin_postpone'
));

create or replace function public.lock_pairings()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.white_id <> old.white_id or new.black_id <> old.black_id or new.tournament_id <> old.tournament_id
     or (new.round_id <> old.round_id and coalesce(current_setting('chessir.move_round', true), '') <> 'on') then
    raise exception 'Les confrontations publiées sont verrouillées';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Reporter un match pas joué au lendemain, 22 h.
create or replace function public.postpone_match(p_match uuid, p_comment text default null)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_date date;
  v_busy text;
  v_white uuid;
  v_black uuid;
  v_body text;
begin
  perform public.assert_admin();
  select * into v_m from public.matches where id = p_match for update;
  if not found then raise exception 'Match introuvable'; end if;
  if v_m.status <> 'scheduled' then raise exception 'Seul un match pas encore joué se reporte'; end if;
  select r.play_date + 1 into v_date from public.rounds r where r.id = v_m.round_id;

  select pr.display_name into v_busy
  from public.matches o
  join public.rounds r on r.id = o.round_id
  join public.participants p on p.id in (o.white_id, o.black_id)
  join public.profiles pr on pr.id = p.profile_id
  where o.tournament_id = v_m.tournament_id and o.id <> v_m.id and r.play_date = v_date
    and p.id in (v_m.white_id, v_m.black_id)
  limit 1;
  if v_busy is not null then raise exception '% joue déjà ce soir-là', v_busy; end if;

  perform set_config('chessir.move_round', 'on', true);
  update public.matches set round_id = public.duel_round(v_m.tournament_id, v_date) where id = p_match;
  perform set_config('chessir.move_round', 'off', true);

  insert into public.match_results (match_id, action, actor_id, comment)
  values (p_match, 'admin_postpone', auth.uid(), nullif(trim(coalesce(p_comment, '')), ''));

  select profile_id into v_white from public.participants where id = v_m.white_id;
  select profile_id into v_black from public.participants where id = v_m.black_id;
  v_body := 'Votre match se joue demain à 22 h.' || coalesce(' ' || nullif(trim(coalesce(p_comment, '')), ''), '');
  perform public.notify(v_white, 'draw_published', 'Match reporté à demain', v_body, '/matchs/' || p_match);
  perform public.notify(v_black, 'draw_published', 'Match reporté à demain', v_body, '/matchs/' || p_match);
  return v_date;
end $$;

-- Relancer les deux joueurs d'un match pas joué.
create or replace function public.nudge_match(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_profile uuid;
begin
  perform public.assert_admin();
  select * into v_m from public.matches where id = p_match;
  if not found then raise exception 'Match introuvable'; end if;
  if v_m.status <> 'scheduled' then raise exception 'Ce match a déjà un résultat'; end if;
  for v_profile in select profile_id from public.participants where id in (v_m.white_id, v_m.black_id) loop
    perform public.notify(v_profile, 'challenge', 'Votre match n''est pas joué',
      'Jouez maintenant, ou répondez à l''organisateur.', '/matchs/' || p_match);
  end loop;
end $$;

revoke all on function public.postpone_match(uuid, text) from public, anon;
revoke all on function public.nudge_match(uuid) from public, anon;
grant execute on function public.postpone_match(uuid, text) to authenticated;
grant execute on function public.nudge_match(uuid) to authenticated;
