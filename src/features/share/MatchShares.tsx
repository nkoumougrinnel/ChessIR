/** Partager l'affiche d'un match, ou son résultat (maquettes PartagerMatch, PartagerVictoire). */
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { fetchMatchLog } from '../../lib/api'
import type { MatchLog } from '../../lib/types'
import { useChampionship } from '../../state/championship'
import { dayLabel, scoreText } from '../organizer/rules'
import { placeLabel } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { duelStake } from '../tickets/duel'
import { matchPoster, resultPoster } from './posters'
import { canShareResult, longDay } from './rules'
import { SharePage, type ShareSpec } from './SharePage'
import { usePosterPlayer } from './usePosterPlayer'

export function ShareMatchPage() {
  const { id } = useParams()
  const { loading, matches, roundById, me } = useChampionship()
  const people = usePosterPlayer()
  const match = matches.find((m) => m.id === id)
  const spec = useMemo<ShareSpec | null>(() => {
    if (!match || people.loading) return null
    const date = roundById.get(match.round_id)?.play_date ?? ''
    const mineFirst = me?.id === match.black_id
    const top = people.ofParticipant(mineFirst ? match.black_id : match.white_id)
    const bottom = people.ofParticipant(mineFirst ? match.white_id : match.black_id)
    const when = `${dayLabel(date)}, 22 h`
    return {
      title: 'Partager le match',
      filename: 'chessir-match.png',
      text: `${top.name} contre ${bottom.name}, ${when.toLowerCase()}. Venez suivre !`,
      note: 'Gratuit pour vous deux. Chacun apporte le décor de sa moitié.',
      build: () => matchPoster({ top, bottom, when }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, people.loading, people.key])
  if (loading) return <PageLoader />
  if (!match) return <><PageHeader title="" back /><ErrorBox>Ce match n’existe pas.</ErrorBox></>
  return <SharePage spec={spec} />
}

export function ShareResultPage() {
  const { id } = useParams()
  const { loading, matches, roundById, profileOf } = useChampionship()
  const { rows } = useShadows()
  const people = usePosterPlayer()
  const [log, setLog] = useState<MatchLog[] | null>(null)
  const match = matches.find((m) => m.id === id)
  useEffect(() => {
    if (id) fetchMatchLog(id).then(setLog, () => setLog([]))
  }, [id])
  const shareable = !!match && log !== null && canShareResult(match.status, log)
  const spec = useMemo<ShareSpec | null>(() => {
    if (!match?.result || !shareable || people.loading) return null
    const date = roundById.get(match.round_id)?.play_date ?? ''
    const white = people.ofParticipant(match.white_id)
    const black = people.ofParticipant(match.black_id)
    const draw = match.result === 'draw'
    const winner = draw ? null : match.result === 'white_win' ? white : black
    const loser = match.result === 'white_win' ? black : white
    const stake = match.stage === 'duel' ? duelStake(match, (pid) => rows.find((r) => r.profile_id === profileOf(pid)?.id)?.place ?? null) : null
    const what = match.stage === 'duel' ? (stake != null ? `duel pour la ${placeLabel(stake)} place` : 'duel pour un masque') : 'classement général'
    const lines = draw ? [white.name, `et ${black.name}`] : [winner!.name, `bat ${loser.name}`]
    return {
      title: 'Partager le résultat',
      filename: 'chessir-resultat.png',
      text: draw ? `Nulle entre ${white.name} et ${black.name}.` : `${winner!.name} bat ${loser.name} !`,
      note: 'Si le résultat est contesté, cette image n’est plus proposée.',
      build: () => resultPoster({ date: longDay(date), winner, lines, detail: `${scoreText(match.result!)}, ${what}`, label: 'Partie du soir' }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, match?.result, shareable, people.loading, people.key])
  if (loading || log === null) return <PageLoader />
  if (!match || !shareable) return <><PageHeader title="" back /><ErrorBox>Ce résultat ne se partage pas : il n’est pas encore validé, ou l’organisateur a dû trancher.</ErrorBox></>
  return <SharePage spec={spec} />
}
