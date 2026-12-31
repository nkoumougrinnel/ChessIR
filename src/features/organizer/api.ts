/** Les gestes de l'organisateur sur un match (le reste passe par `admin` dans lib/api). */
import { supabase, unwrap } from '../../lib/supabase'
import type { MatchLog } from '../../lib/types'

export async function postponeMatch(matchId: string, comment: string): Promise<string> {
  return unwrap(await supabase.rpc('postpone_match', { p_match: matchId, p_comment: comment || null })) as string
}

export async function nudgeMatch(matchId: string): Promise<void> {
  unwrap(await supabase.rpc('nudge_match', { p_match: matchId }))
}

/** Le journal des matchs utile aux décisions : les décisions, et ce qui donnait un résultat avant elles. */
const LOG_LIMIT = 1000

export async function fetchDecisionLog(actions: readonly string[]): Promise<MatchLog[]> {
  return unwrap(await supabase.from('match_results').select('*').in('action', [...actions]).order('created_at', { ascending: false }).limit(LOG_LIMIT))
}
