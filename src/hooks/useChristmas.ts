import { useMemo } from 'react'
import { useChampionship } from '../state/championship'
import { challengersBracket, knockout8, type XMatch } from '../lib/christmas'
import { clashState, crownState } from '../lib/crowns'

/**
 * État de la semaine de Noël après la Survie : tableaux à élimination directe (Rois, Challengers)
 * et Course aux Couronnes, dérivés des données du championnat.
 */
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
        stage: m.stage === 'duel' ? null : m.stage, // un duel de janvier n'a jamais d'event : il est déjà écarté
        leg: m.leg,
        tieKey: m.tie_key,
      }))
    const bySeed = (event: 'kings' | 'challengers') =>
      participants
        .filter((p) => p.christmas_event === event)
        .sort((a, b) => (a.christmas_seed ?? 99) - (b.christmas_seed ?? 99))
        .map((p) => p.id)
    const kings = bySeed('kings')
    const challengers = bySeed('challengers')
    const ratingOf = new Map(participants.map((p) => [p.id, p.rating ?? 0]))
    const kingsKo = knockout8('K', kings, xmatches)
    const cup = challengersBracket(challengers, xmatches)
    // Têtes de série de Noël (christmas_seed) : appariement des duels pour un ticket.
    const seedOf = new Map(participants.filter((p) => p.christmas_seed != null).map((p) => [p.id, p.christmas_seed!]))
    const crownKings = crownState('kings', kingsKo, xmatches, seedOf)
    const crownChallengers = crownState('challengers', cup, xmatches, seedOf)
    return {
      week,
      started: !!week,
      groupsAssigned: kings.length > 0,
      xmatches,
      kings,
      challengers,
      ratingOf,
      kingsKo,
      cup,
      crowns: {
        kings: crownKings,
        challengers: crownChallengers,
        clash: clashState(crownKings, crownChallengers, xmatches, ratingOf),
      },
    }
  }, [participants, matches, roundById, weeks])
}
