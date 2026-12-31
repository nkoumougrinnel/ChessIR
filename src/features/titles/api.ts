/** Les duels de fin de saison : heures, qui choisit, les cibles, mon ordre ; enregistrer, attribuer. */
import { supabase, unwrap } from '../../lib/supabase'
import type { Chooser, Target, TitleRound, TitleWindow } from './rules'

export async function fetchWindow(tournamentId: string, round: TitleRound): Promise<TitleWindow | null> {
  type Row = { play_date: string | null; opens: string | null; closes: string | null }
  const raw = unwrap(await supabase.rpc('title_window', { p_tournament: tournamentId, p_round: round })) as Row | Row[] | null
  const w = Array.isArray(raw) ? raw[0] : raw
  return w?.play_date && w.opens && w.closes ? { play_date: w.play_date, opens: w.opens, closes: w.closes } : null
}

export async function fetchRound(tournamentId: string, round: TitleRound) {
  const [choosers, targets, mine] = await Promise.all([
    supabase.rpc('title_choosers', { p_tournament: tournamentId, p_round: round }),
    supabase.rpc('title_targets', { p_tournament: tournamentId, p_round: round }),
    supabase.from('title_picks').select('places').eq('tournament_id', tournamentId).eq('round', round).maybeSingle(),
  ])
  return {
    choosers: unwrap(choosers) as Chooser[],
    targets: unwrap(targets) as Target[],
    myPicks: (unwrap(mine) as { places: number[] } | null)?.places ?? null,
  }
}

export async function savePicks(tournamentId: string, round: TitleRound, places: number[]): Promise<void> {
  unwrap(await supabase.rpc('save_title_picks', { p_tournament: tournamentId, p_round: round, p_places: places }))
}

/** Après 15 h : l'attribution, une seule fois (sans effet avant, ou si elle est déjà faite). */
export async function settleTitles(tournamentId: string, round: TitleRound): Promise<void> {
  unwrap(await supabase.rpc('settle_title_duels', { p_tournament: tournamentId, p_round: round }))
}
