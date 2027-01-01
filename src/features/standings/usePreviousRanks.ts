/** Les places de la dernière semaine clôturée : flèches ▲ ▼ du classement, « places gagnées » de la fin du mois. */
import { useEffect, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { fetchWeekSnapshots } from '../../lib/api'
import { withoutSuspended } from '../../lib/ranking'

/** Places de la dernière semaine clôturée, pour les flèches ▲ ▼. */
export function usePreviousRanks() {
  const { weeks, activeWeek, participants } = useChampionship()
  const closed = weeks.filter((w) => w.status === 'closed')
  const ref = activeWeek ? closed[0] : closed[1]
  const [ranks, setRanks] = useState<Map<string, number>>(new Map())
  useEffect(() => {
    if (!ref) return setRanks(new Map())
    const suspended = (id: string) => participants.find((p) => p.id === id)?.status === 'suspended'
    fetchWeekSnapshots(ref.id)
      .then((s) => setRanks(new Map(withoutSuspended(s, suspended).map((x) => [x.participant_id, x.rank]))))
      .catch(() => setRanks(new Map()))
  }, [ref?.id, participants])
  return ranks
}
