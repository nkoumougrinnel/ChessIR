/** L'organisateur et le Roi : préparer les 12 combats, puis chaque soir les lancer (maquettes OrganiserRoi, OrgaRoi). */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cx, ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { Note } from '../participation/ui'
import { OrgaTitle } from '../organizer/parts'
import { KING_PLACE } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { BoutRow } from './KingScreens'
import { delayKingBouts, fetchKingFirstNight, launchKingBout, prepareKingBouts } from './api'
import { nextBout } from './rules'
import { useKing, type KingItem } from './useKing'

const DAY = 86_400_000
const dayBefore = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) - DAY).toISOString().slice(0, 10)

/** Une action de l'organisateur : occupé, erreur, puis relecture. */
function useAction(after: () => Promise<unknown> | void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await after()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

/** Onglet Organiser : préparer les combats (dès le jeudi), puis ouvrir la soirée du Roi. */
export function KingBlock() {
  const { tournament } = useChampionship()
  const { rows } = useShadows()
  const k = useKing()
  const [first, setFirst] = useState<string | null>(null)
  const id = tournament?.id
  useEffect(() => {
    if (id) fetchKingFirstNight(id).then(setFirst, () => setFirst(null))
  }, [id])
  const act = useAction(k.reload)
  const hasKing = rows.some((r) => r.place === KING_PLACE)
  if (k.loading || !first || !hasKing || tournament?.status !== 'active') return null

  if (k.bouts.length === 0) {
    if (k.today < dayBefore(first)) return null
    return (
      <section className="border-b border-line py-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[18px] font-semibold">Les combats du Roi</h2>
          <span className="shrink-0 text-[16px] text-muted">À préparer</span>
        </div>
        <ErrorBox>{act.error}</ErrorBox>
        <button type="button" disabled={act.busy} onClick={() => void act.run(() => prepareKingBouts(id!))} className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">
          {act.busy ? <Spinner className="text-night-950" /> : 'Préparer les 12 combats'}
        </button>
      </section>
    )
  }
  if (k.tonight.length === 0) return null
  return (
    <section className="border-b border-line py-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold">{k.tonight.length} combats du Roi</h2>
        <span className="shrink-0 text-[16px] text-muted">Ce soir, {k.tonight[0].time}</span>
      </div>
      <Link to="/organiser/roi" className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">Ouvrir la soirée du Roi</Link>
    </section>
  )
}

const stateLabel = (b: KingItem): [string, 'win' | 'muted' | 'gold' | undefined] =>
  b.state === 'beaten' ? ['Bat le Roi', 'win'] : b.state === 'held' ? ['Battue', 'muted'] : b.state === 'live' ? ['En direct', 'gold'] : [b.time, undefined]

/** /organiser/roi : le soir du Roi. */
export default function OrgaKingPage() {
  const k = useKing()
  const { reload } = useChampionship()
  const act = useAction(async () => {
    await k.reload()
    await reload()
  })
  const [forfeit, setForfeit] = useState(false)
  if (k.loading) return <PageLoader />
  const next = nextBout(k.tonight)
  const live = k.tonight.find((b) => b.state === 'live') ?? null
  const focus = live ?? next
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pb-6">
        <PageHeader title="" back="/organiser" />
        <OrgaTitle>Le soir du Roi</OrgaTitle>
      </div>
      {k.tonight.length === 0 ? (
        <p className="mt-6 text-[17px] text-muted">Pas de combat du Roi ce soir.</p>
      ) : (
        <ul className="mt-2">
          {k.tonight.map((b) => {
            const [right, tone] = stateLabel(b)
            return <BoutRow key={b.match_id} b={b} right={right} tone={tone} />
          })}
        </ul>
      )}
      <ErrorBox>{act.error}</ErrorBox>
      {focus && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" disabled={act.busy || !next} onClick={() => void act.run(() => delayKingBouts(next!.match_id))} className="h-12 rounded-[12px] border-2 border-night-400 text-[16px] font-semibold">
            Retarder de 10 min
          </button>
          <button
            type="button"
            disabled={act.busy}
            onClick={() => (forfeit ? void act.run(() => admin.resolveMatch(focus.match_id, 'set', 'black_win', 'Forfait : l’Ombre ne s’est pas présentée')).then(() => setForfeit(false)) : setForfeit(true))}
            className={cx('h-12 rounded-[12px] border-2 text-[16px] font-semibold', forfeit ? 'border-loss text-loss' : 'border-night-400')}
          >
            {forfeit ? `Forfait de ${focus.shadowName} ?` : 'Forfait'}
          </button>
        </div>
      )}
      {next && (
        <>
          <button type="button" disabled={act.busy} onClick={() => void act.run(() => launchKingBout(next.match_id))} className="btn-gold mt-4 h-[58px] w-full rounded-[14px] font-display text-[20px]">
            {act.busy ? <Spinner className="text-night-950" /> : 'Lancer le combat suivant'}
          </button>
          <Note>Il prévient l’Ombre, le Roi et ceux qui regardent.</Note>
        </>
      )}
    </>
  )
}
