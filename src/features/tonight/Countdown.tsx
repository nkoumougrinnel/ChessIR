/** L'anneau du compte à rebours de l'heure du soir à sa limite (maquette CeSoir22h). */
import { useNow } from '../../components/challenge'
import { hourLabel, type Hours } from './clock'

const SIZE = 240
const STROKE = 14
const R = (SIZE - STROKE) / 2
const C = 2 * Math.PI * R

export function Countdown({ minutesLeft, hours, label }: { minutesLeft: number; hours: Hours; label: string }) {
  // L'anneau avance à la seconde : il se vide en douceur, sans saut chaque minute.
  const seconds = new Date(useNow()).getSeconds()
  const left = Math.max(0, minutesLeft * 60 - (minutesLeft > 0 ? seconds : 0))
  const share = Math.min(1, left / ((hours.deadline - hours.start) * 60))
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
          {minutesLeft > 0 ? `${minutesLeft} min` : hourLabel(hours.deadline)}
        </p>
        <p className="mt-1 text-[15px] text-muted">{label}</p>
      </div>
    </div>
  )
}
