/** « Pas ce soir ? » : le joker de report, ou un mot à l'organisateur (maquette Reporter). */
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { BigButton } from '../participation/ui'
import { eveningClock } from '../tonight/clock'
import { OutlineLink, useCantPlayHref } from '../tonight/parts'
import { dayLabel } from '../organizer/rules'
import { spendJoker } from './api'
import { jokerState } from './rules'
import { useShop } from './useShop'
import { useHoursOn } from '../tonight/useHours'

/** Le lendemain d'un soir (AAAA-MM-JJ). */
const nextDate = (date: string) => (date ? new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : date)

const NOTE: Record<string, string> = {
  available: 'Possible jusqu’à 18 h, une fois par mois',
  'too-late': 'Trop tard pour ce soir : le joker se demande avant 18 h.',
  used: 'Tu as déjà utilisé ton joker ce mois-ci.',
  'not-today': 'Le joker sert le jour du match, avant 18 h.',
  none: 'La boutique est fermée pour l’instant.',
}

export default function PostponePage() {
  const { startOn } = useHoursOn()
  const { matchId } = useParams()
  const { loading, matches, roundById, me, nameOf, reload, features } = useChampionship()
  const { owned, balance, reload: reloadShop } = useShop()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const match = matches.find((m) => m.id === matchId)
  const opponentId = match && me ? (match.white_id === me.id ? match.black_id : match.white_id) : null
  const opponent = opponentId ? nameOf(opponentId) : ''
  const href = useCantPlayHref(opponent)
  if (loading || balance === null) return <PageLoader />
  if (!match || !opponentId) return <><PageHeader title="" back="/" /><ErrorBox>Ce match n’est pas le tien.</ErrorBox></>
  const playDate = roundById.get(match.round_id)?.play_date ?? ''
  const tomorrowHour = startOn(nextDate(playDate))
  const joker = owned('joker')
  const state = jokerState(joker, playDate, eveningClock(new Date()))

  async function use() {
    setBusy(true)
    setError(null)
    try {
      await spendJoker(match!.id)
      await Promise.all([reload(), reloadShop()])
      setDone(true)
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  const back = <Link to="/" aria-label="Retour" className="-ml-2 mt-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
  if (done)
    return (
      <div className="pb-6">
        {back}
        <h1 className="mt-3 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]">C’est reporté à demain, {tomorrowHour}</h1>
        <p className="mt-4 text-[17px] leading-snug text-muted">{opponent} est prévenu. Il ne te reste plus de joker ce mois-ci.</p>
        <Link to="/" className="btn-gold mt-8 h-[58px] w-full rounded-[14px] font-display text-[20px]">Revenir à Ce soir</Link>
      </div>
    )

  return (
    <div className="pb-6">
      {back}
      <h1 className="mt-3 font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2px]">Pas ce soir ?</h1>
      <p className="mt-4 text-[17px] text-muted">Ton match contre {opponent}, {dayLabel(playDate).toLowerCase()}.</p>
      {features.joker && <section className="mt-6 rounded-[16px] bg-night-800 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[24px] font-bold">Joker de report</h2>
          <span className="text-[15px] font-semibold">{joker && !joker.used_at ? 'Tu en as 1' : 'Tu n’en as pas'}</span>
        </div>
        <p className="mt-2 text-[16px] leading-snug text-muted">Le match passe à demain, {tomorrowHour}. {opponent} est prévenu tout de suite.</p>
        {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
        {state === 'none' && features.shop ? (
          <Link to="/boutique/joker" className="mt-4 flex min-h-[52px] items-center justify-center rounded-[14px] border-2 border-night-400 text-[17px] font-semibold">
            Prendre un joker, 15 jetons
          </Link>
        ) : (
          <>
            {state === 'available' && <BigButton onClick={() => void use()} disabled={busy}>{busy ? 'Un instant…' : 'Utiliser mon joker'}</BigButton>}
            <p className="mt-3 text-center text-[15px] text-muted">{NOTE[state]}</p>
          </>
        )}
      </section>}
      {href && (
        <>
          {features.joker && <h2 className="mt-8 text-[18px] font-bold">Sans joker</h2>}
          <p className={`${features.joker ? 'mt-2' : 'mt-6'} text-[16px] leading-snug text-muted`}>Explique ton empêchement à l’organisateur. C’est lui qui décide.</p>
          <OutlineLink href={href}>Écrire à l’organisateur</OutlineLink>
        </>
      )}
    </div>
  )
}
