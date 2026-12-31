/** Les matchs du soir : « En ce moment » sur « Ce soir », et la page qui les liste tous. */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { PageHeader, cx } from '../../components/ui'
import type { Match, MatchResult } from '../../lib/types'
import { useEveningMatches } from './useTonight'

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
      <Link to={`/matchs/${match.id}`} className="flex min-h-[52px] items-center gap-3 border-t border-night-700 text-[16px] hover:bg-white/[0.03]">
        <span className="min-w-0 flex-1 truncate">
          {nameOf(match.white_id)} <span className="text-muted">contre</span> {nameOf(match.black_id)}
        </span>
        <span className={cx('shrink-0 font-semibold', live ? 'text-gold-400' : 'text-ink')}>{right}</span>
      </Link>
    </li>
  )
}

/** Les 3 premiers matchs du soir, en direct d'abord. */
export function LiveNow() {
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
        <h2 className="font-display text-[22px] font-bold">En ce moment</h2>
        <Link to="/ce-soir/matchs" className="text-[15px] font-semibold underline underline-offset-4">
          Voir les {all.length} matchs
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
    <Link to="/ce-soir/matchs" className="mt-6 flex min-h-[56px] items-center justify-between border-t border-night-700 text-[17px]">
      <span className="font-semibold">{all.length} match{all.length > 1 ? 's' : ''} ce soir</span>
      <span className="text-muted">Voir la liste</span>
    </Link>
  )
}

/** /ce-soir/matchs : tous les matchs du soir. */
export default function EveningMatchesPage() {
  const { all, live, upcoming, finished } = useEveningMatches()
  const section = (title: string, n: number, rows: Array<{ match: Match; right: string; live?: boolean }>) =>
    n > 0 && (
      <section className="mt-6">
        <h2 className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-muted">
          {title} <span className="rounded-full bg-night-700 px-2 text-[13px] text-ink">{n}</span>
        </h2>
        <ul>{rows.map((r) => <Row key={r.match.id} {...r} />)}</ul>
      </section>
    )
  return (
    <>
      <PageHeader title={`${all.length} match${all.length > 1 ? 's' : ''} ce soir`} back="/" />
      {all.length === 0 && <p className="card px-4 py-6 text-center text-[15px] text-muted">Pas de match ce soir.</p>}
      {section('En direct', live.length, live.map((l) => ({ match: l.match, right: sinceLabel(l.since), live: true })))}
      {section('À venir', upcoming.length, upcoming.map((m) => ({ match: m, right: '22 h' })))}
      {section('Terminés', finished.length, finished.map((m) => ({ match: m, right: m.result ? SCORE[m.result] : 'En attente' })))}
    </>
  )
}
