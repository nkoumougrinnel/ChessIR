/** « À régler » sur Organiser : limite passée sans résultat, ou résultat contesté (maquette Organiser). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBox, useToast } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { nudgeMatch, postponeMatch } from './api'
import { needsDecision, nextDayName, stateLabel } from './rules'
import { useMatchStates } from './useMatchStates'

const outline = 'min-h-12 flex-1 rounded-[14px] border-2 border-night-400 px-2 text-[16px] font-semibold disabled:opacity-50'

export function ToSettle() {
  const { nameOf, reload } = useChampionship()
  const rows = useMatchStates().filter((r) => needsDecision(r.state))
  const { toast, toastNode } = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (rows.length === 0) return null

  async function act(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key)
    setError(null)
    try {
      await fn()
      await reload()
      toast(done)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-6">
      <h2 className="border-b border-line pb-3 font-display text-[24px] font-bold">À régler</h2>
      <ul className="divide-y divide-line border-b border-line">
        {rows.map(({ match, state, playDate }) => (
          <li key={match.id} className="py-4">
            <div className="flex items-baseline justify-between gap-3">
              <Link to={`/organiser/matchs/${match.id}`} className="min-w-0 truncate text-[17px] font-semibold underline underline-offset-4">
                {nameOf(match.white_id)} contre {nameOf(match.black_id)}
              </Link>
              <span className="shrink-0 text-[16px] text-muted">{stateLabel(state, null).text}</span>
            </div>
            {state === 'late' ? (
              <div className="mt-3 flex gap-2">
                <button className={outline} disabled={busy !== null} onClick={() => void act(match.id + 'n', () => nudgeMatch(match.id), 'Les deux joueurs sont relancés')}>
                  Relancer
                </button>
                <button className={outline} disabled={busy !== null} onClick={() => void act(match.id + 'p', () => postponeMatch(match.id, ''), 'Match reporté à demain')}>
                  {nextDayName(playDate)}
                </button>
                <Link to={`/organiser/matchs/${match.id}`} className={`${outline} grid place-items-center`}>Forfait</Link>
              </div>
            ) : (
              <Link to={`/organiser/matchs/${match.id}`} className="mt-2 inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">Arbitrer</Link>
            )}
          </li>
        ))}
      </ul>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
      {toastNode}
    </section>
  )
}
