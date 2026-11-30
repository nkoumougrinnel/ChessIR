/**
 * DECEMBER CROWN — bande-annonce : charte de l'application Chess IR
 * (nuit violette, dégradé or, Barlow Semi Condensed + Inter, icônes de l'app, avatars à initiales).
 */
import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { loadFont as loadBarlow } from '@remotion/google-fonts/BarlowSemiCondensed'
import { loadFont as loadInter } from '@remotion/google-fonts/Inter'

export const DISPLAY = loadBarlow('normal', { weights: ['500', '600', '700', '800'] }).fontFamily
export const TEXT = loadInter('normal', { weights: ['400', '600', '700'] }).fontFamily

/** Couleurs de l'application (src/index.css). */
export const C = {
  night: '#05061a',
  night800: '#111436',
  ink: '#eef0ff',
  muted: '#9aa0c8',
  gold200: '#ffe6a8',
  gold300: '#ffd577',
  gold400: '#f5b83d',
  gold500: '#e09a24',
  violet: '#7c6cff',
  red: '#e5484d',
  green: '#2fa56b',
}
export const GOLD = `linear-gradient(180deg, ${C.gold200}, ${C.gold500})`
export const goldText: CSSProperties = { backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }

export function useIn(delay = 0, damping = 14, mass = 0.8) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: frame - delay, fps, config: { damping, mass } })
}
export function useLin(a: number, b: number, from = 0, to = 1) {
  return interpolate(useCurrentFrame(), [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
}

/** Fond de l'application (body) + halos de Noël. */
export function AppBackground() {
  const frame = useCurrentFrame()
  const d = Math.sin(frame / 80) * 5
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(120% 60% at 50% -10%, rgba(92,72,220,0.30), transparent 60%),
            radial-gradient(80% 50% at 100% 100%, rgba(60,40,160,0.20), transparent 60%),
            radial-gradient(60% 40% at 0% ${30 + d}%, rgba(47,165,107,0.12), transparent 70%),
            radial-gradient(60% 40% at 100% ${70 - d}%, rgba(229,72,77,0.12), transparent 70%)`,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(130% 85% at 50% 50%, transparent 55%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  )
}

export function Snow({ count = 70, speed = 1 }: { count?: number; speed?: number }) {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={1080} height={1920}>
        {Array.from({ length: count }, (_, i) => {
          const r = (n: number) => Math.abs((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1)
          const size = 2 + r(1) * 6
          const y = ((r(3) * 2100 + frame * (2 + r(2) * 4) * speed) % 2100) - 100
          const x = r(4) * 1080 + Math.sin(frame / (30 + r(5) * 40) + i) * 26
          return <circle key={i} cx={x} cy={y} r={size / 2} fill="#fff" opacity={0.2 + r(6) * 0.55} />
        })}
      </svg>
    </AbsoluteFill>
  )
}

/* ------------------------- Icônes de l'application (Lucide) ------------------------- */

const ICONS: Record<string, ReactNode> = {
  crown: (
    <>
      <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
      <path d="M5 21h14" />
    </>
  ),
  shield: <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  swords: (
    <>
      <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
      <line x1="13" x2="19" y1="19" y2="13" />
      <line x1="16" x2="20" y1="16" y2="20" />
      <line x1="19" x2="21" y1="21" y2="19" />
      <polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" />
      <line x1="5" x2="9" y1="14" y2="18" />
      <line x1="7" x2="4" y1="17" y2="20" />
      <line x1="3" x2="5" y1="19" y2="21" />
    </>
  ),
}

/** Icône de l'app, trait doré (ou coloré) avec halo. */
export function Icon({ name, size = 200, color, fill = 0.14, glow = 0.6, stroke = 1.6 }: { name: keyof typeof ICONS; size?: number; color?: string; fill?: number; glow?: number; stroke?: number }) {
  const id = `g-${name}-${color ?? 'gold'}`
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ overflow: 'visible', filter: `drop-shadow(0 0 ${size / 10}px ${color ?? C.gold400}${Math.round(glow * 255).toString(16).padStart(2, '0')})` }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color ?? C.gold200} />
          <stop offset="1" stopColor={color ?? C.gold500} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth={stroke} fill={color ?? C.gold400} fillOpacity={fill}>
        {ICONS[name]}
      </g>
    </svg>
  )
}

/* ------------------------- Avatars et pastilles de l'app ------------------------- */

const AVATAR: Record<string, [string, string]> = {
  violet: ['#8b7cff', '#4b3bd1'],
  emerald: ['#4fe0a8', '#11896a'],
  gold: [C.gold300, '#b87613'],
  rose: ['#ff8fb0', '#c33a6b'],
  slate: ['#a6add6', '#4a5185'],
}
/** Mêmes initiales que l'application (lib/format.ts). */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')).toUpperCase()
}

export function Avatar({ name, color = 'violet', size = 64, ring = false }: { name: string; color?: string; size?: number; ring?: boolean }) {
  const [a, b] = AVATAR[color] ?? AVATAR.violet
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        background: `linear-gradient(135deg, ${a}, ${b})`,
        fontFamily: DISPLAY,
        fontWeight: 600,
        fontSize: size * 0.38,
        color: '#fff',
        flexShrink: 0,
        boxShadow: ring ? `0 0 0 ${size / 20}px ${C.night}, 0 0 0 ${size / 10}px ${C.gold400}` : 'inset 0 -4px 10px rgba(0,0,0,0.25)',
      }}
    >
      {name === '?' ? '?' : initials(name)}
    </div>
  )
}

/** Carte de l'application (utility « card »). */
export const card: CSSProperties = {
  borderRadius: 32,
  border: '1px solid rgba(255,255,255,0.07)',
  background: 'rgba(17,20,54,0.72)',
  boxShadow: '0 16px 48px -20px rgba(0,0,0,0.7)',
}

/** Gros mot animé (Barlow, or). */
export function Word({ children, at = 0, size = 150, gold = true, style }: { children: ReactNode; at?: number; size?: number; gold?: boolean; style?: CSSProperties }) {
  const p = useIn(at, 13)
  return (
    <div
      style={{
        fontFamily: DISPLAY,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 0.95,
        letterSpacing: interpolate(p, [0, 1], [24, 1]),
        textAlign: 'center',
        textTransform: 'uppercase',
        opacity: p,
        transform: `scale(${interpolate(p, [0, 1], [1.35, 1])})`,
        filter: `blur(${(1 - p) * 8}px)`,
        ...(gold ? goldText : { color: C.ink }),
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function Flash({ at, dur = 10, max = 0.8 }: { at: number; dur?: number; max?: number }) {
  const frame = useCurrentFrame()
  const o = interpolate(frame, [at, at + dur], [max, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #fff8e6, rgba(255,214,120,0.6) 45%, rgba(255,184,61,0) 80%)', opacity: frame < at ? 0 : o, pointerEvents: 'none' }} />
}

export function Shock({ at, y = 960, color = '245,184,61' }: { at: number; y?: number; color?: string }) {
  const frame = useCurrentFrame()
  if (frame < at || frame > at + 36) return null
  const t = (frame - at) / 36
  return (
    <div
      style={{
        position: 'absolute',
        left: 540,
        top: y,
        width: 1700 * t,
        height: 1700 * t,
        transform: 'translate(-50%,-50%)',
        borderRadius: '50%',
        border: `${12 * (1 - t)}px solid rgba(${color},${1 - t})`,
        boxShadow: `0 0 70px rgba(${color},${0.6 * (1 - t)})`,
      }}
    />
  )
}

export function Glow({ size = 900, color = '245,184,61', opacity = 0.35, y = 960 }: { size?: number; color?: string; opacity?: number; y?: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 540,
        top: y,
        width: size,
        height: size,
        transform: 'translate(-50%,-50%)',
        borderRadius: '50%',
        background: `radial-gradient(circle, rgba(${color},${opacity}), transparent 65%)`,
      }}
    />
  )
}

/** Entrée / sortie douce de chaque plan. */
export function Shot({ len, children }: { len: number; children: ReactNode }) {
  const frame = useCurrentFrame()
  const o = Math.min(interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' }), interpolate(frame, [len - 10, len], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }))
  const z = interpolate(frame, [0, len], [1.06, 1])
  return <AbsoluteFill style={{ opacity: o, transform: `scale(${z})` }}>{children}</AbsoluteFill>
}

/** Guirlande de l'application (rouge, or, vert). */
export function Garland({ y = 0 }: { y?: number }) {
  const frame = useCurrentFrame()
  const colors = [C.red, C.gold300, C.green, C.gold300]
  const n = 18
  return (
    <svg width={1080} height={110} style={{ position: 'absolute', top: y, left: 0 }}>
      <path d={`M0 16 ${Array.from({ length: 6 }, (_, i) => `Q ${i * 180 + 90} 70 ${(i + 1) * 180} 16`).join(' ')}`} stroke="rgba(52,120,80,0.75)" strokeWidth="3" fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const x = (i + 0.5) * (1080 / n)
        const yy = 16 + Math.sin(((x % 180) / 180) * Math.PI) * 40 + 12
        const on = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(frame / 5 + i * 1.7))
        return <ellipse key={i} cx={x} cy={yy} rx={8} ry={11} fill={colors[i % 4]} opacity={on} style={{ filter: `drop-shadow(0 0 10px ${colors[i % 4]})` }} />
      })}
    </svg>
  )
}
