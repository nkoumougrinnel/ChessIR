/** Organisateur : arbitrer un match (maquette Arbitrage). */
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader, cx, useToast } from '../../components/ui'
import { admin, chesscom } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { BigButton } from '../participation/ui'
import { TIMEZONE, hourLabel, hoursOf } from '../tonight/clock'
import { postponeMatch } from './api'
import { dayLabel, decisionAction, decisions, stateLabel, type Decision } from './rules'
import { useMatchStates } from './useMatchStates'
import { ArbitrageGames } from './ArbitrageGames'

const hour = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, hour: 'numeric', minute: '2-digit' })
/** « 22 h 05 ». */
const at = (iso: string) => hour.format(new Date(iso)).replace(':', ' h ')
/** « 22 h 05 et 22 h 30 », « 21 h, 22 h et 22 h 30 ». */
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} et ${xs[xs.length - 1]}` : xs[0])

export default function ArbitragePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { loading, nameOf, challenges, gamesOfMatch, reload, roundById } = useChampionship()
  const row = useMatchStates().find((r) => r.match.id === id)
  const { toast, toastNode } = useToast()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState<'apply' | 'search' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <PageLoader />
  if (!row) return <><PageHeader title="" back="/organiser/matchs" /><ErrorBox>Ce match n'existe pas.</ErrorBox></>
  const { match, playDate, state } = row
  const deadline = hourLabel(hoursOf(roundById.get(match.round_id)).deadline)
  const W = nameOf(match.white_id)
  const B = nameOf(match.black_id)
  const games = gamesOfMatch(match.id)
  const game = games.find((g) => g.id === match.chesscom_game_id) ?? games[0]
  const tries = challenges.filter((c) => c.match_id === match.id).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const challenger = tries[0] ? nameOf(tries[0].challenger_id) : null
  const sub = state === 'late' ? `${dayLabel(playDate)}, limite de ${deadline} passée` : `${dayLabel(playDate)}, ${stateLabel(state, match.result).text.toLowerCase()}`

  async function search() {
    setBusy('search')
    setError(null)
    try {
      await chesscom({ action: 'detect-match', match_id: match.id })
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  async function apply() {
    if (!decision) return
    setBusy('apply')
    setError(null)
    try {
      const a = decisionAction(decision)
      if (a.kind === 'postpone') await postponeMatch(match.id, comment.trim())
      else await admin.resolveMatch(match.id, a.kind, a.kind === 'set' ? a.result : null, comment.trim())
      await reload()
      toast('Décision appliquée')
      navigate('/organiser/matchs')
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(null)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/matchs" />
      <h1 className="font-display text-[clamp(34px,11vw,44px)] leading-[1.02] font-extrabold tracking-[-1.5px]">
        {W} contre {B}
      </h1>
      <p className="mt-3 text-[17px] text-muted">{sub}</p>
      <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-night-800 px-4 py-3">
        <div className="min-w-0 flex-1 text-[16px]">
          {game ? (
            <>
              <p>Partie trouvée sur Chess.com</p>
              <a href={game.game_url} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-4">Voir la partie</a>
            </>
          ) : match.declared_link ? (
            <>
              <p>Lien donné avec le résultat</p>
              <a href={match.declared_link} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-4">Voir la partie</a>
            </>
          ) : (
            <>
              <p>Aucune partie trouvée</p>
              <p className="text-muted">{challenger ? `${challenger} l'a défié à ${list(tries.map((t) => at(t.created_at)))}` : 'Personne n’a lancé de défi'}</p>
            </>
          )}
        </div>
        <button onClick={() => void search()} disabled={busy !== null} className="min-h-11 shrink-0 text-[17px] font-medium underline underline-offset-4 disabled:opacity-50">
          {busy === 'search' ? 'Recherche…' : 'Rechercher'}
        </button>
      </div>
      <ArbitrageGames match={match} W={W} B={B} reason={comment} />
      <h2 className="mt-7 font-display text-[22px] font-bold">Ta décision</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {decisions(W, B, playDate).map((d) => (
          <button
            key={d.value}
            onClick={() => setDecision(d.value)}
            aria-pressed={decision === d.value}
            className={cx(
              'min-h-12 rounded-[14px] px-2 text-[16px] leading-tight font-semibold',
              decision === d.value ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400',
            )}
          >
            {d.label}
          </button>
        ))}
      </div>
      <label className="label mt-5" htmlFor="reason">Raison, visible par les deux joueurs</label>
      <input id="reason" className="input" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} placeholder={`${B} absent, prévenu à 22 h 20`} />
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      <BigButton onClick={() => void apply()} disabled={!decision || busy !== null}>{busy === 'apply' ? 'Un instant…' : 'Appliquer'}</BigButton>
      <div className="mt-2 flex justify-center">
        <Link to={`/matchs/${match.id}/decision`} className="inline-flex min-h-11 items-center text-[17px] underline underline-offset-4">Voir les décisions passées</Link>
      </div>
      {toastNode}
    </div>
  )
}
