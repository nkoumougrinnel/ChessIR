/**
 * Le tirage de la semaine suivante, calculé sur le téléphone de l'organisateur
 * (moteur `generateWeekDraw`) ; publish_week le vérifie et l'enregistre.
 * Partagé par l'écran Tirage de janvier et l'ancienne administration.
 */
import { useMemo, useState } from 'react'
import { generateWeekDraw, type WeekDraw } from '../../lib/pairing'
import { parseDay, toIsoDay } from '../../lib/format'
import { useChampionship } from '../../state/championship'
import { applySwaps, rematches, type Swap } from './swap'

export function addDays(iso: string, n: number) {
  const d = parseDay(iso)
  d.setDate(d.getDate() + n)
  return toIsoDay(d)
}

const newSeed = () => Math.floor(Math.random() * 1e9)

export function useWeekDraw() {
  const { participants, standings, matches, byes, weeks } = useChampionship()
  const lastStart = weeks[0]?.start_date
  const minDate = lastStart ? addDays(lastStart, 7) : undefined
  const [seed, setSeed] = useState(newSeed)
  // Les échanges faits à la main sur ce tirage ; refaire le tirage les efface.
  const [swaps, setSwaps] = useState<Swap[]>([])
  const isFirst = weeks.length === 0
  const active = participants.filter((p) => p.status === 'active')
  // Tournoi avec note Chess IR : on apparie par note proche, dès la première semaine.
  const byRating = active.length > 0 && active.every((p) => p.rating != null)
  const ratingOf = new Map(participants.map((p) => [p.id, p.rating]))

  const draw = useMemo<{ draw?: WeekDraw; error?: string }>(() => {
    try {
      const rank = new Map(standings.map((s) => [s.participant_id, s]))
      // Ordre de référence : par note décroissante si le tournoi en a une, sinon par classement.
      const byNote = [...active].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).map((p) => p.id)
      const players = active.map((p) => ({
        id: p.id,
        points: rank.get(p.id)?.points ?? 0,
        rank: byRating ? byNote.indexOf(p.id) + 1 : (rank.get(p.id)?.rank ?? 999),
        rating: byRating ? p.rating : null,
      }))
      const history = {
        // Un match non joué ne compte ni comme rencontre ni pour les couleurs.
        games: matches.filter((m) => m.status !== 'unplayed').map((m) => ({ white: m.white_id, black: m.black_id })),
        byes: byes.map((b) => b.participant_id),
      }
      return { draw: generateWeekDraw(players, history, { random: isFirst && !byRating, optimal: byRating, seed }) }
    } catch (e) {
      return { error: (e as Error).message }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.length, standings, matches, byes, isFirst, byRating, seed])

  const generated = draw.draw
  const swappedRounds = generated && swaps.length > 0 ? applySwaps(generated.rounds, swaps) : null
  // Après un échange, on recompte les revanches sur le tirage modifié.
  const pastGames = matches.filter((m) => m.status !== 'unplayed').map((m) => ({ white: m.white_id, black: m.black_id }))
  const swapped = generated && swappedRounds ? { rounds: swappedRounds, repeats: rematches(swappedRounds, pastGames) } : generated
  return {
    ...draw,
    draw: swapped,
    isFirst,
    byRating,
    active,
    ratingOf,
    minDate,
    reroll: () => {
      setSwaps([])
      setSeed(newSeed())
    },
    swap: (s: Swap) => setSwaps((list) => [...list, s]),
  }
}
