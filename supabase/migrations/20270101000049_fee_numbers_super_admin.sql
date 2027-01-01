-- Numéros de réception de la cotisation (01/01) : réservés au super admin.
--
-- L'argent des cotisations arrive sur ces numéros : un admin ordinaire ne doit
-- pas pouvoir les remplacer par le sien. Les autres réglages restent ouverts à
-- tous les admins. Copie de set_app_setting (migration 25), la vérification
-- du super admin en plus.

create or replace function public.set_app_setting(p_key text, p_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text := nullif(trim(coalesce(p_value, '')), '');
begin
  perform public.assert_admin();
  if p_key in ('fee_mtn_number', 'fee_orange_number') and not public.is_super_admin() then
    raise exception 'Réservé au super admin';
  end if;
  if p_key = 'whatsapp_group_url' and v is not null and v !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$' then
    raise exception 'Lien de groupe WhatsApp invalide (attendu : https://chat.whatsapp.com/...)';
  end if;
  if p_key in ('organizer_whatsapp', 'fee_mtn_number', 'fee_orange_number') and v is not null then
    v := public.normalize_phone(v);
    if v is null then raise exception 'Numéro invalide'; end if;
  end if;
  insert into public.app_settings (key, value, updated_by, updated_at)
  values (p_key, v, auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end $$;
