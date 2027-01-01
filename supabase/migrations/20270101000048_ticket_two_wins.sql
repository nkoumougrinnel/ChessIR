-- Tickets : 2 victoires sur les 3 derniers matchs suffisent, quelle que soit
-- l'Ombre visée (décision de l'organisateur du 01/01/2027). Avant, il en
-- fallait 3 pour viser une Ombre haute (tickets Inter hautes et Frontière).
-- Le mercredi 6, seuls deux matchs ont été joués : il faut toujours les deux.
create or replace function public.ticket_wins_needed(p_kind text)
returns int language sql immutable set search_path = '' as $$
  select 2;
$$;
