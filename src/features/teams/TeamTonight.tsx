/**
 * « Ce soir » pendant la semaine des équipes : l'écran suit le moment (voir night.ts),
 * puis, pour mes parties, l'état de la partie en cours (voir tonight/state.ts).
 */
import { Link } from 'react-router-dom'
import { PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { InfoRows, TextLink } from '../participation/ui'
import { Band, Sub } from '../tonight/parts'
import { ChallengeScreen } from '../tonight/BeforeGame'
import { ToConfirm } from '../tonight/AfterGame'
import { useTonight } from '../tonight/useTonight'
import { pts, teamMoment, theTeam } from './night'
import { TeamMasks } from './parts'
import { TEAM_COUNT } from './rules'
import { BetweenLegs, LegOnHold, LegStrip, TeamEve, TeamLive } from './TeamLegs'
import { MeetingGoingOn, MeetingOver, TeamAnnounce, TeamBye, TeamRest } from './TeamEvenings'
import { useMyTeam } from './useMyTeam'

/** La semaine est jouée (maquettes FinEquipes, FinEquipesAutre). */
function WeekOver() {
  const t = useMyTeam()
  const { matches, me } = useChampionship()
  const row = t.standings.find((r) => r.number === t.team)
  const champion = t.standings[0]
  const mine = matches.filter((m) => m.stage === 'team' && m.status === 'validated' && m.result && (m.white_id === me?.id || m.black_id === me?.id))
  const won = mine.filter((m) => m.result !== 'draw' && (m.result === 'white_win') === (m.white_id === me?.id)).length
  const first = row?.rank === 1
  return (
    <>
      <Band>
        <div className={first ? 'flex justify-center' : undefined}><TeamMasks team={first ? t.team! : champion.number} size={first ? 150 : 96} /></div>
        <h1 className={`mt-6 font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2px] ${first ? 'text-center' : ''}`}>
          {first ? `${theTeam(t.team!, true)} gagne la semaine` : `${row?.rank}e sur ${TEAM_COUNT}`}
        </h1>
        {!first && <Sub>{theTeam(champion.number, true)} gagne la semaine.</Sub>}
      </Band>
      <InfoRows
        rows={[
          ['Rencontres', `${row?.won ?? 0} gagnée${(row?.won ?? 0) > 1 ? 's' : ''} sur ${row?.played ?? 0}`],
          ['Toi', `${won} partie${won > 1 ? 's' : ''} gagnée${won > 1 ? 's' : ''} sur ${mine.length}`],
          ['Points de parties', pts(row?.gamePoints ?? 0)],
        ]}
      />
      {first ? (
        <>
          <Link to="/partager/semaine" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Partager la victoire</Link>
          <div className="mt-4 flex justify-center"><TextLink to="/classement?onglet=equipes">Voir le classement des équipes</TextLink></div>
        </>
      ) : (
        <Link to="/classement?onglet=equipes" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir le classement des équipes</Link>
      )}
    </>
  )
}

/** Une de mes parties : avant, défi, en direct, à confirmer, en attente. */
function MyLeg() {
  const t = useMyTeam()
  const { state, tonight: tm, challenge, detectedGame, now } = useTonight()
  const { matches, me } = useChampionship()
  if (!tm) return null
  const legs = matches
    .filter((m) => m.stage === 'team' && m.round_id === tm.match.round_id && m.tie_key === tm.match.tie_key)
    .sort((a, b) => (a.leg ?? 1) - (b.leg ?? 1))
    .map((m) => ({ match: m, round: tm.round, color: (m.white_id === me!.id ? 'white' : 'black') as 'white' | 'black', opponentId: m.white_id === me!.id ? m.black_id : m.white_id }))
  const index = (tm.match.leg ?? 1) - 1
  switch (state) {
    case 'day':
    case 'hour':
    case 'late':
      return index === 0 ? <TeamEve tm={tm} m={t.tonight!} team={t.team!} board={t.seat!.board} phase={state} /> : <BetweenLegs tm={tm} legs={legs} team={t.team!} />
    case 'sent':
    case 'challenged':
    case 'expired':
      return <><LegStrip count={legs.length} current={index} /><ChallengeScreen tm={tm} challenge={challenge!} kind={state} now={now} /></>
    case 'live':
      return <TeamLive tm={tm} legs={legs} />
    case 'to-confirm':
      return <><LegStrip count={legs.length} current={index} /><ToConfirm tm={tm} game={detectedGame} /></>
    case 'waiting':
    case 'disputed':
      return <LegOnHold tm={tm} legs={legs} disputed={state === 'disputed'} />
    default:
      return null
  }
}

export function TeamTonight() {
  const t = useMyTeam()
  const { matches, me, byes } = useChampionship()
  if (t.loading) return <PageLoader />
  if (!t.team) return null
  const round = t.rounds.find((r) => r.play_date === t.date)
  const myLegs = round ? matches.filter((m) => m.round_id === round.id && m.stage === 'team' && (m.white_id === me?.id || m.black_id === me?.id)) : []
  const moment = teamMoment({
    date: t.date,
    nights: t.nights,
    myLegs,
    bye: !!round && byes.some((b) => b.round_id === round.id && b.participant_id === me?.id),
    meetingFinished: !!t.tonight?.score.finished,
    lastNightFinished: t.lastNightFinished,
  })
  switch (moment) {
    case 'announce':
      return <TeamAnnounce />
    case 'rest':
      return <TeamRest />
    case 'bye':
      return t.tonight ? <TeamBye /> : <TeamRest />
    case 'leg':
      return <MyLeg />
    case 'board-done':
      return <MeetingGoingOn />
    case 'meeting-done':
      return <MeetingOver />
    case 'week-done':
      return <WeekOver />
  }
}
