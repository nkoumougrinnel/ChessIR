/** Partager le classement, ou le tirage d'un soir (maquettes PartagerClassement, PartagerTirage). */
import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { dayLabel } from '../organizer/rules'
import { drawPoster, standingsPoster } from './posters'
import { monthLabel, standingsRows } from './rules'
import { SharePage, type ShareSpec } from './SharePage'

export function ShareStandingsPage() {
  const { loading, standings, me, nameOf } = useChampionship()
  const spec = useMemo<ShareSpec | null>(() => {
    if (loading || standings.length === 0) return null
    const rows = standingsRows(standings, me?.id ?? null).map((r) => ({ rank: r.rank, name: nameOf(r.participant_id), points: r.points, mine: r.participant_id === me?.id }))
    return {
      title: 'Partager le classement',
      filename: 'chessir-classement.png',
      text: `Le classement de Chess IR : ${rows[0]?.name} mène avec ${rows[0]?.points} points.`,
      note: 'Ta ligne ressort sur ton image, celle des autres sur la leur.',
      build: () => standingsPoster({ rows, month: monthLabel() }),
    }
  }, [loading, standings, me, nameOf])
  if (loading) return <PageLoader />
  if (standings.length === 0) return <><PageHeader title="" back /><ErrorBox>Pas encore de classement.</ErrorBox></>
  return <SharePage spec={spec} />
}

export function ShareDrawPage() {
  const { date } = useParams()
  const { loading, matches, rounds, byes, nameOf } = useChampionship()
  const round = rounds.find((r) => r.play_date === date && r.number <= 3)
  const spec = useMemo<ShareSpec | null>(() => {
    if (!round || !date) return null
    const pairs = matches.filter((m) => m.round_id === round.id && m.stage == null).map((m) => [nameOf(m.white_id), nameOf(m.black_id)] as [string, string])
    const bye = byes.find((b) => b.round_id === round.id)
    const title = dayLabel(date)
    return {
      title: 'Partager le tirage',
      filename: 'chessir-tirage.png',
      text: `Le tirage de ${title.toLowerCase()} est publié : rendez-vous à 22 h !`,
      note: 'Pour le groupe, dès que tu as publié.',
      build: () => drawPoster({ title, pairs, bye: bye ? nameOf(bye.participant_id) : null }),
    }
  }, [round, date, matches, byes, nameOf])
  if (loading) return <PageLoader />
  if (!round) return <><PageHeader title="" back="/organiser" /><ErrorBox>Pas de tirage publié pour ce soir-là.</ErrorBox></>
  return <SharePage spec={spec} back="/organiser/tirage" />
}
