-- =====================================================================
-- Déclarer : le lien de la partie sur Chess.com, facultatif.
-- Quand l'app n'a pas trouvé la partie, l'organisateur l'ouvre depuis l'arbitrage.
-- L'ancien appel (sans lien) marche toujours : p_link vaut null par défaut.
-- =====================================================================

alter table public.matches add column declared_link text;

-- www.chess.com/game/live/123, /live/game/123, /game/daily/123, /analysis/game/live/123…
create or replace function public.is_chesscom_game_url(p_url text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_url ~* '^https://(www\.)?chess\.com/([a-z]+/)*game/([a-z]+/)*[0-9]+([/?#].*)?$' and length(p_url) <= 300, false);
$$;

drop function public.declare_result(uuid, text);

CREATE OR REPLACE FUNCTION public.declare_result(p_match uuid, p_result text, p_link text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.matches;
  v_white_profile uuid;
  v_black_profile uuid;
  v_opponent uuid;
  v_name text;
  v_link text;
begin
  if p_result not in ('white_win','black_win','draw') then raise exception 'Résultat invalide'; end if;
  v_link := nullif(trim(coalesce(p_link, '')), '');
  if v_link is not null and not public.is_chesscom_game_url(v_link) then
    raise exception 'Colle le lien d''une partie Chess.com';
  end if;
  select * into v_m from public.matches where id = p_match for update;
  if not found then raise exception 'Match introuvable'; end if;

  select profile_id into v_white_profile from public.participants where id = v_m.white_id;
  select profile_id into v_black_profile from public.participants where id = v_m.black_id;
  if auth.uid() not in (v_white_profile, v_black_profile) then
    raise exception 'Seuls les deux joueurs peuvent déclarer ce résultat' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then
    raise exception 'Compte suspendu' using errcode = '42501';
  end if;
  if exists (select 1 from public.rounds r join public.weeks w on w.id = r.week_id
             where r.id = v_m.round_id and w.status <> 'active') then
    raise exception 'Semaine clôturée : contactez l''administrateur';
  end if;
  if v_m.status <> 'scheduled' then
    raise exception 'Un résultat a déjà été déclaré pour ce match';
  end if;

  update public.matches
     set status = 'pending', declared_result = p_result, declared_by = auth.uid(), declared_at = now(),
         declaration_source = 'manual', declared_link = v_link
   where id = p_match;
  insert into public.match_results (match_id, action, result, actor_id) values (p_match, 'declare', p_result, auth.uid());

  v_opponent := case when auth.uid() = v_white_profile then v_black_profile else v_white_profile end;
  select display_name into v_name from public.profiles where id = auth.uid();
  perform public.notify(v_opponent, 'result_to_confirm', 'Résultat à confirmer',
    v_name || ' a déclaré : ' || public.result_label(p_result) || '.', '/matchs/' || p_match);
end $function$;

revoke all on function public.declare_result(uuid, text, text) from public, anon;
grant execute on function public.declare_result(uuid, text, text) to authenticated;
