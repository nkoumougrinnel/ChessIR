-- =====================================================================
-- Chess IR — note Chess IR : K variable
-- =====================================================================
-- K = 60 pour les matchs de la semaine n°1 du tournoi (les notes de départ,
-- issues de Chess.com, s'ajustent plus vite), K = 32 ensuite.
-- Le K utilisé est enregistré dans rating_changes.k_factor (les corrections
-- retirent l'effet enregistré, quel que soit le K).
-- Les parties décisives (stage « tiebreak ») restent sans effet sur la note.
-- =====================================================================

alter table public.rating_changes add column k_factor smallint not null default 32;

create or replace function public.apply_rating_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old public.rating_changes;
  v_w integer;
  v_b integer;
  v_expected numeric;
  v_score numeric;
  v_delta integer;
  v_week_number integer;
  v_k smallint;
begin
  if new.stage = 'tiebreak' then return new; end if;

  -- Retrait de l'effet précédent (correction ou remise à jouer), avec les écarts enregistrés.
  if old.status = 'validated' and (new.status <> 'validated' or new.result is distinct from old.result) then
    select * into v_old from public.rating_changes where match_id = old.id;
    if found then
      update public.participants set rating = rating - v_old.white_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.white_id;
      update public.participants set rating = rating - v_old.black_delta, rating_games = greatest(0, rating_games - 1) where id = v_old.black_id;
      delete from public.rating_changes where match_id = old.id;
    end if;
  end if;

  if new.status = 'validated' and new.result is not null
     and (old.status <> 'validated' or new.result is distinct from old.result) then
    select rating into v_w from public.participants where id = new.white_id;
    select rating into v_b from public.participants where id = new.black_id;
    if v_w is null or v_b is null then return new; end if;

    select w.number into v_week_number
      from public.rounds r join public.weeks w on w.id = r.week_id
     where r.id = new.round_id;
    v_k := 32;
    if v_week_number = 1 then v_k := 60; end if;

    v_expected := 1 / (1 + power(10, (v_b - v_w) / 400.0));
    v_score := case new.result when 'white_win' then 1 when 'draw' then 0.5 else 0 end;
    v_delta := round(v_k * (v_score - v_expected));
    update public.participants set rating = greatest(100, rating + v_delta), rating_games = rating_games + 1 where id = new.white_id;
    update public.participants set rating = greatest(100, rating - v_delta), rating_games = rating_games + 1 where id = new.black_id;
    insert into public.rating_changes (match_id, white_id, black_id, white_before, black_before, white_delta, black_delta, k_factor)
    values (new.id, new.white_id, new.black_id, v_w, v_b, v_delta, -v_delta, v_k);
  end if;
  return new;
end $$;
