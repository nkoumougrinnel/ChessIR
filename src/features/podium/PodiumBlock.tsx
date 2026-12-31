/** Onglet Organiser, fin de saison : publier le podium, puis envoyer les prix. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBox, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { useAction } from '../organizer/useAction'
import { eveningClock } from '../tonight/clock'
import { allSettled } from '../king/rules'
import { useKing } from '../king/useKing'
import { fetchOrgaPrizes, fetchPending, publishPodium } from './api'
import { allSent, type OrgaPrize } from './rules'
import { usePodium } from './usePodium'

const section = 'border-b border-line py-5'

/** « Publier le podium » : une fois, quand tout est réglé. Prévient tout le monde. */
export function PublishPodium({ onDone }: { onDone: () => Promise<unknown> | void }) {
  const { tournament } = useChampionship()
  const [pending, setPending] = useState<number | null>(null)
  const id = tournament?.id
  useEffect(() => {
    if (id) fetchPending(id).then(setPending, () => setPending(null))
  }, [id])
  const act = useAction(onDone)
  if (!id || pending == null) return null
  return (
    <>
      <ErrorBox>{act.error}</ErrorBox>
      {pending > 0 ? (
        <p className="mt-3 text-[16px] text-muted">
          {pending} match{pending > 1 ? 's' : ''} à régler d’abord. <Link to="/organiser/matchs" className="font-semibold text-ink underline underline-offset-4">Les voir</Link>
        </p>
      ) : (
        <button type="button" disabled={act.busy} onClick={() => void act.run(() => publishPodium(id))} className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">
          {act.busy ? <Spinner className="text-night-950" /> : 'Publier le podium'}
        </button>
      )}
    </>
  )
}

export function PodiumBlock() {
  const { tournament, rounds, reload } = useChampionship()
  const p = usePodium()
  const k = useKing()
  const [prizes, setPrizes] = useState<OrgaPrize[] | null>(null)
  const id = tournament?.id
  useEffect(() => {
    if (id && p.published) fetchOrgaPrizes(id).then(setPrizes, () => setPrizes(null))
  }, [id, p.published])
  if (!tournament || tournament.status !== 'active' || p.loading || k.loading) return null

  if (p.published) {
    const left = prizes?.filter((z) => !z.sent_at).length ?? 0
    return (
      <section className={section}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[18px] font-semibold">Les prix</h2>
          <span className="shrink-0 text-[16px] text-muted">{prizes && allSent(prizes) ? 'Tous envoyés' : `${left} à envoyer`}</span>
        </div>
        <Link to="/organiser/prix" className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">Envoyer les prix</Link>
      </section>
    )
  }
  // Le podium se publie après le dernier soir de la saison, et après le dernier combat du Roi.
  const today = eveningClock(new Date()).date
  const lastDay = rounds.reduce((max, r) => (r.play_date > max ? r.play_date : max), '')
  const kingDone = k.bouts.length === 0 || allSettled(k.bouts.map((b) => b.state))
  if (!lastDay || today < lastDay || !kingDone) return null
  return (
    <section className={section}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold">Le podium</h2>
        <span className="shrink-0 text-[16px] text-muted">À publier</span>
      </div>
      <PublishPodium onDone={async () => { await p.reload(); await reload() }} />
    </section>
  )
}
