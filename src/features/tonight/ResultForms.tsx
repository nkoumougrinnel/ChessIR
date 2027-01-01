/** Déclarer un résultat à la main, ou contester celui de l'adversaire. Les règles restent celles du serveur. */
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageHeader, PageLoader, Spinner, cx } from '../../components/ui'

const TITLE = 'font-display text-[clamp(36px,11vw,44px)] leading-[1.02] font-extrabold tracking-[-1.5px]'
import type { MatchResult } from '../../lib/types'
import { BigButton } from '../participation/ui'
import { isGameLink } from './gameLink'

const MAX_COMMENT = 200

function Choice({ options, value, onChange }: { options: Array<[string, string]>; value: string | null; onChange: (v: string) => void }) {
  return (
    <div className="mt-6 space-y-2.5" role="radiogroup">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cx(
            'flex min-h-[56px] w-full items-center rounded-[14px] border-2 px-5 text-left text-[17px] font-semibold',
            value === key ? 'border-gold-400 bg-gold-400/10' : 'border-night-400 hover:bg-white/[0.04]',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Sent({ children }: { children: ReactNode }) {
  return (
    <div className="pt-6 animate-rise">
      <p className="text-[17px] leading-snug">{children}</p>
      <Link to="/" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Revenir à Ce soir</Link>
    </div>
  )
}

function useMyMatch() {
  const { id } = useParams()
  const { me, matches, loading } = useChampionship()
  const match = matches.find((m) => m.id === id)
  const color = match && me ? (match.white_id === me.id ? 'white' : match.black_id === me.id ? 'black' : null) : null
  return { match, color, loading }
}

export function DeclarePage() {
  const { match, color, loading } = useMyMatch()
  const { reload } = useChampionship()
  const [choice, setChoice] = useState<string | null>(null)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  if (loading) return <PageLoader />
  const header = <PageHeader title="" back />
  if (!sent && (!match || !color || match.status !== 'scheduled'))
    return <>{header}<ErrorBox>Ce match ne peut plus être déclaré ici. Ouvre sa fiche pour voir où il en est.</ErrorBox></>
  const result: Record<string, MatchResult> = {
    win: color === 'white' ? 'white_win' : 'black_win',
    draw: 'draw',
    loss: color === 'white' ? 'black_win' : 'white_win',
  }

  async function send() {
    if (!choice || !isGameLink(link)) return
    setBusy(true)
    setError(null)
    try {
      await api.declareResult(match!.id, result[choice], link)
      await reload()
      setSent(true)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {header}
      {sent ? (
        <Sent>C'est envoyé. Les points arrivent quand ton adversaire a confirmé, ou quand l'organisateur a validé.</Sent>
      ) : (
        <>
          <h1 className={TITLE}>Ton résultat</h1>
          <p className="mt-3 text-[17px] text-muted">L'app n'a pas trouvé votre partie ? Dis-nous comment elle a fini.</p>
          <Choice options={[['win', 'J’ai gagné'], ['draw', 'C’est nulle'], ['loss', 'J’ai perdu']]} value={choice} onChange={setChoice} />
          <label className="label mt-5" htmlFor="game-link">Lien de la partie sur Chess.com</label>
          <input
            id="game-link"
            className="input"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            placeholder="https://www.chess.com/game/..."
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          {!isGameLink(link) && <p className="mt-2 text-[14px] text-loss">Colle le lien d’une partie Chess.com.</p>}
          <ErrorBox>{error}</ErrorBox>
          <BigButton onClick={() => void send()} disabled={!choice || !isGameLink(link) || busy}>{busy ? <Spinner className="text-night-950" /> : 'Envoyer'}</BigButton>
        </>
      )}
    </>
  )
}

const REASONS: Array<[string, string]> = [
  ['other-game', 'Ce n’est pas la bonne partie'],
  ['wrong', 'Le résultat est faux'],
  ['disconnect', 'Une connexion a coupé'],
  ['cheat', 'Je soupçonne une triche'],
]

export function ContestPage() {
  const { profile } = useAuth()
  const { match, color, loading } = useMyMatch()
  const { reload } = useChampionship()
  const [reason, setReason] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  if (loading) return <PageLoader />
  const header = <PageHeader title="" back />
  const canContest = match && color && match.status === 'pending' && match.declared_by !== profile?.id
  if (!sent && !canContest)
    return <>{header}<ErrorBox>Il n'y a pas de résultat à contester sur ce match.</ErrorBox></>

  async function send() {
    if (!reason) return
    setBusy(true)
    setError(null)
    try {
      const label = REASONS.find(([k]) => k === reason)![1]
      await api.respondResult(match!.id, false, text.trim() ? `${label} : ${text.trim()}` : label)
      await reload()
      setSent(true)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {header}
      {sent ? (
        <Sent>C'est envoyé. Personne ne reçoit de points avant la décision de l'organisateur, et vous serez prévenus tous les deux.</Sent>
      ) : (
        <>
          <h1 className={TITLE}>Qu'est-ce qui ne va pas ?</h1>
          <p className="mt-2 text-[17px] text-muted">L'organisateur regarde la partie et décide.</p>
          <Choice options={REASONS} value={reason} onChange={setReason} />
          <label className="label mt-5" htmlFor="contest-text">Explique en une phrase</label>
          <textarea id="contest-text" className="input min-h-12" rows={1} placeholder="La partie de 21 h 50 était un essai" maxLength={MAX_COMMENT} value={text} onChange={(e) => setText(e.target.value)} />
          <ErrorBox>{error}</ErrorBox>
          <BigButton onClick={() => void send()} disabled={!reason || busy}>{busy ? <Spinner className="text-night-950" /> : 'Envoyer à l’organisateur'}</BigButton>
        </>
      )}
    </>
  )
}
