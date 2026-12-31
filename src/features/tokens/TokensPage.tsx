/** « Mes jetons » : le solde, comment en gagner, l'historique (maquette Jetons). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ErrorBox, PageHeader, PageLoader, cx } from '../../components/ui'
import { EARN, groupByDay, signed, tokensWord } from './rules'
import { TokenIcon } from './TokenIcon'
import { useMyTokens } from './useMyTokens'

/** Jours montrés avant « Tout voir ». */
const DAYS_SHOWN = 4

export default function TokensPage() {
  const { moves, balance, error, reload } = useMyTokens()
  const [all, setAll] = useState(false)
  if (error) return <><PageHeader title="Mes jetons" back="/profil" /><ErrorBox>{error}</ErrorBox><button onClick={() => void reload()} className="mt-3 min-h-11 text-[17px] underline underline-offset-4">Réessayer</button></>
  if (moves === null || balance === null) return <PageLoader />
  const days = groupByDay(moves)
  const shown = all ? days : days.slice(0, DAYS_SHOWN)

  return (
    <div className="pb-6">
      <div className="-mx-4 -mt-4 bg-night-800 px-4 pt-4 pb-8">
        <div className="flex items-center gap-2">
          <Link to="/profil" aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
          <h1 className="font-display text-[32px] leading-none font-extrabold tracking-[-1px]">Mes jetons</h1>
        </div>
        <div className="mt-5 flex items-center gap-5">
          <TokenIcon size={80} />
          <span className="font-display text-[88px] leading-none font-extrabold tracking-[-3px]">{balance}</span>
          <span className="self-end pb-2 text-[20px] font-semibold">{tokensWord(balance)}</span>
        </div>
      </div>

      <h2 className="mt-7 border-b border-line pb-3 font-display text-[24px] font-bold">En gagner</h2>
      <ul className="divide-y divide-line border-b border-line">
        {EARN.map((e) => (
          <li key={e.label} className="flex min-h-[52px] items-center justify-between gap-3 text-[17px]">
            <span>{e.label}</span>
            <span className="font-display text-[20px] font-bold text-gold-400">{signed(e.amount)}</span>
          </li>
        ))}
        <li className="flex min-h-[52px] items-center justify-between gap-3 text-[17px]">
          <span>Miser sur un duel</span>
          <Link to="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Voir les duels</Link>
        </li>
      </ul>

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="font-display text-[24px] font-bold">Historique</h2>
        {days.length > DAYS_SHOWN && (
          <button onClick={() => setAll(!all)} className="min-h-11 text-[17px] underline underline-offset-4">{all ? 'Moins' : 'Tout voir'}</button>
        )}
      </div>
      {days.length === 0 ? (
        <p className="mt-3 text-[17px] leading-snug text-muted">Pas encore de jeton. Joue ton prochain match avant 22 h 45 pour gagner le premier.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {shown.map((d) => (
            <section key={d.key} className="rounded-[14px] bg-night-800 px-4 py-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-[17px] font-bold">{d.title}</h3>
                <span className={cx('font-display text-[20px] font-bold', d.total > 0 && 'text-gold-400')}>{signed(d.total)}</span>
              </div>
              <ul className="mt-1">
                {d.moves.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3 py-0.5 text-[16px] text-muted">
                    <span className="min-w-0 truncate">{m.label}</span>
                    <span className="shrink-0">{signed(m.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
