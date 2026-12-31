/** La cotisation : montant, opérateurs, référence, et ce qu'il faut montrer au joueur. Fonctions pures. */

export const FEE_AMOUNT = 500
export const FEE_LABEL = `${FEE_AMOUNT} FCFA`

export type Operator = 'mtn' | 'orange'
export const OPERATORS: Array<[Operator, string]> = [
  ['mtn', 'MTN'],
  ['orange', 'Orange'],
]
export const operatorLabel = (o: Operator | null) => OPERATORS.find(([k]) => k === o)?.[1] ?? ''

export const REFERENCE_LENGTH = 4

/** Garde les chiffres seulement, au plus 4 : « 48 21 » → « 4821 ». */
export const cleanReference = (raw: string) => raw.replace(/\D/g, '').slice(0, REFERENCE_LENGTH)
export const isReference = (s: string) => new RegExp(`^\\d{${REFERENCE_LENGTH}}$`).test(s)

export type FeeStatus = 'declared' | 'refused' | 'paid'
export type FeeStep = 'to-pay' | FeeStatus

export interface FeePayment {
  tournament_id: string
  profile_id: string
  operator: Operator | null
  reference: string | null
  status: FeeStatus
  declared_at: string | null
  decided_at: string | null
}

export const feeStep = (p: FeePayment | null): FeeStep => p?.status ?? 'to-pay'

/**
 * Le rappel discret de « Ce soir » : tant que la cotisation n'est ni réglée ni envoyée,
 * et jusqu'à la date limite incluse (`today` et `payBy` au format AAAA-MM-JJ).
 * Un paiement refusé reste rappelé : il faut corriger la référence.
 */
export function showFeeReminder(step: FeeStep, today: string, payBy: string): boolean {
  if (step === 'paid' || step === 'declared') return false
  return today <= payBy
}

/**
 * Hors tirage : la date limite est passée sans paiement réglé ni envoyé.
 * Un paiement refusé compte comme non réglé.
 */
export function isOffDraw(step: FeeStep, today: string, payBy: string): boolean {
  return (step === 'to-pay' || step === 'refused') && today > payBy
}
