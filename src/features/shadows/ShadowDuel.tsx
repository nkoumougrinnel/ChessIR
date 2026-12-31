/** Sur la fiche d'une Ombre : « Ce soir : Libre » et « Défier X avec mon ticket » (maquette FicheOmbre). */
import { useState } from 'react'
import { ErrorBox } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { BigButton } from '../participation/ui'
import { chooseTicket } from '../tickets/api'
import { duelTag } from '../tickets/rules'
import type { useDuelNight } from '../tickets/useDuelNight'

type Night = ReturnType<typeof useDuelNight>

/** « Libre », « défiée par la 7e », « attaque la 5e », ou null hors soir de duel. */
export function tonightLine(place: number, night: Night, nameOf: (id: string) => string): string | null {
  const tag = duelTag(place, night.duels, nameOf)
  if (tag) return tag.charAt(0).toUpperCase() + tag.slice(1)
  if (night.choosing && night.targets.some((t) => t.place === place && t.available)) return 'Libre'
  return null
}

export function ChallengeWithTicket({ night, place, name, onDone }: { night: Night; place: number; name: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const target = night.targets.find((t) => t.place === place)
  if (!night.choosing || !night.ticket || !target?.available) return null

  async function go() {
    setBusy(true)
    setError(null)
    try {
      await chooseTicket(night.ticket!.id, place)
      await night.reload()
      onDone()
    } catch (e) {
      setError(friendlyError((e as Error).message))
      await night.reload()
      setBusy(false)
    }
  }

  return (
    <>
      <p className="mt-6 text-[17px] leading-snug">Si tu gagnes, tu prends sa place. En cas de nulle, {name} la garde.</p>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      <BigButton onClick={go} disabled={busy}>{busy ? 'Un instant…' : `Défier ${name} avec mon ticket`}</BigButton>
    </>
  )
}
