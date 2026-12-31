/** Mot de passe oublié (écran MdpOublie) : un message tout prêt pour l'organisateur, sur WhatsApp. */
import { useEffect, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { PageLoader } from '../../components/ui'
import { ForgotPasswordForm } from '../../pages/ResetPasswordPage'
import { whatsappLink } from '../participation/phone'
import { Field } from './fields'

const titleClass = 'mt-8 font-display text-[clamp(40px,12vw,52px)] leading-[1.02] font-extrabold tracking-[-2px]'

/** Le texte prêt à envoyer. */
export const forgotMessage = (name: string) =>
  `Bonjour, j'ai oublié mon mot de passe Chess IR. Tu peux m'en donner un nouveau ?\nMon nom dans l'app : ${name.trim()}`

export function ForgotScreen({ email, onBack }: { email: string; onBack: () => void }) {
  const [organizer, setOrganizer] = useState<string | null | undefined>(undefined)
  const [name, setName] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    supabase.rpc('organizer_contact').then(({ data, error }) => setOrganizer(error ? null : ((data as string | null) ?? null)))
  }, [])

  const back = (
    <button type="button" onClick={onBack} className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
      <ChevronLeft size={26} />
    </button>
  )
  if (organizer === undefined) return <PageLoader />

  // Sans numéro d'organisateur, on garde le lien par e-mail.
  if (!organizer)
    return (
      <div className="mx-auto min-h-dvh max-w-sm px-5 py-4 animate-rise">
        {back}
        <h1 className={titleClass}>Mot de passe oublié</h1>
        <div className="mt-5">
          <ForgotPasswordForm initialEmail={email} />
        </div>
      </div>
    )

  const ready = name.trim().length >= 2
  const request = `${whatsappLink(organizer)}?text=${encodeURIComponent(forgotMessage(name))}`
  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-4 animate-rise">
      {back}
      <h1 className={titleClass}>Mot de passe oublié</h1>
      <p className="mt-5 text-[17px] leading-snug text-muted">L'organisateur t'en donne un nouveau, en privé sur WhatsApp.</p>
      <div className="mt-6">
        <Field label="Ton nom dans l'app" autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </div>
      {sent ? (
        <>
          <p className="mt-6 text-[17px] leading-snug">Demande envoyée. Dès que tu reçois ton mot de passe provisoire, connecte-toi avec.</p>
          <button type="button" onClick={onBack} className="btn-gold mt-5 h-[58px] w-full rounded-[14px] font-display text-[20px]">
            Me connecter
          </button>
          <a href={request} target="_blank" rel="noreferrer" className="mt-4 flex min-h-11 items-center justify-center text-[15px] text-muted underline underline-offset-4 hover:text-ink">
            Renvoyer ma demande
          </a>
        </>
      ) : (
        <>
          <a
            href={ready ? request : undefined}
            aria-disabled={!ready}
            target="_blank"
            rel="noreferrer"
            onClick={() => ready && setSent(true)}
            className={`btn-gold mt-5 h-[58px] w-full rounded-[14px] font-display text-[20px] ${ready ? '' : 'pointer-events-none opacity-50'}`}
          >
            Demander sur WhatsApp
          </a>
          <p className="mt-4 text-[15px] text-muted">Le message est déjà écrit, tu n'as qu'à l'envoyer.</p>
        </>
      )}
    </div>
  )
}
