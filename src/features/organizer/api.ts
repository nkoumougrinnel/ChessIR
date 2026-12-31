/** Les gestes de l'organisateur sur un match (le reste passe par `admin` dans lib/api). */
import { supabase, unwrap } from '../../lib/supabase'

export async function postponeMatch(matchId: string, comment: string): Promise<string> {
  return unwrap(await supabase.rpc('postpone_match', { p_match: matchId, p_comment: comment || null })) as string
}

export async function nudgeMatch(matchId: string): Promise<void> {
  unwrap(await supabase.rpc('nudge_match', { p_match: matchId }))
}
