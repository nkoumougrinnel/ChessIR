import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useChampionship, useMatchViews, type MatchView } from '../state/championship'
import { ddmm, dayShort, outcomeFor, OUTCOME_LABEL, OUTCOME_POINTS, type Outcome } from '../lib/format'
import { Avatar, OutcomePill, StatusBadge } from './ui'
import { GameLinkIcon } from './chesscom'
import { stageLabel } from '../lib/christmas'

export interface MyGame extends MatchView {
  color: 'white' | 'black'
  opponentId: string
  outcome: Outcome | null
  /** L'utilisateur doit agir (confirmer un résultat déclaré par l'adversaire). */
  needsMyAnswer: boolean
}

/** Matchs d'un participant, du plus récent au plus ancien. */
export function useGamesOf(participantId: string | null | undefined, myProfileId?: string) {
  const views = useMatchViews()
  return useMemo<MyGame[]>(() => {
    if (!participantId) return []
    return views
      .filter((v) => v.match.white_id === participantId || v.match.black_id === participantId)
      .map((v) => {
        const color = v.match.white_id === participantId ? 'white' : 'black'
        return {
          ...v,
          color,
          opponentId: color === 'white' ? v.match.black_id : v.match.white_id,
          outcome: v.match.status === 'validated' && v.match.result ? outcomeFor(v.match.result, color) : null,
          needsMyAnswer:
            v.match.status === 'pending' && !!myProfileId && v.match.declared_by !== myProfileId,
        } satisfies MyGame
      })
  }, [views, participantId, myProfileId])
}

/** Exemptions d'un participant pour une semaine donnée. */
export function useByesOf(participantId: string | null | undefined, weekId?: string) {
  const { byes, roundById } = useChampionship()
  return useMemo(
    () =>
      byes
        .filter((b) => b.participant_id === participantId)
        .map((b) => ({ bye: b, round: roundById.get(b.round_id)! }))
        .filter((x) => x.round && (!weekId || x.round.week_id === weekId)),
    [byes, roundById, participantId, weekId],
  )
}

export function HistoryRow({ game, showWeek = true }: { game: MyGame; showWeek?: boolean }) {
  const { nameOf, profileOf, avatarOf } = useChampionship()
  const opp = profileOf(game.opponentId)
  return (
    <Link to={`/matchs/${game.match.id}`} className="card card-hover flex items-center gap-3 px-4 py-3">
      <Avatar name={opp?.display_name ?? '?'} color={opp?.avatar_color} size={36} src={avatarOf(opp?.id)} />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-faint">
          {dayShort(game.round.play_date)} {ddmm(game.round.play_date)}
          {showWeek && ` · S${game.week.number}`}
          {stageLabel(game.match) && ` · ${stageLabel(game.match)}`}
        </p>
        <p className="truncate font-display text-[17px] font-semibold">vs {nameOf(game.opponentId)}</p>
      </div>
      <div className="flex flex-col items-end gap-1">
        {game.outcome ? (
          <>
            <OutcomePill outcome={game.outcome}>{OUTCOME_LABEL[game.outcome]}</OutcomePill>
            <span className="text-[12px] text-muted">
              {OUTCOME_POINTS[game.outcome]} pt{OUTCOME_POINTS[game.outcome] > 1 ? 's' : ''}
            </span>
          </>
        ) : (
          <StatusBadge status={game.match.status} />
        )}
      </div>
      <GameLinkIcon match={game.match} />
      <ChevronRight size={16} className="text-faint" />
    </Link>
  )
}
