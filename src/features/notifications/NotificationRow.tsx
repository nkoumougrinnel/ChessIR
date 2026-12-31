/** Une notification : pastille, titre, texte, heure, et « Rejoindre » si un défi attend. */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Award, Bell, CalendarDays, Check, Clock, Gavel, Sparkles, Swords, TrendingUp, Wallet } from 'lucide-react'
import { cx } from '../../components/ui'
import type { Notification } from '../../lib/types'
import { ShadowMask } from '../shadows/ShadowMask'
import { linkOf, rewrite, timeLabel, type ChallengeNow } from './rules'

const ICON: Record<string, typeof Bell> = {
  draw_published: CalendarDays,
  result_to_confirm: Clock,
  result_confirmed: Check,
  result_disputed: AlertTriangle,
  standings_updated: TrendingUp,
  achievement: Award,
  result_corrected: Gavel,
  decision: Gavel,
  game_detected: Sparkles,
  challenge: Swords,
  fee: Wallet,
}
const DOT = 44
const MASK = 30

export function NotificationRow({ n, now, challenge, maskPlace }: { n: Notification; now: number; challenge?: ChallengeNow; maskPlace?: number | null }) {
  const unread = !n.read_at
  const waiting = challenge?.pending === true
  const text = rewrite(n, challenge)
  const Icon = ICON[n.type] ?? Bell
  let mark: ReactNode
  if (n.type === 'live') mark = <span className="size-4 rounded-full bg-gold-400" />
  else if (n.type === 'challenge' && maskPlace != null) mark = <ShadowMask place={maskPlace} size={MASK} />
  else mark = <Icon size={22} />

  const row = (
    <div className="flex items-start gap-4 py-4">
      <span
        className={cx('grid shrink-0 place-items-center rounded-full', waiting ? 'bg-gold-400 text-night-950' : 'bg-night-800 text-ink', n.type === 'challenge' && !waiting && 'opacity-60')}
        style={{ width: DOT, height: DOT }}
      >
        {mark}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 font-display text-[17px] leading-snug font-bold">{text.title}</span>
          <span className={cx('shrink-0 text-[15px]', unread ? 'text-gold-400' : 'text-muted')}>{timeLabel(n.created_at, unread, now)}</span>
        </p>
        {text.body && <p className="mt-0.5 text-[15px] leading-snug text-muted">{text.body}</p>}
        {waiting && (
          <Link to="/" className="btn-gold mt-3 h-12 w-full rounded-[12px] font-display text-[17px]">
            Rejoindre
          </Link>
        )}
      </div>
    </div>
  )
  // Un défi en attente a son bouton : la ligne elle-même ne mène nulle part.
  if (!n.link || waiting) return row
  return (
    <Link to={linkOf(n.type, n.link)} className="block hover:bg-white/[0.02]">
      {row}
    </Link>
  )
}
