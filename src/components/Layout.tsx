import { useEffect, useMemo, useRef } from 'react'
import { Outlet, Link, useLocation, useNavigationType } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { useAuth } from '../state/auth'
import { challengeState, IncomingChallengeBanner, useNow } from './challenge'
import { play } from '../lib/sound'
import logo from '../assets/logo.png'
import { TabBar } from '../features/tonight/TabBar'
import { OfflineScreen } from '../features/offline/OfflineScreen'
import { useOnline } from '../features/offline/useOnline'
import { pageMotion } from './pageMotion'


export function Logo({ size = 28 }: { size?: number }) {
  return <img src={logo} alt="" width={size} height={size} className="rounded-[22%]" />
}

export function Brand() {
  return (
    <span className="font-display text-[24px] font-bold tracking-wide">
      Chess <span className="text-gold-gradient">IR</span>
    </span>
  )
}

/** La cloche ; `onGold` sur un bandeau doré (icône et pastille en sombre). */
export function BellButton({ onGold = false }: { onGold?: boolean }) {
  const { unread } = useChampionship()
  return (
    <Link
      to="/notifications"
      className={`relative grid size-11 place-items-center rounded-full hover:bg-white/5 ${onGold ? 'text-night-950' : 'text-ink'}`}
      aria-label={unread ? `Notifications (${unread} non lues)` : 'Notifications'}
    >
      <Bell size={22} />
      {unread > 0 && (
        <span
          className={`absolute top-1 right-1 grid min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold ${onGold ? 'bg-night-950 text-ink' : 'bg-gold-400 text-night-950'}`}
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  )
}

/** Nombre de matchs où le joueur doit agir : confirmer un résultat ou accepter une partie détectée. */
function useActionsNeeded() {
  const { profile } = useAuth()
  const { me, matches, chesscomGames } = useChampionship()
  if (!me || !profile) return 0
  return matches.filter((m) => {
    if (m.white_id !== me.id && m.black_id !== me.id) return false
    if (m.status === 'pending') return m.declared_by !== profile.id
    if (m.status === 'scheduled') return chesscomGames.some((g) => g.match_id === m.id && g.confidence === 'certain')
    return false
  }).length
}

/** Activité de l'Arène : matchs en direct + défis reçus par le joueur connecté. */
/**
 * Son + vibration quand, app ouverte, un défi m'arrive ou qu'un match passe en direct.
 * Les défis déjà présents à l'ouverture ne sonnent pas (la notification push s'en est chargée).
 */
function useArenaAlerts() {
  const { challenges, matches, me, loading } = useChampionship()
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (loading) return
    const now = Date.now()
    const keyOf = (c: (typeof challenges)[number]) => `${c.id}:${c.accepted_at ? 'live' : 'pending'}`
    const active = challenges.filter((c) => challengeState(c, now))
    if (!seen.current) {
      seen.current = new Set(active.map(keyOf))
      return
    }
    let sound: 'challenge' | 'live' | null = null
    for (const c of active) {
      const key = keyOf(c)
      if (seen.current.has(key)) continue
      seen.current.add(key)
      const m = matches.find((x) => x.id === c.match_id)
      if (!m || !me) continue
      const mine = m.white_id === me.id || m.black_id === me.id
      if (!c.accepted_at && mine && c.challenger_id !== me.id) sound = 'challenge'
      else if (c.accepted_at && !mine && sound === null) sound = 'live'
    }
    if (sound) void play(sound)
  }, [challenges, matches, me, loading])
}

function useArenaActivity() {
  const { challenges, matches, me } = useChampionship()
  const now = useNow(5000)
  let live = 0
  let incoming = 0
  for (const c of challenges) {
    const state = challengeState(c, now)
    const m = matches.find((x) => x.id === c.match_id)
    if (!state || !m) continue
    if (state === 'live') live++
    else if (me && c.challenger_id !== me.id && (m.white_id === me.id || m.black_id === me.id)) incoming++
  }
  return { live, incoming }
}

export default function Layout() {
  const { profile } = useAuth()
  const actions = useActionsNeeded()
  const arena = useArenaActivity()
  useArenaAlerts()
  const location = useLocation()
  const navigation = useNavigationType()
  // L'écran d'avant, pour choisir le mouvement du nouvel écran.
  const previous = useRef<string | null>(null)
  // Une fois par écran : un nouveau rendu ne relance pas le mouvement.
  const motion = useMemo(() => pageMotion(previous.current, location.pathname, navigation === 'POP'), [location.pathname])
  useEffect(() => {
    previous.current = location.pathname
  }, [location.pathname])
  const { reload } = useChampionship()
  const online = useOnline()
  const wasOffline = useRef(false)

  // Le réseau revient : on recharge sans attendre que le joueur touche « Réessayer ».
  useEffect(() => {
    if (!online) wasOffline.current = true
    else if (wasOffline.current) {
      wasOffline.current = false
      void reload()
    }
  }, [online, reload])

  async function retry() {
    // Le navigateur rate parfois l'événement « online » : on lui redemande.
    if (navigator.onLine) window.dispatchEvent(new Event('online'))
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <IncomingChallengeBanner />
      <main key={location.pathname} className={`relative z-10 flex-1 px-4 pb-28 ${motion}`}>
        {online ? <Outlet /> : <OfflineScreen bell={<BellButton />} onRetry={retry} />}
      </main>
      <TabBar organizer={profile?.role === 'admin'} attention={actions + arena.incoming} />
    </div>
  )
}

