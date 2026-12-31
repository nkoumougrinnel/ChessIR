/** Fonctions : allumer ou éteindre une fonction pour tous les joueurs. */
import { useState } from 'react'
import { ErrorBox } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { FEATURE_KEYS, type Feature } from '../../lib/features'
import { friendlyError } from '../../lib/supabase'
import { SwitchRow } from './parts'

export function FeatureSwitch({ feature, label, sub }: { feature: Feature; label: string; sub: string }) {
  const { features, reload } = useChampionship()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const on = features[feature]

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      await admin.setSetting(FEATURE_KEYS[feature], on ? 'off' : 'on')
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <SwitchRow label={label} sub={sub} on={on} busy={busy} onToggle={() => void toggle()} />
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
    </section>
  )
}
