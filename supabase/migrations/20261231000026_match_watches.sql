-- =====================================================================
-- Chess IR — suivre un match : « Me prévenir au début », « Me donner le résultat »
-- =====================================================================
-- Depuis la fiche d'un match, un joueur peut demander à être prévenu quand
-- la partie commence (le défi est accepté sur Chess.com) et quand le
-- résultat tombe (validé ou non joué). Chacun ne voit que ses propres suivis.
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

create table public.match_watches (
  match_id   uuid not null references public.matches (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, profile_id)
);

alter table public.match_watches enable row level security;
create policy match_watches_read on public.match_watches
  for select to authenticated using (profile_id = auth.uid());
revoke all on public.match_watches from public, anon, authenticated;
grant select on public.match_watches to authenticated;

-- Suivre (ou ne plus suivre) un match qui n'est pas encore fini.
create or replace function public.set_match_watch(p_match uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select status into v_status from public.matches where id = p_match;
  if not found then raise exception 'Match introuvable'; end if;
  if p_on then
    if v_status in ('validated', 'unplayed') then raise exception 'Ce match est déjà fini'; end if;
    insert into public.match_watches (match_id, profile_id) values (p_match, auth.uid()) on conflict do nothing;
  else
    delete from public.match_watches where match_id = p_match and profile_id = auth.uid();
  end if;
end $$;
revoke all on function public.set_match_watch(uuid, boolean) from public, anon;
grant execute on function public.set_match_watch(uuid, boolean) to authenticated;

-- « A contre B », pour les notifications.
create or replace function public.match_title(p_match uuid) returns text
language sql stable security definer set search_path = '' as $$
  select pw.display_name || ' contre ' || pb.display_name
  from public.matches m
  join public.participants w on w.id = m.white_id join public.profiles pw on pw.id = w.profile_id
  join public.participants b on b.id = m.black_id join public.profiles pb on pb.id = b.profile_id
  where m.id = p_match;
$$;
revoke all on function public.match_title(uuid) from public, anon, authenticated;

-- Le défi est accepté : la partie commence.
create or replace function public.notify_watchers_live() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (profile_id, type, title, body, link)
  select w.profile_id, 'live', public.match_title(new.match_id), 'La partie commence sur Chess.com.', '/matchs/' || new.match_id
  from public.match_watches w where w.match_id = new.match_id;
  return new;
end $$;

create trigger match_challenges_watch_live
  after update of accepted_at on public.match_challenges
  for each row when (old.accepted_at is null and new.accepted_at is not null)
  execute function public.notify_watchers_live();

-- Le résultat tombe : on prévient, puis le suivi s'arrête.
create or replace function public.notify_watchers_result() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_body text; v_winner text;
begin
  select pr.display_name into v_winner
  from public.participants p join public.profiles pr on pr.id = p.profile_id
  where p.id = case new.result when 'white_win' then new.white_id when 'black_win' then new.black_id end;
  v_body := case
    when new.status = 'unplayed' then 'Le match n''a pas été joué.'
    when new.result = 'draw' then 'Partie nulle.'
    else v_winner || ' a gagné.' end;
  insert into public.notifications (profile_id, type, title, body, link)
  select w.profile_id, 'result_confirmed', public.match_title(new.id), v_body, '/matchs/' || new.id
  from public.match_watches w where w.match_id = new.id;
  delete from public.match_watches where match_id = new.id;
  return new;
end $$;

create trigger matches_watch_result
  after update of status on public.matches
  for each row when (new.status in ('validated', 'unplayed') and old.status is distinct from new.status)
  execute function public.notify_watchers_result();
