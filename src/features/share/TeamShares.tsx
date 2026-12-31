/** Partager une rencontre, ou la victoire de la semaine (maquettes PartagerRencontre, PartagerSemaine). */
import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { dayLabel } from '../organizer/rules'
import { playedPoints, pts, theTeam } from '../teams/night'
import { teamName } from '../teams/rules'
import { useMyTeam } from '../teams/useMyTeam'
import { monthLabel } from './rules'
import { SharePage, type ShareSpec } from './SharePage'
import { meetingPoster, weekPoster } from './teamPosters'

const NOTE = 'Toute l’équipe peut partager la même image.'

export function ShareMeetingPage() {
  const { night, home } = useParams()
  const t = useMyTeam()
  const { nameOf } = useChampionship()
  const m = t.meetings.find((x) => x.night === Number(night) && x.home === Number(home) && x.score.finished)
  const spec = useMemo<ShareSpec | null>(() => {
    if (!m) return null
    const score = `${pts(m.score.home)} – ${pts(m.score.away)}`
    const rows = m.boards.map((b): [string, string, string] => {
      const p = playedPoints(b)
      return [b.home ? nameOf(b.home) : '—', `${pts(p.home)} – ${pts(p.away)}`, b.away ? nameOf(b.away) : '—']
    })
    return {
      title: 'Partager la rencontre',
      filename: 'chessir-rencontre.png',
      text: `${teamName(m.home)} ${score} ${teamName(m.away)}, semaine des équipes.`,
      note: NOTE,
      build: () =>
        meetingPoster({
          date: dayLabel(m.date),
          home: { number: m.home, name: teamName(m.home) },
          away: { number: m.away, name: teamName(m.away) },
          score,
          rows,
          label: `Équipes, soir ${m.night}`,
        }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.night, m?.home, m?.score.home, m?.score.away])
  if (t.loading) return <PageLoader />
  if (!m) return <><PageHeader title="" back /><ErrorBox>Cette rencontre n’est pas encore finie.</ErrorBox></>
  return <SharePage spec={spec} />
}

export function ShareWeekPage() {
  const t = useMyTeam()
  const { nameOf } = useChampionship()
  const champion = t.lastNightFinished ? t.standings[0] : undefined
  const members = t.teams.find((x) => x.number === champion?.number)?.members ?? []
  const spec = useMemo<ShareSpec | null>(() => {
    if (!champion) return null
    const line = `${champion.won} rencontre${champion.won > 1 ? 's' : ''} gagnée${champion.won > 1 ? 's' : ''} sur ${champion.played}`
    return {
      title: 'Partager la semaine',
      filename: 'chessir-equipes.png',
      text: `${theTeam(champion.number, true)} gagne la semaine des équipes !`,
      note: NOTE,
      build: () => weekPoster({ team: { number: champion.number, name: teamName(champion.number) }, line, members: members.map(nameOf), label: monthLabel() }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [champion?.number, members.length])
  if (t.loading) return <PageLoader />
  if (!champion) return <><PageHeader title="" back /><ErrorBox>La semaine des équipes n’est pas encore finie.</ErrorBox></>
  return <SharePage spec={spec} />
}
