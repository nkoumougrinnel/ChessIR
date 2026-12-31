/** Connexion : e-mail et mot de passe. */
import { useState, type FormEvent } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { Spinner } from '../../components/ui'
import logo from '../../assets/logo.png'
import { BigButton } from '../participation/ui'
import { Field, PasswordField } from './fields'

interface Props {
  email: string
  onEmail: (v: string) => void
  onForgot: () => void
  onSignup: () => void
}

export function LoginForm({ email, onEmail, onForgot, onSignup }: Props) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(friendlyError(error.message))
    setBusy(false)
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10 animate-rise">
      <img src={logo} alt="" width={72} height={72} className="mb-6 rounded-[22%]" />
      <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-1.5px]">Content de te revoir</h1>
      <form onSubmit={submit} className="mt-6 space-y-3.5" noValidate>
        <Field label="E-mail" type="email" required autoComplete="email" value={email} onChange={(e) => onEmail(e.target.value)} />
        <PasswordField
          label="Mot de passe"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
        <button type="button" onClick={onForgot} className="min-h-11 text-[15px] text-gold-300 hover:underline">
          Mot de passe oublié ?
        </button>
        <BigButton type="submit" disabled={busy || !email || !password}>
          {busy ? <Spinner className="text-night-950" /> : 'Se connecter'}
        </BigButton>
      </form>
      <p className="mt-8 text-center text-[15px] text-muted">Pas encore de compte ?</p>
      <button type="button" onClick={onSignup} className="btn-ghost mt-2 h-[52px] w-full rounded-[14px] text-[17px]">
        Créer mon compte
      </button>
    </div>
  )
}
