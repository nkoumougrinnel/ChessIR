/** /prix : où envoyer mes prix, puis l'envoi et ma confirmation (maquettes MesPrix, PrixEnvoye). */
import { useEffect, useState } from 'react'
import { Check, Gift } from 'lucide-react'
import { cx, EmptyState, ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { supabase, friendlyError } from '../../lib/supabase'
import { OPERATORS, operatorLabel, type Operator } from '../fee/rules'
import { formatPhone, whatsappLink } from '../participation/phone'
import { BigButton, InfoRows, Note, TextLink } from '../participation/ui'
import { confirmPrize, savePrizeAccount } from './api'
import { cleanNumber, isMobileNumber, prizeDetail, prizeName, prizeStep, sentLine, sortPrizes } from './rules'
import { usePodium, type Podium } from './usePodium'
import { useMomentOnce } from '../../components/Moment'

const title = 'font-display text-[clamp(44px,14vw,56px)] leading-[.98] font-extrabold tracking-[-2px]'
const NAME_MIN = 2

function useMyAccount(tournamentId: string | undefined, key: string) {
  const [account, setAccount] = useState<{ operator: Operator; number: string; account_name: string } | null>(null)
  useEffect(() => {
    if (!tournamentId) return
    supabase.from('prize_accounts').select('operator, number, account_name').eq('tournament_id', tournamentId).maybeSingle()
      .then(({ data }) => setAccount(data as typeof account))
  }, [tournamentId, key])
  return account
}

function PrizeForm({ p, initial, onSaved }: { p: Podium; initial: ReturnType<typeof useMyAccount>; onSaved: () => void }) {
  const { tournament } = useChampionship()
  const [operator, setOperator] = useState<Operator>(initial?.operator ?? 'mtn')
  const [number, setNumber] = useState(initial?.number ?? '')
  const [name, setName] = useState(initial?.account_name ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = isMobileNumber(number) && name.trim().length >= NAME_MIN

  async function save() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      await savePrizeAccount(tournament.id, operator, cleanNumber(number), name)
      onSaved()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1 className={title}>Où t’envoyer tes prix ?</h1>
      <InfoRows rows={sortPrizes(p.prizes).map((z) => [prizeName(z), prizeDetail(z)] as [string, string])} />
      <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup">
        {OPERATORS.map(([key, label]) => (
          <button key={key} type="button" role="radio" aria-checked={operator === key} onClick={() => setOperator(key)}
            className={cx('min-h-[52px] rounded-[14px] text-[18px] font-semibold', operator === key ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400')}>
            {label}
          </button>
        ))}
      </div>
      <label htmlFor="prize-number" className="mt-6 block text-[16px] text-muted">Numéro Mobile Money</label>
      <input id="prize-number" className="input mt-2 h-[54px] text-[18px] tabular-nums" inputMode="tel" autoComplete="off" placeholder="6 _ _ _ _ _ _ _ _" value={number} onChange={(e) => setNumber(e.target.value)} />
      <label htmlFor="prize-name" className="mt-5 block text-[16px] text-muted">Nom sur le compte</label>
      <input id="prize-name" className="input mt-2 h-[54px] text-[18px]" autoComplete="name" placeholder="Comme sur ton compte Mobile Money" value={name} onChange={(e) => setName(e.target.value)} />
      <ErrorBox>{error}</ErrorBox>
      <BigButton onClick={() => void save()} disabled={!valid || busy}>{busy ? <Spinner className="text-night-950" /> : 'Valider'}</BigButton>
      <Note>Seul l’organisateur voit ce numéro.</Note>
    </>
  )
}

export default function PrizePage() {
  const p = usePodium()
  const { tournament, organizerWhatsapp } = useChampionship()
  const [saved, setSaved] = useState(0)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const account = useMyAccount(tournament?.id, `${saved}-${p.hasAccount}`)
  if (p.loading) return <PageLoader />
  const step = prizeStep(p.prizes, p.hasAccount)

  async function received() {
    setBusy(true)
    setError(null)
    try {
      for (const z of p.prizes.filter((x) => x.sent_at && !x.received_at)) await confirmPrize(z.id)
      await p.reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  const saveDone = async () => {
    setEditing(false)
    setSaved((n) => n + 1)
    await p.reload()
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back />
      {p.error && <ErrorBox>Tes prix n’ont pas pu être chargés. Vérifie ta connexion.</ErrorBox>}
      {p.prizes.length === 0 ? (
        <EmptyState icon={Gift} title="Pas de prix pour toi ce mois-ci">Les prix vont aux 3 premiers et aux Ombres qui battent le Roi.</EmptyState>
      ) : step === 'form' || editing ? (
        <PrizeForm p={p} initial={account} onSaved={() => void saveDone()} />
      ) : step === 'waiting' ? (
        <>
          <h1 className={title}>C’est noté</h1>
          <InfoRows rows={[
            ...sortPrizes(p.prizes).map((z) => [prizeName(z), 'Bientôt envoyé'] as [string, string]),
            ...(account ? [['Numéro', `${operatorLabel(account.operator)}, ${formatPhone(`+237${account.number}`)}`] as [string, string]] : []),
          ]} />
          <Note>L’organisateur envoie les prix à la main et te prévient.</Note>
          <div className="mt-2 flex justify-center"><TextLink onClick={() => setEditing(true)}>Changer de numéro</TextLink></div>
        </>
      ) : (
        <>
          <div className="-mx-4 bg-night-800 px-5 pt-10 pb-10">
            {step === 'done' && <ReceivedCheck id={p.prizes.map((z) => z.id).join(',')} />}
            <h1 className={title}>{step === 'done' ? 'Bien reçu' : 'C’est envoyé'}</h1>
            <p className="mt-3 text-[17px] text-muted">{step === 'done' ? 'Merci, et bravo pour ton mois.' : 'Vérifie ton compte Mobile Money.'}</p>
          </div>
          <InfoRows rows={[
            ...sortPrizes(p.prizes).map((z) => [prizeName(z), z.sent_at ? sentLine(z.sent_at) : 'Bientôt envoyé'] as [string, string]),
            ['Référence', 'Reçue par SMS'],
          ]} />
          <ErrorBox>{error}</ErrorBox>
          {step === 'sent' && (
            <>
              <BigButton onClick={() => void received()} disabled={busy}>{busy ? <Spinner className="text-night-950" /> : 'J’ai bien reçu'}</BigButton>
              {organizerWhatsapp && <div className="mt-4 flex justify-center"><TextLink href={whatsappLink(organizerWhatsapp)}>Je n’ai rien reçu</TextLink></div>}
            </>
          )}
        </>
      )}
    </div>
  )
}

/** Prix reçu : une coche qui se dessine, de gauche à droite (une bande qui glisse la découvre). Une fois. */
function ReceivedCheck({ id }: { id: string }) {
  const { play, skip } = useMomentOnce(`prize:${id}`)
  return (
    <div onClick={play ? skip : undefined} className="relative mb-5 grid size-16 place-items-center overflow-hidden rounded-full bg-win/15 text-win">
      <Check size={36} strokeWidth={3} aria-hidden />
      {play && <span aria-hidden className="absolute inset-0 bg-night-800 animate-check" />}
    </div>
  )
}
