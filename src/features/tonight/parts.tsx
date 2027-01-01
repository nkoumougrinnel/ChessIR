/** Briques communes des écrans du soir. */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { BellButton } from '../../components/Layout'
import { cx } from '../../components/ui'
import * as api from '../../lib/api'
import { chessComChallenge } from '../../lib/format'
import type { Match } from '../../lib/types'
import { whatsappLink } from '../participation/phone'
import { ShadowMask } from '../shadows/ShadowMask'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { TIMEZONE } from './clock'
import { CoinCount } from '../shop/CoinCount'
import { useBalance } from '../tokens/useBalance'
import type { TonightMatch } from './useTonight'

const dayLabel = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' })
export const eveningDate = (now: number) => {
  const s = dayLabel.format(new Date(now))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export type BandTone = 'night' | 'gold'

export function TonightHeader({ now, band }: { now: number; band?: BandTone }) {
  const balance = useBalance()
  const { features } = useChampionship()
  return (
    <div className={cx('relative z-10 flex h-16 items-center justify-between', band && '-mx-4 px-5', band === 'night' && 'bg-night-800', band === 'gold' && 'bg-gold-400 text-night-950')}>
      <p className="text-[16px] font-semibold">{eveningDate(now)}</p>
      <div className="flex items-center gap-2">
        {features.tokens && <CoinCount balance={balance} plain={features.shop} />}
        <BellButton onGold={band === 'gold'} />
      </div>
    </div>
  )
}

export const COLOR_LABEL = { white: 'les Blancs', black: 'les Noirs' } as const

/** « Ombre du Poison, tu as les Blancs » · nom de l'adversaire · son masque. */
export function Opponent({ tm, big = true }: { tm: TonightMatch; big?: boolean }) {
  const { nameOf, profileOf } = useChampionship()
  const { rows } = useShadows()
  const place = rows.find((r) => r.profile_id === profileOf(tm.opponentId)?.id)?.place ?? null
  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] text-muted">
          {place !== null ? maskFor(place).name : 'Éveillé'}, tu as {COLOR_LABEL[tm.color]}
        </p>
        <p className={cx('truncate font-display font-extrabold text-ink', big ? 'text-[clamp(32px,11vw,44px)] leading-tight tracking-[-1.5px]' : 'text-[24px]')}>
          {nameOf(tm.opponentId)}
        </p>
      </div>
      {place !== null && <ShadowMask place={place} size={big ? 52 : 36} />}
    </div>
  )
}

/** Gros bouton qui ouvre Chess.com vers l'adversaire ; avec `challenge`, enregistre aussi le défi (ou y répond). */
export function ChessComButton({ match, opponentId, challenge, children }: { match: Match; opponentId: string; challenge: boolean; children: ReactNode }) {
  const { profileOf, reload } = useChampionship()
  const [error, setError] = useState<string | null>(null)
  const username = profileOf(opponentId)?.chesscom_username
  if (!username) return <p className="mt-6 text-center text-[15px] text-muted">Ton adversaire n'a pas encore de pseudo Chess.com.</p>
  return (
    <>
      <a
        href={chessComChallenge(username)}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          setError(null)
          if (!challenge) return
          // Le lien s'ouvre tout de suite ; le défi s'enregistre en parallèle.
          api
            .challengeMatch(match.id)
            .then(() => reload())
            .catch((e: Error) => setError(e.message))
        }}
        className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]"
      >
        {children}
      </a>
      {error && <p className="mt-2 text-center text-[13px] text-loss">{error}</p>}
    </>
  )
}

export function OutlineLink({ href, to, onClick, children }: { href?: string; to?: string; onClick?: () => void; children: ReactNode }) {
  const cls = 'mt-3 flex h-[52px] w-full items-center justify-center rounded-[14px] border-2 border-night-400 text-[17px] font-semibold hover:bg-white/[0.04]'
  if (to) return <Link to={to} className={cls}>{children}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{children}</a>
  return <button type="button" onClick={onClick} className={cls}>{children}</button>
}

/** Le message WhatsApp à l'organisateur quand on ne peut pas jouer, ou null sans numéro. */
export function useCantPlayHref(opponentName: string): string | null {
  const { organizerWhatsapp } = useChampionship()
  if (!organizerWhatsapp) return null
  const text = encodeURIComponent(`Bonjour, je ne peux pas jouer mon match de ce soir contre ${opponentName}.`)
  return `${whatsappLink(organizerWhatsapp)}?text=${text}`
}

/**
 * « Je ne peux pas jouer ce soir » : l'écran du joker pour un match du classement
 * général, WhatsApp vers l'organisateur pour un duel.
 */
export function CantPlayLink({ opponentName, matchId, duel }: { opponentName: string; matchId: string; duel: boolean }) {
  const href = useCantPlayHref(opponentName)
  const cls = 'mt-2 flex min-h-11 items-center justify-center text-[16px] text-muted hover:text-ink'
  if (!duel) return <Link to={`/reporter/${matchId}`} className={cls}>Je ne peux pas jouer ce soir</Link>
  if (!href) return null
  return <a href={href} target="_blank" rel="noreferrer" className={cls}>Je ne peux pas jouer ce soir</a>
}

/** Gros titre des écrans du soir. */
/** Le bandeau en tête d'écran, prolongé par l'en-tête de la page (maquettes du soir). */
export function Band({ tone = 'night', className, onClick, children }: { tone?: BandTone; className?: string; onClick?: () => void; children: ReactNode }) {
  return <div onClick={onClick} className={cx('-mx-4 px-5 pt-2 pb-7', tone === 'gold' ? 'bg-gold-400 text-night-950' : 'bg-night-800', className)}>{children}</div>
}

/** Petite ligne au-dessus du titre : « Partie terminée », « Défi terminé ». */
export function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[16px] font-semibold">{children}</p>
}

/** Deux liens soulignés côte à côte. */
export function LinkPair({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex justify-center gap-8">{children}</div>
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-[clamp(48px,16vw,64px)] leading-[.95] font-extrabold tracking-[-3px]">{children}</h1>
}

/** Sous-titre ; `strong` sur un bandeau doré, où le gris ne se lit pas. */
export function Sub({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <p className={cx('mt-3 text-[17px] leading-snug', strong ? 'font-semibold' : 'text-muted')}>{children}</p>
}
