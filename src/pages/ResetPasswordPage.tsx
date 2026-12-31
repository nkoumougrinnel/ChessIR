import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, MailCheck } from 'lucide-react'
import { authLink, friendlyError, supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { ErrorBox, PageLoader, Spinner } from '../components/ui'
import logo from '../assets/logo.png'
import { PasswordField } from '../features/auth/fields'
import { BigButton } from '../features/participation/ui'

/** Adresse où mène le lien de l'e-mail (doit figurer dans les « Redirect URLs » de Supabase). */
export const RESET_PATH = '/nouveau-mot-de-passe'

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}${RESET_PATH}`,
  })
  if (error) throw error
}

/** Le compte doit choisir son mot de passe : il est entré avec un mot de passe provisoire donné par l'organisateur. */
export const mustChangePassword = (user: { user_metadata?: Record<string, unknown> } | undefined) =>
  user?.user_metadata?.must_change_password === true

const MIN_LENGTH = 6

/** Formulaire « recevoir un lien » (écran de connexion et lien expiré). */
export function ForgotPasswordForm({ initialEmail = '', onBack }: { initialEmail?: string; onBack?: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="space-y-3 text-center">
        <MailCheck size={40} className="mx-auto text-win" />
        <p className="text-[15px]">
          Demande envoyée pour <strong>{email.trim()}</strong>.
        </p>
        <div className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2.5 text-left text-[13px] text-warn">
          Vérifie que c'est bien l'adresse de ton compte Chess IR, celle de ton inscription. Pour une autre adresse, aucun
          e-mail ne part.
        </div>
        <p className="text-[13px] text-muted">
          Ouvre l'e-mail sur ce téléphone et touche le lien : tu choisiras ton nouveau mot de passe. Il peut mettre quelques
          minutes à arriver ; regarde aussi dans les spams.
        </p>
        {onBack && (
          <button type="button" className="btn-ghost w-full" onClick={onBack}>
            Retour à la connexion
          </button>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <p className="text-[14px] text-muted">Donne l'e-mail de ton compte : on t'envoie un lien pour choisir un nouveau mot de passe.</p>
      <div>
        <label className="label" htmlFor="reset-email">
          E-mail
        </label>
        <input
          id="reset-email"
          type="email"
          className="input"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button type="submit" className="btn-gold w-full" disabled={busy}>
        {busy ? <Spinner className="text-night-950" /> : 'Recevoir le lien'}
      </button>
      {onBack && (
        <button type="button" className="w-full py-2 text-center text-[14px] text-muted hover:text-ink" onClick={onBack}>
          Retour à la connexion
        </button>
      )}
    </form>
  )
}

/**
 * Choisir son mot de passe (écran NouveauMdp) : après un mot de passe provisoire, depuis le lien
 * de l'e-mail, ou depuis Réglages.
 */
export default function ResetPasswordPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < MIN_LENGTH) return setError(`Au moins ${MIN_LENGTH} caractères.`)
    if (password !== confirm) return setError('Les deux ne sont pas identiques.')
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } })
      if (error) throw error
      navigate('/', { replace: true })
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <PageLoader />
  const forced = mustChangePassword(session?.user)
  const fromSettings = session && !forced && !authLink.recovery
  const title = <h1 className="mt-8 font-display text-[clamp(40px,12vw,52px)] leading-[1.02] font-extrabold tracking-[-2px]">Choisis ton mot de passe</h1>

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-4 animate-rise">
      {fromSettings ? (
        <button type="button" onClick={() => navigate(-1)} className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
          <ChevronLeft size={26} />
        </button>
      ) : (
        <img src={logo} alt="" width={64} height={64} className="mt-6 rounded-[22%]" />
      )}
      {title}
      {!session ? (
        <div className="mt-5 space-y-4">
          <p className="text-[17px] leading-snug text-muted">
            {authLink.linkError ? 'Ce lien a expiré ou a déjà servi. Demandes-en un nouveau.' : 'Ouvre le lien reçu par e-mail, ou demandes-en un nouveau.'}
          </p>
          <ForgotPasswordForm onBack={() => navigate('/connexion', { replace: true })} />
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          {forced && <p className="mt-5 text-[17px] leading-snug text-muted">Tu es entré avec un mot de passe provisoire. Il ne marchera plus.</p>}
          {authLink.recovery && !forced && <p className="mt-5 text-[17px] leading-snug text-muted">Tu as ouvert le lien reçu par e-mail.</p>}
          <div className="mt-6 space-y-4">
            <PasswordField
              label={`Nouveau mot de passe, ${MIN_LENGTH} caractères minimum`}
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordField label="Encore une fois" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={error} />
          </div>
          <BigButton type="submit" disabled={busy || !password || !confirm}>
            {busy ? <Spinner className="text-night-950" /> : 'Enregistrer'}
          </BigButton>
        </form>
      )}
    </div>
  )
}
