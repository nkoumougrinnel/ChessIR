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

/** Suspendre un joueur : raison obligatoire, il perd son masque d'Ombre, ses résultats restent. */
export async function suspendParticipant(participantId: string, reason: string): Promise<void> {
  unwrap(await supabase.rpc('suspend_participant', { p_participant: participantId, p_reason: reason }))
}

export async function reinstateParticipant(participantId: string): Promise<void> {
  unwrap(await supabase.rpc('reinstate_participant', { p_participant: participantId }))
}

/** Trace un changement de pseudo déjà enregistré par chesscom-sync, et prévient le joueur. */
export async function recordUsernameChange(profileId: string, oldUsername: string | null, reason: string): Promise<void> {
  unwrap(await supabase.rpc('record_username_change', { p_profile: profileId, p_old: oldUsername ?? '', p_reason: reason }))
}

export interface OrganizerDecision {
  id: string
  profile_id: string
  kind: 'suspend' | 'reinstate' | 'chesscom_username'
  comment: string | null
  detail: string | null
  actor_id: string | null
  created_at: string
}

export async function fetchOrganizerDecisions(tournamentId: string): Promise<OrganizerDecision[]> {
  return unwrap(await supabase.from('organizer_decisions').select('*').eq('tournament_id', tournamentId).order('created_at', { ascending: false }))
}

/** L'heure des matchs et la limite (« 22:00 », « 22:45 ») : elles valent dès le prochain tirage. */
export async function setMatchHours(start: string, deadline: string): Promise<void> {
  unwrap(await supabase.rpc('set_match_hours', { p_start: start, p_deadline: deadline }))
}

/** Super admin : nommer ou retirer un admin. Le serveur refuse tout autre appelant. */
export async function setAdmin(profileId: string, isAdmin: boolean): Promise<void> {
  unwrap(await supabase.rpc('set_admin', { p_profile: profileId, p_admin: isAdmin }))
}

/** Super admin : supprimer un compte qui n'a jamais joué de saison (un doublon). */
export async function deleteAccount(profileId: string): Promise<void> {
  unwrap(await supabase.rpc('delete_account', { p_profile: profileId }))
}
