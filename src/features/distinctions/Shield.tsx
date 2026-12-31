/** L'écusson d'une distinction de janvier : doré si gagnée, au trait sinon (maquette Distinctions). */
import { achievementIcon } from '../../components/achievements'
import type { Achievement } from '../../lib/types'

export function Shield({ achievement, unlocked, size = 62 }: { achievement: Achievement; unlocked: boolean; size?: number }) {
  const Icon = achievementIcon(achievement.icon)
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size * 1.12 }} title={achievement.description}>
      <svg viewBox="0 0 100 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path
          d="M50 4L94 18V54C94 80 74 98 50 108C26 98 6 80 6 54V18Z"
          fill={unlocked ? 'var(--color-gold-400)' : 'none'}
          stroke={unlocked ? 'var(--color-gold-400)' : 'var(--color-night-400)'}
          strokeWidth="4"
        />
      </svg>
      <Icon size={size * 0.42} className={unlocked ? 'relative text-night-950' : 'relative text-night-400'} strokeWidth={2.4} />
    </span>
  )
}

/** Décembre en hexagone doré, « Toujours valables » en rond doré (maquette Distinctions). */
export function Medal({ achievement, shape, size = 62 }: { achievement: Achievement; shape: 'hex' | 'round'; size?: number }) {
  const Icon = achievementIcon(achievement.icon)
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size * 1.12 }} title={achievement.description}>
      <svg viewBox="0 0 100 112" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {shape === 'hex' ? (
          <>
            <path d="M50 4L94 30V82L50 108L6 82V30Z" fill="var(--color-gold-400)" />
            <path d="M50 4L94 30V82L50 108Z" fill="var(--color-gold-600)" />
          </>
        ) : (
          <>
            <circle cx="50" cy="56" r="46" fill="var(--color-gold-400)" />
            <path d="M50 10A46 46 0 0 1 50 102Z" fill="var(--color-gold-600)" />
          </>
        )}
      </svg>
      <Icon size={size * 0.42} className="relative text-night-950" strokeWidth={2.4} />
    </span>
  )
}
