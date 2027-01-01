/** Ce que montrent les écrans de la dernière semaine : le classement ordonné, ma ligne, mes matchs généraux. */
import { useMemo } from 'react'
import { useChampionship } from '../../state/championship'
import { orderStandings } from '../standings/rules'
import { usePreviousRanks } from '../standings/usePreviousRanks'
import type { GeneralGame } from './rules'

export function useFinale() {
  const { standings, participantById, matches, roundById, me } = useChampionship()
  const previous = usePreviousRanks()
  const ordered = useMemo(() => orderStandings(standings, (id) => participantById.get(id)?.rating), [standings, participantById])
  const games = useMemo<GeneralGame[]>(
    () =>
      matches
        .filter((m) => m.stage === null && m.status === 'validated' && m.result && me && (m.white_id === me.id || m.black_id === me.id))
        .map((m) => ({
          playDate: roundById.get(m.round_id)?.play_date ?? '',
          validatedAt: m.validated_at,
          won: m.result !== 'draw' && (m.result === 'white_win') === (m.white_id === me!.id),
        })),
    [matches, roundById, me],
  )
  const mine = ordered.find((r) => r.participant_id === me?.id) ?? null
  return { ordered, mine, games, myId: me?.id ?? '', previousRank: me ? previous.get(me.id) : undefined }
}
