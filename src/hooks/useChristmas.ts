import { useMemo } from 'react'
import { useChampionship } from '../state/championship'
import { challengersCup, groupCup, type XMatch } from '../lib/christmas'
import { clashState, crownState } from '../lib/crowns'

/** État des Tournois de Noël et de la Course aux Couronnes, dérivé des données du championnat. */
export function useChristmas() {
  const { participants, matches, roundById, weeks } = useChampionship()
  return useMemo(() => {
    const week = weeks.find((w) => w.kind === 'christmas') ?? null
    const xmatches: XMatch[] = matches
      .filter((m) => m.event)
      .map((m) => ({
        id: m.id,
        round: roundById.get(m.round_id)?.number ?? 0,
        white: m.white_id,
        black: m.black_id,
        status: m.status,
        result: m.result,
        event: m.event,
        stage: m.stage,
        leg: m.leg,
        tieKey: m.tie_key,
      }))
    const bySeed = (event: 'kings' | 'princes' | 'challengers') =>
      participants
        .filter((p) => p.christmas_event === event)
        .sort((a, b) => (a.christmas_seed ?? 99) - (b.christmas_seed ?? 99))
        .map((p) => p.id)
    const kings = bySeed('kings')
    const princes = bySeed('princes')
    const challengers = bySeed('challengers')
    const ratingOf = new Map(participants.map((p) => [p.id, p.rating ?? 0]))
    const kingsCup = groupCup(kings, xmatches, 'kings')
    const princesCup = groupCup(princes, xmatches, 'princes')
    const cup = challengersCup(challengers, xmatches, ratingOf)
    // Rois et Princes : le 4e puis le 3e défient le porteur, avant le finaliste battu.
    const queueOf = (g: typeof kingsCup) => (g.standing.length === 4 ? [g.standing[3], g.standing[2]] : undefined)
    const crownKings = crownState('kings', kings, kingsCup.final, xmatches, ratingOf, queueOf(kingsCup))
    const crownPrinces = crownState('princes', princes, princesCup.final, xmatches, ratingOf, queueOf(princesCup))
    const crownChallengers = crownState('challengers', challengers, cup.final, xmatches, ratingOf)
    return {
      week,
      started: !!week,
      xmatches,
      kings,
      princes,
      challengers,
      ratingOf,
      kingsCup,
      princesCup,
      cup,
      crowns: {
        kings: crownKings,
        princes: crownPrinces,
        challengers: crownChallengers,
        clash: clashState(crownKings, crownPrinces, crownChallengers, xmatches, ratingOf),
      },
      roundsWithMatches: new Set(xmatches.map((m) => m.round)),
    }
  }, [participants, matches, roundById, weeks])
}
