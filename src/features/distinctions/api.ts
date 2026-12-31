/** Toutes les distinctions d'un joueur, toutes saisons confondues (une ligne par participation). */
import { supabase, unwrap } from '../../lib/supabase'

export async function fetchEarnedIds(profileId: string): Promise<Set<string>> {
  const rows = unwrap(
    await supabase.from('player_achievements').select('achievement_id, participants!inner(profile_id)').eq('participants.profile_id', profileId),
  ) as Array<{ achievement_id: string }>
  return new Set(rows.map((r) => r.achievement_id))
}
