import { describe, expect, it } from 'vitest'
import { cleanReference, feeStep, isReference, operatorLabel, showFeeReminder, type FeePayment } from '../src/features/fee/rules'

const pay = (status: FeePayment['status']): FeePayment => ({
  tournament_id: 't', profile_id: 'p', operator: 'mtn', reference: '4821', status, declared_at: null, decided_at: null,
})

describe('cotisation', () => {
  it('nettoie la référence', () => {
    expect(cleanReference('48 21')).toBe('4821')
    expect(cleanReference('a12345')).toBe('1234')
    expect([isReference('4821'), isReference('482'), isReference('48a1')]).toEqual([true, false, false])
  })

  it('donne l’étape du paiement', () => {
    expect(feeStep(null)).toBe('to-pay')
    expect(feeStep(pay('refused'))).toBe('refused')
    expect(operatorLabel('orange')).toBe('Orange')
  })

  it('rappelle jusqu’à la date limite incluse, sauf si c’est payé ou envoyé', () => {
    expect(showFeeReminder('to-pay', '2027-01-09', '2027-01-09')).toBe(true)
    expect(showFeeReminder('to-pay', '2027-01-10', '2027-01-09')).toBe(false)
    expect(showFeeReminder('refused', '2027-01-05', '2027-01-09')).toBe(true)
    expect(showFeeReminder('declared', '2027-01-05', '2027-01-09')).toBe(false)
    expect(showFeeReminder('paid', '2027-01-05', '2027-01-09')).toBe(false)
  })
})
