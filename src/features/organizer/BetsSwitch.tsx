/** Fonctions : couper ou rouvrir toutes les mises sur les duels (réglage bets_enabled). */
import { useEffect, useState } from 'react'
import { ErrorBox, cx } from '../../components/ui'
import { admin, fetchSettings } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'

export function BetsSwitch() {
  const [open, setOpen] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetchSettings().then((s) => setOpen(s.bets_enabled !== 'off'), () => setOpen(null))
  }, [])
  if (open === null) return null

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      await admin.setSetting('bets_enabled', open ? 'off' : 'on')
      setOpen(!open)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <button
        role="switch"
        aria-checked={open}
        aria-label="Mises sur les duels"
        onClick={() => void toggle()}
        disabled={busy}
        className="flex min-h-[72px] w-full items-center gap-4 border-t border-line text-left disabled:opacity-60"
      >
        <span className="flex-1">
          <span className="block text-[17px] font-semibold">Mises</span>
          <span className="text-[14px] text-muted">Sur les duels pour un masque</span>
        </span>
        <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors', open ? 'bg-gold-400' : 'bg-night-600')}>
          <span className={cx('absolute top-1 size-6 rounded-full transition-all', open ? 'left-7 bg-night-950' : 'left-1 bg-ink')} />
        </span>
      </button>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </section>
  )
}
