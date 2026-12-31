/** Appels serveur de la cotisation. Le serveur décide de tout (voir 20261231000025_fee_payments.sql). */
import { supabase, unwrap } from '../../lib/supabase'
import type { FeePayment, Operator } from './rules'

/** Mon paiement pour ce championnat (la table ne me laisse lire que le mien). */
export async function fetchMyFee(tournamentId: string, profileId: string): Promise<FeePayment | null> {
  return unwrap(
    await supabase.from('fee_payments').select('*').eq('tournament_id', tournamentId).eq('profile_id', profileId).maybeSingle(),
  )
}

export async function declareFee(tournamentId: string, operator: Operator, reference: string) {
  unwrap(await supabase.rpc('declare_fee', { p_tournament: tournamentId, p_operator: operator, p_reference: reference }))
}

/** Organisateur : tous les paiements du championnat. */
export async function fetchFees(tournamentId: string): Promise<FeePayment[]> {
  return unwrap(await supabase.from('fee_payments').select('*').eq('tournament_id', tournamentId))
}

export async function decideFee(tournamentId: string, profileId: string, received: boolean) {
  unwrap(await supabase.rpc('decide_fee', { p_tournament: tournamentId, p_profile: profileId, p_received: received }))
}

export async function setFeePaidByHand(tournamentId: string, profileId: string, paid: boolean) {
  unwrap(await supabase.rpc('set_fee_paid_by_hand', { p_tournament: tournamentId, p_profile: profileId, p_paid: paid }))
}

export async function remindUnpaidFees(tournamentId: string): Promise<number> {
  return unwrap(await supabase.rpc('remind_unpaid_fees', { p_tournament: tournamentId })) as number
}
