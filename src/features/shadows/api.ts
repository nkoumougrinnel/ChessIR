/** Appels à la base pour le Roi et les Ombres. L'écriture passe par set_shadows (organisateur). */
import { supabase } from '../../lib/supabase'

export interface ShadowRow {
  place: number
  profile_id: string
  since: string
}

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export async function fetchShadows(tournamentId: string): Promise<ShadowRow[]> {
  return unwrap(await supabase.from('shadows').select('place, profile_id, since').eq('tournament_id', tournamentId).order('place')) as ShadowRow[]
}

/** Proposition depuis le classement final du championnat précédent. */
export async function proposeShadows(tournamentId: string): Promise<Array<{ place: number; profile_id: string }>> {
  return (unwrap(await supabase.rpc('propose_shadows', { p_tournament: tournamentId })) ?? []) as Array<{ place: number; profile_id: string }>
}

/** Publie les 13 places d'un coup (null = place vide). */
export async function publishShadows(tournamentId: string, slots: Array<string | null>) {
  unwrap(await supabase.rpc('set_shadows', { p_tournament: tournamentId, p_places: slots }))
}
