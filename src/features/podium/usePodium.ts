/** Le podium du mois : publié ou pas, les 3 premiers, les distinctions et leur gagnant, mes prix. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { orderStandings } from '../standings/rules'
import { fetchPodium, type PodiumData } from './api'
import { PODIUM_CODES, PODIUM_SIZE } from './rules'

const EMPTY: PodiumData = { published: false, winners: [], achievements: [], prizes: [], hasAccount: false }

export function usePodium() {
  const { tournament, standings, participantById, nameOf, me } = useChampionship()
  const [data, setData] = useState<PodiumData | null>(null)
  const [error, setError] = useState(false)
  const id = tournament?.id

  const reload = useCallback(async () => {
    if (!id) return setData(EMPTY)
    try {
      setData(await fetchPodium(id))
      setError(false)
    } catch {
      setError(true)
      setData((d) => d ?? EMPTY)
    }
  }, [id])
  useEffect(() => void reload(), [reload])

  const rows = useMemo(() => orderStandings(standings, (pid) => participantById.get(pid)?.rating), [standings, participantById])
  const top = useMemo(() => rows.slice(0, PODIUM_SIZE), [rows])
  const d = data ?? EMPTY
  const distinctions = useMemo(
    () =>
      PODIUM_CODES.map((code) => {
        const achievement = d.achievements.find((a) => a.code === code) ?? null
        const winner = d.winners.find((w) => w.code === code)
        return { code, achievement, winner: winner ? nameOf(winner.participant_id) : null }
      }),
    [d.achievements, d.winners, nameOf],
  )
  const mine = rows.findIndex((r) => r.participant_id === me?.id)

  return {
    loading: data === null,
    error,
    reload,
    published: d.published,
    top,
    rows,
    distinctions,
    /** Ma place dans l'ordre de l'app (1 pour le premier), ou null. */
    myPos: mine >= 0 ? mine + 1 : null,
    myRow: mine >= 0 ? rows[mine] : null,
    prizes: d.prizes,
    hasAccount: d.hasAccount,
  }
}
export type Podium = ReturnType<typeof usePodium>
