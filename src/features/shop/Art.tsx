/** Les dessins des articles (maquettes Boutique et Article). Couleurs : variables de index.css. */
import type { ReactNode } from 'react'
import type { PosterVariant } from './items'

const GOLD = 'var(--color-gold-400)'
const DEEP = 'var(--color-night-600)'
const INK = 'var(--color-ink)'

/** Douze rayons dorés autour d'un disque (cadre de photo). */
export function SunArt({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M50 2L55 13H45Z" fill={GOLD} transform={`rotate(${i * 30} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="30" fill={DEEP} />
    </svg>
  )
}

/** Le cadre autour d'une photo : les rayons dépassent tout autour, sans pousser la mise en page. */
export function SunFrame({ size, children }: { size: number; children: ReactNode }) {
  const outer = Math.round(size * 1.45)
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: outer, height: outer, margin: -(outer - size) / 2 }}>
      <svg viewBox="0 0 100 100" width={outer} height={outer} aria-hidden="true" className="absolute inset-0">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M50 1L54.5 11H45.5Z" fill={GOLD} transform={`rotate(${i * 30} 50 50)`} />
        ))}
      </svg>
      <span className="relative rounded-full ring-2 ring-gold-400">{children}</span>
    </span>
  )
}

/** Rayons bleus et « Échec et mat » (entrée de victoire). */
export function VictoryArt({ big = false }: { big?: boolean }) {
  return (
    <div className="relative grid h-full w-full place-items-center overflow-hidden">
      <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M100 60L70 -200H130Z" fill={DEEP} transform={`rotate(${i * 30} 100 60)`} />
        ))}
      </svg>
      <p className={`relative text-center font-display leading-[.95] font-extrabold tracking-[-1px] ${big ? 'text-[44px]' : 'text-[20px]'}`}>
        Échec
        <br />
        et mat
      </p>
    </div>
  )
}

/** Deux cartes, 12 puis 13 (joker de report). */
export function JokerArt({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 150 100" width={size} height={(size * 100) / 150} aria-hidden="true">
      <rect x="6" y="12" width="44" height="76" rx="8" fill="none" stroke="var(--color-night-400)" strokeWidth="4" />
      <text x="28" y="60" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--color-night-400)">12</text>
      <path d="M60 50H86M76 40L86 50 76 60" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
      <rect x="96" y="6" width="50" height="88" rx="8" fill={INK} />
      <text x="121" y="60" textAnchor="middle" fontSize="28" fontWeight="800" fill="var(--color-night-950)">13</text>
    </svg>
  )
}

/** « Révise tes ouvertures » en gros, entre guillemets (phrase de défi). */
export function PhraseArt({ text, big = false }: { text: string; big?: boolean }) {
  return <p className={`text-center font-display leading-[1.05] font-extrabold ${big ? 'text-[32px]' : 'text-[16px]'}`}>« {text} »</p>
}

/** La décoration d'une moitié d'affiche. */
function PosterDecor({ variant }: { variant: PosterVariant }) {
  if (variant === 'soleil')
    return (
      <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M20 -14L23 -6H17Z" fill={GOLD} transform={`rotate(${i * 30} 20 4)`} />
        ))}
      </svg>
    )
  if (variant === 'etoiles')
    return (
      <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {[[12, 10, 3], [30, 22, 2], [48, 8, 2.5], [70, 18, 3], [88, 6, 2], [20, 40, 2], [80, 44, 2.5]].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={GOLD} />
        ))}
      </svg>
    )
  return (
    <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M14 2L4 26H12L8 44L24 16H15L20 2Z" fill={GOLD} />
      <path d="M32 10L27 22H31L29 32L37 18H33L35 10Z" fill="var(--color-night-400)" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${44 + i * 8} 0L${36 + i * 8} 60`} stroke="var(--color-night-600)" strokeWidth="1.2" />
      ))}
    </svg>
  )
}

/** Une affiche de match en petit : ma moitié décorée en haut, l'adversaire en bas. */
export function PosterArt({ variant, me, opponent, width }: { variant: PosterVariant; me: string; opponent: string; width: number }) {
  return (
    <div className="relative overflow-hidden rounded-[10px] border border-night-400 bg-night-800" style={{ width, height: width * 1.45 }}>
      <div className="relative h-1/2 border-b-2 border-gold-400">
        <PosterDecor variant={variant} />
        <p className="absolute bottom-2 left-3 max-w-[85%] truncate font-display font-extrabold" style={{ fontSize: width / 9 }}>{me}</p>
      </div>
      <p className="absolute bottom-[14%] left-3 max-w-[85%] truncate font-display font-extrabold" style={{ fontSize: width / 9 }}>{opponent}</p>
      <p className="absolute bottom-2 left-3 font-semibold" style={{ fontSize: width / 18 }}>Chess IR</p>
    </div>
  )
}
