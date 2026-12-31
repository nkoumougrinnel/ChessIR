/** /matchs/:id : la fiche d'un match, avant, pendant et après (écrans FicheMatch, FicheLive, FicheFin). */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Swords } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { isCrownTournament } from '../../lib/phases'
import { LiveDot, challengeState, useNow } from '../../components/challenge'
import { EmptyState, ErrorBox, PageHeader, PageLoader, Spinner, cx } from '../../components/ui'
import type { MatchLog } from '../../lib/types'
import LegacyMatchDetailPage from '../../pages/MatchDetailPage'
import { capitalize, seasonMonth } from '../standings/seasons'
import { GAME_START, TIMEZONE, eveningClock } from '../tonight/clock'
import { OutlineLink } from '../tonight/parts'
import { bigScore } from './rules'
import { CompareRow, Form, SheetHeader } from './SheetParts'
import { useSheetData } from './useSheetData'
import { placeLabel } from '../shadows/rules'
import { duelStake, isDuel } from '../tickets/duel'
import { canShareResult } from '../share/rules'

const DAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' })
const SHORT = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const noon = (d: string) => new Date(`${d}T12:00:00+01:00`)
const MINUTE = 60_000
const DECISIONS = new Set(['admin_set', 'admin_unplayed', 'admin_reset'])
const goldButton = 'btn-gold mt-8 h-[58px] w-full rounded-[14px] font-display text-[20px]'

function inHours(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return `${h} h ${String(min % 60).padStart(2, '0')}`.replace(/ 00$/, '')
}

function Sheet() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { matches, roundById, challenges, nameOf, chesscomGames, tournament, reload } = useChampionship()
  const now = useNow(MINUTE / 2)
  const navigate = useNavigate()
  const match = matches.find((m) => m.id === id)
  const data = useSheetData(match)
  const [log, setLog] = useState<MatchLog[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (id) api.fetchMatchLog(id).then(setLog).catch(() => setLog([]))
  }, [id, match?.status])

  if (!match || !data.white || !data.black)
    return <><PageHeader title="Match" back /><EmptyState icon={Swords} title="Match introuvable" /></>

  const round = roundById.get(match.round_id)!
  const challenge = challenges.filter((c) => c.match_id === match.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const live = match.status === 'scheduled' && challengeState(challenge, now) === 'live'
  const mine = profile && (data.white.profile_id === profile.id || data.black.profile_id === profile.id)
  const finished = match.status === 'validated' || match.status === 'unplayed'
  const clock = eveningClock(new Date(now))
  const game = chesscomGames.find((g) => g.id === match.chesscom_game_id)
  const decided = [...log].reverse().find((l) => DECISIONS.has(l.action) && l.comment)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  let title: React.ReactNode
  let sub: string | null = null
  const stake = isDuel(match) ? duelStake(match, data.placeOf) : null
  if (match.status === 'validated' && match.result) {
    const winner = match.result === 'draw' ? null : nameOf(match.result === 'white_win' ? match.white_id : match.black_id)
    title = winner ? `${winner} a gagné` : 'Partie nulle'
    sub = `${capitalize(DAY.format(noon(round.play_date)))}, ${stake !== null ? `duel pour la ${placeLabel(stake)} place` : 'classement général'}`
  } else if (match.status === 'unplayed') {
    title = 'Non joué'
    sub = stake !== null ? 'Duel non joué : l’Ombre garde son masque' : `${capitalize(DAY.format(noon(round.play_date)))}, aucun point`
  } else if (match.status === 'pending') {
    title = 'Résultat à confirmer'
    sub = stake !== null ? 'Le résultat compte quand l’adversaire a confirmé.' : 'Les points arrivent quand l’adversaire a confirmé.'
  } else if (match.status === 'disputed') {
    title = 'Résultat contesté'
    sub = 'L’organisateur regarde la partie et décide.'
  } else if (live) {
    title = <span className="flex items-center gap-4"><LiveDot className="size-5" /> En direct</span>
    sub = `Depuis ${Math.max(1, Math.floor((now - new Date(challenge!.accepted_at!).getTime()) / MINUTE))} min`
  } else {
    const today = round.play_date === clock.date
    title = today ? 'Ce soir, 22 h' : `${capitalize(SHORT.format(noon(round.play_date)))}, 22 h`
    if (today && clock.minutes < GAME_START) sub = `Commence dans ${inHours(GAME_START - clock.minutes)}`
    if (stake !== null) sub = `Duel pour la ${placeLabel(stake)} place${sub ? `. ${sub}` : ''}`
  }
  const score = match.status === 'validated' && match.result ? bigScore(match.result) : null
  // L'affiche avant le match, le résultat après, jamais une décision de l'organisateur.
  const shareTo = match.status === 'scheduled' ? `/partager/match/${match.id}` : canShareResult(match.status, log) ? `/partager/resultat/${match.id}` : null
  const winnerLeft = match.result === 'white_win'

  return (
    <>
      <SheetHeader whiteId={match.white_id} blackId={match.black_id} placeOf={data.placeOf} onShare={live ? undefined : shareTo ? () => navigate(shareTo) : undefined} />
      {score && (
        <div className="mt-6 flex justify-between font-display text-[clamp(110px,40vw,160px)] leading-[.85] font-extrabold">
          <span className={match.result === 'draw' || winnerLeft ? 'text-gold-400' : 'text-faint'}>{score[0]}</span>
          <span className={match.result === 'draw' || !winnerLeft ? 'text-gold-400' : 'text-faint'}>{score[1]}</span>
        </div>
      )}
      <h1 className={cx('font-display leading-[1.05] font-extrabold tracking-[-2px]', score ? 'mt-8 text-[clamp(32px,10vw,44px)]' : 'mt-7 text-[clamp(40px,13vw,54px)]')}>{title}</h1>
      {sub && <p className="mt-2 text-[17px] text-muted">{sub}</p>}

      {!finished && (
        <div className="mt-8 border-b border-line">
          <CompareRow label="Note Chess IR" left={data.white.rating ?? '—'} right={data.black.rating ?? '—'} />
          <CompareRow label="3 derniers matchs" left={<Form outcomes={data.formOf(match.white_id)} />} right={<Form outcomes={data.formOf(match.black_id)} right />} />
          <CompareRow label={tournament ? `Points en ${seasonMonth(tournament)}` : 'Points'} left={data.pointsOf(match.white_id)} right={data.pointsOf(match.black_id)} />
          <CompareRow label="Entre eux" left={data.h2h?.[0] ?? '—'} right={data.h2h?.[1] ?? '—'} />
        </div>
      )}

      <ErrorBox>{error}</ErrorBox>
      {mine && match.status === 'pending' && match.declared_by !== profile?.id ? (
        <>
          <button className={goldButton} disabled={busy} onClick={() => void run(() => api.respondResult(match.id, true))}>
            {busy ? <Spinner className="text-night-950" /> : 'Oui, confirmer'}
          </button>
          <OutlineLink to={`/matchs/${match.id}/contester`}>Non, contester</OutlineLink>
        </>
      ) : mine && match.status === 'scheduled' ? (
        <>
          <Link to="/" className={goldButton}>Aller à Ce soir</Link>
          <OutlineLink to={`/matchs/${match.id}/declarer`}>Déclarer le résultat</OutlineLink>
        </>
      ) : !mine && !finished && match.status === 'scheduled' ? (
        <button className={goldButton} disabled={busy} onClick={() => void run(data.toggleWatch)} aria-pressed={data.watching}>
          {busy ? <Spinner className="text-night-950" /> : data.watching ? (live ? 'Tu auras le résultat' : 'Tu seras prévenu') : live ? 'Me donner le résultat' : 'Me prévenir au début'}
        </button>
      ) : null}
      {data.watching && !mine && !finished && <p className="mt-2 text-center text-[14px] text-muted">Touche encore pour ne plus suivre ce match.</p>}
      {game && finished && <OutlineLink href={game.game_url}>Revoir la partie</OutlineLink>}
      {decided && (
        <div className="mt-4 text-center">
          <Link to={`/matchs/${match.id}/decision`} className="inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">
            Voir la décision de l'organisateur
          </Link>
        </div>
      )}
      {profile?.role === 'admin' && (
        <div className="mt-2 text-center">
          <Link to={`/admin/matchs/${match.id}`} className="inline-flex min-h-11 items-center text-[15px] text-muted underline underline-offset-4">Gérer ce match</Link>
        </div>
      )}
    </>
  )
}

export default function MatchSheetPage() {
  const { loading, tournament } = useChampionship()
  if (loading) return <PageLoader />
  // Décembre garde sa fiche (Noël, Survie) tant que janvier n'est pas créé.
  if (isCrownTournament(tournament)) return <LegacyMatchDetailPage />
  return <Sheet />
}
