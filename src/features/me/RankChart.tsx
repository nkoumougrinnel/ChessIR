/** Courbe des places, semaine par semaine : la 1re place en haut. SVG pur. */
import type { ProgressPoint } from '../../components/ProgressChart'
import { ordinal } from '../standings/rules'

const W = 340
const H = 124
const PAD = { l: 24, r: 24, t: 26, b: 34 }

export function RankChart({ data }: { data: ProgressPoint[] }) {
  if (data.length < 2) return null
  const worst = Math.max(...data.map((d) => d.rank))
  const best = Math.min(...data.map((d) => d.rank))
  const span = Math.max(1, worst - best)
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (data.length - 1)
  const y = (rank: number) => PAD.t + ((rank - best) / span) * (H - PAD.t - PAD.b)
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.rank)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ta place, semaine par semaine">
      <path d={line} fill="none" stroke="var(--color-gold-400)" strokeWidth={3} strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.label}>
          <circle cx={x(i)} cy={y(d.rank)} r={5} fill="var(--color-gold-400)" />
          <text x={x(i)} y={y(d.rank) - 11} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--color-ink)">
            {ordinal(d.rank)}
          </text>
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={13} fill="var(--color-muted)">
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
