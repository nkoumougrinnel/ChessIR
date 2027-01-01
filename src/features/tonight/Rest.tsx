/** Pas de match ce soir : la carte « Ton prochain match », avec les matchs en direct. */
import { useChampionship } from '../../state/championship'
import { TIMEZONE } from './clock'
import { InfoRows } from '../participation/ui'
import { LiveNow } from './EveningList'
import { Band } from './parts'
import { NightDuels } from '../tickets/NightDuels'
import { SmallTicket } from '../tickets/TicketCard'
import { useDuelNight } from '../tickets/useDuelNight'
import { useTonight } from './useTonight'
import { hourLabel, hoursOf } from './clock'
import type { Round } from '../../lib/types'
import { useHoursOn } from './useHours'

const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long' })
/** « jeudi » pour un match le 2027-01-14. */
export const nextWeekday = (playDate: string) => weekday.format(new Date(`${playDate}T12:00:00+01:00`))
const day = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const nextLabel = (round: Round) => {
  const s = day.format(new Date(`${round.play_date}T12:00:00+01:00`))
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}, ${hourLabel(hoursOf(round).start)}`
}

/** Prochain match, adversaire, et ma place si demandé. */
export function NextMatchRows({ withRank = false }: { withRank?: boolean }) {
  const { nameOf, standings, me } = useChampionship()
  const { next } = useTonight()
  const mine = standings.find((s) => s.participant_id === me?.id)
  const rows: Array<[string, string]> = next
    ? [
        ['Prochain match', nextLabel(next.round)],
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
      <span className="font-display text-[20px] font-bold">{next ? nextLabel(next.round) : 'Après le tirage'}</span>
    </div>
  )
}

/** Pas de match ce soir (maquette SoirTicket) : mon ticket, puis les duels du soir. */
export function RestScreen() {
  const { startOn } = useHoursOn()
  const { next } = useTonight()
  const { profiles } = useChampionship()
  const night = useDuelNight()
  const t = night.ticket
  return (
    <>
      <Band>
        <h1 className="font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]">Pas de match pour toi ce soir</h1>
        <p className="mt-3 text-[17px] text-muted">Ton prochain match : {next ? `${nextWeekday(next.round.play_date)}, ${hourLabel(hoursOf(next.round).start)}` : 'après le prochain tirage'}</p>
      </Band>
      {t && night.status === 'open' && (
        <SmallTicket title="Tu as un ticket" sub={`À utiliser avant ${t.kind === 'border' ? '10 h' : 'midi'}`} link={{ to: '/ticket', label: 'Ouvrir mon ticket' }} place={7} />
      )}
      {t && night.status === 'chosen' && t.target_place !== null && (
        <SmallTicket
          title="Ton duel"
          sub={`Contre ${profiles.get(t.target_profile ?? '')?.display_name ?? 'ton Ombre'}, ${startOn(t.play_date)}`}
          link={{ to: '/ticket', label: 'Voir mon ticket' }}
          place={t.target_place}
        />
      )}
      <NightDuels duels={night.duels} date={night.date} today={night.today} />
      {!t && night.duels.length === 0 && <NextMatchRows withRank />}
      <LiveNow />
    </>
  )
}
