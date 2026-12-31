/** L'anneau du compte à rebours de 22 h à 22 h 45 (maquette CeSoir22h). */
import { GAME_DEADLINE, GAME_START } from './clock'

const SIZE = 240
const STROKE = 14
const R = (SIZE - STROKE) / 2
const C = 2 * Math.PI * R
const WINDOW = GAME_DEADLINE - GAME_START

export function Countdown({ minutesLeft, label }: { minutesLeft: number; label: string }) {
  const share = Math.min(1, Math.max(0, minutesLeft / WINDOW))
  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: SIZE, height: SIZE }}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={STROKE} className="stroke-night-600" />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - share)}
          className="stroke-gold-400"
        />
      </svg>
      <div className="text-center">
        <p className="font-display text-[clamp(56px,18vw,72px)] leading-none font-extrabold tracking-[-2px]">
          {minutesLeft > 0 ? `${minutesLeft} min` : '22 h 45'}
        </p>
        <p className="mt-1 text-[15px] text-muted">{label}</p>
      </div>
    </div>
  )
}
