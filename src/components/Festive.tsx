import { useMemo } from 'react'
import { festiveDay } from '../lib/season'

/** Neige légère, derrière le contenu, sans capter les touches. Coupée si « réduire les animations ». */
export function Snowfall({ count = 28 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 9301 + n * 49297) + 1) / 2) // pseudo-aléatoire stable
        return {
          left: `${(r(1) * 100).toFixed(1)}%`,
          size: 2 + r(2) * 4,
          duration: 9 + r(3) * 10,
          delay: -r(4) * 18,
          drift: (r(5) - 0.5) * 60,
          opacity: 0.35 + r(6) * 0.45,
        }
      }),
    [count],
  )
  return (
    <div aria-hidden className="snowfall pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: f.left,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              '--drift': `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

const BULBS = ['bg-xmas-red', 'bg-gold-300', 'bg-xmas-green', 'bg-gold-300']

/** Guirlande lumineuse discrète sous un en-tête. */
export function Garland({ bulbs = 18 }: { bulbs?: number }) {
  return (
    <div aria-hidden className="garland relative -mt-1 mb-3 h-4">
      <svg className="absolute inset-x-0 top-0 h-3 w-full" viewBox="0 0 100 6" preserveAspectRatio="none">
        <path d="M0 1 Q 6.25 5 12.5 1 T 25 1 T 37.5 1 T 50 1 T 62.5 1 T 75 1 T 87.5 1 T 100 1" fill="none" stroke="rgba(52,120,80,0.7)" strokeWidth="0.6" />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-between px-[2%]">
        {Array.from({ length: bulbs }, (_, i) => (
          <span
            key={i}
            className={`garland-bulb ${BULBS[i % BULBS.length]}`}
            style={{ marginTop: i % 2 ? 7 : 3, animationDelay: `${(i % 4) * 0.45}s` }}
          />
        ))}
      </div>
    </div>
  )
}

/** Bonnet de Noël posé sur le logo. */
export function SantaHat({ size }: { size: number }) {
  const w = size * 0.78
  return (
    <svg aria-hidden width={w} height={w} viewBox="0 0 64 64" className="pointer-events-none absolute" style={{ top: -w * 0.48, right: -w * 0.32, transform: 'rotate(18deg)' }}>
      <path d="M10 46 C 16 22, 34 8, 52 14 C 46 20, 44 30, 46 44 Z" fill="#d93a3f" />
      <path d="M52 14 C 46 20, 44 30, 46 44 L 40 44 C 39 32, 42 22, 52 14 Z" fill="#a8282d" />
      <rect x="6" y="42" width="44" height="11" rx="5.5" fill="#f4f1ea" />
      <circle cx="53" cy="13" r="6" fill="#f4f1ea" />
    </svg>
  )
}

/** Carte du 25 et du 31 décembre. */
export function FestiveBanner() {
  const day = festiveDay()
  if (!day) return null
  const [emoji, title, text] =
    day === 'christmas'
      ? ['🎄', 'Joyeux Noël !', 'Jour des finales : le Roi de Chess IR et le Champion des Challengers sont sacrés aujourd’hui.']
      : ['🎆', 'Dernier jour de 2026 !', 'Le Choc des Couronnes se joue ce soir. Bonne fin d’année à tous !']
  return (
    <div className="card relative overflow-hidden border-xmas-red/40 px-4 py-3.5 animate-rise">
      <div className="absolute inset-0 bg-linear-to-r from-xmas-red/20 via-transparent to-xmas-green/20" />
      <p className="relative font-display text-[20px] font-bold">
        {emoji} {title}
      </p>
      <p className="relative text-[13px] text-muted">{text}</p>
    </div>
  )
}
