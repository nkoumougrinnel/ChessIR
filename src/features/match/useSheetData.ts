/** Données de la fiche : masques, forme récente, points, confrontations, suivi. */
import { useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import type { Match } from '../../lib/types'
import { useShadows } from '../shadows/useShadows'
import { fetchHeadToHead, fetchMyWatch, setMatchWatch } from './api'
import { lastOutcomes } from './rules'

export function useSheetData(match: Match | undefined) {
  const { profile } = useAuth()
  const { matches, roundById, participantById, standings } = useChampionship()
  const { rows } = useShadows()
  const [h2h, setH2h] = useState<[number, number] | null>(null)
  const [watching, setWatching] = useState(false)
  const white = match ? participantById.get(match.white_id) : undefined
  const black = match ? participantById.get(match.black_id) : undefined

  useEffect(() => {
    if (!white || !black) return
    fetchHeadToHead(white.profile_id, black.profile_id).then(setH2h).catch(() => setH2h(null))
  }, [white?.profile_id, black?.profile_id])

  useEffect(() => {
    if (!match || !profile) return
    fetchMyWatch(match.id, profile.id).then(setWatching).catch(() => setWatching(false))
  }, [match?.id, profile?.id])

  const played = matches.map((m) => ({ ...m, play_date: roundById.get(m.round_id)?.play_date ?? '' }))
  const placeOf = (participantId: string) => {
    const p = participantById.get(participantId)
    return rows.find((r) => r.profile_id === p?.profile_id)?.place ?? null
  }
  const pointsOf = (participantId: string) => standings.find((s) => s.participant_id === participantId)?.points ?? 0

  return {
    white,
    black,
    placeOf,
    pointsOf,
    formOf: (participantId: string) => lastOutcomes(participantId, played),
    h2h,
    watching,
    toggleWatch: async () => {
      if (!match) return
      await setMatchWatch(match.id, !watching)
      setWatching(!watching)
    },
  }
}
