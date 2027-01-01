-- Super admin (01/01) : un seul compte, celui de l'organisateur en chef, qui
-- nomme ou retire les admins et supprime les comptes en double.
--
-- * profiles.is_super_admin : personne ne peut se l'attribuer, car les joueurs
--   ne modifient que les colonnes listées dans leurs droits (migration 4).
--   Il est posé à la main, une fois, sur le bon compte.
-- * set_admin et delete_account vérifient tout côté serveur : réservé au super
--   admin, jamais sur lui-même ni sur un autre super admin.
-- * Seul un compte qui n'a jamais joué de saison peut être supprimé (les
--   doublons) : les matchs et le classement des autres restent intacts.

alter table public.profiles add column is_super_admin boolean not null default false;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_super_admin and is_active);
$$;

/** Le compte visé : il existe, ce n'est pas moi, ce n'est pas un super admin. */
create or replace function public.super_admin_target(p_profile uuid)
returns public.profiles
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_target public.profiles;
begin
  if not public.is_super_admin() then raise exception 'Réservé au super admin'; end if;
  if p_profile = auth.uid() then raise exception 'Tu ne peux pas le faire sur ton propre compte'; end if;
  select * into v_target from public.profiles where id = p_profile;
  if not found then raise exception 'Compte introuvable'; end if;
  if v_target.is_super_admin then raise exception 'On ne touche pas au compte d''un super admin'; end if;
  return v_target;
end $$;

create or replace function public.set_admin(p_profile uuid, p_admin boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform public.super_admin_target(p_profile);
  update public.profiles set role = case when p_admin then 'admin' else 'participant' end where id = p_profile;
end $$;

create or replace function public.delete_account(p_profile uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform public.super_admin_target(p_profile);
  if exists (select 1 from public.participants where profile_id = p_profile) then
    raise exception 'Ce compte a déjà joué une saison : on ne peut pas le supprimer. Suspends-le plutôt.';
  end if;
  -- Le profil et tout ce qui en dépend partent avec le compte (on delete cascade).
  delete from auth.users where id = p_profile;
exception
  when foreign_key_violation then
    raise exception 'Ce compte a laissé des traces dans un championnat : on ne peut pas le supprimer.';
end $$;

revoke all on function public.super_admin_target(uuid) from public, anon, authenticated;
revoke all on function public.set_admin(uuid, boolean) from public, anon;
revoke all on function public.delete_account(uuid) from public, anon;
grant execute on function public.set_admin(uuid, boolean) to authenticated;
grant execute on function public.delete_account(uuid) to authenticated;
grant execute on function public.is_super_admin() to authenticated;
