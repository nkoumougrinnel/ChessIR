/** Organiser : couper ou rouvrir toutes les mises sur les duels (réglage bets_enabled). */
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
    <section className="mt-6">
      <button
        role="switch"
        aria-checked={open}
        onClick={() => void toggle()}
        disabled={busy}
        className="flex min-h-[56px] w-full items-center gap-3 border-y border-line text-left disabled:opacity-60"
      >
        <span className="flex-1">
          <span className="block text-[17px] font-semibold">Mises sur les duels</span>
          <span className="text-[15px] text-muted">{open ? 'Ouvertes : chacun peut miser jusqu’au direct' : 'Coupées : personne ne peut miser'}</span>
        </span>
        <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors', open ? 'bg-gold-400' : 'bg-night-600')}>
          <span className={cx('absolute top-1 size-6 rounded-full bg-ink transition-all', open ? 'left-7' : 'left-1')} />
        </span>
      </button>
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </section>
  )
}
