-- =====================================================================
-- Semaine des équipes : prévenir les deux équipes à la fin d'une rencontre.
--
-- Une rencontre est finie quand chacun de ses échiquiers est décidé : les
-- deux premières parties validées, plus la 3e si elles finissent à 1 – 1.
-- Chaque joueur des deux équipes reçoit alors une seule fois « Néant 5 – 3
-- Glace » (l'écran « Ton match est fini » le promet). Les échiquiers vides
-- comptent 1 – 1.
-- =====================================================================

create or replace function public.team_meeting_end()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_key text[] := regexp_match(new.tie_key, '^n(\d)-(\d)v(\d)-b\d+$');
  v_night int;
  v_home int;
  v_away int;
  v_open int;
  v_h numeric;
  v_a numeric;
  v_empty int;
  v_link text;
  v_title text;
  v_profile uuid;
begin
  if v_key is null then return null; end if;
  v_night := v_key[1]::int;
  v_home := v_key[2]::int;
  v_away := v_key[3]::int;

  -- Chaque échiquier de la rencontre : décidé ou non, et les points de chaque équipe.
  with legs as (
    select m.tie_key, m.leg, m.status, m.result, m.white_id, m.black_id,
           (regexp_match(m.tie_key, '-b(\d+)$'))[1]::int as board
    from public.matches m
    where m.round_id = new.round_id and m.stage = 'team' and m.tie_key like split_part(new.tie_key, '-b', 1) || '-b%'
  ), homes as (
    -- À la 1re partie, l'équipe à domicile a les Blancs aux échiquiers impairs.
    select l.tie_key, case when l.board % 2 = 1 then l.white_id else l.black_id end as home_id
    from legs l where l.leg = 1
  ), pts as (
    select l.tie_key, l.leg, l.status,
           case when l.result = 'draw' then 0.5 when (l.result = 'white_win') = (l.white_id = h.home_id) then 1 else 0 end as hp
    from legs l join homes h using (tie_key)
  ), ties as (
    select tie_key,
           count(*) filter (where leg in (1, 2) and status = 'validated') as done2,
           sum(hp) filter (where leg in (1, 2) and status = 'validated') as two,
           bool_or(leg = 3 and status = 'validated') as third,
           sum(hp) filter (where status = 'validated') as h,
           sum(1 - hp) filter (where status = 'validated') as a
    from pts group by tie_key
  )
  select count(*) filter (where not (done2 = 2 and (two <> 1 or coalesce(third, false)))),
         coalesce(sum(h), 0), coalesce(sum(a), 0)
    into v_open, v_h, v_a
  from ties;
  if v_open > 0 then return null; end if;

  select count(*) into v_empty
  from public.byes b
  join public.participants p on p.id = b.participant_id
  join public.teams t on t.id = p.team_id
  where b.round_id = new.round_id and t.number in (v_home, v_away);
  v_h := v_h + v_empty;
  v_a := v_a + v_empty;

  v_link := '/rencontres/' || v_night || '/' || v_home;
  v_title := public.team_name(v_home) || ' ' || replace(trim_scale(v_h)::text, '.', ',') || ' – '
          || replace(trim_scale(v_a)::text, '.', ',') || ' ' || public.team_name(v_away);
  for v_profile in
    select p.profile_id from public.participants p join public.teams t on t.id = p.team_id
    where t.tournament_id = new.tournament_id and t.number in (v_home, v_away)
  loop
    if not exists (select 1 from public.notifications n where n.profile_id = v_profile and n.link = v_link) then
      perform public.notify(v_profile, 'result_confirmed', v_title, 'La rencontre est finie.', v_link);
    end if;
  end loop;
  return null;
end $$;

create trigger matches_team_meeting_end after update of status, result on public.matches
  for each row when (new.stage = 'team' and new.status = 'validated')
  execute function public.team_meeting_end();
