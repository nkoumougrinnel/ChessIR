/** « Qui va gagner ? » : choisir un camp et sa mise (maquette FicheDuel). */
import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ErrorBox, cx } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { BigButton } from '../participation/ui'
import { placeBet } from './api'
import { jetons, oddsText, payoutFor, type DuelBetInfo, type Side } from './rules'

/** Mise proposée au départ, si le solde le permet. */
const DEFAULT_STAKE = 5

export function BetForm({ info, nameOf, onDone }: { info: DuelBetInfo; nameOf: (id: string) => string; onDone: () => void }) {
  const max = info.balance + (info.bet?.stake ?? 0)
  const [pick, setPick] = useState<Side>(info.bet?.pick ?? 'white')
  const [stake, setStake] = useState(info.bet?.stake ?? Math.min(DEFAULT_STAKE, max))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const odds = pick === 'white' ? info.white_odds : info.black_odds
  const name = nameOf(info[pick].profile_id)

  async function go() {
    setBusy(true)
    setError(null)
    try {
      await placeBet(info.match_id, pick, stake)
      onDone()
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  const step = 'grid size-12 place-items-center rounded-[12px] border-2 border-night-400 disabled:opacity-40'
  return (
    <>
      <h2 className="mt-6 font-display text-[26px] font-extrabold tracking-[-0.5px]">Qui va gagner ?</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(['white', 'black'] as const).map((side) => (
          <button
            key={side}
            onClick={() => setPick(side)}
            aria-pressed={pick === side}
            className={cx('flex min-h-[70px] flex-col items-center justify-center rounded-[14px] px-2', pick === side ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400')}
          >
            <span className="max-w-full truncate text-[16px] font-semibold">{nameOf(info[side].profile_id)}</span>
            <span className="text-[15px] font-medium">{oddsText(side === 'white' ? info.white_odds : info.black_odds)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="flex-1">
          <p className="text-[17px] font-semibold">Ta mise</p>
          <p className="text-[15px] text-muted">sur {jetons(max)}</p>
        </div>
        <button className={step} aria-label="Moins" disabled={stake <= 1} onClick={() => setStake(stake - 1)}><Minus size={20} /></button>
        <span className="w-12 text-center font-display text-[28px] font-bold">{stake}</span>
        <button className={step} aria-label="Plus" disabled={stake >= max} onClick={() => setStake(stake + 1)}><Plus size={20} /></button>
      </div>
      <p className="mt-4 text-[16px] leading-snug text-muted">
        <span className="font-semibold text-ink">Si {name} gagne, tu reçois {jetons(payoutFor(stake, odds))}.</span> En cas de nulle, tu récupères ta mise.
      </p>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      <BigButton onClick={() => void go()} disabled={busy || stake < 1}>{busy ? 'Un instant…' : `Miser ${jetons(stake)}`}</BigButton>
    </>
  )
}
