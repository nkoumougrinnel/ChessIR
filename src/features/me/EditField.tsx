/** Modifier une information du compte, un champ par écran (écran ModifierProfil). */
import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { chesscom, updateMyProfile } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { PageHeader, PageLoader, Spinner } from '../../components/ui'
import { Field } from '../auth/fields'
import { BigButton } from '../participation/ui'
import { useMyPhone } from '../participation/useMyPhone'

const NAME_MIN = 2
const NAME_MAX = 40

/** `back` : où revenir, en arrière comme après l'enregistrement (Réglages par défaut). */
export function EditLayout({ title, hint, children, onSave, disabled, back = '/profil/reglages' }: { title: string; hint?: ReactNode; children: ReactNode; onSave: () => Promise<void>; disabled?: boolean; back?: string }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave()
      navigate(back, { replace: true })
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="" back={back} />
      <h1 className="font-display text-[clamp(40px,12vw,52px)] leading-[1.02] font-extrabold tracking-[-2px]">{title}</h1>
      <form onSubmit={submit} className="mt-6" noValidate>
        {children}
        {error && <p role="alert" className="mt-2 text-[14px] text-loss">{error}</p>}
        <BigButton type="submit" disabled={busy || disabled}>
          {busy ? <Spinner className="text-night-950" /> : 'Enregistrer'}
        </BigButton>
        {hint && <p className="mt-4 text-[15px] leading-snug text-muted">{hint}</p>}
      </form>
    </>
  )
}

export function EditWhatsAppPage() {
  const phone = useMyPhone()
  if (!phone.loaded) return <PageLoader />
  return (
    <EditLayout
      title="Ton numéro WhatsApp"
      hint="Seuls ton adversaire du soir et l'organisateur le voient."
      disabled={!phone.value.trim()}
      onSave={async () => {
        if (phone.invalid) throw new Error('Numéro incomplet : 6XX XX XX XX, ou +indicatif')
        await phone.save()
      }}
    >
      <Field label="Nouveau numéro" type="tel" inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" value={phone.value} onChange={(e) => phone.setValue(e.target.value)} />
    </EditLayout>
  )
}

export function EditNamePage() {
  const { profile, refreshProfile } = useAuth()
  const { reload } = useChampionship()
  const [name, setName] = useState(profile?.display_name ?? '')
  if (!profile) return <PageLoader />
  return (
    <EditLayout
      title="Ton nom"
      hint="C'est lui qu'on voit au classement et sur les matchs."
      disabled={name.trim().length < NAME_MIN || name.trim() === profile.display_name}
      onSave={async () => {
        await updateMyProfile(profile.id, { display_name: name.trim() })
        await Promise.all([refreshProfile(), reload()])
      }}
    >
      <Field label="Nom ou pseudonyme" autoComplete="nickname" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
    </EditLayout>
  )
}

export function EditChesscomPage() {
  const { profile, refreshProfile } = useAuth()
  const { reload, me, tournament } = useChampionship()
  const [username, setUsername] = useState(profile?.chesscom_username ?? '')
  if (!profile) return <PageLoader />
  // Pseudo figé pendant une saison en cours : seul l'organisateur peut le changer.
  const locked = !!me && tournament?.status === 'active'
  const same = username.trim().toLowerCase() === (profile.chesscom_username ?? '').toLowerCase()
  return (
    <EditLayout
      title="Ton pseudo Chess.com"
      hint={locked ? 'La saison est en cours : demande à l’organisateur s’il faut le changer.' : 'On vérifie auprès de Chess.com en enregistrant.'}
      disabled={locked || same || !username.trim()}
      onSave={async () => {
        await chesscom({ action: 'set-username', username: username.trim() })
        await Promise.all([refreshProfile(), reload()])
      }}
    >
      <Field label="Pseudo" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={locked} value={username} onChange={(e) => setUsername(e.target.value)} />
    </EditLayout>
  )
}
