/**
 * Les affiches de janvier sur <canvas> (1080 × 1350) : fond bleu, pied « Chess IR »,
 * masques des Ombres, icônes, décors d'affiche. Mêmes couleurs que l'app.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { achievementIcon } from '../../components/achievements'
import { C, DISPLAY, ready, roundRect, text } from '../../lib/shareImage'
import { isHighPlace, maskFor } from '../shadows/rules'
import type { PosterVariant } from '../shop/items'

export { C, DISPLAY, text }
/** Format vertical 9:16, celui des statuts et des stickers WhatsApp. */
export const W = 1080
export const H = 1920
export const DEEP = '#2d3d7a'
export const CARD = '#1a2558'
export const FOOT = 76
const FOOTER_H = 190

/** Les icônes (lucide) deviennent des images, préparées avant de dessiner. */
const icons = new Map<string, HTMLImageElement>()
async function loadIcon(name: string, color: string) {
  const key = `${name}|${color}`
  if (icons.has(key)) return
  const svg = renderToStaticMarkup(createElement(achievementIcon(name), { color, size: 256, strokeWidth: 2.4 }))
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode().catch(() => undefined)
  icons.set(key, img)
}

export function drawIcon(ctx: CanvasRenderingContext2D, name: string, color: string, cx: number, cy: number, size: number) {
  const img = icons.get(`${name}|${color}`)
  if (img) ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size)
}

/** Le masque d'une place, centré en (cx, top) : or pour les hautes, blanc pour les basses. */
export function drawMask(ctx: CanvasRenderingContext2D, place: number, cx: number, top: number, width: number, color?: string) {
  const s = width / 60
  ctx.save()
  ctx.translate(cx - width / 2, top)
  ctx.scale(s, s)
  ctx.fillStyle = color ?? (isHighPlace(place) ? C.gold : C.ink)
  ctx.fill(new Path2D(maskFor(place).path), 'evenodd')
  ctx.restore()
}

/** Écusson (janvier) ou hexagone (décembre) doré, avec son icône. */
export function drawBadge(ctx: CanvasRenderingContext2D, shape: 'shield' | 'hex', icon: string, cx: number, cy: number, size: number) {
  const s = size / 100
  ctx.save()
  ctx.translate(cx - size / 2, cy - (size * 1.12) / 2)
  ctx.scale(s, s)
  ctx.fillStyle = C.gold
  ctx.fill(new Path2D(shape === 'shield' ? 'M50 4L94 18V54C94 80 74 98 50 108C26 98 6 80 6 54V18Z' : 'M50 4L94 30V82L50 108L6 82V30Z'))
  if (shape === 'hex') {
    ctx.fillStyle = '#b57d12'
    ctx.fill(new Path2D('M50 4L94 30V82L50 108Z'))
  }
  ctx.restore()
  drawIcon(ctx, icon, C.night, cx, cy, size * 0.45)
}

/** Le décor d'affiche d'un joueur, dans le rectangle donné. */
export function drawDecor(ctx: CanvasRenderingContext2D, variant: PosterVariant | null, x: number, y: number, w: number, h: number) {
  if (!variant) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  if (variant === 'orage') {
    ctx.strokeStyle = DEEP
    ctx.lineWidth = 4
    for (let i = 0; i < 14; i++) {
      ctx.beginPath()
      ctx.moveTo(x + 300 + i * 70, y)
      ctx.lineTo(x + 100 + i * 70, y + h)
      ctx.stroke()
    }
    ctx.fillStyle = C.gold
    ctx.fill(new Path2D(`M${x + 150} ${y + 40}L${x + 70} ${y + 250}H${x + 135}L${x + 100} ${y + 400}L${x + 240} ${y + 160}H${x + 165}L${x + 210} ${y + 40}Z`))
  } else if (variant === 'soleil') {
    ctx.fillStyle = C.gold
    for (let i = 0; i < 12; i++) {
      ctx.save()
      ctx.translate(x + 170, y + 170)
      ctx.rotate((i * Math.PI) / 6)
      ctx.fill(new Path2D('M0 -150L18 -110H-18Z'))
      ctx.restore()
    }
  } else {
    ctx.fillStyle = C.gold
    for (const [dx, dy, r] of [[80, 70, 10], [210, 150, 7], [360, 50, 8], [540, 120, 10], [700, 40, 6], [860, 110, 9], [140, 300, 6], [620, 300, 7]]) {
      ctx.beginPath()
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Dessine une affiche : fond, contenu, pied « Chess IR » et son étiquette à droite. */
export async function poster(draw: (ctx: CanvasRenderingContext2D) => void, footRight: string, iconNames: string[] = []): Promise<Blob> {
  const [logo] = await Promise.all([ready(), ...iconNames.map((n) => loadIcon(n, C.night))])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = CARD
  ctx.fillRect(0, 0, W, H)
  draw(ctx)
  ctx.fillStyle = C.night
  ctx.fillRect(0, H - FOOTER_H, W, FOOTER_H)
  ctx.fillStyle = 'rgba(241,238,228,0.12)'
  ctx.fillRect(0, H - FOOTER_H, W, 2)
  if (logo) {
    ctx.save()
    roundRect(ctx, FOOT, H - 140, 92, 92, 22)
    ctx.clip()
    ctx.drawImage(logo, FOOT, H - 140, 92, 92)
    ctx.restore()
  }
  text(ctx, 'Chess IR', FOOT + 116, H - 78, { size: 52, weight: 700 })
  text(ctx, footRight, W - FOOT, H - 78, { size: 44, weight: 600, align: 'right', maxWidth: 520 })
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image impossible à générer'))), 'image/png'))
}

/** Un texte sur plusieurs lignes centrées (au plus `maxLines`). */
export function centeredLines(ctx: CanvasRenderingContext2D, lines: string[], cx: number, y: number, size: number, color = C.ink) {
  lines.forEach((l, i) => text(ctx, l, cx, y + i * size * 1.02, { size, weight: 800, color, align: 'center', maxWidth: W - 140 }))
}
