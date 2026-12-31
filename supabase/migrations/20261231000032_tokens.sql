-- =====================================================================
-- Chess IR — le carnet de jetons (janvier 2027, lot 3)
-- =====================================================================
-- * Chaque mouvement de jetons est une ligne de token_moves. On n'y écrit
--   jamais à la main et on n'efface rien : le solde est la somme des lignes.
-- * Un jeton se gagne en jouant (règles de Germain, 31/12) :
--     +1  match joué à l'heure : résultat déclaré par un joueur ou trouvé
--         sur Chess.com avant 22 h 45 le soir du match (un forfait décidé
--         par l'organisateur ne compte donc pas) ;
--     +2  victoire ;
--     +3  à chaque troisième victoire de suite.
--   Les matchs du classement général et les duels comptent ; les autres
--   épreuves (départages, Roi) non.
-- * Tout le monde part de 0 : seuls les matchs joués à partir de la date
--   tokens_start rapportent. Elle vaut le jour de l'application, mais jamais
--   avant le dimanche 3 janvier 2027 : les matchs de décembre ne comptent pas.
-- * Si l'organisateur change ou annule un résultat, settle_match_tokens
--   ajoute la ligne de correction (par exemple −2 pour une victoire
--   annulée) : ce qu'un match a rapporté suit toujours son résultat.
-- * Un jeton ne se retransforme jamais en argent.
--
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number', 'tokens_start'));

insert into public.app_settings (key, value, updated_at)
values ('tokens_start', greatest((now() at time zone 'Africa/Douala')::date, date '2027-01-03')::text, now())
on conflict (key) do nothing;

create table public.token_moves (
  id         bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  amount     integer not null check (amount <> 0),
  reason     text not null check (reason in ('on_time', 'win', 'streak')),
  match_id   uuid references public.matches (id) on delete set null,
  label      text not null,
  created_at timestamptz not null default now()
);
create index token_moves_profile on public.token_moves (profile_id, created_at desc);
create index token_moves_match on public.token_moves (match_id);

alter table public.token_moves enable row level security;
create policy token_moves_read on public.token_moves for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
revoke all on public.token_moves from public, anon, authenticated;
grant select on public.token_moves to authenticated;

-- Le solde du joueur connecté.
create or replace function public.my_tokens()
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::integer from public.token_moves where profile_id = auth.uid();
$$;
revoke all on function public.my_tokens() from public, anon;
grant execute on function public.my_tokens() to authenticated;

-- Nombre de victoires de suite d'un joueur, en finissant par ce match
-- (matchs validés comptés depuis tokens_start ; un match non joué ne coupe pas la série).
create or replace function public.win_streak_at(p_participant uuid, p_match uuid, p_since date)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare
  v_row record;
  v_n integer := 0;
  v_date date;
  v_at timestamptz;
begin
  select r.play_date, m.validated_at into v_date, v_at
    from public.matches m join public.rounds r on r.id = m.round_id where m.id = p_match;
  for v_row in
    select m.result, m.white_id
      from public.matches m join public.rounds r on r.id = m.round_id
     where p_participant in (m.white_id, m.black_id)
       and m.status = 'validated' and (m.stage is null or m.stage = 'duel')
       and r.play_date >= p_since
       and (r.play_date, m.validated_at) <= (v_date, v_at)
     order by r.play_date desc, m.validated_at desc
  loop
    exit when v_row.result = 'draw'
           or (v_row.result = 'white_win') <> (v_row.white_id = p_participant);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.win_streak_at(uuid, uuid, date) from public, anon, authenticated;

-- Met les jetons d'un match d'accord avec son résultat : pour chaque joueur
-- et chaque motif, ajoute la différence entre ce que le match doit rapporter
-- et ce qu'il a déjà rapporté.
create or replace function public.settle_match_tokens(p_match uuid)
returns void language plpgsql security definer set search_path = '' as $$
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
end $$;
revoke all on function public.settle_match_tokens(uuid) from public, anon, authenticated;

create or replace function public.on_match_tokens()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.settle_match_tokens(new.id);
  return null;
end $$;
revoke all on function public.on_match_tokens() from public, anon, authenticated;

create trigger matches_tokens
  after update of status, result, declared_at on public.matches
  for each row
  when (old.status is distinct from new.status or old.result is distinct from new.result
        or old.declared_at is distinct from new.declared_at)
  execute function public.on_match_tokens();
