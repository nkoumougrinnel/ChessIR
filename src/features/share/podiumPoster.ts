/** L'affiche du podium (maquette PartagerPodium) : les 3 marches, puis les distinctions et leur gagnant. */
import { roundRect } from './draw'
import { C, DEEP, W, drawMask, poster, text } from './canvas'

const MID = W / 2
const PAD = 90
const STEP_W = 270
const GAP = 24
const BASE = 1010
/** Hauteur de chaque marche, et sa colonne (la 1re au milieu). */
const STEPS = [
  { pos: 2, col: 0, h: 260 },
  { pos: 1, col: 1, h: 380 },
  { pos: 3, col: 2, h: 200 },
] as const

export function podiumPoster(o: { title: string; top: Array<{ name: string; points: number }>; distinctions: Array<[string, string]>; label: string }) {
  return poster((ctx) => {
    text(ctx, o.title, MID, 200, { size: 92, weight: 800, align: 'center', maxWidth: W - 2 * PAD })
    const left = MID - (3 * STEP_W + 2 * GAP) / 2
    for (const s of STEPS) {
      const row = o.top[s.pos - 1]
      if (!row) continue
      const x = left + s.col * (STEP_W + GAP)
      const cx = x + STEP_W / 2
      const top = BASE - s.h
      const mask = s.pos === 1 ? 190 : 150
      drawMask(ctx, s.pos, cx, top - mask - 90, mask)
      text(ctx, row.name, cx, top - 30, { size: 44, weight: 700, align: 'center', maxWidth: STEP_W })
      ctx.fillStyle = s.pos === 1 ? C.gold : DEEP
      roundRect(ctx, x, top, STEP_W, s.h, 18)
      ctx.fill()
      const ink = s.pos === 1 ? C.night : C.ink
      text(ctx, String(s.pos), cx, top + 120, { size: 120, weight: 800, align: 'center', color: ink })
      text(ctx, `${row.points} points`, cx, top + 180, { size: 38, weight: 600, align: 'center', color: ink })
    }
    o.distinctions.forEach(([name, winner], i) => {
      const y = BASE + 130 + i * 96
      text(ctx, name, PAD, y, { size: 46, weight: 500, color: C.muted })
      text(ctx, winner, W - PAD, y, { size: 46, weight: 700, align: 'right', maxWidth: W / 2 })
    })
  }, o.label)
}
