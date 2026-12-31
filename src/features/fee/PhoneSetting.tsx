/** Organisateur : un numéro de réception de la cotisation, rangé dans les réglages. */
import { useState, type ReactNode } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { Spinner, cx } from '../../components/ui'
import { formatPhone } from '../participation/phone'

type PhoneKey = 'fee_mtn_number' | 'fee_orange_number'

export function PhoneSetting({ settingKey, current, title, children }: { settingKey: PhoneKey; current: string | null; title: string; children: ReactNode }) {
  const { reload } = useChampionship()
  const saved = current ? formatPhone(current) : ''
  const [value, setValue] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function save() {
    setBusy(true)
    setMsg(null)
    try {
      await admin.setSetting(settingKey, value.trim())
      await reload()
      setMsg({ ok: true, text: value.trim() ? 'Numéro enregistré' : 'Numéro retiré' })
    } catch (e) {
      setMsg({ ok: false, text: friendlyError((e as Error).message) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-4">
      <h2 className="mb-3 font-display text-[18px] font-semibold">{title}</h2>
      <p className="mb-3 text-[13px] text-muted">{children}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input" type="tel" inputMode="tel" placeholder="6XX XX XX XX" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn-ghost shrink-0 px-4 py-2.5 text-[15px]" disabled={busy || value.trim() === saved} onClick={() => void save()}>
          {busy ? <Spinner /> : 'Enregistrer'}
        </button>
      </div>
      {msg && <p className={cx('mt-2 text-[13px]', msg.ok ? 'text-win' : 'text-loss')}>{msg.text}</p>}
    </section>
  )
}
