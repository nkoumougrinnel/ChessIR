import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  Crown,
  Flame,
  Footprints,
  Medal,
  Star,
  Swords,
  TrendingUp,
  Zap,
  Award,
  CalendarHeart,
  Castle,
  Gem,
  Landmark,
  Mountain,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TreePine,
  Flag,
  Shield,
  Sword,
  Ticket,
  Moon,
  Handshake,
  type LucideIcon,
} from 'lucide-react'
import { fetchPlayerAchievements } from '../lib/api'
import type { PlayerAchievement } from '../lib/types'
import { useChampionship } from '../state/championship'

const ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  zap: Zap,
  'trending-up': TrendingUp,
  flame: Flame,
  footprints: Footprints,
  star: Star,
  'calendar-check': CalendarCheck,
  medal: Medal,
  swords: Swords,
  flag: Flag,
  ticket: Ticket,
  sword: Sword,
  shield: Shield,
  mountain: Mountain,
  'shield-check': ShieldCheck,
  landmark: Landmark,
  target: Target,
  sparkles: Sparkles,
  'tree-pine': TreePine,
  castle: Castle,
  'rotate-ccw': RotateCcw,
  'calendar-heart': CalendarHeart,
  gem: Gem,
  moon: Moon,
  handshake: Handshake,
}

export const achievementIcon = (icon: string) => ICONS[icon] ?? Award


export function usePlayerAchievements(filter: { participantId?: string; tournamentId?: string }, refreshKey = 0) {
  const { weeks } = useChampionship()
  const [items, setItems] = useState<PlayerAchievement[] | null>(null)
  const key = `${filter.participantId ?? ''}|${filter.tournamentId ?? ''}`
  useEffect(() => {
    if (!filter.participantId && !filter.tournamentId) {
      setItems([])
      return
    }
    let alive = true
    fetchPlayerAchievements(filter)
      .then((r) => alive && setItems(r))
      .catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [key, weeks, refreshKey])
  return items
}
