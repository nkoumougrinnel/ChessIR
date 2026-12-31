/** Pas de réseau (écran HorsLigne) : à la place de la page, barre d'onglets gardée. */
import { useState, type ReactNode } from 'react'
import { Spinner } from '../../components/ui'
import { Knight } from '../../components/Knight'
import { BigButton } from '../participation/ui'
import { TIMEZONE } from '../tonight/clock'

const TODAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' })

export function OfflineScreen({ onRetry, bell }: { onRetry: () => Promise<unknown>; bell: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const today = TODAY.format(new Date())
  return (
    <div>
      <header className="flex h-14 items-center justify-between">
        <p className="font-display text-[17px] font-bold">{today.charAt(0).toUpperCase() + today.slice(1)}</p>
        {bell}
      </header>
      <Knight size={150} className="mt-10 text-night-500" />
      <h1 className="mt-10 font-display text-[clamp(44px,13vw,56px)] leading-[1.02] font-extrabold tracking-[-2px]">Pas de connexion</h1>
      <p className="mt-4 text-[17px] leading-snug text-muted">L’app se met à jour dès que le réseau revient. Ta partie sur Chess.com n’est pas perdue.</p>
      <BigButton
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void onRetry().finally(() => setBusy(false))
        }}
      >
        {busy ? <Spinner className="text-night-950" /> : 'Réessayer'}
      </BigButton>
    </div>
  )
}
