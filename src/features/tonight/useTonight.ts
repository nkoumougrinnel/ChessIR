/** Tout ce que « Ce soir » doit savoir, rassemblé depuis l'état du championnat. */
import { useMemo } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { challengeState, useNow } from '../../components/challenge'
import type { ChesscomGame, Match, MatchChallenge, Round } from '../../lib/types'
import { eveningClock, hoursOf } from './clock'
import { tonightState, type TonightInput, type TonightState } from './state'

export interface TonightMatch {
  match: Match
  round: Round
  color: 'white' | 'black'
  opponentId: string
}

/**
 * La partie d'équipe à montrer : un résultat déclaré par l'adversaire, puis la prochaine partie à jouer,
 * puis une partie en attente ou contestée ; sinon la dernière.
 */
function pickTeamLeg(legs: TonightMatch[], profileId: string | undefined): TonightMatch | null {
  const order = (x: TonightMatch) => {
    const m = x.match
    if (m.status === 'pending' && m.declared_by !== profileId) return 0
    if (m.status === 'scheduled') return 1
    if (m.status === 'pending' || m.status === 'disputed') return 2
    return 3
  }
  const sorted = [...legs].sort((a, b) => order(a) - order(b) || (a.match.leg ?? 1) - (b.match.leg ?? 1))
  return sorted[0] && order(sorted[0]) < 3 ? sorted[0] : (sorted.sort((a, b) => (b.match.leg ?? 1) - (a.match.leg ?? 1))[0] ?? null)
}

/** Le dernier défi d'un match, tel que l'écran doit le montrer. */
type ChallengePhase = NonNullable<TonightInput['challenge']>['phase']

function challengePhase(c: MatchChallenge | undefined, now: number): ChallengePhase | null {
  if (!c) return null
  const state = challengeState(c, now)
  if (state) return state
  const expired = !c.accepted_at && (c.end_reason === 'expired' || (!c.ended_at && new Date(c.expires_at).getTime() <= now))
  return expired ? 'expired' : null
}

export function useTonight() {
  const { profile } = useAuth()
  const { me, matches, weeks, roundById, challenges, gamesOfMatch } = useChampionship()
  const now = useNow()
  const clock = eveningClock(new Date(now))

  const mine = useMemo<TonightMatch[]>(() => {
    if (!me) return []
    return matches
      .filter((m) => m.white_id === me.id || m.black_id === me.id)
      .map((m) => {
        const color: 'white' | 'black' = m.white_id === me.id ? 'white' : 'black'
        return { match: m, round: roundById.get(m.round_id)!, color, opponentId: color === 'white' ? m.black_id : m.white_id }
      })
      .filter((x) => x.round)
      .sort((a, b) => a.round.play_date.localeCompare(b.round.play_date))
  }, [me, matches, roundById])

  // Ce soir : le premier match du soir encore à jouer, sinon le dernier du soir.
  // Un soir d'équipes (plusieurs parties) : d'abord un résultat à confirmer, puis la partie à jouer.
  const ofTonight = mine.filter((x) => x.round.play_date === clock.date)
  const tonight = ofTonight.some((x) => x.match.stage === 'team')
    ? pickTeamLeg(ofTonight, profile?.id)
    : (ofTonight.find((x) => x.match.status === 'scheduled') ?? ofTonight[ofTonight.length - 1] ?? null)
  const next = mine.find((x) => x.round.play_date > clock.date && x.match.status === 'scheduled') ?? null

  const challenge = tonight
    ? challenges.filter((c) => c.match_id === tonight.match.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    : undefined
  const phase = challengePhase(challenge, now)
  const detectedGame: ChesscomGame | undefined =
    tonight && tonight.match.status === 'scheduled' ? gamesOfMatch(tonight.match.id).find((g) => g.confidence === 'certain') : undefined

  const state: TonightState = tonightState({
    now: new Date(now),
    hasDraw: weeks.length > 0,
    match: tonight && {
      playDate: tonight.round.play_date,
      status: tonight.match.status,
      declaredByMe: tonight.match.declared_by === profile?.id,
      detected: !!detectedGame,
      hours: hoursOf(tonight.round),
    },
    challenge: phase && challenge ? { phase, mine: challenge.challenger_id === me?.id } : null,
  })

  return { state, now, clock, tonight, next, challenge, detectedGame, hours: hoursOf(tonight?.round) }
}

/** Les matchs de tous les joueurs ce soir, rangés pour « En ce moment » et la liste du soir. */
export function useEveningMatches() {
  const { matches, roundById, challenges } = useChampionship()
  const now = useNow(15_000)
  const { date } = eveningClock(new Date(now))
  return useMemo(() => {
    const tonight = matches.filter((m) => roundById.get(m.round_id)?.play_date === date)
    const liveOf = (m: Match) => challenges.find((c) => c.match_id === m.id && challengeState(c, now) === 'live')
    const live = tonight.filter((m) => m.status === 'scheduled' && liveOf(m)).map((m) => ({ match: m, since: liveOf(m)!.accepted_at! }))
    const upcoming = tonight.filter((m) => m.status === 'scheduled' && !liveOf(m))
    const finished = tonight.filter((m) => m.status !== 'scheduled')
    return { all: tonight, live, upcoming, finished }
  }, [matches, roundById, challenges, date, now])
}
