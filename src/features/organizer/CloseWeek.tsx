/** Tirage : clôturer la semaine en cours avant le tirage suivant (les matchs jamais déclarés deviennent « non joué »). */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import type { Week } from '../../lib/types'
import { ErrorBox, Spinner } from '../../components/ui'

export function CloseWeek({ week }: { week: Week }) {
  const { matches, roundById, reload } = useChampionship()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = matches.filter((m) => roundById.get(m.round_id)?.week_id === week.id && m.status === 'scheduled').length

  async function close() {
    if (!confirming) return setConfirming(true)
    setBusy(true)
    setError(null)
    try {
      await admin.closeWeek(week.id)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <>
      <p className="mt-4 text-[17px] leading-snug text-muted">
        La semaine {week.number} est encore ouverte. Clôture-la d’abord : le tirage suivant tient compte de tous ses résultats.
      </p>
      <ErrorBox>{error}</ErrorBox>
      <button type="button" onClick={() => void close()} disabled={busy} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
        {busy ? <Spinner className="text-night-950" /> : confirming ? 'Oui, clôturer' : 'Clôturer la semaine'}
      </button>
      {confirming && !busy && (
        <p className="mt-3 text-center text-[15px] leading-snug text-muted">
          {open > 0 ? `${open} match${open > 1 ? 's' : ''} jamais déclaré${open > 1 ? 's' : ''} deviendr${open > 1 ? 'ont' : 'a'} « non joué » (tu pourras corriger). ` : ''}
          Le classement de la semaine sera figé.
        </p>
      )}
    </>
  )
}
