/** Organisateur : les cotisations du championnat en cours (écran `Cotisations`). */
import { useCallback, useEffect, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { useAuth } from '../../state/auth'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageHeader, PageLoader, Spinner, cx, useToast } from '../../components/ui'
import { PhoneSetting } from './PhoneSetting'
import { decideFee, fetchFees, remindUnpaidFees, setFeePaidByHand } from './api'
import { FEE_AMOUNT, operatorLabel, type FeePayment } from './rules'

const outline = 'min-h-11 rounded-[12px] border-2 border-night-400 px-4 text-[15px] font-semibold hover:bg-white/[0.04] disabled:opacity-50'
const gold = 'btn-gold min-h-11 rounded-[12px] px-4 text-[15px]'

export default function AdminFees() {
  const { tournament, participants, profiles, feeNumbers, reload } = useChampionship()
  const { profile } = useAuth()
  const { toast, toastNode } = useToast()
  const [fees, setFees] = useState<FeePayment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!tournament) return
    try {
      setFees(await fetchFees(tournament.id))
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }, [tournament])
  useEffect(() => {
    void load()
  }, [load])

  async function act(key: string, fn: () => Promise<unknown>, done?: string) {
    setBusy(key)
    setError(null)
    try {
      await fn()
      await Promise.all([load(), reload()])
      if (done) toast(done)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  if (!tournament) return <p className="card px-4 py-5 text-center text-[14px] text-muted">Crée d'abord le championnat du mois.</p>
  if (!fees) return error ? <ErrorBox>{error}</ErrorBox> : <PageLoader />

  const byProfile = new Map(fees.map((f) => [f.profile_id, f]))
  const players = participants
    .filter((p) => p.status !== 'suspended')
    .map((p) => ({ p, name: profiles.get(p.profile_id)?.display_name ?? 'Joueur', fee: byProfile.get(p.profile_id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const paid = players.filter((x) => x.fee?.status === 'paid').length
  const toCheck = players.filter((x) => x.fee?.status === 'declared')
  const t = tournament.id

  return (
    <div className="space-y-5">
      {toastNode}
      <div>
        <PageHeader title="" back="/organiser" />
        <h1 className="font-display text-[40px] leading-none font-extrabold tracking-[-1.5px]">Cotisations</h1>
        <p className="mt-4">
          <span className="font-display text-[64px] leading-none font-extrabold text-gold-400">{paid}</span>{' '}
          <span className="text-[20px] font-semibold">payée{paid > 1 ? 's' : ''} sur {players.length}</span>
        </p>
        <p className="mt-1 text-[16px] text-muted">{paid * FEE_AMOUNT} FCFA reçus, {FEE_AMOUNT} par joueur</p>
      </div>
      <ErrorBox>{error}</ErrorBox>

      {toCheck.length > 0 && (
        <section className="-mx-4 bg-night-800 px-4 py-4">
          <h2 className="mb-2 font-display text-[22px] font-bold">
            {toCheck.length} paiement{toCheck.length > 1 ? 's' : ''} à vérifier
          </h2>
          <ul>
            {toCheck.map(({ p, name, fee }) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold">{name}</span>
                  <span className="block text-[15px] text-muted">{operatorLabel(fee!.operator)}, réf. {fee!.reference}</span>
                </span>
                <button className={outline} disabled={!!busy} onClick={() => void act(p.id, () => decideFee(t, p.profile_id, false), `${name} est prévenu`)}>
                  Non
                </button>
                <button className={gold} disabled={!!busy} onClick={() => void act(p.id, () => decideFee(t, p.profile_id, true), `Cotisation de ${name} reçue`)}>
                  {busy === p.id ? <Spinner className="text-night-950" /> : 'Reçu'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul>
        {players.map(({ p, name, fee }) => {
          const isPaid = fee?.status === 'paid'
          return (
            <li key={p.id} className="flex min-h-[60px] items-center gap-3 border-t border-line py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{name}</span>
                {p.status === 'pending' && <span className="block text-[14px] text-muted">Nouveau, en attente</span>}
                {fee?.status === 'refused' && <span className="block text-[14px] text-loss">Réf. {fee.reference} introuvable</span>}
              </span>
              <button
                className={cx('w-36', isPaid ? gold : outline)}
                disabled={!!busy}
                aria-pressed={isPaid}
                onClick={() => void act(p.id, () => setFeePaidByHand(t, p.profile_id, !isPaid))}
              >
                {busy === p.id ? <Spinner /> : isPaid ? 'Payé' : 'Marquer payé'}
              </button>
            </li>
          )
        })}
      </ul>

      <button
        className={cx(outline, 'w-full min-h-[52px] text-[16px]')}
        disabled={!!busy || paid === players.length}
        onClick={() => void act('remind', () => remindUnpaidFees(t).then((n) => toast(`${n} joueur${n > 1 ? 's' : ''} prévenu${n > 1 ? 's' : ''}`)))}
      >
        Rappeler ceux qui n'ont pas payé
      </button>

      {/* L'argent arrive sur ces numéros : seul le super admin les change (le serveur revérifie). */}
      {profile?.is_super_admin && (
        <>
          <PhoneSetting settingKey="fee_mtn_number" current={feeNumbers.mtn} title="Ton numéro MTN Mobile Money">
            Les joueurs y envoient leur cotisation : ils le voient sur l'écran « Payer ».
          </PhoneSetting>
          <PhoneSetting settingKey="fee_orange_number" current={feeNumbers.orange} title="Ton numéro Orange Money">
            Les joueurs y envoient leur cotisation : ils le voient sur l'écran « Payer ».
          </PhoneSetting>
        </>
      )}
    </div>
  )
}
