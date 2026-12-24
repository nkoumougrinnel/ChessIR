-- =====================================================================
-- Chess IR — pénalités de Survie (appliquée en production le 22/12/2026)
-- =====================================================================
-- Copie conforme de la migration appliquée directement en production
-- (version 20261222222812), ajoutée au dépôt pour que la base locale et
-- les futures installations restent identiques à la production.
-- * Table survival_penalties : un joueur pénalisé sur un match de Survie
--   marqué « non joué » perd un cœur (lecture pour tous, écriture admin
--   uniquement, par la clé de service).
-- * survival_table : compte ces pénalités comme des défaites.
-- =====================================================================

create table if not exists public.survival_penalties (
  id             uuid primary key default gen_random_uuid(),
  match_id       uuid not null references public.matches (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  reason         text check (char_length(reason) <= 200),
  created_by     uuid references public.profiles (id),
  created_at     timestamptz not null default now(),
  unique (match_id, participant_id)
);
alter table public.survival_penalties enable row level security;
revoke all on public.survival_penalties from anon;
revoke insert, update, delete, truncate on public.survival_penalties from authenticated;
drop policy if exists "lecture" on public.survival_penalties;
create policy "lecture" on public.survival_penalties for select to authenticated using (true);

create or replace function public.survival_table(p_tournament uuid)
 returns table(participant_id uuid, hearts smallint, eliminated_round smallint, played smallint, wins smallint, draws smallint, losses smallint, exploits smallint, rating_gain integer)
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  v_p record;
  v_m record;
  v_h int;
  v_elim int;
  v_n int; v_w int; v_d int; v_l int; v_x int; v_gain int;
  v_win boolean;
  v_my int; v_their int;
begin
  for v_p in
    select p.id from public.participants p where p.tournament_id = p_tournament and p.status = 'active'
  loop
    v_h := 3; v_elim := null; v_n := 0; v_w := 0; v_d := 0; v_l := 0; v_x := 0; v_gain := 0;
    for v_m in
      select e.* from (
        select false as is_penalty, m.white_id, m.black_id, m.result,
               m.white_rating_at_draw, m.black_rating_at_draw,
               r.number as round_number,
               coalesce(case when rc.white_id = v_p.id then rc.white_delta else rc.black_delta end, 0) as delta
          from public.matches m
          join public.rounds r on r.id = m.round_id
          left join public.rating_changes rc on rc.match_id = m.id
         where m.tournament_id = p_tournament and m.stage = 'survival' and m.status = 'validated'
           and v_p.id in (m.white_id, m.black_id)
        union all
        select true, m.white_id, m.black_id, null::text,
               null::int, null::int,
               r.number, 0
          from public.survival_penalties sp
          join public.matches m on m.id = sp.match_id
          join public.rounds r on r.id = m.round_id
         where sp.participant_id = v_p.id and m.tournament_id = p_tournament
           and m.stage = 'survival' and m.status = 'unplayed'
      ) e
      order by e.round_number, e.is_penalty
    loop
      exit when v_h = 0;
      if v_m.is_penalty then
        v_l := v_l + 1;
        v_h := v_h - 1;
        if v_h = 0 then v_elim := v_m.round_number; end if;
        continue;
      end if;
      v_n := v_n + 1;
      v_gain := v_gain + v_m.delta;
      if v_m.result = 'draw' then
        v_d := v_d + 1;
      else
        v_win := (v_m.result = 'white_win') = (v_m.white_id = v_p.id);
        if v_win then
          v_w := v_w + 1;
          v_my := case when v_m.white_id = v_p.id then v_m.white_rating_at_draw else v_m.black_rating_at_draw end;
          v_their := case when v_m.white_id = v_p.id then v_m.black_rating_at_draw else v_m.white_rating_at_draw end;
          if v_my is not null and v_their is not null and v_their - v_my >= 300 then
            v_x := v_x + 1;
            v_h := least(3, v_h + 1);
          end if;
        else
          v_l := v_l + 1;
          v_h := v_h - 1;
          if v_h = 0 then v_elim := v_m.round_number; end if;
        end if;
      end if;
    end loop;
    participant_id := v_p.id; hearts := v_h; eliminated_round := v_elim; played := v_n;
    wins := v_w; draws := v_d; losses := v_l; exploits := v_x; rating_gain := v_gain;
    return next;
  end loop;
end $function$;
