/** Fiche d'un match : suivi et confrontations passées. */
import { supabase, unwrap } from '../../lib/supabase'

export async function fetchMyWatch(matchId: string, profileId: string): Promise<boolean> {
  const row = unwrap(await supabase.from('match_watches').select('match_id').eq('match_id', matchId).eq('profile_id', profileId).maybeSingle())
  return !!row
}

export async function setMatchWatch(matchId: string, on: boolean) {
  unwrap(await supabase.rpc('set_match_watch', { p_match: matchId, p_on: on }))
}

/** Victoires de chacun dans leurs matchs validés l'un contre l'autre, toutes saisons confondues. */
export async function fetchHeadToHead(profileA: string, profileB: string): Promise<[number, number]> {
  const parts = unwrap(await supabase.from('participants').select('id, profile_id').in('profile_id', [profileA, profileB])) as Array<{ id: string; profile_id: string }>
  const idsA = parts.filter((p) => p.profile_id === profileA).map((p) => p.id)
  const idsB = parts.filter((p) => p.profile_id === profileB).map((p) => p.id)
  if (!idsA.length || !idsB.length) return [0, 0]
  const games = unwrap(
    await supabase.from('participant_games').select('outcome').in('participant_id', idsA).in('opponent_id', idsB).eq('status', 'validated'),
  ) as Array<{ outcome: 'W' | 'D' | 'L' | null }>
  return [games.filter((g) => g.outcome === 'W').length, games.filter((g) => g.outcome === 'L').length]
}
