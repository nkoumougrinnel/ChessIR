-- =====================================================================
-- Chess IR — Fonctions : éteindre les jetons, la boutique, le joker (janvier 2027)
-- =====================================================================
-- Règle de Germain (01/01) : une fonction éteinte disparaît de l'app ET le
-- serveur la refuse.
-- * Jetons éteints : settle_match_tokens n'écrit plus rien, personne ne
--   gagne de jeton en jouant ; le solde de chacun est gardé.
-- * Boutique éteinte : buy_item refuse tout achat.
-- * Joker éteint : buy_item refuse le joker, use_joker refuse le report.
-- Réglages tokens_enabled, shop_enabled, joker_enabled ('off' pour éteindre,
-- allumés par défaut), comme bets_enabled pour les mises.
-- Les trois fonctions sont reprises telles quelles, avec seulement le garde
-- ajouté au début.
-- =====================================================================

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number',
                 'tokens_start', 'bets_enabled', 'tokens_enabled', 'shop_enabled', 'joker_enabled'));

-- Une fonction est allumée tant que son réglage ne vaut pas 'off'.
create or replace function public.feature_on(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.app_settings where key = p_key), 'on') <> 'off'
$$;
grant execute on function public.feature_on(text) to authenticated, anon;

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
  select r.play_date, t.timezone into v_date, v_tz
    from public.rounds r join public.tournaments t on t.id = v_m.tournament_id where r.id = v_m.round_id;
  if v_date is null then return; end if;

  v_on_time := v_m.status = 'validated' and v_m.declared_at is not null
           and v_m.declared_at <= (v_date + time '22:45') at time zone v_tz;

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

CREATE OR REPLACE FUNCTION public.buy_item(p_item text, p_variant text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_me uuid := auth.uid();
  v_price integer := public.shop_price(p_item);
  v_variant text := nullif(trim(coalesce(p_variant, '')), '');
  v_balance integer;
begin
  if not public.feature_on('shop_enabled') then raise exception 'La boutique est fermée'; end if;
  if p_item = 'joker' and not public.feature_on('joker_enabled') then raise exception 'Le joker de report est éteint'; end if;
  if v_me is null then raise exception 'Connexion requise'; end if;
  if v_price is null then raise exception 'Article inconnu'; end if;
  if p_item = 'phrase' and (v_variant is null or char_length(v_variant) > 40) then
    raise exception 'Écris ta phrase, 40 lettres au plus';
  end if;
  if p_item = 'poster' and v_variant not in ('orage', 'soleil', 'etoiles') then
    raise exception 'Choisis un décor';
  end if;
  if p_item not in ('phrase', 'poster') then v_variant := null; end if;

  perform pg_advisory_xact_lock(hashtext('tokens:' || v_me::text));
  if exists (select 1 from public.shop_purchases where profile_id = v_me and item = p_item and month = public.shop_month()) then
    raise exception 'Tu as déjà cet article ce mois-ci';
  end if;
  select coalesce(sum(amount), 0) into v_balance from public.token_moves where profile_id = v_me;
  if v_balance < v_price then raise exception 'Il te manque % jeton(s)', v_price - v_balance; end if;

  insert into public.shop_purchases (profile_id, item, month, variant, price)
  values (v_me, p_item, public.shop_month(), v_variant, v_price);
  insert into public.token_moves (profile_id, amount, reason, label)
  values (v_me, -v_price, 'purchase', 'Boutique, ' || public.shop_label(p_item));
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
    v_me_name || ' a utilisé son joker : votre match se joue demain à 22 h.', '/matchs/' || p_match);
  return v_date;
end $function$;
