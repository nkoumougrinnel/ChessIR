/** Avant et pendant la partie : journée, l'heure, défi envoyé ou reçu, sans réponse, en direct. */
import { cx } from '../../components/ui'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { LiveDot } from '../../components/challenge'
import type { MatchChallenge } from '../../lib/types'
import { whatsappLink } from '../participation/phone'
import { Hero, TextLink } from '../participation/ui'
import { hourLabel, hoursOf, minutesToDeadline } from './clock'
import { Band, CantPlayLink, ChessComButton, COLOR_LABEL, Kicker, LinkPair, Opponent, OutlineLink, Sub, Title } from './parts'
import { Countdown } from './Countdown'
import { ShadowMask } from '../shadows/ShadowMask'
import { useShadows } from '../shadows/useShadows'
import { isHighPlace, maskFor, placeLabel } from '../shadows/rules'
import { HighChallengeBand, theMask } from './HighChallenge'
import { duelStake, isDuel } from '../tickets/duel'
import { EveningCount, LiveNow } from './EveningList'
import { useOpponentPhone } from './useOpponentPhone'
import type { TonightMatch } from './useTonight'
import { useCosmetics } from '../shop/useCosmetics'
import { finalGameDayLine } from '../finale/rules'
import { useFinale } from '../finale/useFinale'

const DETECT_EVERY_MS = 2 * 60_000 // même délai que la recherche Chess.com côté serveur
const MINUTE = 60_000
const SECOND = 1000
/** « 4 min 32 ». */
const minSec = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / SECOND))
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`
}

/** Journée, l'heure du soir, et après la limite. */
export function GameDay({ tm, phase, minutes }: { tm: TonightMatch; phase: 'day' | 'hour' | 'late'; minutes: number }) {
  const { nameOf, profileOf } = useChampionship()
  const { rows } = useShadows()
  const stake = isDuel(tm.match) ? duelStake(tm.match, (pid) => rows.find((r) => r.profile_id === profileOf(pid)?.id)?.place ?? null) : null
  const phone = useOpponentPhone(tm.match.id)
  const name = nameOf(tm.opponentId)
  const hours = hoursOf(tm.round)
  const finale = useFinale()
  // Dernière semaine (maquettes Mardi26, Jeudi28) : les matchs qui restent, puis ce que rapporte le dernier.
  const finalLine = tm.match.stage === null ? finalGameDayLine(tm.round.play_date, finale.ordered, finale.myId) : null
  if (phase !== 'day') {
    const left = minutesToDeadline(minutes, hours.deadline)
    return (
      <>
        <div className="pt-2">
          <Countdown minutesLeft={left} hours={hours} label={phase === 'hour' ? 'pour commencer' : 'passées : l’organisateur décide'} />
        </div>
        <h2 className="mt-6 text-center font-display text-[26px] font-bold">{phase === 'hour' ? 'C’est l’heure de jouer' : 'Vous n’avez pas encore joué'}</h2>
        <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>
          Défier {name}
        </ChessComButton>
        <p className="mt-2 text-center text-[16px] text-muted">Le premier qui défie prévient l'autre.</p>
        <LinkPair>
          {phone && <TextLink href={whatsappLink(phone)}>WhatsApp</TextLink>}
          <TextLink to={`/matchs/${tm.match.id}/declarer`}>Vous avez déjà joué ?</TextLink>
        </LinkPair>
        <LiveNow />
      </>
    )
  }
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pt-2 pb-0">
        <p className="font-display text-[clamp(88px,30vw,150px)] leading-[.85] font-extrabold tracking-[-6px]">{hourLabel(hours.start)}</p>
        <Sub>{stake !== null ? `Duel pour la ${placeLabel(stake)} place` : (finalLine ?? 'Ou plus tôt, si vous êtes prêts')}</Sub>
        <Hero crop rise className="mt-2 -mx-5 h-52" />
      </div>
      <div className="pt-6">
        <Opponent tm={tm} />
        <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>
          Défier maintenant
        </ChessComButton>
        {phone && <OutlineLink href={whatsappLink(phone)}>Écrire sur WhatsApp</OutlineLink>}
        <CantPlayLink opponentName={name} matchId={tm.match.id} duel={isDuel(tm.match)} />
        <div className="flex justify-center"><TextLink to={`/partager/match/${tm.match.id}`}>Partager l’affiche</TextLink></div>
        <EveningCount />
      </div>
    </>
  )
}

/** Défi envoyé, reçu ou resté sans réponse. */
export function ChallengeScreen({ tm, challenge, kind, now }: { tm: TonightMatch; challenge: MatchChallenge; kind: 'sent' | 'challenged' | 'expired'; now: number }) {
  const { nameOf, reload, profileOf } = useChampionship()
  const phone = useOpponentPhone(tm.match.id)
  const [busy, setBusy] = useState(false)
  const name = nameOf(tm.opponentId)
  const left = new Date(challenge.expires_at).getTime() - now
  const { rows } = useShadows()
  const place = rows.find((r) => r.profile_id === profileOf(tm.opponentId)?.id)?.place ?? null
  const phrase = useCosmetics().phraseOf(profileOf(tm.opponentId)?.id)

  async function cancel() {
    setBusy(true)
    try {
      await api.cancelChallenge(tm.match.id)
      await reload()
    } finally {
      setBusy(false)
    }
  }

  const mask = place != null && <ShadowMask place={place} size={kind === 'challenged' ? 96 : 80} onGold={kind === 'challenged'} />
  // Une Ombre haute me défie : son propre écran, bleu et orageux (maquette DefiHaute).
  const high = kind === 'challenged' && place != null && isHighPlace(place)
  const waiting = `${high ? theMask(maskFor(place!).name) : 'Il'} t’attend encore ${Math.max(1, Math.ceil(left / MINUTE))} min sur Chess.com. Tu as ${COLOR_LABEL[tm.color]}.`
  return (
    <>
      {/* Défi reçu : il entre avec une petite vibration. */}
      <div className={cx(kind === 'challenged' && 'animate-shake')}>
      {high ? (
        <HighChallengeBand place={place!}>
          <h1 className="mt-4 font-display text-[clamp(42px,14vw,54px)] leading-[.98] font-extrabold tracking-[-2.5px]">
            {name}
            <br />
            t’a défié
          </h1>
          {phrase && <p className="mt-3 text-[17px] font-semibold text-muted">« {phrase} »</p>}
        </HighChallengeBand>
      ) : (
      <Band tone={kind === 'challenged' ? 'gold' : 'night'}>
        {kind === 'challenged' ? (
          <>
            {mask}
            <h1 className="mt-4 font-display text-[clamp(42px,14vw,54px)] leading-[.98] font-extrabold tracking-[-2px]">
              {name}
              <br />
              t’a défié
            </h1>
            {phrase && <p className="mt-3 font-display text-[22px] leading-tight font-bold">« {phrase} »</p>}
          </>
        ) : (
          <>
            {kind === 'expired' && <Kicker>Défi terminé</Kicker>}
            <div className="flex items-start justify-between gap-3">
              <Title>{kind === 'sent' ? 'Défi envoyé' : 'Pas de réponse'}</Title>
              {kind === 'sent' && mask && <div className="animate-breathe">{mask}</div>}
            </div>
          </>
        )}
        {kind !== 'challenged' && (
          <p className="mt-3 text-[17px] font-semibold">
            {kind === 'sent' ? `${name} a encore ${minSec(left)} pour te rejoindre.` : `${name} n’a pas rejoint en 5 minutes.`}
          </p>
        )}
      </Band>
      )}
      </div>
      {kind === 'challenged' && <p className="mt-6 text-[17px] leading-snug">{waiting}</p>}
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
      ) : kind === 'challenged' ? (
        phone && <LinkPair><TextLink href={whatsappLink(phone)}>Lui répondre sur WhatsApp</TextLink></LinkPair>
      ) : (
        phone && <OutlineLink href={whatsappLink(phone)}>Écrire sur WhatsApp</OutlineLink>
      )}
      {kind === 'expired' && (
        <p className="mt-4 text-center text-[15px] text-muted">Passé {hourLabel(hoursOf(tm.round).deadline)}, l'organisateur décide. Il voit l'heure de chacun de tes défis.</p>
      )}
      {high ? null : kind === 'challenged' ? <EveningCount /> : <LiveNow />}
    </>
  )
}

/** Pendant la partie, l'app cherche régulièrement le résultat sur Chess.com. */
export function useLiveDetection(matchId: string) {
  const { reload } = useChampionship()
  useEffect(() => {
    const search = () =>
      api
        .chesscom({ action: 'detect-match', match_id: matchId })
        .then(() => reload())
        .catch(() => undefined) // silencieux : on réessaie au prochain tour
    const t = window.setInterval(search, DETECT_EVERY_MS)
    return () => window.clearInterval(t)
  }, [matchId, reload])
}

/** En direct : on revient sur Chess.com, et l'app cherche la partie toute seule. */
export function LiveScreen({ tm, challenge, now }: { tm: TonightMatch; challenge: MatchChallenge; now: number }) {
  const { nameOf, me } = useChampionship()
  const minutes = Math.max(1, Math.floor((now - new Date(challenge.accepted_at!).getTime()) / MINUTE))
  useLiveDetection(tm.match.id)

  return (
    <>
      <Band>
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <LiveDot /> En direct depuis {minutes} min
        </p>
        <p className="mt-3 truncate font-display text-[clamp(34px,11vw,44px)] leading-[1.02] font-extrabold tracking-[-1.5px]">{nameOf(me!.id)}</p>
        <p className="truncate font-display text-[clamp(34px,11vw,44px)] leading-[1.02] font-extrabold tracking-[-1.5px] text-gold-400">{nameOf(tm.opponentId)}</p>
        <Sub>Tu as {COLOR_LABEL[tm.color]}</Sub>
      </Band>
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
    </>
  )
}
