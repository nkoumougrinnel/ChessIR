/**
 * Organisateur : ouvrir ou fermer les inscriptions, et valider les joueurs en attente
 * (cotisation vérifiée → ils entrent au tirage et au classement).
 */
import { useEffect, useState } from 'react'
import { Check, DoorClosed, DoorOpen, MessageCircle } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { Avatar, ErrorBox, Spinner } from '../../components/ui'
import { fetchContacts, setRegistrationOpen } from './api'
import { formatPhone, whatsappLink } from './phone'

export function RegistrationPanel() {
  const { tournament, participants, profiles, avatarOf, reload } = useChampionship()
  const pending = participants.filter((p) => p.status === 'pending')
  const [phones, setPhones] = useState<Map<string, string>>(new Map())
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pendingKey = pending.map((p) => p.profile_id).join(',')

  useEffect(() => {
    fetchContacts(pendingKey ? pendingKey.split(',') : [])
      .then(setPhones)
      .catch(() => setPhones(new Map()))
  }, [pendingKey])

  if (!tournament || tournament.status === 'finished') return null
  const open = tournament.registration_open

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    setError(null)
    try {
      await fn()
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  function toggle() {
    const msg = open
      ? 'Fermer les inscriptions ? Les joueurs ne pourront plus participer d’eux-mêmes.'
      : `Ouvrir les inscriptions à « ${tournament!.name} » ? Chaque joueur verra « Tu joues en janvier ? » à l’ouverture de l’app.`
    if (window.confirm(msg)) void run('open', () => setRegistrationOpen(tournament!.id, !open))
  }

  return (
    <section className="card space-y-3 px-4 py-3.5">
      <div className="flex items-center gap-3">
        {open ? <DoorOpen size={20} className="text-win" /> : <DoorClosed size={20} className="text-faint" />}
        <p className="min-w-0 flex-1 text-[14px]">
          Inscriptions <strong>{open ? 'ouvertes' : 'fermées'}</strong>
          {pending.length > 0 && <span className="text-muted"> · {pending.length} en attente</span>}
        </p>
        <button className="btn-ghost px-3 text-[14px]" disabled={busy === 'open'} onClick={toggle}>
          {busy === 'open' ? <Spinner /> : open ? 'Fermer' : 'Ouvrir les inscriptions'}
        </button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {pending.length > 0 && (
        <ul className="space-y-2 border-t border-white/[0.06] pt-3">
          {pending.map((p) => {
            const profile = profiles.get(p.profile_id)
            const phone = phones.get(p.profile_id)
            return (
              <li key={p.id} className="flex items-center gap-3">
                <Avatar name={profile?.display_name ?? '?'} color={profile?.avatar_color} size={34} src={avatarOf(p.profile_id)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{profile?.display_name}</p>
                  {phone && (
                    <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink">
                      <MessageCircle size={12} /> {formatPhone(phone)}
                    </a>
                  )}
                </div>
                <button
                  className="btn-ghost px-3 text-[14px] text-win"
                  disabled={busy === p.id}
                  title="Cotisation vérifiée : le joueur entre au tirage"
                  onClick={() =>
                    run(p.id, async () => {
                      await admin.setFeePaid(p.id, true)
                      await admin.setParticipantStatus(p.id, 'active')
                    })
                  }
                >
                  {busy === p.id ? <Spinner /> : <Check size={16} />} Valider
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
