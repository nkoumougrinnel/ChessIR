/** Il manque le numéro WhatsApp : on le demande avant de participer. */
import { useState, type FormEvent } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { Avatar, Spinner } from '../../components/ui'
import { Field } from '../auth/fields'
import { saveMyPhone } from './api'
import { formatPhone, normalizePhone } from './phone'
import { rememberSignupPhone, signupPhone } from './storage'
import { BigButton, BigTitle } from './ui'

export function PhoneScreen({ onSaved }: { onSaved: () => Promise<void> }) {
  const { profile } = useAuth()
  const { avatarOf } = useChampionship()
  const remembered = signupPhone()
  const [phone, setPhone] = useState(remembered ? formatPhone(remembered) : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const firstName = (profile?.display_name ?? '').split(' ')[0]

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!normalizePhone(phone)) return setError('Numéro incomplet : 6XX XX XX XX, ou +indicatif')
    setBusy(true)
    setError(null)
    try {
      await saveMyPhone(phone)
      rememberSignupPhone(null)
      await onSaved()
    } catch (err) {
      setError(friendlyError((err as Error).message))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="pt-10 pb-4 animate-rise" noValidate>
      <Avatar name={profile?.display_name ?? ''} color={profile?.avatar_color} size={64} src={avatarOf(profile?.id)} />
      <div className="mt-5 break-words">
        <BigTitle size="lg">{firstName}, il manque ton WhatsApp</BigTitle>
      </div>
      <p className="mt-3 text-[17px] text-muted">Pour la saison de janvier, chaque joueur en a besoin.</p>
      <div className="mt-6">
        <Field label="Ton numéro" type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={phone}
          error={error} onChange={(e) => (setPhone(e.target.value), setError(null))} />
      </div>
      <BigButton type="submit" disabled={busy || !phone.trim()}>{busy ? <Spinner className="text-night-950" /> : 'Continuer'}</BigButton>
      <dl className="mt-8 space-y-4 text-[15px] leading-snug">
        <div>
          <dt className="font-semibold">Qui le voit ?</dt>
          <dd className="mt-1 text-muted">Seulement ton adversaire, le temps de votre match, et l'organisateur. Il n'apparaît jamais sur ton profil.</dd>
        </div>
        <div>
          <dt className="font-semibold">À quoi il sert ?</dt>
          <dd className="mt-1 text-muted">Ton adversaire t'écrit en un geste, et l'organisateur peut te joindre.</dd>
        </div>
      </dl>
    </form>
  )
}
