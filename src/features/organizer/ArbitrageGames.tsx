/** Arbitrage : les parties Chess.com trouvées pour ce match, à lier (ou délier) au match. */
import { useState } from 'react'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import type { ChesscomGame, Match } from '../../lib/types'
import { ErrorBox, cx } from '../../components/ui'
import { TIME_CLASS_LABEL } from '../../components/chesscom'
import { useChampionship } from '../../state/championship'
import { TIMEZONE } from '../tonight/clock'

const when = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', hour: 'numeric', minute: '2-digit' })

/** « Victoire de Nkoumou, blitz, jeudi 22 h 14 ». */
function gameLine(g: ChesscomGame, W: string, B: string) {
  const result = g.result_for_match === 'white_win' ? `Victoire de ${W}` : g.result_for_match === 'black_win' ? `Victoire de ${B}` : g.result_for_match === 'draw' ? 'Match nul' : 'Résultat inconnu'
  const kind = (TIME_CLASS_LABEL[g.time_class] ?? g.time_class).toLowerCase()
  return `${result}, ${kind}${g.rated === false ? ' amicale' : ''}, ${when.format(new Date(g.end_time)).replace(':', ' h ')}`
}

export function ArbitrageGames({ match, W, B, reason }: { match: Match; W: string; B: string; reason: string }) {
  const { gamesOfMatch, reload } = useChampionship()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const games = gamesOfMatch(match.id)
  if (games.length === 0) return null

  async function link(gameId: string | null) {
    setBusy(gameId ?? 'unlink')
    setError(null)
    try {
      await admin.linkGame(match.id, gameId, reason.trim())
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-5">
      <h2 className="font-display text-[22px] font-bold">Parties trouvées</h2>
      <ul className="mt-2 border-b border-line">
        {games.map((g) => {
          const linked = g.id === match.chesscom_game_id
          return (
            <li key={g.id} className="flex min-h-[64px] items-center gap-3 border-t border-line py-2">
              <div className="min-w-0 flex-1">
                <p className={cx('text-[16px] leading-snug', linked && 'font-semibold')}>{gameLine(g, W, B)}</p>
                <a href={g.game_url} target="_blank" rel="noreferrer" className="text-[15px] text-muted underline underline-offset-4">
                  {linked ? 'Liée au match · voir' : g.colors_match ? 'Voir la partie' : 'Couleurs inversées · voir'}
                </a>
              </div>
              <button
                type="button"
                onClick={() => void link(linked ? null : g.id)}
                disabled={busy !== null}
                className="min-h-11 shrink-0 text-[17px] font-medium underline underline-offset-4 disabled:opacity-50"
              >
                {busy === (linked ? 'unlink' : g.id) ? 'Un instant…' : linked ? 'Délier' : 'Lier'}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[14px] text-muted">Lier une partie ne change pas le résultat : décide-le ci-dessous. La raison écrite plus bas est gardée avec.</p>
      <ErrorBox>{error}</ErrorBox>
    </section>
  )
}
