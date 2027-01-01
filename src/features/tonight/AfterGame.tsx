/** Après la partie : résultat à confirmer, en attente, contesté, fini. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Moon } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, Spinner, cx } from '../../components/ui'
import { Rays, useMomentOnce } from '../../components/Moment'
import { OUTCOME_POINTS, outcomeFor, type Outcome } from '../../lib/format'
import { kFor, ratingStakes, signed } from '../../lib/rating'
import { isDuel, maskMoment } from '../tickets/duel'
import { NewMaskScreen } from '../tickets/NewMaskScreen'
import { MaskKeptScreen, MaskLostScreen } from '../tickets/MaskOutcome'
import type { ChesscomGame, MatchResult } from '../../lib/types'
import { BigButton, TextLink } from '../participation/ui'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { TIMEZONE } from './clock'
import { NextMatchLine, NextMatchRows, nextWeekday } from './Rest'
import { Band, Kicker, LinkPair, Sub, Title } from './parts'
import { EveningCount, LiveNow } from './EveningList'
import { useEveningMatches, useTonight, type TonightMatch } from './useTonight'
import { useCanShareResult } from '../share/useCanShareResult'

const WORD: Record<Outcome, string> = { win: 'Victoire', draw: 'Nulle', loss: 'Défaite' }
/** Une partie d'équipe : 1 point par victoire, un demi par nulle. */
const TEAM_POINT: Record<Outcome, string> = { win: '1 point', draw: 'un demi-point', loss: 'aucun point' }
const hhmm = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit' })
const time = (iso: string) => hhmm.format(new Date(iso)).replace(':', ' h ')
const pts = (o: Outcome) => `${OUTCOME_POINTS[o] > 0 ? '+' : ''}${OUTCOME_POINTS[o]}`

/** Partie trouvée sur Chess.com, ou déclarée par l'adversaire : à moi de confirmer. */
export function ToConfirm({ tm, game }: { tm: TonightMatch; game?: ChesscomGame }) {
  const { me, participantById, nameOf, weekById, reload, profileOf } = useChampionship()
  const { rows } = useShadows()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const result: MatchResult | null = game?.result_for_match ?? tm.match.declared_result
  if (!result) return null
  const outcome = outcomeFor(result, tm.color)
  const mine = me?.rating
  const theirs = participantById.get(tm.opponentId)?.rating
  const stake = mine != null && theirs != null ? ratingStakes(mine, theirs, kFor(weekById.get(tm.round.week_id)?.number))[outcome] : null
  const place = rows.find((r) => r.profile_id === profileOf(tm.opponentId)?.id)?.place
  const moment = useMomentOnce(`result:${tm.match.id}`)

  async function answer(accept: boolean) {
    setBusy(true)
    setError(null)
    try {
      if (game) await api.acceptChesscomGame(tm.match.id, game.id)
      else await api.respondResult(tm.match.id, accept)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  const after = stake !== null && mine != null ? mine + stake : null
  return (
    <>
      <Band tone={outcome === 'win' ? 'gold' : 'night'} {...momentBand(outcome, moment)}>
        {moment.play && outcome === 'win' && <Rays className="fill-gold-300" />}
        <div className="relative">
        <Kicker>Partie terminée</Kicker>
        <h1 className="mt-1 font-display text-[clamp(60px,20vw,80px)] leading-[.95] font-extrabold tracking-[-3px]">{WORD[outcome]}</h1>
        <p className="mt-2 text-[18px] font-semibold">
          contre {nameOf(tm.opponentId)}
          {place != null ? `, ${maskFor(place).name}` : ''}
        </p>
        {tm.match.stage === 'team' ? (
          <p className="mt-4 text-[17px]">Partie {tm.match.leg ?? 1} : {TEAM_POINT[outcome]} pour ton équipe.</p>
        ) : isDuel(tm.match) ? (
          <p className="mt-4 text-[17px]">Un duel pour un masque : ni points ni note.</p>
        ) : (
          <div className={cx('mt-5 flex gap-8', moment.play && outcome === 'win' && 'animate-pop')}>
            <Stat value={pts(outcome)} label={Math.abs(OUTCOME_POINTS[outcome]) > 1 ? 'points' : 'point'} />
            {after !== null && <Stat value={String(after)} label={`ta note, ${signed(stake!)}`} />}
          </div>
        )}
        </div>
      </Band>
      <p className="mt-6 text-[16px] leading-snug">
        {game
          ? `L’app a retrouvé votre partie de ${time(game.end_time)} sur Chess.com. C’est bien celle-là ?`
          : `${nameOf(tm.opponentId)} a déclaré ce résultat. C’est juste ?`}
      </p>
      <ErrorBox>{error}</ErrorBox>
      <BigButton onClick={() => void answer(true)} disabled={busy}>{busy ? <Spinner className="text-night-950" /> : 'Oui, confirmer'}</BigButton>
      <LinkPair>
        <TextLink to={game ? `/matchs/${tm.match.id}/declarer` : `/matchs/${tm.match.id}/contester`}>Non, contester</TextLink>
        {game && <TextLink href={game.game_url}>Voir la partie</TextLink>}
      </LinkPair>
      <LiveNow />
    </>
  )
}

/** Le bandeau d'un résultat : victoire marquée (rayons), défaite et nulle en simple fondu ; un toucher termine. */
function momentBand(outcome: Outcome, moment: { play: boolean; skip: () => void }) {
  if (!moment.play) return {}
  return { className: outcome === 'win' ? 'relative overflow-hidden' : 'animate-calm', onClick: moment.skip }
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-[38px] leading-none font-extrabold">{value}</p>
      <p className="mt-1 text-[14px]">{label}</p>
    </div>
  )
}

/** Fini (ou déclaré par moi, en attente) : « Bien joué » après une victoire, « À jeudi » sinon. */
export function Done({ tm, waiting }: { tm: TonightMatch; waiting: boolean }) {
  const { nameOf, me } = useChampionship()
  const { next } = useTonight()
  const { all } = useEveningMatches()
  const shareable = useCanShareResult(tm.match)
  const result = tm.match.result ?? tm.match.declared_result
  const outcome = result ? outcomeFor(result, tm.color) : null
  const duel = isDuel(tm.match)
  // Duel validé : nouveau masque pour le défiant, masque perdu ou gardé pour l'Ombre défiée.
  const once = useMomentOnce(`result:${tm.match.id}`)
  const moment = waiting ? null : maskMoment(tm.match, tm.color)
  if (moment === 'won') return <NewMaskScreen matchId={tm.match.id} opponentId={tm.opponentId} />
  if (moment === 'lost') return <MaskLostScreen matchId={tm.match.id} opponentId={tm.opponentId} />
  if (moment === 'kept') return <MaskKeptScreen matchId={tm.match.id} opponentId={tm.opponentId} />
  if (outcome === 'win') {
    const score = tm.color === 'white' ? '1 – 0' : '0 – 1'
    const [white, black] = tm.color === 'white' ? [me!.id, tm.opponentId] : [tm.opponentId, me!.id]
    return (
      <>
        <Band {...momentBand('win', once)}>
          {once.play && <Rays className="fill-gold-400 opacity-25" x={82} y={30} />}
          <div className="relative flex items-start justify-between gap-4">
            <h1 className="font-display text-[clamp(52px,16vw,62px)] leading-[.92] font-extrabold tracking-[-2.5px]">
              Bien
              <br />
              joué
            </h1>
            <Moon size={64} className="mt-2 shrink-0 fill-gold-400 text-gold-400" aria-hidden />
          </div>
          <div className="relative">
          <Sub>Tu as battu {nameOf(tm.opponentId)}</Sub>
          {duel ? (
            <p className="mt-3 text-[17px] font-semibold">
              {tm.color === 'black' ? 'Tu gardes ton masque.' : 'Son masque est à toi dès qu’il confirme.'}
            </p>
          ) : (
            <p className="mt-3 text-[17px]">
              <span className={cx('inline-block font-display text-[30px] font-extrabold text-gold-400', once.play && 'animate-pop')}>+3</span> points{waiting ? ', dès qu’il confirme' : ''}
            </p>
          )}
          </div>
        </Band>
        <div className="flex min-h-[56px] items-center justify-between gap-3 border-b border-line text-[16px]">
          <span className="min-w-0 truncate font-semibold">
            {nameOf(white)} {score} {nameOf(black)}
          </span>
          {shareable && (
            <Link to={`/partager/resultat/${tm.match.id}`} className="inline-flex min-h-11 shrink-0 items-center font-semibold underline underline-offset-4">
              Partager
            </Link>
          )}
        </div>
        <LiveNow title="La soirée continue" />
        <NextMatchLine />
      </>
    )
  }
  return (
    <>
      <Band {...momentBand(outcome ?? 'draw', once)}>
        <Kicker>C'est enregistré</Kicker>
        <h1 className="mt-1 font-display text-[clamp(56px,19vw,76px)] leading-[.95] font-extrabold tracking-[-3px]">
          {next ? `À ${nextWeekday(next.round.play_date)}` : 'À bientôt'}
        </h1>
        <p className="mt-2 text-[17px] font-semibold">{outcome ? 'Ta revanche, c’est le prochain match.' : 'Ce match a été réglé par l’organisateur.'}</p>
      </Band>
      {waiting && (
        <p className="mt-4 text-[15px] text-muted">
          {duel ? 'Le résultat compte' : 'Les points arrivent'} quand {nameOf(tm.opponentId)} a confirmé.
        </p>
      )}
      <NextMatchRows withRank />
      {all.length > 0 && (
        <Link to="/ce-soir/matchs" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
          {all.length === 1 ? 'Voir le match du soir' : `Voir les ${all.length} matchs du soir`}
        </Link>
      )}
      <LinkPair>
        <TextLink to="/classement">Voir le classement</TextLink>
      </LinkPair>
    </>
  )
}

export function Disputed({ tm }: { tm: TonightMatch }) {
  const { nameOf } = useChampionship()
  return (
    <>
      <Band>
        <Kicker>Résultat contesté</Kicker>
        <Title>L'organisateur décide</Title>
        <Sub>Il regarde ta partie contre {nameOf(tm.opponentId)} et tranche. Personne ne reçoit de points avant sa décision, et vous serez prévenus tous les deux.</Sub>
      </Band>
      <NextMatchRows />
      <EveningCount />
    </>
  )
}
