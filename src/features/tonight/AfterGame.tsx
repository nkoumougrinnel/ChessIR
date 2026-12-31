/** Après la partie : résultat à confirmer, en attente, contesté, fini. */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, Spinner } from '../../components/ui'
import { OUTCOME_POINTS, outcomeFor, type Outcome } from '../../lib/format'
import { kFor, ratingStakes, signed } from '../../lib/rating'
import type { ChesscomGame, MatchResult } from '../../lib/types'
import { BigButton, InfoRows, TextLink } from '../participation/ui'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { TIMEZONE } from './clock'
import { NextMatchRows, nextWeekday } from './Rest'
import { OutlineLink, Sub, Title } from './parts'
import { EveningCount, LiveNow } from './EveningList'
import { useTonight, type TonightMatch } from './useTonight'

const WORD: Record<Outcome, string> = { win: 'Victoire', draw: 'Nulle', loss: 'Défaite' }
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

  return (
    <div className="pt-4">
      <p className="text-[15px] font-semibold text-muted">Partie terminée</p>
      <Title>{WORD[outcome]}</Title>
      <Sub>contre {nameOf(tm.opponentId)}{place != null ? `, ${maskFor(place).name}` : ''}</Sub>
      <InfoRows rows={[['Points', pts(outcome)], ...(stake !== null && mine != null ? [['Ta note', `${mine + stake} (${signed(stake)})`] as [string, string]] : [])]} />
      <p className="mt-5 text-[16px] leading-snug">
        {game
          ? `L’app a retrouvé votre partie de ${time(game.end_time)} sur Chess.com. C’est bien celle-là ?`
          : `${nameOf(tm.opponentId)} a déclaré ce résultat. C’est juste ?`}
      </p>
      <ErrorBox>{error}</ErrorBox>
      <BigButton onClick={() => void answer(true)} disabled={busy}>{busy ? <Spinner className="text-night-950" /> : 'Oui, confirmer'}</BigButton>
      <OutlineLink to={game ? `/matchs/${tm.match.id}/declarer` : `/matchs/${tm.match.id}/contester`}>Non, contester</OutlineLink>
      {game && <div className="mt-2 text-center"><TextLink href={game.game_url}>Voir la partie</TextLink></div>}
      <LiveNow />
    </div>
  )
}

/** Fini (ou déclaré par moi, en attente) : « Bien joué » après une victoire, « C’est enregistré » sinon. */
export function Done({ tm, waiting }: { tm: TonightMatch; waiting: boolean }) {
  const { nameOf, me } = useChampionship()
  const { next } = useTonight()
  const result = tm.match.result ?? tm.match.declared_result
  const outcome = result ? outcomeFor(result, tm.color) : null
  if (outcome === 'win') {
    return (
      <div className="pt-4">
        <Title>Bien joué</Title>
        <Sub>Tu as battu {nameOf(tm.opponentId)}</Sub>
        <InfoRows
          rows={[
            ['Points', waiting ? '+3, dès qu’il confirme' : '+3'],
            ['Score', `${nameOf(me!.id)} ${tm.color === 'white' ? '1 – 0' : '0 – 1'} ${nameOf(tm.opponentId)}`],
          ]}
        />
        <NextMatchRows />
        <LiveNow />
      </div>
    )
  }
  return (
    <div className="pt-4">
      <p className="text-[15px] font-semibold text-muted">C'est enregistré</p>
      <Title>{next ? `À ${nextWeekday(next.round.play_date)}` : 'À bientôt'}</Title>
      <Sub>{outcome ? 'Ta revanche, c’est le prochain match.' : 'Ce match a été réglé par l’organisateur.'}</Sub>
      {waiting && <p className="mt-2 text-[15px] text-muted">Les points arrivent quand {nameOf(tm.opponentId)} a confirmé.</p>}
      <NextMatchRows withRank />
      <EveningCount />
    </div>
  )
}

export function Disputed({ tm }: { tm: TonightMatch }) {
  const { nameOf } = useChampionship()
  return (
    <div className="pt-4">
      <p className="text-[15px] font-semibold text-muted">Résultat contesté</p>
      <Title>L'organisateur décide</Title>
      <Sub>Il regarde ta partie contre {nameOf(tm.opponentId)} et tranche. Personne ne reçoit de points avant sa décision, et vous serez prévenus tous les deux.</Sub>
      <NextMatchRows />
      <EveningCount />
    </div>
  )
}
