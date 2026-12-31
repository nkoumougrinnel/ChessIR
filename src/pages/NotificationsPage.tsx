import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Bell, CalendarPlus, CheckCircle2, Clock, AlertTriangle, Trophy, Gavel, Radio, Sparkles, Swords, Wallet } from 'lucide-react'
import { fetchNotifications, markNotificationsRead } from '../lib/api'
import type { Notification } from '../lib/types'
import { useChampionship } from '../state/championship'
import { EmptyState, PageHeader, PageLoader, cx } from '../components/ui'
import { relativeTime } from '../lib/format'

const ICON = {
  draw_published: CalendarPlus,
  result_to_confirm: Clock,
  result_confirmed: CheckCircle2,
  result_disputed: AlertTriangle,
  standings_updated: Trophy,
  achievement: Award,
  result_corrected: Gavel,
  game_detected: Sparkles,
  challenge: Swords,
  live: Radio,
  fee: Wallet,
} as Record<string, typeof Bell>

export default function NotificationsPage() {
  const { unread, reload } = useChampionship()
  const [items, setItems] = useState<Notification[] | null>(null)
  const [limit, setLimit] = useState(25)

  useEffect(() => {
    fetchNotifications()
      .then(setItems)
      .catch(() => setItems([]))
  }, [unread])

  // Marque tout comme lu après affichage.
  useEffect(() => {
    if (!items?.some((n) => !n.read_at)) return
    const t = setTimeout(() => {
      void markNotificationsRead().then(reload)
    }, 1200)
    return () => clearTimeout(t)
  }, [items, reload])

  if (!items) return <PageLoader />

  return (
    <>
      <PageHeader title="Notifications" back />
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="Rien de neuf">
          Vous serez prévenu ici des tirages, des résultats à confirmer et de vos distinctions.
        </EmptyState>
      ) : (
        <ul className="card divide-y divide-white/[0.06] overflow-hidden">
          {items.slice(0, limit).map((n, i) => {
            const day = dayHeading(n.created_at)
            const showDay = i === 0 || dayHeading(items[i - 1].created_at) !== day
            const Icon = ICON[n.type] ?? Bell
            const body = (
              <div className={cx('flex items-start gap-3 px-3.5 py-2.5', !n.read_at && 'bg-gold-400/[0.07]')}>
                <Icon size={17} className={cx('mt-0.5 shrink-0', n.read_at ? 'text-muted' : 'text-gold-400')} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{n.title}</span>
                    <span className="shrink-0 text-[11px] text-faint">{relativeTime(n.created_at)}</span>
                  </p>
                  {n.body && <p className="truncate text-[12px] text-muted">{n.body}</p>}
                </div>
                {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-400" />}
              </div>
            )
            return (
              <li key={n.id}>
                {showDay && (
                  <p className="border-b border-white/[0.06] bg-white/[0.03] px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-faint uppercase">{day}</p>
                )}
                {n.link ? (
                  <Link to={n.link} className="block hover:bg-white/[0.03]">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            )
          })}
          {items.length > limit && (
            <li>
              <button className="w-full py-3 text-[14px] text-gold-300 hover:bg-white/[0.03]" onClick={() => setLimit((l) => l + 50)}>
                Afficher les plus anciennes ({items.length - limit})
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  )
}

/** « Aujourd'hui », « Hier » ou « lundi 30 novembre ». */
function dayHeading(iso: string): string {
  const d = new Date(iso)
  const key = (x: Date) => x.toDateString()
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (key(d) === key(now)) return "Aujourd'hui"
  if (key(d) === key(yesterday)) return 'Hier'
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
