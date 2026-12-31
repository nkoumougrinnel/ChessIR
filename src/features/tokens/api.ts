/** Le solde et l'historique du joueur connecté (RLS : seulement ses lignes). */
import { supabase, unwrap } from '../../lib/supabase'
import type { TokenMove } from './rules'

/** Le solde seul, calculé par le serveur (pour la ligne de Moi). */
export async function fetchMyTokens(): Promise<number> {
  return unwrap(await supabase.rpc('my_tokens')) as number
}

export async function fetchMyMoves(profileId: string): Promise<TokenMove[]> {
  return unwrap(
    await supabase.from('token_moves').select('id, amount, label, created_at').eq('profile_id', profileId).order('created_at', { ascending: false }),
  ) as TokenMove[]
}
