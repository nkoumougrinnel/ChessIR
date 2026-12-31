import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { WelcomeScreen } from '../features/auth/WelcomeScreen'
import { SignupForm } from '../features/auth/SignupForm'
import { LoginForm } from '../features/auth/LoginForm'
import { ForgotPasswordForm } from './ResetPasswordPage'

type View = 'welcome' | 'signup' | 'login' | 'forgot'

/** Accueil d'un visiteur : Bienvenue → créer un compte, ou se connecter. */
export default function AuthPage() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const [view, setView] = useState<View>('welcome')
  const [email, setEmail] = useState('')

  if (!loading && session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/'
    return <Navigate to={from} replace />
  }

  if (view === 'signup') return <SignupForm email={email} onEmail={setEmail} onBack={() => setView('welcome')} />
  if (view === 'login')
    return <LoginForm email={email} onEmail={setEmail} onForgot={() => setView('forgot')} onSignup={() => setView('signup')} />
  if (view === 'forgot')
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10 animate-rise">
        <h1 className="mb-4 font-display text-[28px] font-extrabold tracking-[-1px]">Mot de passe oublié</h1>
        <ForgotPasswordForm initialEmail={email} onBack={() => setView('login')} />
      </div>
    )
  return <WelcomeScreen onSignup={() => setView('signup')} onLogin={() => setView('login')} />
}
