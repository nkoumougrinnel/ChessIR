/**
 * Le vote de l'élu (maquettes Voter, VoteFait, JeSuisCandidat, EluResultat) :
 * je vote, j'ai voté, je suis candidat, puis à midi le résultat.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cx, ErrorBox, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { BigButton, InfoRows, Note, TextLink } from '../participation/ui'
import { Band, OutlineLink, Sub } from '../tonight/parts'
import { theTeam } from '../teams/night'
import { TeamMasks } from '../teams/parts'
import { castVote } from './api'
import { Initials } from './parts'
import type { Election } from './useElection'
import { hourLabel } from '../tonight/clock'
import { useMomentOnce } from '../../components/Moment'

/** « 8e au général », « 6 parties gagnées sur 10 » (parties de la semaine des équipes). */
function useCandidateLines() {
  const { standings, matches, participants } = useChampionship()
  return (profileId: string) => {
    const p = participants.find((x) => x.profile_id === profileId)
    const rank = standings.find((s) => s.profile_id === profileId)?.rank
    const legs = matches.filter((m) => m.stage === 'team' && m.status === 'validated' && m.result && p && (m.white_id === p.id || m.black_id === p.id))
    const won = legs.filter((m) => m.result !== 'draw' && (m.result === 'white_win') === (m.white_id === p!.id)).length
    return [rank ? `${rank}e au général` : 'Pas encore classé', `${won} partie${won > 1 ? 's' : ''} gagnée${won > 1 ? 's' : ''} sur ${legs.length}`]
  }
}

/** Le vote finit le dimanche à midi : moins de 12 heures avant, on est déjà dimanche. */
const MORNING_MS = 12 * 3_600_000
const isResultDay = (closes: string | null, now: number) => !!closes && Date.parse(closes) - now < MORNING_MS

/** Je vote, ou je change mon vote (maquette Voter). */
function Ballot({ e, onDone }: { e: Election; onDone: () => void }) {
  const { tournament, profiles } = useChampionship()
  const lines = useCandidateLines()
  const [pick, setPick] = useState<string | null>(e.myVote)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const name = (id: string) => profiles.get(id)?.display_name ?? '—'
  async function vote() {
    if (!pick || !tournament) return
    setBusy(true)
    setError(null)
    try {
      await castVote(tournament.id, pick)
      await e.reload()
      onDone()
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Band>
        <h1 className="mt-2 font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]">Qui envoies-tu au combat ?</h1>
        <Sub>{isResultDay(e.closes, Date.now()) ? 'Ce soir' : 'Demain'}, l’élu défie une Ombre basse pour lui prendre son masque.</Sub>
      </Band>
      <div className="mt-6 space-y-3">
        {e.candidates.map((c) => {
          const [rank, games] = lines(c.profile_id)
          return (
            <button
              key={c.profile_id}
              type="button"
              aria-pressed={pick === c.profile_id}
              onClick={() => setPick(c.profile_id)}
              className={cx('flex w-full items-center gap-4 rounded-[16px] border-2 bg-night-800 p-4 text-left', pick === c.profile_id ? 'border-gold-400' : 'border-transparent')}
            >
              <Initials name={name(c.profile_id)} size={56} />
              <span className="min-w-0">
                <span className="block truncate font-display text-[22px] font-bold">{name(c.profile_id)}</span>
                <span className="block text-[15px] text-muted">{rank}</span>
                <span className="block text-[15px] text-muted">{games}</span>
              </span>
            </button>
          )
        })}
      </div>
      <ErrorBox>{error}</ErrorBox>
      <BigButton onClick={() => void vote()} disabled={!pick || busy || pick === e.myVote}>
        {busy ? <Spinner className="text-night-950" /> : pick ? `Voter pour ${name(pick)}` : 'Touche ton choix'}
      </BigButton>
      <Note>Ton vote est secret. Tu peux le changer jusqu’à dimanche midi.</Note>
    </>
  )
}

/** J'ai voté (maquette VoteFait). */
function Voted({ e, onChange }: { e: Election; onChange: () => void }) {
  const { profiles } = useChampionship()
  const turnout = e.turnout.find((t) => t.team_number === e.team)
  return (
    <>
      <Band>
        <TeamMasks team={e.team!} size={84} />
        <h1 className="mt-6 font-display text-[clamp(52px,17vw,68px)] leading-none font-extrabold tracking-[-3px]">A voté</h1>
        <Sub>Résultat {isResultDay(e.closes, Date.now()) ? 'à midi' : 'dimanche à midi'}.</Sub>
      </Band>
      <InfoRows
        rows={[
          ['Ton choix', profiles.get(e.myVote!)?.display_name ?? '—'],
          ['Votes reçus', `${turnout?.cast_votes ?? 0} sur ${turnout?.voters ?? 0}`],
          ['En cas d’égalité', 'Le mieux classé passe'],
        ]}
      />
      <OutlineLink onClick={onChange}>Changer mon vote</OutlineLink>
      <div className="mt-4 flex justify-center"><TextLink to="/classement?onglet=equipes">Voir le classement des équipes</TextLink></div>
    </>
  )
}

/** Je suis candidat : je ne vote pas (maquette JeSuisCandidat). */
function Candidate({ e }: { e: Election }) {
  const { matchHours } = useChampionship()
  const { profiles, me } = useChampionship()
  const other = e.candidates.find((c) => c.profile_id !== me?.profile_id)
  return (
    <>
      <Band>
        <TeamMasks team={e.team!} size={84} />
        <h1 className="mt-6 font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2px]">{other ? 'Tu es candidat' : 'Tu es l’élu'}</h1>
        <Sub>{other ? `Ton équipe vote entre ${profiles.get(other.profile_id)?.display_name ?? '—'} et toi.` : `Seul Éveillé de ton équipe, tu es élu d’office.`}</Sub>
      </Band>
      <p className="mt-6 text-[17px] leading-snug">
        {other
          ? `Tu es l’un des deux Éveillés les mieux classés de ${theTeam(e.team!)}. Les candidats ne votent pas.`
          : `Dimanche à midi, ce sera officiel. Tu choisiras alors quelle Ombre basse défier.`}
      </p>
      <InfoRows
        rows={[
          ['Résultat', 'Dimanche, midi'],
          [other ? 'Si tu es élu' : 'Ton duel', `Un duel dimanche, ${hourLabel(matchHours.start)}`],
          ['Au bout', 'Le masque d’une Ombre basse'],
        ]}
      />
    </>
  )
}

/** Pendant le vote : bulletin, vote fait, ou candidat. */
export function VoteScreen({ e }: { e: Election }) {
  const [changing, setChanging] = useState(false)
  if (e.role === 'candidate') return <Candidate e={e} />
  if (e.myVote && !changing) return <Voted e={e} onChange={() => setChanging(true)} />
  return <Ballot e={e} onDone={() => setChanging(false)} />
}

/** À midi : l'élu de mon équipe (maquette EluResultat). */
export function ElectionResult({ e }: { e: Election }) {
  const { profiles } = useChampionship()
  const elected = e.myElected
  const name = elected ? (profiles.get(elected.profile_id)?.display_name ?? '—') : ''
  // L'élu apparaît, puis la phrase : une fois sur ce téléphone.
  const moment = useMomentOnce(`elected:${e.team}:${elected?.profile_id ?? 'none'}`)
  const play = moment.play && !!elected
  return (
    <>
      <Band onClick={play ? moment.skip : undefined}>
        <div className="flex flex-col items-center text-center">
          {elected ? <div className={cx(play && 'animate-reveal')}><Initials name={name} size={112} /></div> : <TeamMasks team={e.team!} size={96} />}
          <h1 className={cx('mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]', play && 'animate-rise')} style={play ? { animationDelay: '350ms' } : undefined}>
            {elected ? `${name} est votre élu` : `Pas d’élu pour ${theTeam(e.team!)}`}
          </h1>
          {!elected && <Sub>Ton équipe n’a pas d’Éveillé.</Sub>}
        </div>
      </Band>
      {elected && (
        <InfoRows
          rows={[
            ['Son choix', 'Avant 15 h'],
            ['Son duel', 'Ce soir, 22 h'],
            ['Toi, ce soir', 'Pas de match'],
          ]}
        />
      )}
      <Link to="/elus" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
        Voir les {e.elected.length} élus
      </Link>
      <div className="mt-4 flex justify-center"><TextLink to="/equipe">Voir mon équipe</TextLink></div>
    </>
  )
}
