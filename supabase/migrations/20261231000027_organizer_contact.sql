-- =====================================================================
-- Chess IR — joindre l'organisateur sans être connecté
-- =====================================================================
-- « Mot de passe oublié » se fait sur WhatsApp : le joueur, déconnecté,
-- envoie un message déjà écrit à l'organisateur. Les réglages ne sont
-- lisibles qu'une fois connecté ; cette fonction donne seulement le numéro
-- WhatsApp de l'organisateur, rien d'autre.
-- =====================================================================

create or replace function public.organizer_contact() returns text
language sql stable security definer set search_path = '' as $$
  select value from public.app_settings where key = 'organizer_whatsapp';
$$;
revoke all on function public.organizer_contact() from public;
grant execute on function public.organizer_contact() to anon, authenticated;
