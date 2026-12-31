/** Le podium, les prix et la fin de la saison : lectures et gestes, côté serveur. */
import { supabase, unwrap } from '../../lib/supabase'
import type { Achievement } from '../../lib/types'
import { PODIUM_CODES, type OrgaPrize, type PodiumCode, type Prize } from './rules'

export interface PodiumData {
  published: boolean
  winners: Array<{ code: PodiumCode; participant_id: string }>
  achievements: Achievement[]
  prizes: Prize[]
  hasAccount: boolean
}

export async function fetchPodium(tournamentId: string): Promise<PodiumData> {
  const [pub, winners, ach, prizes, account] = await Promise.all([
    supabase.from('podiums').select('tournament_id').eq('tournament_id', tournamentId).maybeSingle(),
    supabase.from('podium_winners').select('code, participant_id').eq('tournament_id', tournamentId),
    supabase.from('achievements').select('*').in('code', [...PODIUM_CODES]),
    supabase.from('prizes').select('id, participant_id, kind, place, shares, sent_at, reference, received_at').eq('tournament_id', tournamentId),
    supabase.from('prize_accounts').select('profile_id').eq('tournament_id', tournamentId).maybeSingle(),
  ])
  return {
    published: !!unwrap(pub),
    winners: unwrap(winners) as PodiumData['winners'],
    achievements: unwrap(ach) as Achievement[],
    prizes: unwrap(prizes) as Prize[],
    hasAccount: !!unwrap(account),
  }
}

export async function savePrizeAccount(tournamentId: string, operator: 'mtn' | 'orange', number: string, name: string): Promise<void> {
  unwrap(await supabase.rpc('save_prize_account', { p_tournament: tournamentId, p_operator: operator, p_number: number, p_name: name }))
}
export async function confirmPrize(prizeId: string): Promise<void> {
  unwrap(await supabase.rpc('confirm_prize', { p_prize: prizeId }))
}

// L'organisateur.
export async function publishPodium(tournamentId: string): Promise<void> {
  unwrap(await supabase.rpc('publish_podium', { p_tournament: tournamentId }))
}
export async function fetchOrgaPrizes(tournamentId: string): Promise<OrgaPrize[]> {
  return unwrap(await supabase.rpc('organizer_prizes', { p_tournament: tournamentId })) as OrgaPrize[]
}
export async function markPrizeSent(prizeId: string, reference: string): Promise<void> {
  unwrap(await supabase.rpc('mark_prize_sent', { p_prize: prizeId, p_reference: reference }))
}
export async function nudgePrizeNumbers(tournamentId: string): Promise<number> {
  return unwrap(await supabase.rpc('nudge_prize_numbers', { p_tournament: tournamentId })) as number
}
export async function fetchPending(tournamentId: string): Promise<number> {
  return unwrap(await supabase.rpc('season_pending', { p_tournament: tournamentId })) as number
}
export async function endSeason(tournamentId: string): Promise<void> {
  unwrap(await supabase.rpc('end_season', { p_tournament: tournamentId }))
}
