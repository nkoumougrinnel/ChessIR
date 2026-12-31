/** Les sept affiches de janvier (maquettes Partager…), en 1080 × 1920. Chaque fonction rend une image PNG. */
import type { PosterVariant } from '../shop/items'
import { C, H, W, centeredLines, drawBadge, drawDecor, drawMask, poster, text } from './canvas'

export interface PosterPlayer {
  name: string
  /** Place d'Ombre (masque), ou null pour un Éveillé. */
  place: number | null
  /** « Ombre du Néant », ou « Éveillé ». */
  mask: string
  decor?: PosterVariant | null
}

const MID = W / 2
const PAD = 80
const KICKER = 180
const FOOTER_TOP = H - 190

/** L'affiche d'un match : chacun apporte le décor de sa moitié. */
export function matchPoster(o: { top: PosterPlayer; bottom: PosterPlayer; when: string }) {
  return poster((ctx) => {
    const split = 900
    drawDecor(ctx, o.top.decor ?? null, 0, 0, W, split)
    drawDecor(ctx, o.bottom.decor ?? null, 0, split, W, FOOTER_TOP - split)
    if (o.top.place != null) drawMask(ctx, o.top.place, W - 270, 120, 380)
    text(ctx, o.top.name, PAD, 700, { size: 132, weight: 800, maxWidth: W - 2 * PAD })
    text(ctx, o.top.mask, PAD, 775, { size: 46, weight: 500, color: C.muted })
    ctx.save()
    ctx.strokeStyle = C.gold
    ctx.lineWidth = 16
    ctx.beginPath()
    ctx.moveTo(0, split + 80)
    ctx.lineTo(W, split - 80)
    ctx.stroke()
    ctx.restore()
    if (o.bottom.place != null) drawMask(ctx, o.bottom.place, 250, 1030, 280)
    text(ctx, o.bottom.name, W - PAD, 1560, { size: 132, weight: 800, align: 'right', maxWidth: W - 2 * PAD })
    text(ctx, o.bottom.mask, W - PAD, 1635, { size: 46, weight: 500, color: C.muted, align: 'right' })
  }, o.when)
}

/** Le résultat : le gagnant, « bat » le perdant, le score et l'épreuve. */
export function resultPoster(o: { date: string; winner: PosterPlayer | null; lines: string[]; detail: string; label: string }) {
  return poster((ctx) => {
    text(ctx, o.date, MID, KICKER, { size: 52, weight: 600, align: 'center' })
    if (o.winner?.place != null) drawMask(ctx, o.winner.place, MID, 300, 460)
    if (o.winner) text(ctx, o.winner.mask, MID, 980, { size: 64, weight: 700, color: C.gold, align: 'center' })
    centeredLines(ctx, o.lines, MID, 1120, 128)
    text(ctx, o.detail, MID, 1120 + o.lines.length * 130 + 20, { size: 50, weight: 500, color: C.muted, align: 'center' })
  }, o.label)
}

/** Un nouveau masque : à partager, ou en sticker. */
export function maskPoster(o: { place: number; name: string; line: string; month: string }) {
  return poster((ctx) => {
    text(ctx, 'Nouveau masque', MID, KICKER, { size: 52, weight: 600, align: 'center' })
    drawMask(ctx, o.place, MID, 280, 640, C.gold)
    text(ctx, o.name, MID, 1290, { size: 150, weight: 800, align: 'center', maxWidth: W - 2 * PAD })
    text(ctx, o.line, MID, 1380, { size: 52, weight: 500, color: C.muted, align: 'center' })
  }, o.month)
}

/** Le classement : ma ligne ressort. */
export function standingsPoster(o: { rows: Array<{ rank: number; name: string; points: number; mine: boolean }>; month: string }) {
  return poster((ctx) => {
    text(ctx, 'Classement', PAD, 230, { size: 120, weight: 800 })
    o.rows.forEach((r, i) => {
      const y = 420 + i * 160
      if (r.mine) {
        ctx.fillStyle = C.ink
        ctx.fillRect(0, y - 98, W, 146)
      }
      const color = r.mine ? C.night : C.ink
      text(ctx, String(r.rank), PAD, y, { size: 60, weight: 700, color })
      text(ctx, r.name, PAD + 140, y, { size: 60, weight: 600, color, maxWidth: W - 2 * PAD - 320 })
      text(ctx, String(r.points), W - PAD, y, { size: 66, weight: 800, color, align: 'right' })
    })
  }, o.month)
}

/** Une distinction : l'écusson, son nom, le joueur. */
export function distinctionPoster(o: { kicker: string; shape: 'shield' | 'hex'; icon: string; name: string; player: string; month: string }) {
  return poster((ctx) => {
    text(ctx, o.kicker, MID, KICKER, { size: 52, weight: 600, align: 'center' })
    drawBadge(ctx, o.shape, o.icon, MID, 660, 520)
    const words = o.name.split(' ')
    const half = Math.ceil(words.length / 2)
    const lines = words.length > 2 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [o.name]
    centeredLines(ctx, lines, MID, 1230, 150)
    text(ctx, o.player, MID, 1230 + lines.length * 152, { size: 52, weight: 500, color: C.muted, align: 'center' })
  }, o.month, [o.icon])
}

/** Mon mois : place, victoires, note, et les écussons de janvier gagnés. */
export function monthPoster(o: { title: string; player: PosterPlayer; stats: Array<[string, string]>; icons: string[]; month: string }) {
  return poster((ctx) => {
    text(ctx, o.title, MID, 210, { size: 110, weight: 800, align: 'center' })
    if (o.player.place != null) drawMask(ctx, o.player.place, MID, 280, 330)
    text(ctx, o.player.name, MID, 840, { size: 130, weight: 800, align: 'center', maxWidth: W - 2 * PAD })
    text(ctx, o.player.mask, MID, 915, { size: 52, weight: 700, color: C.gold, align: 'center' })
    o.stats.forEach(([value, label], i) => {
      const x = MID + (i - (o.stats.length - 1) / 2) * 320
      text(ctx, value, x, 1130, { size: 130, weight: 800, align: 'center' })
      text(ctx, label, x, 1195, { size: 46, weight: 500, color: C.muted, align: 'center' })
    })
    o.icons.slice(0, 6).forEach((icon, i, all) => drawBadge(ctx, 'shield', icon, MID + (i - (all.length - 1) / 2) * 175, 1430, 160))
  }, o.month, o.icons)
}

/** Le tirage d'un soir, pour le groupe. */
export function drawPoster(o: { title: string; pairs: Array<[string, string]>; bye: string | null }) {
  return poster((ctx) => {
    text(ctx, o.title, PAD, 230, { size: 120, weight: 800 })
    const step = Math.min(104, 1300 / Math.max(1, o.pairs.length + (o.bye ? 1 : 0)))
    const size = Math.min(50, step * 0.5)
    o.pairs.forEach(([a, b], i) => {
      const y = 380 + i * step
      text(ctx, a, PAD, y, { size, weight: 600, maxWidth: MID - PAD - 20 })
      text(ctx, b, W - PAD, y, { size, weight: 600, align: 'right', maxWidth: MID - PAD - 20 })
    })
    if (o.bye) text(ctx, `${o.bye}, sans adversaire`, PAD, 380 + o.pairs.length * step + 10, { size, weight: 700, color: C.muted, maxWidth: W - 2 * PAD })
  }, '22 h, tout le monde')
}
