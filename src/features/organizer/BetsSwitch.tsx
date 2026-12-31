/** Fonctions : couper ou rouvrir toutes les mises sur les duels (réglage bets_enabled). */
import { useEffect, useState } from 'react'
import { ErrorBox } from '../../components/ui'
import { SwitchRow } from './parts'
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
      <SwitchRow label="Mises" sub="Sur les duels pour un masque" on={open} busy={busy} onToggle={() => void toggle()} />
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </section>
  )
}
