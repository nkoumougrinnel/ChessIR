/** L'organisateur et les prix : la liste (maquette OrgaPrix), puis noter un envoi (maquette OrgaPrixRef). */
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { cx, ErrorBox, PageHeader, PageLoader, Spinner, useToast } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { operatorLabel } from '../fee/rules'
import { OrgaTitle } from '../organizer/parts'
import { useAction } from '../organizer/useAction'
import { BigButton, InfoRows, Note, TextLink } from '../participation/ui'
import { OutlineLink } from '../tonight/parts'
import { fetchOrgaPrizes, markPrizeSent, nudgePrizeNumbers } from './api'
import { allSent, namesLabel, prizeFor, prizeName, prizeStatus, sortPrizes, type OrgaPrize } from './rules'

const COPIED_MS = 2000

function useOrgaPrizes() {
  const { tournament } = useChampionship()
  const [prizes, setPrizes] = useState<OrgaPrize[] | null>(null)
  const [error, setError] = useState(false)
  const id = tournament?.id
  const reload = useCallback(async () => {
    if (!id) return setPrizes([])
    try {
      setPrizes(sortPrizes(await fetchOrgaPrizes(id)))
      setError(false)
    } catch {
      setError(true)
      setPrizes((p) => p ?? [])
    }
  }, [id])
  useEffect(() => void reload(), [reload])
  return { prizes, error, reload, tournamentId: id }
}

function StatusCell({ z }: { z: OrgaPrize }) {
  const s = prizeStatus(z)
  if (s === 'ready') return <TextLink to={`/organiser/prix/${z.id}`}>Marquer envoyé</TextLink>
  const [label, cls] = s === 'missing' ? ['Numéro manquant', 'text-gold-400'] : s === 'sent' ? ['Envoyé', 'text-muted'] : ['Reçu', 'text-win']
  return <span className={cx('text-[16px] font-semibold', cls)}>{label}</span>
}

function PrizeRow({ z, sub }: { z: OrgaPrize; sub?: string }) {
  return (
    <li className="flex min-h-[72px] items-center gap-3 border-b border-line py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[18px] font-semibold">{z.display_name}</span>
        <span className="block text-[15px] text-muted">{sub ?? prizeName(z)}</span>
      </span>
      <StatusCell z={z} />
    </li>
  )
}

/** /organiser/prix : chaque prix et son état ; la Prime partagée se regroupe. */
export default function OrgaPrizesPage() {
  const { prizes, error, reload, tournamentId } = useOrgaPrizes()
  const [open, setOpen] = useState(false)
  const { toast, toastNode } = useToast()
  const act = useAction(reload)
  if (!prizes) return <PageLoader />
  const places = prizes.filter((z) => z.kind === 'place')
  const king = prizes.filter((z) => z.kind === 'king')
  const missing = prizes.some((z) => prizeStatus(z) === 'missing')
  const done = allSent(prizes)
  async function nudge() {
    let n = 0
    if (await act.run(async () => { n = await nudgePrizeNumbers(tournamentId!) })) toast(n > 1 ? `${n} joueurs prévenus` : 'Joueur prévenu')
  }
  return (
    <div className="pb-6">
      <div className="-mx-4 bg-night-800 px-5 pb-6">
        <PageHeader title="" back="/organiser" />
        <OrgaTitle>Les prix</OrgaTitle>
      </div>
      {error && <ErrorBox>Les prix n’ont pas pu être chargés. Vérifie ta connexion.</ErrorBox>}
      <ul>
        {places.map((z) => <PrizeRow key={z.id} z={z} />)}
        {king.length > 1 ? (
          <>
            <li className="flex min-h-[72px] items-center gap-3 border-b border-line py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[18px] font-semibold">{namesLabel(king.map((z) => z.display_name))}</span>
                <span className="block text-[15px] text-muted">Prime du Roi, en {king.length} parts</span>
              </span>
              <TextLink onClick={() => setOpen((o) => !o)}>{open ? 'Masquer' : 'Voir'}</TextLink>
            </li>
            {open && king.map((z) => <PrizeRow key={z.id} z={z} sub={prizeFor(z)} />)}
          </>
        ) : (
          king.map((z) => <PrizeRow key={z.id} z={z} />)
        )}
      </ul>
      <ErrorBox>{act.error}</ErrorBox>
      {missing && <BigButton onClick={() => void nudge()} disabled={act.busy}>{act.busy ? <Spinner className="text-night-950" /> : 'Demander le numéro manquant'}</BigButton>}
      {done ? (
        <OutlineLink to="/organiser/terminer">Terminer la saison</OutlineLink>
      ) : (
        <button type="button" disabled className="mt-3 h-[52px] w-full rounded-[14px] border-2 border-night-400 text-[17px] font-semibold opacity-50">Terminer la saison</button>
      )}
      <Note>Possible quand tous les prix sont envoyés.</Note>
      {toastNode}
    </div>
  )
}

/** /organiser/prix/:id : copier le numéro, envoyer à la main, noter la référence. */
export function OrgaPrizeRefPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { prizes, reload } = useOrgaPrizes()
  const [reference, setReference] = useState('')
  const [copied, setCopied] = useState(false)
  const act = useAction(reload)
  if (!prizes) return <PageLoader />
  const z = prizes.find((x) => x.id === id)
  if (!z) return <><PageHeader title="" back="/organiser/prix" /><ErrorBox>Ce prix n’existe pas.</ErrorBox></>
  async function copy() {
    if (!z?.number) return
    await navigator.clipboard?.writeText(z.number).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), COPIED_MS)
  }
  async function save() {
    if (await act.run(() => markPrizeSent(z!.id, reference))) navigate('/organiser/prix')
  }
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/prix" />
      <OrgaTitle>Prix envoyé</OrgaTitle>
      <InfoRows
        rows={[
          ['À', z.account_name && z.account_name !== z.display_name ? `${z.display_name} (${z.account_name})` : z.display_name],
          ['Pour', prizeFor(z)],
          [`Numéro ${operatorLabel(z.operator)}`.trim(), z.number ? <button type="button" onClick={() => void copy()} className="min-h-11 font-semibold underline underline-offset-4">{copied ? 'Copié' : 'Copier'}</button> : 'Manquant'],
        ]}
      />
      <label htmlFor="prize-ref" className="label mt-6 block">Référence du transfert</label>
      <input id="prize-ref" className="input" autoComplete="off" placeholder="Celle du SMS de l’opérateur" value={reference} onChange={(e) => setReference(e.target.value)} disabled={!!z.sent_at} />
      <ErrorBox>{act.error}</ErrorBox>
      {z.sent_at ? (
        <p className="mt-6 text-[16px] text-muted">Déjà envoyé, référence {z.reference}.</p>
      ) : (
        <BigButton onClick={() => void save()} disabled={act.busy || !z.number || reference.trim() === ''}>{act.busy ? <Spinner className="text-night-950" /> : 'Enregistrer'}</BigButton>
      )}
      <Note>Le joueur est prévenu et confirme qu’il a reçu.</Note>
    </div>
  )
}
