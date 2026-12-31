-- =====================================================================
-- Chess IR — numéro WhatsApp de l'organisateur (réglage)
-- =====================================================================
-- « Je ne peux pas jouer ce soir » ouvre WhatsApp vers l'organisateur.
-- Son numéro n'est jamais écrit dans le code : c'est un réglage qu'il saisit
-- lui-même, comme le lien du groupe. Les joueurs connectés le lisent (ils
-- doivent pouvoir le joindre) ; seul l'organisateur le modifie.
-- On ajoute seulement : l'ancienne app n'est pas concernée.
-- =====================================================================

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('whatsapp_group_url', 'organizer_whatsapp'));

-- Copie de set_app_setting (20261119000007), avec la règle du numéro en plus.
create or replace function public.set_app_setting(p_key text, p_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text := nullif(trim(coalesce(p_value, '')), '');
begin
  perform public.assert_admin();
  if p_key = 'whatsapp_group_url' and v is not null and v !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$' then
    raise exception 'Lien de groupe WhatsApp invalide (attendu : https://chat.whatsapp.com/...)';
  end if;
  if p_key = 'organizer_whatsapp' and v is not null then
    v := public.normalize_phone(v);
    if v is null then raise exception 'Numéro WhatsApp invalide'; end if;
  end if;
  insert into public.app_settings (key, value, updated_by, updated_at)
  values (p_key, v, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end $$;
