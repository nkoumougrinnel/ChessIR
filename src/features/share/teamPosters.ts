/** Les affiches de la semaine des équipes (maquettes PartagerRencontre, PartagerSemaine), en 1080 × 1920. */
import { LOW_OFFSET } from '../teams/rules'
import { C, W, centeredLines, drawMask, poster, text } from './canvas'

const MID = W / 2
const PAD = 90
const KICKER = 180

/** Les deux masques d'une équipe : l'Ombre haute, et l'Ombre basse plus petite, en bas à droite. */
function teamMasks(ctx: CanvasRenderingContext2D, team: number, cx: number, top: number, width: number) {
  drawMask(ctx, team, cx - width * 0.1, top, width)
  drawMask(ctx, team + LOW_OFFSET, cx + width * 0.42, top + width * 0.62, width * 0.5)
}

export interface PosterTeam {
  number: number
  name: string
}

/** Une rencontre : les deux équipes, le score, puis chaque échiquier. */
export function meetingPoster(o: { date: string; home: PosterTeam; away: PosterTeam; score: string; rows: Array<[string, string, string]>; label: string }) {
  return poster((ctx) => {
    text(ctx, o.date, MID, KICKER, { size: 52, weight: 600, align: 'center', color: C.muted })
    teamMasks(ctx, o.home.number, W / 4 + 20, 280, 280)
    teamMasks(ctx, o.away.number, (3 * W) / 4 - 20, 280, 280)
    text(ctx, o.home.name, W / 4, 760, { size: 76, weight: 800, align: 'center', maxWidth: W / 2 - PAD })
    text(ctx, o.away.name, (3 * W) / 4, 760, { size: 76, weight: 800, align: 'center', maxWidth: W / 2 - PAD })
    text(ctx, o.score, MID, 1010, { size: 220, weight: 800, align: 'center' })
    o.rows.forEach(([home, score, away], i) => {
      const y = 1160 + i * 78
      text(ctx, home, PAD, y, { size: 44, weight: 600, maxWidth: 380 })
      text(ctx, score, MID, y, { size: 44, weight: 700, align: 'center' })
      text(ctx, away, W - PAD, y, { size: 44, weight: 600, align: 'right', maxWidth: 380 })
    })
  }, o.label)
}

/** L'équipe championne de la semaine. */
export function weekPoster(o: { team: PosterTeam; line: string; members: string[]; label: string }) {
  return poster((ctx) => {
    text(ctx, 'Semaine des équipes', MID, KICKER, { size: 52, weight: 600, align: 'center', color: C.muted })
    teamMasks(ctx, o.team.number, MID, 280, 460)
    centeredLines(ctx, [o.team.name, 'champion'], MID, 1050, 140)
    text(ctx, o.line, MID, 1380, { size: 56, weight: 700, align: 'center', color: C.gold })
    const lines: string[] = []
    for (let i = 0; i < o.members.length; i += 2) lines.push(o.members.slice(i, i + 2).join(', '))
    lines.forEach((l, i) => text(ctx, l, MID, 1490 + i * 66, { size: 46, weight: 500, align: 'center', maxWidth: W - 2 * PAD }))
  }, o.label)
}
