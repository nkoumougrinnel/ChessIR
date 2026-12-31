/** Organisateur : son numéro WhatsApp, pour « Je ne peux pas jouer ce soir ». */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { Spinner, cx } from '../../components/ui'
import { AdminCard } from '../../admin/AdminLayout'
import { formatPhone } from '../participation/phone'

export function OrganizerPhoneSetting() {
  const { organizerWhatsapp, reload } = useChampionship()
  const saved = organizerWhatsapp ? formatPhone(organizerWhatsapp) : ''
  const [value, setValue] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      await admin.setSetting('organizer_whatsapp', value.trim())
      await reload()
      setMsg({ ok: true, text: value.trim() ? 'Numéro enregistré' : 'Numéro retiré' })
    } catch (e) {
      setMsg({ ok: false, text: friendlyError((e as Error).message) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminCard title="Ton numéro WhatsApp">
      <p className="mb-3 text-[13px] text-muted">
        Un joueur qui ne peut pas jouer le soir te prévient par WhatsApp. Sans numéro ici, le lien « Je ne peux pas jouer ce soir »
        n'apparaît pas.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input" type="tel" inputMode="tel" placeholder="6XX XX XX XX" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn-ghost shrink-0 px-4 py-2.5 text-[15px]" disabled={busy || value.trim() === saved} onClick={() => void save()}>
          {busy ? <Spinner /> : 'Enregistrer'}
        </button>
      </div>
      {msg && <p className={cx('mt-2 text-[13px]', msg.ok ? 'text-win' : 'text-loss')}>{msg.text}</p>}
    </AdminCard>
  )
}
