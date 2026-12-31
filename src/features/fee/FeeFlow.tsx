/** La cotisation selon son étape : payer, attendre la vérification, corriger, ou c'est réglé. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { ErrorBox, PageLoader, cx } from '../../components/ui'
import { whatsappLink } from '../participation/phone'
import { BigTitle, Lead } from '../participation/ui'
import { OutlineLink } from '../tonight/parts'
import { PayForm } from './PayForm'
import { FEE_LABEL, operatorLabel, type FeePayment } from './rules'
import { useMyFee } from './useMyFee'

/** Le prénom de l'organisateur quand il n'y en a qu'un, sinon « L'organisateur ». */
function useOrganizerName(): string {
  const { profiles } = useChampionship()
  const admins = [...profiles.values()].filter((p) => p.role === 'admin')
  return admins.length === 1 ? admins[0].display_name : "L'organisateur"
}

export function WriteOrganizer() {
  const { organizerWhatsapp } = useChampionship()
  if (!organizerWhatsapp) return null
  return <OutlineLink href={whatsappLink(organizerWhatsapp)}>Écrire à l'organisateur</OutlineLink>
}

export function Band({ kicker, title, children }: { kicker?: string; title: string; children: React.ReactNode }) {
  return (
    <div className="-mx-4 -mt-4 bg-night-800 px-5 pt-16 pb-8">
      {kicker && <p className="mb-2 text-[17px] font-semibold">{kicker}</p>}
      <BigTitle>{title}</BigTitle>
      <div className="mt-4">{children}</div>
    </div>
  )
}

function Milestone({ state, title, sub }: { state: 'done' | 'next' | 'later'; title: string; sub: string }) {
  return (
    <li className="grid grid-cols-[28px_1fr] gap-x-4 py-3">
      <span
        className={cx(
          'mt-0.5 size-7 rounded-full border-[3px]',
          state === 'done' ? 'border-gold-400 bg-gold-400' : state === 'next' ? 'border-gold-400' : 'border-night-400',
        )}
        aria-hidden
      />
      <span>
        <span className="block text-[17px] font-semibold">{title}</span>
        <span className="block text-[15px] text-muted">{sub}</span>
      </span>
    </li>
  )
}

function Waiting({ payment, pending }: { payment: FeePayment; pending: boolean }) {
  const organizer = useOrganizerName()
  return (
    <>
      <Band title="Merci, on vérifie">
        <Lead>{organizer} regarde s'il a bien reçu tes {FEE_LABEL}.</Lead>
      </Band>
      <ol className="mt-6">
        <Milestone state="done" title="Paiement déclaré" sub={`${operatorLabel(payment.operator)}, référence ${payment.reference}`} />
        <Milestone state="next" title="Vérifié par l'organisateur" sub="Tu reçois une notification" />
        <Milestone state="later" title="Cotisation réglée" sub={pending ? 'Nouveau joueur, tu entres dans le tirage' : 'Tu restes au tirage'} />
      </ol>
      <Link to="/ombres" className="btn-gold mt-8 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir la saison</Link>
      <WriteOrganizer />
    </>
  )
}

function Refused({ payment, onFix }: { payment: FeePayment; onFix: () => void }) {
  const organizer = useOrganizerName()
  return (
    <>
      <Band kicker="Cotisation" title="Paiement introuvable">
        <p className="text-[17px] font-semibold">{organizer} n'a pas trouvé la référence {payment.reference}.</p>
      </Band>
      <p className="mt-7 text-[17px] leading-snug">Vérifie les 4 derniers chiffres dans le SMS de MTN ou d'Orange.</p>
      <button onClick={onFix} className="btn-gold mt-5 h-[58px] w-full rounded-[14px] font-display text-[20px]">Corriger la référence</button>
      <WriteOrganizer />
    </>
  )
}

function Paid() {
  return (
    <>
      <Band title="Cotisation réglée">
        <Lead>Merci ! Tu es au tirage pour toute la saison.</Lead>
      </Band>
      <Link to="/" className="btn-gold mt-8 h-[58px] w-full rounded-[14px] font-display text-[20px]">Revenir à Ce soir</Link>
    </>
  )
}

/** `pending` : nouveau joueur en attente, pour qui la cotisation ouvre le tirage. */
export function FeeFlow({ pending = false }: { pending?: boolean }) {
  const { payment, step, loading, error, reload } = useMyFee()
  const [fixing, setFixing] = useState(false)
  if (loading) return <PageLoader />
  if (error) return <ErrorBox>Impossible de charger ta cotisation. Vérifie ta connexion.</ErrorBox>
  const sent = () => {
    setFixing(false)
    void reload()
  }
  if (step === 'paid') return <Paid />
  if (step === 'declared') return <Waiting payment={payment!} pending={pending} />
  if (step === 'refused' && !fixing) return <Refused payment={payment!} onFix={() => setFixing(true)} />
  return <PayForm initialOperator={payment?.operator} onSent={sent} later={!pending} />
}
