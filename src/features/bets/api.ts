/** Les mises du joueur connecté sur un duel. */
import { supabase, unwrap } from '../../lib/supabase'
import type { DuelBetInfo, Side } from './rules'

export async function fetchDuelBetInfo(matchId: string): Promise<DuelBetInfo> {
  const info = unwrap(await supabase.rpc('duel_bet_info', { p_match: matchId })) as DuelBetInfo
  // Les cotes arrivent en texte (numeric) : on les veut en nombre.
  const bet = info.bet ? { ...info.bet, odds: Number(info.bet.odds) } : null
  return { ...info, white_odds: Number(info.white_odds), black_odds: Number(info.black_odds), bet }
}

export async function placeBet(matchId: string, pick: Side, stake: number): Promise<void> {
  unwrap(await supabase.rpc('place_bet', { p_match: matchId, p_pick: pick, p_stake: stake }))
}
