/** « Me prévenir » : défis, rappel une heure avant, matchs en direct des Ombres (maquette ReglagesMoi). */
import { useState } from 'react'
import { useAuth } from '../../state/auth'
import { updateMyProfile, type NotifyPref } from '../../lib/api'
import { Switch } from '../../components/PushCard'
import { friendlyError } from '../../lib/supabase'

const PREFS: Array<{ key: NotifyPref; label: string; sub: string }> = [
  { key: 'notify_challenge', label: 'Quand on me défie', sub: 'Même app fermée' },
  { key: 'notify_reminder', label: 'De mon match du soir', sub: 'Une heure avant' },
  { key: 'notify_live', label: 'Des matchs en direct', sub: 'Seulement les Ombres' },
]

export function NotifySettings() {
  const { profile, refreshProfile } = useAuth()
  const [busy, setBusy] = useState<NotifyPref | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!profile) return null

  async function toggle(key: NotifyPref) {
    setBusy(key)
    setError(null)
    try {
      await updateMyProfile(profile!.id, { [key]: !profile![key] })
      await refreshProfile()
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      {PREFS.map((p) => (
        <section key={p.key} className="flex min-h-[64px] items-center gap-3 border-t border-line py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">{p.label}</p>
            <p className="text-[15px] text-muted">{p.sub}</p>
          </div>
          <Switch on={profile[p.key]} label={p.label} disabled={busy !== null} onChange={() => void toggle(p.key)} />
        </section>
      ))}
      {error && <p role="alert" className="mt-2 text-[14px] text-loss">{error}</p>}
    </>
  )
}
