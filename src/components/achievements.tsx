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
import type { Achievement, PlayerAchievement } from '../lib/types'
import { useChampionship } from '../state/championship'
import { cx } from './ui'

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

/** Badge hexagonal doré (débloqué) ou grisé (verrouillé). */
export function AchievementBadge({
  achievement,
  unlocked,
  count = 1,
  size = 64,
  selected = false,
  onSelect,
}: {
  achievement: Achievement
  unlocked: boolean
  count?: number
  size?: number
  selected?: boolean
  onSelect?: () => void
}) {
  const Icon = achievementIcon(achievement.icon)
  const festive = !!achievement.edition
  const Tag = onSelect ? 'button' : 'div'
  return (
    <Tag
      className={cx('flex flex-col items-center rounded-xl p-1 text-center transition', selected && 'bg-white/[0.06]')}
      title={achievement.description}
      {...(onSelect ? { onClick: onSelect, type: 'button' as const, 'aria-pressed': selected } : {})}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
          <defs>
            <linearGradient id="hex-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe6a8" />
              <stop offset="1" stopColor="#c47d14" />
            </linearGradient>
            <linearGradient id="hex-xmas" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e5484d" />
              <stop offset="0.5" stopColor="#ffd577" />
              <stop offset="1" stopColor="#2fa56b" />
            </linearGradient>
          </defs>
          <polygon
            points="50,3 93,27 93,73 50,97 7,73 7,27"
            fill={unlocked ? (festive ? '#1d1428' : '#1a1530') : '#10122b'}
            stroke={unlocked ? (festive ? 'url(#hex-xmas)' : 'url(#hex-gold)') : festive ? 'rgba(229,72,77,0.28)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="5"
            strokeDasharray={!unlocked && festive ? '6 5' : undefined}
          />
        </svg>
        <Icon
          className={cx('absolute inset-0 m-auto', unlocked ? (festive ? 'text-gold-200' : 'text-gold-300') : 'text-faint')}
          size={size * 0.42}
          strokeWidth={2}
        />
        {count > 1 && (
          <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-gold-400 text-[11px] font-bold text-night-950">
            ×{count}
          </span>
        )}
      </div>
      <span
        lang="fr"
        className={cx('mt-1.5 max-w-full text-[11.5px] leading-tight font-medium hyphens-auto [overflow-wrap:anywhere]', unlocked ? 'text-ink' : 'text-faint')}
      >
        {achievement.name}
      </span>
    </Tag>
  )
}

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
