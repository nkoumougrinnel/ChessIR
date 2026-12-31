/** Pas de match ce soir : la carte « Ton prochain match », avec les matchs en direct. */
import { useChampionship } from '../../state/championship'
import { TIMEZONE } from './clock'
import { InfoRows } from '../participation/ui'
import { LiveNow } from './EveningList'
import { Sub, Title } from './parts'
import { useTonight } from './useTonight'

const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long' })
/** « jeudi » pour un match le 2027-01-14. */
export const nextWeekday = (playDate: string) => weekday.format(new Date(`${playDate}T12:00:00+01:00`))
const day = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const nextLabel = (playDate: string) => {
  const s = day.format(new Date(`${playDate}T12:00:00+01:00`))
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}, 22 h`
}

/** Prochain match, adversaire, et ma place si demandé. */
export function NextMatchRows({ withRank = false }: { withRank?: boolean }) {
  const { nameOf, standings, me } = useChampionship()
  const { next } = useTonight()
  const mine = standings.find((s) => s.participant_id === me?.id)
  const rows: Array<[string, string]> = next
    ? [
        ['Prochain match', nextLabel(next.round.play_date)],
        ['Ton adversaire', nameOf(next.opponentId)],
      ]
    : [['Prochain match', 'Après le prochain tirage']]
  if (withRank && mine) rows.push(['Ta place', `${mine.rank}e, ${mine.points} point${mine.points > 1 ? 's' : ''}`])
  return <InfoRows rows={rows} />
}

/** « Ton prochain match · Jeudi 14, 22 h », en bas de « Bien joué ». */
export function NextMatchLine() {
  const { next } = useTonight()
  return (
    <div className="-mx-4 mt-8 flex min-h-[64px] items-center justify-between gap-3 bg-night-800 px-5">
      <span className="text-[15px] text-muted">Ton prochain match</span>
      <span className="font-display text-[20px] font-bold">{next ? nextLabel(next.round.play_date) : 'Après le tirage'}</span>
    </div>
  )
}

export function RestScreen() {
  return (
    <div className="pt-4">
      <Title>Pas de match ce soir</Title>
      <Sub>Profite de la soirée, ou regarde les autres jouer.</Sub>
      <NextMatchRows withRank />
      <LiveNow />
    </div>
  )
}
