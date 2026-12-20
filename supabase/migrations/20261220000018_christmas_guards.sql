-- =====================================================================
-- Chess IR — garde-fous de la semaine de Noël
-- =====================================================================
-- * La semaine de Noël (Survie, tableaux, couronnes) ne peut pas être clôturée
--   avant la Course aux Couronnes : sinon plus aucun tour, tableau ni défi
--   ne pourrait être publié.
-- * Le titre « Champion des Princes » n'est plus attribuable (format abandonné ;
--   il reste visible chez qui l'aurait obtenu).
-- =====================================================================

create or replace function public.guard_christmas_week_close() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'christmas' and old.status = 'active' and new.status = 'closed'
     and (select phase from public.tournaments where id = new.tournament_id) <> 'crowns' then
    raise exception 'La semaine de Noël ne se clôture qu''à la fin de la Course aux Couronnes';
  end if;
  return new;
end $$;

create trigger weeks_guard_christmas_close before update on public.weeks
  for each row execute function public.guard_christmas_week_close();

update public.achievements set active = false where code = 'princes_champion';
update public.achievements
set description = 'Éliminer un adversaire mieux classé dans les tableaux de Noël (Rois ou Challengers).'
where code = 'xmas_outsider';
