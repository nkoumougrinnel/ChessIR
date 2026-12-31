/** Appels à la base pour l'inscription à la saison. Les règles sont vérifiées côté serveur. */
import { supabase } from '../../lib/supabase'
import type { ParticipantStatus } from './steps'

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export interface MySeason {
  registration_open: boolean
  status: ParticipantStatus | null
  has_phone: boolean
  is_returning: boolean
  /** Rang final au championnat précédent (décembre), parmi les joueurs restés actifs. */
  previous_rank: number | null
}

export async function fetchMySeason(tournamentId: string): Promise<MySeason | null> {
  const rows = unwrap(await supabase.rpc('my_season', { p_tournament: tournamentId })) as MySeason[] | null
  return rows?.[0] ?? null
}

/** Enregistre mon numéro ; renvoie le format retenu par le serveur (+237…). */
export async function saveMyPhone(phone: string): Promise<string> {
  return unwrap(await supabase.rpc('set_my_phone', { p_phone: phone })) as string
}

/** Mon numéro enregistré (je ne peux lire que le mien). */
export async function fetchMyPhone(): Promise<string | null> {
  const rows = unwrap(await supabase.from('player_contacts').select('phone').limit(1)) as Array<{ phone: string }>
  return rows[0]?.phone ?? null
}

/** Participer : « active » (joueur de décembre) ou « pending » (cotisation à vérifier). */
export async function joinSeason(tournamentId: string): Promise<ParticipantStatus> {
  return unwrap(await supabase.rpc('join_season', { p_tournament: tournamentId })) as ParticipantStatus
}

/** Numéro de mon adversaire pour ce match, s'il est en cours ; sinon null. */
export async function fetchOpponentPhone(matchId: string): Promise<string | null> {
  return unwrap(await supabase.rpc('opponent_phone', { p_match: matchId })) as string | null
}

export async function setRegistrationOpen(tournamentId: string, open: boolean) {
  unwrap(await supabase.rpc('set_registration_open', { p_tournament: tournamentId, p_open: open }))
}

/** Organisateur : numéros des joueurs demandés (la base refuse à tout autre compte). */
export async function fetchContacts(profileIds: string[]): Promise<Map<string, string>> {
  if (profileIds.length === 0) return new Map()
  const rows = unwrap(await supabase.from('player_contacts').select('profile_id, phone').in('profile_id', profileIds)) as Array<{
    profile_id: string
    phone: string
  }>
  return new Map(rows.map((r) => [r.profile_id, r.phone]))
}
