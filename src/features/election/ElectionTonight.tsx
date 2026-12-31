/**
 * Le soir du vote, l'écran Ce soir devient le vote (samedi 23 h – dimanche midi),
 * puis le résultat jusqu'à 15 h, l'heure où les duels sont fixés.
 */
import { PageLoader } from '../../components/ui'
import { TonightHeader } from '../tonight/parts'
import type { Election } from './useElection'
import { ElectionResult, VoteScreen } from './VoteScreens'

/** Le résultat reste à l'écran de midi à 15 h : ensuite viennent les duels des élus. */
const RESULT_SHOWN_MS = 3 * 3_600_000

/** Ce que le vote a à montrer maintenant, ou null. */
export function electionMoment(e: Election, now: number): 'vote' | 'result' | null {
  if (!e.team) return null
  if (e.phase === 'open' && e.role !== 'none') return 'vote'
  if (e.phase === 'done' && e.closes && now < Date.parse(e.closes) + RESULT_SHOWN_MS) return 'result'
  return null
}

export function ElectionTonight({ e, now }: { e: Election; now: number }) {
  if (e.loading) return <PageLoader />
  return (
    <>
      <TonightHeader now={now} band="night" />
      {electionMoment(e, now) === 'vote' ? <VoteScreen e={e} /> : <ElectionResult e={e} />}
    </>
  )
}
