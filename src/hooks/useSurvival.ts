import { useEffect, useMemo, useState } from 'react'
import { useChampionship } from '../state/championship'
import { fetchSurvivalTable } from '../lib/api'
import { exploitFor, rankSurvival, SURVIVAL_ROUNDS, type RankedSurvivor, type SurvivalRow } from '../lib/survival'

/** État de la Survie : classement (cœurs côté serveur), tours joués, historique pour le tirage. */
export function useSurvival() {
  const { tournament, matches, rounds, byes, weeks, participants } = useChampionship()
  const week = weeks.find((w) => w.kind === 'christmas') ?? null
  const [rows, setRows] = useState<SurvivalRow[] | null>(null)

  const survivalMatches = useMemo(() => matches.filter((m) => m.stage === 'survival'), [matches])
  // Recharge quand un résultat de Survie change.
  const signature = survivalMatches.map((m) => `${m.id}:${m.status}:${m.result}`).join('|')
  useEffect(() => {
    if (!tournament || !week) return setRows(null)
    let alive = true
    fetchSurvivalTable(tournament.id)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setRows([]))
    return () => {
      alive = false
    }
  }, [tournament?.id, week?.id, signature, participants.length])

  return useMemo(() => {
    const roundById = new Map(rounds.map((r) => [r.id, r]))
    const survivalRounds = [...new Set(survivalMatches.map((m) => roundById.get(m.round_id)?.number ?? 0))].sort((a, b) => a - b)
    const lastRound = survivalRounds.at(-1) ?? 0
    const lastMatches = survivalMatches.filter((m) => roundById.get(m.round_id)?.number === lastRound)
    const lastSettled = lastMatches.every((m) => m.status === 'validated' || m.status === 'unplayed')
    const ratingOf = new Map(participants.map((p) => [p.id, p.rating ?? 0]))
    const ranking: RankedSurvivor[] = rows ? rankSurvival(rows, ratingOf) : []
    const survivalRoundIds = new Set(rounds.filter((r) => r.week_id === week?.id && r.number <= SURVIVAL_ROUNDS).map((r) => r.id))
    const groupsAssigned = participants.some((p) => p.christmas_event === 'kings' || p.christmas_event === 'challengers')
    return {
      week,
      started: !!week,
      groupsAssigned,
      loading: !!week && rows === null,
      ranking,
      alive: ranking.filter((r) => r.alive),
      lastRound,
      lastSettled,
      nextRound: lastRound + 1,
      finished: lastRound >= SURVIVAL_ROUNDS && lastSettled,
      history: {
        survivalPairs: survivalMatches.map((m) => [m.white_id, m.black_id] as [string, string]),
        survivalByes: byes.filter((b) => survivalRoundIds.has(b.round_id)).map((b) => b.participant_id),
        games: matches.filter((m) => m.tournament_id === tournament?.id).map((m) => ({ white: m.white_id, black: m.black_id })),
        // 2e tour de la journée (tours pairs) : qui a déjà affronté un joueur noté 300+ au-dessus au 1er tour ?
        toughToday:
          (lastRound + 1) % 2 === 0
            ? survivalMatches
                .filter((m) => roundById.get(m.round_id)?.number === lastRound)
                .flatMap((m) => [
                  exploitFor(m.white_rating_at_draw, m.black_rating_at_draw) ? m.white_id : null,
                  exploitFor(m.black_rating_at_draw, m.white_rating_at_draw) ? m.black_id : null,
                ])
                .filter((x): x is string => !!x)
            : [],
      },
    }
  }, [rows, survivalMatches, rounds, byes, participants, matches, week, tournament?.id])
}
