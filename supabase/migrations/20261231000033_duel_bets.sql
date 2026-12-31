-- =====================================================================
-- Chess IR — miser des jetons sur un duel pour un masque (janvier 2027, lot 3)
-- =====================================================================
-- * On ne mise que sur un duel pour un masque, jamais sur un match ordinaire
--   ni sur le Roi. Les deux joueurs du duel ne misent pas.
-- * Cote fixe (décision de Germain, 31/12), d'après les notes des deux
--   joueurs : la chance de gagner p = 1 / (1 + 10^((note adverse − note) / 400)),
--   la cote est 1/p arrondie au dixième, entre 1,1 et 10. Exemple de la
--   maquette : 474 contre 239 donne 1,3 et 4,9. Elle est figée au moment de
--   miser.
-- * Si le joueur choisi gagne, on reçoit mise × cote (arrondi en dessous),
--   au plus 100 jetons. Ces jetons sont créés par l'app : rien n'est pris
--   aux perdants. Une nulle, ou un duel non joué, rend la mise.
-- * Les mises ferment dès le direct (un défi accepté), ou dès qu'un
--   résultat est déclaré. Jusque-là, on peut changer sa mise.
-- * L'organisateur peut tout couper : réglage bets_enabled = 'off'.
-- * Les jetons passent toujours par token_moves (−mise, puis le gain ou le
--   remboursement) ; si un résultat change, une ligne de correction suit.
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'draw_published', 'result_to_confirm', 'result_confirmed', 'result_disputed', 'standings_updated',
  'achievement', 'result_corrected', 'game_detected', 'chesscom_username_invalid', 'challenge', 'live', 'fee',
  'ticket', 'bet'
));

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number', 'tokens_start',
                 'bets_enabled'));

alter table public.token_moves drop constraint if exists token_moves_reason_check;
alter table public.token_moves add constraint token_moves_reason_check
  check (reason in ('on_time', 'win', 'streak', 'bet', 'bet_result'));

create table public.duel_bets (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  pick       text not null check (pick in ('white', 'black')),
  stake      integer not null check (stake > 0),
  odds       numeric(3, 1) not null check (odds between 1.1 and 10),
  payout     integer,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, profile_id)
);
alter table public.duel_bets enable row level security;
create policy duel_bets_read on public.duel_bets for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
revoke all on public.duel_bets from public, anon, authenticated;
grant select on public.duel_bets to authenticated;

-- Le gain maximal d'une mise gagnante (remboursement de la mise compris).
create or replace function public.bet_payout_cap() returns integer language sql immutable as $$ select 100 $$;

-- La cote de chaque camp, d'après les notes actuelles (2,0 si une note manque).
create or replace function public.duel_odds(p_match uuid, out white_odds numeric, out black_odds numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  rw integer;
  rb integer;
  p numeric;
begin
  select w.rating, b.rating into rw, rb
    from public.matches m
    join public.participants w on w.id = m.white_id
    join public.participants b on b.id = m.black_id
   where m.id = p_match;
  if rw is null or rb is null then
    white_odds := 2.0; black_odds := 2.0; return;
  end if;
  p := 1 / (1 + power(10::numeric, (rb - rw) / 400.0));
  white_odds := least(10, greatest(1.1, round(1 / p, 1)));
  black_odds := least(10, greatest(1.1, round(1 / (1 - p), 1)));
end $$;

-- Un duel est-il visible par le joueur connecté ? (Éveillés cachés avant midi, comme night_duels.)
create or replace function public.duel_visible(p_match uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tickets k
     where k.match_id = p_match
       and (k.kind <> 'awake'
            or now() >= public.ticket_local_time(k.tournament_id, k.play_date, time '12:00')
            or auth.uid() in (k.profile_id, k.target_profile)
            or public.is_admin()));
$$;

-- Les mises sont-elles encore ouvertes sur ce duel ?
create or replace function public.bets_open(p_match uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.app_settings where key = 'bets_enabled'), 'on') <> 'off'
     and exists (
       select 1 from public.matches m join public.rounds r on r.id = m.round_id
        where m.id = p_match and m.stage = 'duel' and m.status = 'scheduled'
          and r.play_date >= (now() at time zone (select timezone from public.tournaments where id = m.tournament_id))::date)
     and not exists (select 1 from public.match_challenges c where c.match_id = p_match and c.accepted_at is not null);
$$;

-- Tout ce que l'écran d'un duel montre au parieur.
create or replace function public.duel_bet_info(p_match uuid)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_o record;
  v_bet public.duel_bets;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into v_m from public.matches where id = p_match and stage = 'duel';
  if not found or not public.duel_visible(p_match) then raise exception 'Duel introuvable'; end if;
  select * into v_o from public.duel_odds(p_match);
  select * into v_bet from public.duel_bets where match_id = p_match and profile_id = auth.uid();
  return json_build_object(
    'match_id', v_m.id,
    'status', v_m.status,
    'result', v_m.result,
    'play_date', (select play_date from public.rounds where id = v_m.round_id),
    'white', (select json_build_object('profile_id', p.profile_id, 'rating', p.rating, 'place', k.attacker_place)
                from public.participants p join public.tickets k on k.match_id = v_m.id where p.id = v_m.white_id),
    'black', (select json_build_object('profile_id', p.profile_id, 'rating', p.rating, 'place', k.target_place)
                from public.participants p join public.tickets k on k.match_id = v_m.id where p.id = v_m.black_id),
    'white_odds', v_o.white_odds,
    'black_odds', v_o.black_odds,
    'open', public.bets_open(p_match),
    'is_player', exists (select 1 from public.participants where id in (v_m.white_id, v_m.black_id) and profile_id = auth.uid()),
    'balance', (select coalesce(sum(amount), 0) from public.token_moves where profile_id = auth.uid()),
    'bet', case when v_bet.id is null then null else json_build_object(
      'pick', v_bet.pick, 'stake', v_bet.stake, 'odds', v_bet.odds, 'payout', v_bet.payout, 'settled_at', v_bet.settled_at) end
  );
end $$;

-- Miser, ou changer sa mise, tant que le duel n'a pas commencé.
create or replace function public.place_bet(p_match uuid, p_pick text, p_stake integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_m public.matches;
  v_old public.duel_bets;
  v_o record;
  v_odds numeric;
  v_balance integer;
  v_name text;
begin
  if v_me is null then raise exception 'Connexion requise'; end if;
  if p_pick not in ('white', 'black') then raise exception 'Choisis un des deux joueurs'; end if;
  if p_stake is null or p_stake < 1 then raise exception 'Mise au moins 1 jeton'; end if;
  -- Un seul mouvement de jetons à la fois par joueur.
  perform pg_advisory_xact_lock(hashtext('tokens:' || v_me::text));
  select * into v_m from public.matches where id = p_match and stage = 'duel' for update;
  if not found or not public.duel_visible(p_match) then raise exception 'Duel introuvable'; end if;
  if exists (select 1 from public.participants where id in (v_m.white_id, v_m.black_id) and profile_id = v_me) then
    raise exception 'Tu joues ce duel : tu ne peux pas miser dessus';
  end if;
  if not public.bets_open(p_match) then raise exception 'Les mises sont fermées pour ce duel'; end if;

  select * into v_old from public.duel_bets where match_id = p_match and profile_id = v_me;
  select coalesce(sum(amount), 0) into v_balance from public.token_moves where profile_id = v_me;
  if v_balance + coalesce(v_old.stake, 0) < p_stake then raise exception 'Tu n''as pas assez de jetons'; end if;

  select * into v_o from public.duel_odds(p_match);
  v_odds := case p_pick when 'white' then v_o.white_odds else v_o.black_odds end;
  select pr.display_name into v_name from public.participants p join public.profiles pr on pr.id = p.profile_id
   where p.id = case p_pick when 'white' then v_m.white_id else v_m.black_id end;

  insert into public.duel_bets (match_id, profile_id, pick, stake, odds)
  values (p_match, v_me, p_pick, p_stake, v_odds)
  on conflict (match_id, profile_id) do update
    set pick = excluded.pick, stake = excluded.stake, odds = excluded.odds, updated_at = now();

  if coalesce(v_old.stake, 0) <> p_stake then
    insert into public.token_moves (profile_id, amount, reason, match_id, label)
    values (v_me, coalesce(v_old.stake, 0) - p_stake, 'bet', p_match,
            case when v_old.id is null then 'Mise sur ' || v_name else 'Mise modifiée, sur ' || v_name end);
  end if;
end $$;

-- Met les jetons des parieurs d'accord avec le résultat du duel.
create or replace function public.settle_duel_bets(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m public.matches;
  v_bet public.duel_bets;
  v_want integer;
  v_have integer;
  v_winner text;
  v_name text;
  v_label text;
begin
  select * into v_m from public.matches where id = p_match;
  if not found or v_m.stage is distinct from 'duel' then return; end if;
  v_winner := case v_m.result when 'white_win' then 'white' when 'black_win' then 'black' end;

  for v_bet in select * from public.duel_bets where match_id = p_match for update loop
    v_want := case
      when v_m.status = 'unplayed' then v_bet.stake
      when v_m.status <> 'validated' then 0
      when v_m.result = 'draw' then v_bet.stake
      when v_bet.pick = v_winner then least(public.bet_payout_cap(), floor(v_bet.stake * v_bet.odds)::integer)
      else 0
    end;
    select coalesce(sum(amount), 0) into v_have
      from public.token_moves where match_id = p_match and profile_id = v_bet.profile_id and reason = 'bet_result';

    select pr.display_name into v_name from public.participants p join public.profiles pr on pr.id = p.profile_id
     where p.id = case v_bet.pick when 'white' then v_m.white_id else v_m.black_id end;
    if v_want <> v_have then
      v_label := case
        when v_want < v_have then 'Correction : mise sur ' || v_name
        when v_m.status = 'unplayed' then 'Mise rendue, duel non joué'
        when v_m.result = 'draw' then 'Mise rendue, nulle'
        else 'Mise gagnée sur ' || v_name
      end;
      insert into public.token_moves (profile_id, amount, reason, match_id, label)
      values (v_bet.profile_id, v_want - v_have, 'bet_result', p_match, v_label);
    end if;

    if v_m.status in ('validated', 'unplayed') then
      if v_bet.settled_at is null or v_bet.payout is distinct from v_want then
        update public.duel_bets set payout = v_want, settled_at = now() where id = v_bet.id;
        perform public.notify(v_bet.profile_id, 'bet',
          case when v_m.status = 'unplayed' or v_m.result = 'draw' then 'Mise rendue'
               when v_want > 0 then 'Mise gagnée' else 'Mise perdue' end,
          case when v_m.status = 'unplayed' then 'Le duel n''a pas été joué : tu récupères ' || v_want || ' jetons.'
               when v_m.result = 'draw' then 'Nulle : tu récupères ' || v_want || ' jetons.'
               when v_want > 0 then 'Bien vu : tu reçois ' || v_want || ' jetons.'
               else 'Raté cette fois.' end,
          '/duels/' || p_match);
      end if;
    elsif v_bet.settled_at is not null then
      update public.duel_bets set payout = null, settled_at = null where id = v_bet.id;
    end if;
  end loop;
end $$;

create or replace function public.on_duel_bets()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.settle_duel_bets(new.id);
  return null;
end $$;

create trigger matches_bets
  after update of status, result on public.matches
  for each row
  when (new.stage = 'duel' and (old.status is distinct from new.status or old.result is distinct from new.result))
  execute function public.on_duel_bets();

revoke all on function public.bet_payout_cap() from public, anon;
revoke all on function public.duel_odds(uuid) from public, anon, authenticated;
revoke all on function public.duel_visible(uuid) from public, anon, authenticated;
revoke all on function public.bets_open(uuid) from public, anon, authenticated;
revoke all on function public.settle_duel_bets(uuid) from public, anon, authenticated;
revoke all on function public.on_duel_bets() from public, anon, authenticated;
revoke all on function public.duel_bet_info(uuid) from public, anon;
revoke all on function public.place_bet(uuid, text, integer) from public, anon;
grant execute on function public.duel_bet_info(uuid) to authenticated;
grant execute on function public.place_bet(uuid, text, integer) to authenticated;
