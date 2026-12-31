/** Le Roi descend : les 12 combats, « Me prévenir », et les gestes de l'organisateur. */
import { supabase, unwrap } from '../../lib/supabase'
import type { KingBout } from './rules'

export async function fetchKing(tournamentId: string, profileId: string | undefined) {
  const [bouts, watch] = await Promise.all([
    supabase.from('king_bouts').select('match_id, place, starts_at, launched_at').eq('tournament_id', tournamentId).order('place', { ascending: false }),
    profileId ? supabase.from('king_watchers').select('profile_id').eq('tournament_id', tournamentId).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ])
  return { bouts: unwrap(bouts) as KingBout[], watching: !!unwrap(watch) }
}

export async function setWatching(tournamentId: string, profileId: string, on: boolean): Promise<void> {
  if (on) unwrap(await supabase.from('king_watchers').insert({ tournament_id: tournamentId, profile_id: profileId }))
  else unwrap(await supabase.from('king_watchers').delete().eq('tournament_id', tournamentId).eq('profile_id', profileId))
}

export async function prepareKingBouts(tournamentId: string): Promise<number> {
  return unwrap(await supabase.rpc('prepare_king_bouts', { p_tournament: tournamentId })) as number
}
export async function launchKingBout(matchId: string): Promise<void> {
  unwrap(await supabase.rpc('launch_king_bout', { p_match: matchId }))
}
export async function delayKingBouts(matchId: string): Promise<void> {
  unwrap(await supabase.rpc('delay_king_bouts', { p_match: matchId }))
}
/** Premier soir du Roi (vendredi), ou null tant que la semaine des équipes n'est pas publiée. */
export async function fetchKingFirstNight(tournamentId: string): Promise<string | null> {
  return unwrap(await supabase.rpc('king_first_night', { p_tournament: tournamentId })) as string | null
}
