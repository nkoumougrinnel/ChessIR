/** Les matchs du soir : « En ce moment » sur « Ce soir », et la page qui les liste tous. */
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { cx } from '../../components/ui'
import type { Match, MatchResult } from '../../lib/types'
import { useEveningMatches } from './useTonight'
import { useHoursOn } from './useHours'
import { eveningClock } from './clock'

const SCORE: Record<MatchResult, string> = { white_win: '1 – 0', black_win: '0 – 1', draw: '½ – ½' }
const MINUTE = 60_000
const PREVIEW = 3

function sinceLabel(iso: string) {
  return `${Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / MINUTE))} min`
}

function Row({ match, right, live }: { match: Match; right: string; live?: boolean }) {
  const { nameOf } = useChampionship()
  return (
    <li>
      <Link to={`/matchs/${match.id}`} className="flex min-h-[52px] items-center gap-3 border-t border-line text-[16px] hover:bg-white/[0.03]">
        <span className="min-w-0 flex-1 truncate">
          {nameOf(match.white_id)} <span className="text-muted">contre</span> {nameOf(match.black_id)}
        </span>
        <span className={cx('shrink-0 font-semibold', live ? 'text-gold-400' : 'text-ink')}>{right}</span>
      </Link>
    </li>
  )
}

/** Les 3 premiers matchs du soir, en direct d'abord. */
export function LiveNow({ title = 'En ce moment' }: { title?: string }) {
  const { all, live, upcoming, finished } = useEveningMatches()
  if (all.length === 0) return null
  const rows = [
    ...live.map((l) => ({ match: l.match, right: 'En cours', live: true })),
    ...upcoming.map((m) => ({ match: m, right: 'À venir', live: false })),
    ...finished.map((m) => ({ match: m, right: m.result ? SCORE[m.result] : 'Terminé', live: false })),
  ].slice(0, PREVIEW)
  return (
    <section className="mt-10">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-display text-[20px] font-bold">{title}</h2>
        <Link to="/ce-soir/matchs" className="text-[15px] font-semibold underline underline-offset-4">
          {all.length === 1 ? 'Voir le match' : `Voir les ${all.length} matchs`}
        </Link>
      </div>
      <ul>{rows.map((r) => <Row key={r.match.id} {...r} />)}</ul>
    </section>
  )
}

/** « 11 matchs ce soir · Voir la liste ». */
export function EveningCount() {
  const { all } = useEveningMatches()
  if (all.length === 0) return null
  return (
    <Link to="/ce-soir/matchs" className="mt-6 flex min-h-[56px] items-center justify-between border-t border-line text-[17px]">
      <span className="font-semibold">{all.length} match{all.length > 1 ? 's' : ''} ce soir</span>
      <span className="text-muted">Voir la liste</span>
    </Link>
  )
}

/** Une ligne de la liste du soir : Blancs, heure ou score, Noirs (maquette Matchs). */
function MatchLine({ match, middle, live, mine }: { match: Match; middle: string; live?: boolean; mine?: boolean }) {
  const { nameOf } = useChampionship()
  const won = (side: 'white' | 'black') => match.status === 'validated' && match.result === `${side}_win`
  return (
    <li>
      <Link
        to={`/matchs/${match.id}`}
        className={cx(
          '-mx-4 grid min-h-11 grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)_14px] items-center gap-1 px-4 text-[15px] whitespace-nowrap',
          mine ? 'bg-ink font-semibold text-night-950' : 'hover:bg-white/[0.03]',
        )}
      >
        <span className={cx('truncate', won('white') ? 'font-bold' : 'font-medium')}>{nameOf(match.white_id)}</span>
        <span className={cx('text-center text-[14px] font-semibold', live && !mine ? 'text-gold-400' : !mine && !live && match.status !== 'validated' ? 'text-muted' : '')}>
          {middle}
        </span>
        <span className={cx('truncate text-right', won('black') ? 'font-bold' : 'font-medium')}>{nameOf(match.black_id)}</span>
        <ChevronRight size={14} className="justify-self-end" />
      </Link>
    </li>
  )
}

/** /ce-soir/matchs : tous les matchs du soir. */
export default function EveningMatchesPage() {
  const { startOn } = useHoursOn()
  const tonight = eveningClock(new Date()).date
  const navigate = useNavigate()
  const { me } = useChampionship()
  const { all, live, upcoming, finished } = useEveningMatches()
  const isMine = (m: Match) => !!me && (m.white_id === me.id || m.black_id === me.id)
  const section = (title: string, rows: Array<{ match: Match; middle: string; live?: boolean }>) =>
    rows.length > 0 && (
      <section className="mt-5">
        <h2 className="flex items-end gap-2 pb-1.5 font-display text-[18px] font-bold">
          {title} <span className="text-muted">{rows.length}</span>
        </h2>
        <ul>{rows.map((r) => <MatchLine key={r.match.id} {...r} mine={isMine(r.match)} />)}</ul>
      </section>
    )
  return (
    <>
      <button onClick={() => navigate(-1)} className="-ml-2 mt-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
        <ChevronLeft size={28} />
      </button>
      <h1 className="mt-2 font-display text-[clamp(30px,9.5vw,38px)] leading-tight font-extrabold tracking-[-1.5px]">
        {all.length === 0 ? 'Pas de match ce soir' : `${all.length} match${all.length > 1 ? 's' : ''} ce soir`}
      </h1>
      {section('En direct', live.map((l) => ({ match: l.match, middle: sinceLabel(l.since), live: true })))}
      {section('À venir', upcoming.map((m) => ({ match: m, middle: startOn(tonight) })))}
      {section('Terminés', finished.map((m) => ({ match: m, middle: m.result ? SCORE[m.result] : 'En attente' })))}
    </>
  )
}
