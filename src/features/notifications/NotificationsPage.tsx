/** /notifications : écrans Notifications et NotifVide. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { fetchNotifications, markNotificationsRead } from '../../lib/api'
import type { Notification } from '../../lib/types'
import { usePush } from '../../lib/push'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { challengeState, useNow } from '../../components/challenge'
import { PageLoader, Spinner } from '../../components/ui'
import { useShadows } from '../shadows/useShadows'
import { BigButton } from '../participation/ui'
import { Knight } from '../../components/Knight'
import { NotificationRow } from './NotificationRow'
import { dayHeading, type ChallengeNow } from './rules'

const MINUTE = 60_000
/** Écart toléré entre la création d'un défi et sa notification. */
const SAME_EVENT_MS = 10_000
const PAGE = 25

function Header() {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-3 pt-2">
      <button onClick={() => navigate(-1)} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
        <ChevronLeft size={28} />
      </button>
      <h1 className="font-display text-[clamp(34px,10vw,44px)] font-extrabold tracking-[-1.5px]">Notifications</h1>
    </header>
  )
}

function Empty() {
  const push = usePush()
  return (
    <div className="mt-6">
      <Knight size={150} className="text-night-500" />
      <h2 className="mt-10 font-display text-[clamp(40px,12vw,52px)] leading-[1.02] font-extrabold tracking-[-2px]">Rien pour l’instant</h2>
      <p className="mt-4 text-[17px] leading-snug text-muted">Tes défis, tes résultats et les décisions de l’organisateur arrivent ici.</p>
      {push.status === 'off' && (
        <BigButton onClick={() => void push.enable()} disabled={push.busy}>
          {push.busy ? <Spinner className="text-night-950" /> : 'Activer les notifications'}
        </BigButton>
      )}
      {push.error && <p className="mt-2 text-[14px] text-loss">{push.error}</p>}
    </div>
  )
}

export default function NotificationsPage() {
  const { profile } = useAuth()
  const { unread, reload, challenges, participantById } = useChampionship()
  const { rows: shadows } = useShadows()
  const now = useNow(MINUTE / 2)
  const [items, setItems] = useState<Notification[] | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const hasUnread = useRef(false)

  useEffect(() => {
    fetchNotifications().then(setItems).catch(() => setItems([]))
  }, [unread])
  hasUnread.current = !!items?.some((n) => !n.read_at)

  // On les voit en doré pendant la visite ; elles sont lues en quittant la page.
  useEffect(
    () => () => {
      if (hasUnread.current) void markNotificationsRead().then(reload)
    },
    [reload],
  )

  const challengeOf = useMemo(() => {
    const profileOf = (participantId: string) => participantById.get(participantId)?.profile_id
    return (n: Notification): { state: ChallengeNow; place: number | null } | undefined => {
      if (n.type !== 'challenge') return undefined
      const c = challenges.find((x) => Math.abs(Date.parse(x.created_at) - Date.parse(n.created_at)) < SAME_EVENT_MS && profileOf(x.challenger_id) !== profile?.id)
      if (!c) return undefined
      const challenger = profileOf(c.challenger_id)
      const place = shadows.find((s) => s.profile_id === challenger)?.place ?? null
      const state: ChallengeNow =
        challengeState(c, now) === 'pending'
          ? { pending: true, minutesLeft: Math.ceil((Date.parse(c.expires_at) - now) / MINUTE) }
          : { pending: false, expired: c.end_reason === 'expired' || (!c.accepted_at && !c.ended_at) }
      return { state, place }
    }
  }, [challenges, participantById, profile?.id, shadows, now])

  if (!items) return <PageLoader />

  async function markAll() {
    await markNotificationsRead()
    setItems((list) => list?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? null)
    void reload()
  }

  const shown = items.slice(0, limit)
  return (
    <>
      <Header />
      {items.length === 0 ? (
        <Empty />
      ) : (
        <>
          {shown.map((n, i) => {
            const day = dayHeading(n.created_at, new Date(now))
            const first = i === 0 || dayHeading(shown[i - 1].created_at, new Date(now)) !== day
            const c = challengeOf(n)
            return (
              <div key={n.id}>
                {first && (
                  <div className="mt-7 flex items-end justify-between border-b border-line pb-3">
                    <h2 className="font-display text-[20px] font-bold">{day}</h2>
                    {i === 0 && hasUnread.current && (
                      <button onClick={() => void markAll()} className="min-h-11 text-[16px] underline underline-offset-4">
                        Tout marquer lu
                      </button>
                    )}
                  </div>
                )}
                <div className="border-b border-line">
                  <NotificationRow n={n} now={now} challenge={c?.state} maskPlace={c?.place} />
                </div>
              </div>
            )
          })}
          {items.length > limit && (
            <button className="mt-4 min-h-11 w-full text-[15px] text-muted underline underline-offset-4" onClick={() => setLimit((l) => l + PAGE * 2)}>
              Voir les plus anciennes ({items.length - limit})
            </button>
          )}
        </>
      )}
    </>
  )
}
