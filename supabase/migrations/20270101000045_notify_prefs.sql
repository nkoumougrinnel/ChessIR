-- =====================================================================
-- Me prévenir : trois réglages par joueur, et le rappel une heure avant.
--   * Quand on me défie (activé) : sinon le défi reste dans l'app, sans push.
--   * De mon match du soir, une heure avant (activé) : rappel par pg_cron.
--   * Des matchs en direct, seulement les Ombres (éteint) : avant, toute
--     la classe était prévenue de chaque match en direct.
-- Suivre un match (match_watches) prévient toujours : c'est une demande explicite.
-- =====================================================================

alter table public.profiles
  add column notify_challenge boolean not null default true,
  add column notify_reminder boolean not null default true,
  add column notify_live boolean not null default false;

grant update (notify_challenge, notify_reminder, notify_live) on public.profiles to authenticated;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'draw_published', 'result_to_confirm', 'result_confirmed', 'result_disputed', 'standings_updated', 'achievement',
  'result_corrected', 'game_detected', 'chesscom_username_invalid', 'challenge', 'live', 'fee', 'ticket', 'bet',
  'decision', 'reminder']));

-- Un rappel par match, même si le job repasse.
alter table public.matches add column reminded_at timestamptz;

CREATE OR REPLACE FUNCTION public.push_notification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_url text;
begin
  select function_url into v_url from private.push_config;
  if v_url is null then return new; end if;
  if not exists (select 1 from public.push_subscriptions where profile_id = new.profile_id) then return new; end if;
  -- « Quand on me défie » éteint : le défi reste dans l'app, sans push.
  if new.type = 'challenge' and exists (select 1 from public.profiles where id = new.profile_id and not notify_challenge) then return new; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json')
  );
  return new;
exception when others then
  -- L'envoi push ne doit jamais empêcher la création de la notification.
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.challenge_match(p_match uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.matches;
  v_me uuid;
  v_opp uuid;
  v_c public.match_challenges;
  v_opp_profile uuid;
  v_name text;
  v_title text;
begin
  select * into v_m from public.matches where id = p_match for update;
  if not found then raise exception 'Match introuvable'; end if;

  select p.id into v_me from public.participants p
   where p.id in (v_m.white_id, v_m.black_id) and p.profile_id = auth.uid();
  if v_me is null then
    raise exception 'Seuls les deux joueurs du match peuvent lancer un défi' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then
    raise exception 'Compte suspendu' using errcode = '42501';
  end if;
  if exists (select 1 from public.rounds r join public.weeks w on w.id = r.week_id
             where r.id = v_m.round_id and w.status <> 'active') then
    raise exception 'Semaine clôturée';
  end if;
  if v_m.status <> 'scheduled' then raise exception 'Ce match a déjà un résultat'; end if;
  v_opp := case when v_me = v_m.white_id then v_m.black_id else v_m.white_id end;

  -- Les défis périmés sont refermés au passage.
  update public.match_challenges set ended_at = now(), end_reason = 'expired'
   where match_id = p_match and ended_at is null
     and ((accepted_at is null and expires_at <= now()) or (accepted_at is not null and live_until <= now()));

  -- Déjà en direct : rien à faire.
  select * into v_c from public.match_challenges
   where match_id = p_match and ended_at is null and accepted_at is not null;
  if found then
    return jsonb_build_object('state', 'live', 'id', v_c.id, 'live_until', v_c.live_until);
  end if;

  -- L'adversaire m'a défié : je réponds → en direct.
  select * into v_c from public.match_challenges
   where match_id = p_match and ended_at is null and accepted_at is null and challenger_id = v_opp
   order by created_at desc limit 1;
  if found then
    update public.match_challenges set accepted_at = now(), live_until = now() + interval '90 minutes'
     where id = v_c.id returning * into v_c;

    -- Ceux qui l'ont demandé sont prévenus, pour un match d'Ombre seulement (réglage « Des matchs en direct »).
    select pw.display_name || ' affronte ' || pb.display_name into v_title
      from public.participants w join public.profiles pw on pw.id = w.profile_id,
           public.participants b join public.profiles pb on pb.id = b.profile_id
     where w.id = v_m.white_id and b.id = v_m.black_id;
    insert into public.notifications (profile_id, type, title, body, link)
    select p.profile_id, 'live', '🔴 ' || v_title, 'Match en direct sur Chess.com : venez regarder !', '/arene'
      from public.participants p join public.profiles pr on pr.id = p.profile_id
     where p.tournament_id = v_m.tournament_id and p.status = 'active' and pr.is_active
       and p.id not in (v_m.white_id, v_m.black_id)
       and pr.notify_live
       and exists (select 1 from public.shadows sh join public.participants x on x.profile_id = sh.profile_id
                    where sh.tournament_id = v_m.tournament_id and x.id in (v_m.white_id, v_m.black_id));
    return jsonb_build_object('state', 'live', 'id', v_c.id, 'live_until', v_c.live_until);
  end if;

  -- J'ai déjà un défi en attente : on ne relance pas la notification.
  select * into v_c from public.match_challenges
   where match_id = p_match and ended_at is null and accepted_at is null and challenger_id = v_me;
  if found then
    return jsonb_build_object('state', 'pending', 'id', v_c.id, 'expires_at', v_c.expires_at);
  end if;

  insert into public.match_challenges (match_id, challenger_id, expires_at)
  values (p_match, v_me, now() + interval '5 minutes') returning * into v_c;

  select profile_id into v_opp_profile from public.participants where id = v_opp;
  select display_name into v_name from public.profiles where id = auth.uid();
  perform public.notify(v_opp_profile, 'challenge', v_name || ' vous défie !',
    'Rejoignez-le sur Chess.com dans les 5 minutes.', '/arene');

  return jsonb_build_object('state', 'pending', 'id', v_c.id, 'expires_at', v_c.expires_at);
end;
$function$;

-- Les matchs prévus ce soir qui commencent dans l'heure : chaque joueur qui l'a demandé est prévenu une fois.
create or replace function public.send_match_reminders()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_local timestamp := now() at time zone 'Africa/Douala';
  v_minutes int := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;
  v_m record;
  v_count int := 0;
begin
  for v_m in
    update public.matches m set reminded_at = now()
      from public.rounds r
     where r.id = m.round_id and m.status = 'scheduled' and m.reminded_at is null
       and r.play_date = v_local::date
       and r.start_minutes - v_minutes between 1 and 60
    returning m.id, m.white_id, m.black_id, r.start_minutes
  loop
    perform public.notify(pr.id, 'reminder', 'Ton match dans une heure',
      'Contre ' || po.display_name || ', à ' || public.hour_label(v_m.start_minutes) || '. Le premier qui défie prévient l''autre.', '/')
      from public.participants me join public.profiles pr on pr.id = me.profile_id,
           public.participants op join public.profiles po on po.id = op.profile_id
     where (me.id, op.id) in ((v_m.white_id, v_m.black_id), (v_m.black_id, v_m.white_id))
       and pr.is_active and pr.notify_reminder;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function public.send_match_reminders() from public, anon, authenticated;

-- Toutes les 5 minutes, côté base : rien à lancer à la main.
create extension if not exists pg_cron;
select cron.schedule('match-reminders', '*/5 * * * *', 'select public.send_match_reminders()');
