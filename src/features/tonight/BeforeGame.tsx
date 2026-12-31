/** Avant et pendant la partie : journée, 22 h, défi envoyé ou reçu, sans réponse, en direct. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { LiveDot, countdown } from '../../components/challenge'
import type { MatchChallenge } from '../../lib/types'
import { whatsappLink } from '../participation/phone'
import { Hero, TextLink } from '../participation/ui'
import { minutesToDeadline } from './clock'
import { CantPlayLink, ChessComButton, COLOR_LABEL, Opponent, OutlineLink, Sub, Title } from './parts'
import { EveningCount, LiveNow } from './EveningList'
import { useOpponentPhone } from './useOpponentPhone'
import type { TonightMatch } from './useTonight'

const DETECT_EVERY_MS = 2 * 60_000 // même délai que la recherche Chess.com côté serveur
const MINUTE = 60_000

/** Journée, 22 h, et après 22 h 45. */
export function GameDay({ tm, phase, minutes }: { tm: TonightMatch; phase: 'day' | 'hour' | 'late'; minutes: number }) {
  const { nameOf } = useChampionship()
  const phone = useOpponentPhone(tm.match.id)
  const name = nameOf(tm.opponentId)
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pt-2 pb-0">
        {phase === 'day' ? (
          <>
            <p className="font-display text-[clamp(88px,30vw,150px)] leading-[.85] font-extrabold tracking-[-6px]">22 h</p>
            <Sub>Ou plus tôt, si vous êtes prêts</Sub>
            <Hero crop className="mt-2 -mx-5 h-52" />
          </>
        ) : (
          <div className="pt-2 pb-6">
            <p className="font-display text-[clamp(64px,22vw,110px)] leading-[.9] font-extrabold tracking-[-4px]">
              {phase === 'hour' ? `${minutesToDeadline(minutes)} min` : '22 h 45'}
            </p>
            <Sub>{phase === 'hour' ? 'pour commencer' : 'passées : l’organisateur décide'}</Sub>
          </div>
        )}
      </div>
      <div className="pt-6">
        {phase !== 'day' && <h2 className="mb-3 font-display text-[24px] font-bold">{phase === 'hour' ? 'C’est l’heure de jouer' : 'Vous n’avez pas encore joué'}</h2>}
        <Opponent tm={tm} />
        <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>
          {phase === 'day' ? 'Défier maintenant' : `Défier ${name}`}
        </ChessComButton>
        {phase !== 'day' && <p className="mt-2 text-center text-[15px] text-muted">Le premier qui défie prévient l'autre.</p>}
        {phone && <OutlineLink href={whatsappLink(phone)}>Écrire sur WhatsApp</OutlineLink>}
        {phase === 'day' ? (
          <CantPlayLink opponentName={name} />
        ) : (
          <div className="mt-2 text-center">
            <TextLink to={`/matchs/${tm.match.id}/declarer`}>Vous avez déjà joué ?</TextLink>
          </div>
        )}
        {phase === 'day' ? <EveningCount /> : <LiveNow />}
      </div>
    </>
  )
}

/** Défi envoyé, reçu ou resté sans réponse. */
export function ChallengeScreen({ tm, challenge, kind, now }: { tm: TonightMatch; challenge: MatchChallenge; kind: 'sent' | 'challenged' | 'expired'; now: number }) {
  const { nameOf, reload } = useChampionship()
  const phone = useOpponentPhone(tm.match.id)
  const [busy, setBusy] = useState(false)
  const name = nameOf(tm.opponentId)
  const left = new Date(challenge.expires_at).getTime() - now

  async function cancel() {
    setBusy(true)
    try {
      await api.cancelChallenge(tm.match.id)
      await reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pt-4">
      <div className="-mx-4 bg-night-800 px-5 py-8">
        <Title>{kind === 'sent' ? 'Défi envoyé' : kind === 'challenged' ? `${name} t’a défié` : 'Pas de réponse'}</Title>
        <Sub>
          {kind === 'sent' && `${name} a encore ${countdown(left)} pour te rejoindre.`}
          {kind === 'challenged' && `Il t’attend encore ${countdown(left)} sur Chess.com. Tu as ${COLOR_LABEL[tm.color]}.`}
          {kind === 'expired' && `${name} n’a pas rejoint en 5 minutes.`}
        </Sub>
      </div>
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge={kind !== 'sent'}>
        {kind === 'sent' ? 'Ouvrir Chess.com' : kind === 'challenged' ? 'Rejoindre la partie' : 'Le défier à nouveau'}
      </ChessComButton>
      {kind === 'sent' && (
        <p className="mt-3 text-center text-[15px] text-muted">
          Tu as {COLOR_LABEL[tm.color]}. Sans réponse dans les 5 minutes, tu pourras le défier à nouveau.
        </p>
      )}
      {kind === 'sent' ? (
        <div className="mt-3 flex justify-center gap-8">
          {phone && <TextLink href={whatsappLink(phone)}>WhatsApp</TextLink>}
          <TextLink onClick={() => !busy && void cancel()}>Annuler le défi</TextLink>
        </div>
      ) : (
        phone && <OutlineLink href={whatsappLink(phone)}>{kind === 'challenged' ? 'Lui répondre sur WhatsApp' : 'Écrire sur WhatsApp'}</OutlineLink>
      )}
      {kind === 'expired' && (
        <p className="mt-4 text-center text-[15px] text-muted">Passé 22 h 45, l'organisateur décide. Il voit l'heure de chacun de tes défis.</p>
      )}
      {kind === 'challenged' ? <EveningCount /> : <LiveNow />}
    </div>
  )
}

/** En direct : on revient sur Chess.com, et l'app cherche la partie toute seule. */
export function LiveScreen({ tm, challenge, now }: { tm: TonightMatch; challenge: MatchChallenge; now: number }) {
  const { nameOf, me, reload } = useChampionship()
  const minutes = Math.max(1, Math.floor((now - new Date(challenge.accepted_at!).getTime()) / MINUTE))

  useEffect(() => {
    const search = () =>
      api
        .chesscom({ action: 'detect-match', match_id: tm.match.id })
        .then(() => reload())
        .catch(() => undefined) // silencieux : on réessaie au prochain tour
    const t = window.setInterval(search, DETECT_EVERY_MS)
    return () => window.clearInterval(t)
  }, [tm.match.id, reload])

  return (
    <div className="pt-4">
      <div className="-mx-4 bg-night-800 px-5 py-8">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-gold-400">
          <LiveDot /> En direct depuis {minutes} min
        </p>
        <p className="mt-4 truncate font-display text-[32px] font-extrabold">{nameOf(me!.id)}</p>
        <p className="text-[15px] text-muted">contre</p>
        <p className="truncate font-display text-[32px] font-extrabold">{nameOf(tm.opponentId)}</p>
        <Sub>Tu as {COLOR_LABEL[tm.color]}</Sub>
      </div>
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge={false}>
        Revenir sur Chess.com
      </ChessComButton>
      <p className="mt-3 text-center text-[15px] text-muted">Dès que la partie est finie, le résultat arrive ici tout seul.</p>
      <div className="mt-2 text-center">
        <Link to={`/matchs/${tm.match.id}/declarer`} className="inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">
          Déclarer le résultat à la main
        </Link>
      </div>
      <LiveNow />
    </div>
  )
}
