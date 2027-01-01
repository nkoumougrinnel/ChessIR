/** Mon prochain match après un soir donné, pour « Ton prochain match : Mardi 26, 22 h ». */
import { useChampionship } from '../../state/championship'
import { useHoursOn } from '../tonight/useHours'

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' })

/** « Mardi 26, 22 h » : mon prochain match après ce soir, ou null. */
export function useNextMatch(after: string) {
  const { me, matches, roundById } = useChampionship()
  const { startOn } = useHoursOn()
  const dates = matches
    .filter((m) => me && (m.white_id === me.id || m.black_id === me.id) && m.status === 'scheduled')
    .map((m) => roundById.get(m.round_id)?.play_date)
    .filter((d): d is string => !!d && d > after)
    .sort()
  if (!dates[0]) return null
  const label = DAY_LABEL.format(new Date(`${dates[0]}T12:00:00Z`))
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}, ${startOn(dates[0])}`
}

