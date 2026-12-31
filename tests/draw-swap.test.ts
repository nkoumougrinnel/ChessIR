import { describe, expect, it } from 'vitest'
import { applySwaps, rematches, swapInRound } from '../src/features/draw/swap'

const round = { round: 1, pairings: [{ white: 'A', black: 'M' }, { white: 'D', black: 'S' }], bye: 'B' }

describe('échanger un joueur dans le tirage', () => {
  it('échange les deux matchs, couleurs gardées', () => {
    expect(swapInRound(round, 'M', 'D').pairings).toEqual([{ white: 'A', black: 'D' }, { white: 'M', black: 'S' }])
  })
  it('peut faire entrer le joueur sans adversaire', () => {
    const r = swapInRound(round, 'M', 'B')
    expect(r.pairings[0]).toEqual({ white: 'A', black: 'B' })
    expect(r.bye).toBe('M')
  })
  it('ne fait rien dans un même match ou hors du soir', () => {
    expect(swapInRound(round, 'A', 'M')).toBe(round)
    expect(swapInRound(round, 'M', 'Z')).toBe(round)
  })
  it('applique les échanges au bon soir seulement', () => {
    const other = { ...round, round: 2 }
    const [r1, r2] = applySwaps([round, other], [{ round: 2, out: 'M', inn: 'D' }])
    expect(r1).toBe(round)
    expect(r2.pairings[0]).toEqual({ white: 'A', black: 'D' })
  })
})

describe('revanches après un échange', () => {
  it('signale les paires qui se sont déjà rencontrées, dans un sens ou dans l’autre', () => {
    expect(rematches([round], [{ white: 'M', black: 'A' }])).toEqual([{ a: 'A', b: 'M', round: 1 }])
    expect(rematches([round], [{ white: 'A', black: 'S' }])).toEqual([])
  })
})
