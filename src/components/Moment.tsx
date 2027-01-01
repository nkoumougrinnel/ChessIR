/**
 * Les grands moments : joués une seule fois par sujet (un match, un masque…), 1,2 s au plus,
 * et un toucher les termine. Ils ne retardent rien : les boutons marchent tout de suite.
 */
import { useEffect, useState } from 'react'
import { cx } from './ui'

const KEY = 'chessir-moments'
const KEEP = 200

function seen(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** `play` vaut vrai la première fois que ce moment s'affiche sur ce téléphone ; `skip` le termine. */
export function useMomentOnce(id: string) {
  const [play, setPlay] = useState(() => !seen().includes(id))
  useEffect(() => {
    if (!play) return
    try {
      localStorage.setItem(KEY, JSON.stringify([...seen().filter((x) => x !== id), id].slice(-KEEP)))
    } catch {
      /* stockage indisponible : le moment rejouera, sans gêne */
    }
  }, [id, play])
  return { play, skip: () => setPlay(false) }
}

const RAYS = 16
const REACH = 700
const WIDTH = Math.PI / RAYS / 2
/** Les rayons en éventail, tracés une fois. */
const RAY_PATH = Array.from({ length: RAYS }, (_, i) => {
  const a = (i / RAYS) * 2 * Math.PI
  const p = (t: number) => `${(Math.cos(t) * REACH).toFixed(1)} ${(Math.sin(t) * REACH).toFixed(1)}`
  return `M0 0L${p(a - WIDTH)}L${p(a + WIDTH)}Z`
}).join('')

/** Les rayons qui s'ouvrent derrière une victoire, puis s'effacent. `x`, `y` : leur centre, en % du bandeau. */
export function Rays({ className, x = 78, y = 35 }: { className?: string; x?: number; y?: number }) {
  return (
    <svg aria-hidden className={cx('pointer-events-none absolute inset-0 size-full animate-rays', className)} style={{ transformOrigin: `${x}% ${y}%` }}>
      <svg x={`${x}%`} y={`${y}%`} overflow="visible">
        <path d={RAY_PATH} />
      </svg>
    </svg>
  )
}
