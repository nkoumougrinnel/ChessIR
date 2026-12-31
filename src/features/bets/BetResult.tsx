/** « Bien vu » ou « Raté » : la mise réglée après le duel (maquettes MiseGagnee, MisePerdue). */
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { BigButton } from '../participation/ui'
import { ShadowMask } from '../shadows/ShadowMask'
import { Band, Sub } from '../tonight/parts'
import { jetons, oddsText, winnerSide, type BetOutcome, type DuelBetInfo } from './rules'

const WORD: Record<BetOutcome, string> = { won: 'Bien vu', lost: 'Raté', refunded: 'Mise rendue' }

export function BetResult({ info, outcome, nameOf, onNext }: { info: DuelBetInfo; outcome: BetOutcome; nameOf: (id: string) => string; onNext: () => void }) {
  const bet = info.bet!
  const winner = winnerSide(info.result)
  const won = winner ? info[winner] : null
  const picked = nameOf(info[bet.pick].profile_id)
  const sub = won
    ? outcome === 'won'
      ? `${nameOf(won.profile_id)} a gagné son duel`
      : `${nameOf(won.profile_id)} a gagné ce duel`
    : info.status === 'unplayed'
      ? 'Le duel n’a pas été joué'
      : 'Le duel s’est fini sur une nulle'
  const rows = [
    ['Ta mise', `${bet.stake} sur ${picked}`],
    ['Cote', oddsText(bet.odds)],
    ['Tu reçois', outcome === 'lost' ? 'Rien cette fois' : jetons(bet.payout ?? 0)],
    ['Ton solde', jetons(info.balance)],
  ]
  return (
    <div className="pb-6">
      <Band tone={outcome === 'won' ? 'gold' : 'night'}>
        <Link to="/" aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
        {won?.place != null && <ShadowMask place={won.place} size={80} onGold={outcome === 'won'} className="mt-3" />}
        <h1 className="mt-3 font-display text-[clamp(56px,18vw,72px)] leading-[.95] font-extrabold tracking-[-3px]">{WORD[outcome]}</h1>
        <Sub strong>{sub}</Sub>
        <div className="h-16" />
      </Band>
      <dl className="mt-5 divide-y divide-line border-y border-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-h-[52px] items-center justify-between gap-3 text-[17px]">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <BigButton onClick={onNext}>Voir les prochains duels</BigButton>
      <div className="mt-2 flex justify-center">
        <Link to="/jetons" className="inline-flex min-h-11 items-center text-[17px] underline underline-offset-4">Voir mes jetons</Link>
      </div>
    </div>
  )
}
