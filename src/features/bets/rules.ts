/** Miser sur un duel : textes et calculs de l'écran. Le serveur décide et compte (place_bet, settle_duel_bets). */

/** Le plus qu'une mise gagnante peut rapporter, mise comprise (bet_payout_cap). */
export const BET_PAYOUT_CAP = 100

export type Side = 'white' | 'black'

export interface DuelBet {
  pick: Side
  stake: number
  odds: number
  payout: number | null
  settled_at: string | null
}

export interface DuelBetInfo {
  match_id: string
  status: string
  result: 'white_win' | 'black_win' | 'draw' | null
  play_date: string
  white: { profile_id: string; rating: number | null; place: number | null }
  black: { profile_id: string; rating: number | null; place: number | null }
  white_odds: number
  black_odds: number
  open: boolean
  is_player: boolean
  balance: number
  bet: DuelBet | null
}

/** « Mise × 4,9 ». */
export const oddsText = (odds: number) => `Mise × ${(Number.isInteger(odds) ? String(odds) : odds.toFixed(1)).replace('.', ',')}`

/** Ce que rapporte une mise gagnante, comme le serveur : arrondi en dessous, plafonné. */
export const payoutFor = (stake: number, odds: number) => Math.min(BET_PAYOUT_CAP, Math.floor(stake * odds + 1e-9))

export type BetOutcome = 'won' | 'lost' | 'refunded'

/** Le sort d'une mise réglée, ou null tant que le duel n'a pas de résultat. */
export function betOutcome(info: Pick<DuelBetInfo, 'status' | 'result' | 'bet'>): BetOutcome | null {
  const bet = info.bet
  if (!bet?.settled_at) return null
  if (info.status === 'unplayed' || info.result === 'draw') return 'refunded'
  return (bet.payout ?? 0) > 0 ? 'won' : 'lost'
}

/** Le gagnant du duel, s'il y en a un. */
export const winnerSide = (result: DuelBetInfo['result']): Side | null =>
  result === 'white_win' ? 'white' : result === 'black_win' ? 'black' : null

export const jetons = (n: number) => `${n} ${Math.abs(n) > 1 ? 'jetons' : 'jeton'}`
