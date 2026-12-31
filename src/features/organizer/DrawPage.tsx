/** Organisateur : le tirage de la semaine suivante, un onglet par soir (maquette Tirage). */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Share } from 'lucide-react'
import { ErrorBox, PageHeader, PageLoader, cx } from '../../components/ui'
import { admin } from '../../lib/api'
import { nextWeekStart } from '../../lib/format'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { addDays, useWeekDraw } from '../draw/useWeekDraw'
import { dayLabel } from './rules'
import { DrawSwap } from './DrawSwap'
import type { Pairing } from '../../lib/pairing'

/** Les tours d'une semaine se jouent tous les deux jours : dimanche, mardi, jeudi. */
const DAYS_BETWEEN_ROUNDS = 2
/** Les tours du classement général d'une semaine (les duels ont des numéros à partir de 10). */
const ROUNDS_PER_WEEK = 3
const gold = 'btn-gold min-h-[58px] flex-[2] rounded-[14px] font-display text-[22px] disabled:opacity-50'
const outline = 'min-h-[58px] flex-1 rounded-[14px] border-2 border-night-400 font-display text-[20px] font-bold disabled:opacity-50'

export default function DrawPage() {
  const { loading, tournament, activeWeek, rounds, nameOf, reload } = useChampionship()
  const { draw, error: drawError, ratingOf, minDate, reroll, swap } = useWeekDraw()
  const [swapping, setSwapping] = useState<Pairing | null>(null)
  const navigate = useNavigate()
  const [tab, setTab] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (loading) return <PageLoader />
  const startDate = nextWeekStart(new Date(), minDate)
  const dateOf = (i: number) => addDays(startDate, i * DAYS_BETWEEN_ROUNDS)

  if (activeWeek)
    return (
      <div className="pb-6">
        <PageHeader title="" back="/organiser" />
        <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2.5px]">Tirage</h1>
        <p className="mt-4 text-[17px] leading-snug text-muted">
          La semaine {activeWeek.number} est encore ouverte. Clôture-la d'abord : le tirage suivant tient compte de tous ses résultats.
        </p>
        <Link to="/admin/semaines" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Clôturer la semaine</Link>
        <h2 className="mt-8 font-display text-[22px] font-bold">Partager le tirage</h2>
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {rounds
            .filter((r) => r.week_id === activeWeek.id && r.number <= ROUNDS_PER_WEEK)
            .sort((a, b) => a.play_date.localeCompare(b.play_date))
            .map((r) => (
              <li key={r.id}>
                <Link to={`/partager/tirage/${r.play_date}`} className="flex min-h-[52px] items-center justify-between text-[17px]">
                  {dayLabel(r.play_date)} <Share size={20} />
                </Link>
              </li>
            ))}
        </ul>
      </div>
    )

  async function publish() {
    if (!draw || !tournament) return
    if (!confirming) return setConfirming(true)
    setBusy(true)
    setError(null)
    try {
      await admin.publishWeek(tournament.id, startDate, draw)
      await reload()
      navigate('/organiser')
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
      setConfirming(false)
    }
  }

  const round = draw?.rounds[tab]
  if (round && swapping)
    return (
      <DrawSwap
        round={round}
        match={swapping}
        ratingOf={ratingOf}
        onBack={() => setSwapping(null)}
        onPick={(out, inn) => {
          swap({ round: round.round, out, inn })
          setSwapping(null)
          setConfirming(false)
        }}
      />
    )
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2.5px]">
        Tirage du {Number(dateOf(tab).slice(8))}
      </h1>
      <p className="mt-3 text-[17px] text-muted">Touche un match pour échanger un joueur.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {(draw?.rounds ?? []).map((r, i) => (
          <button key={r.round} onClick={() => setTab(i)} className={cx('min-h-11 rounded-full px-4 text-[16px] font-semibold', tab === i ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400')}>
            {dayLabel(dateOf(i))}
          </button>
        ))}
      </div>
      {drawError && <div className="mt-4"><ErrorBox>{drawError}</ErrorBox></div>}
      {draw && draw.repeats.length > 0 && (
        <p className="mt-4 text-[15px] text-gold-400">
          Revanches inévitables : {draw.repeats.map((r) => `${nameOf(r.a)} – ${nameOf(r.b)}`).join(', ')}
        </p>
      )}
      {round && (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {round.pairings.map((p) => (
            <li key={p.white + p.black}>
              <button
                type="button"
                onClick={() => setSwapping(p)}
                aria-label={`Échanger un joueur de ${nameOf(p.white)} contre ${nameOf(p.black)}`}
                className="grid min-h-[52px] w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-left text-[17px] hover:bg-white/[0.03]"
              >
                <span className="truncate">{nameOf(p.white)}</span>
                <span className="text-[15px] text-muted">{ratingOf.get(p.white) ?? '—'} – {ratingOf.get(p.black) ?? '—'}</span>
                <span className="truncate text-right">{nameOf(p.black)}</span>
              </button>
            </li>
          ))}
          {round.bye && (
            <li className="flex min-h-[52px] items-center justify-between gap-3 text-[17px]">
              <span className="truncate font-semibold">{nameOf(round.bye)}, sans adversaire</span>
              <span className="shrink-0 font-semibold text-gold-400">{tournament?.bye_points} points</span>
            </li>
          )}
        </ul>
      )}
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      <div className="mt-6 flex gap-3">
        <button className={outline} disabled={busy} onClick={() => { reroll(); setConfirming(false) }}>Refaire</button>
        <button className={gold} disabled={busy || !draw} onClick={() => void publish()}>
          {busy ? 'Publication…' : confirming ? 'Oui, publier' : 'Publier'}
        </button>
      </div>
      {confirming && !busy && <p className="mt-3 text-center text-[15px] text-muted">Les trois soirs seront verrouillés et chacun sera prévenu.</p>}
    </div>
  )
}
