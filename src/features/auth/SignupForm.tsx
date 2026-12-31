/** Créer mon compte : nom, pseudo Chess.com vérifié, WhatsApp, e-mail, mot de passe. */
import { useState, type FormEvent } from 'react'
import { ChevronLeft } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { ErrorBox, Spinner } from '../../components/ui'
import { normalizePhone } from '../participation/phone'
import { saveMyPhone } from '../participation/api'
import { rememberSignupPhone } from '../participation/storage'
import { BigButton } from '../participation/ui'
import { CHESSCOM_USERNAME, chesscomExists } from './chesscom'
import { Field, PasswordField } from './fields'

const MIN_PASSWORD = 6
type Errors = Partial<Record<'name' | 'chess' | 'phone' | 'email' | 'password', string>>

export function SignupForm({ email, onEmail, onBack }: { email: string; onEmail: (v: string) => void; onBack: () => void }) {
  const [name, setName] = useState('')
  const [chess, setChess] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function checkChess(): Promise<string | undefined> {
    const u = chess.trim()
    if (!CHESSCOM_USERNAME.test(u)) return 'Pseudo invalide : 3 à 25 lettres, chiffres, - ou _'
    if ((await chesscomExists(u)) === false) return "Ce pseudo n'existe pas sur Chess.com"
  }

  async function validate(): Promise<Errors> {
    const e: Errors = {}
    if (name.trim().length < 2) e.name = 'Au moins 2 caractères'
    const chessError = await checkChess()
    if (chessError) e.chess = chessError
    if (!normalizePhone(phone)) e.phone = 'Numéro incomplet : 6XX XX XX XX, ou +indicatif'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Adresse e-mail incomplète'
    if (password.length < MIN_PASSWORD) e.password = `${MIN_PASSWORD} caractères minimum`
    return e
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setBusy(true)
    setError(null)
    const found = await validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return setBusy(false)

    const normalized = normalizePhone(phone)!
    // Gardé sur le téléphone tant qu'il n'est pas enregistré : il préremplira l'écran du numéro.
    rememberSignupPhone(normalized)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim(), chesscom_username: chess.trim() },
        emailRedirectTo: window.location.origin,
      },
    })
    if (error) {
      setError(friendlyError(error.message))
      return setBusy(false)
    }
    if (!data.session) {
      setInfo('Compte créé ! Ouvre l’e-mail de confirmation, puis connecte-toi.')
      return setBusy(false)
    }
    try {
      await saveMyPhone(normalized)
      rememberSignupPhone(null)
    } catch {
      /* il sera redemandé avant de participer, déjà prérempli */
    }
  }

  const clear = (k: keyof Errors) => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }))

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 pt-4 pb-10 animate-rise">
      <button type="button" onClick={onBack} className="-ml-2 grid size-11 place-items-center text-muted hover:text-ink" aria-label="Retour">
        <ChevronLeft size={28} />
      </button>
      <h1 className="mt-2 font-display text-[34px] leading-tight font-extrabold tracking-[-1.5px]">Créer mon compte</h1>
      <form onSubmit={submit} className="mt-6 space-y-3.5" noValidate>
        <Field label="Ton nom dans l'app" placeholder="Germain" autoComplete="nickname" maxLength={40} value={name} error={errors.name}
          onChange={(e) => (setName(e.target.value), clear('name'))} />
        <Field label="Pseudo Chess.com" placeholder="On vérifie qu'il existe" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={chess} error={errors.chess}
          onChange={(e) => (setChess(e.target.value), clear('chess'))}
          onBlur={() => chess.trim() && void checkChess().then((m) => m && setErrors((e) => ({ ...e, chess: m })))} />
        <Field label="Numéro WhatsApp" type="tel" inputMode="tel" autoComplete="tel" placeholder="Vu par ton adversaire du soir"
          value={phone} error={errors.phone} onChange={(e) => (setPhone(e.target.value), clear('phone'))} />
        <Field label="E-mail" type="email" autoComplete="email" value={email} error={errors.email}
          onChange={(e) => (onEmail(e.target.value), clear('email'))} />
        <PasswordField label="Mot de passe, 6 caractères minimum" autoComplete="new-password" value={password} error={errors.password}
          onChange={(e) => (setPassword(e.target.value), clear('password'))} />
        <ErrorBox>{error}</ErrorBox>
        {info && <p role="status" className="rounded-xl border border-win/30 bg-win/10 px-4 py-3 text-[15px] text-win">{info}</p>}
        <BigButton type="submit" disabled={busy}>{busy ? <Spinner className="text-night-950" /> : 'Créer mon compte'}</BigButton>
      </form>
      <p className="mt-4 text-center text-[15px] text-muted">C'est gratuit. Tu choisis ensuite si tu joues la saison.</p>
    </div>
  )
}
