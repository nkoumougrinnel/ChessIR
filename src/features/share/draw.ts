/** Outils de dessin des affiches : couleurs de l'app, polices, logo, texte tronqué. */

// Mêmes couleurs que l'app (src/index.css) : le canvas ne lit pas les variables CSS.
export const C = {
  night: '#0e1536',
  ink: '#f1eee4',
  muted: '#aeb6d6',
  gold: '#f7b733',
}

export const DISPLAY = '"Bricolage Grotesque", "Instrument Sans", system-ui, sans-serif'
export const BODY = '"Instrument Sans", system-ui, sans-serif'

let logoPromise: Promise<HTMLImageElement | null> | null = null
function loadLogo() {
  logoPromise ??= new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = '/icons/icon-512-2027.png'
  })
  return logoPromise
}

export async function ready() {
  try {
    await Promise.all([
      document.fonts.load(`800 64px ${DISPLAY}`),
      document.fonts.load(`700 64px ${DISPLAY}`),
      document.fonts.load(`600 40px ${DISPLAY}`),
      document.fonts.load(`500 32px ${BODY}`),
    ])
  } catch {
    /* polices système en secours */
  }
  return loadLogo()
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Texte tronqué avec « … » s'il dépasse `maxWidth`. */
export function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  opts: { size: number; weight?: number; color?: string; font?: string; align?: CanvasTextAlign; maxWidth?: number },
) {
  ctx.font = `${opts.weight ?? 600} ${opts.size}px ${opts.font ?? DISPLAY}`
  ctx.fillStyle = opts.color ?? C.ink
  ctx.textAlign = opts.align ?? 'left'
  ctx.textBaseline = 'alphabetic'
  let v = value
  if (opts.maxWidth) {
    while (v.length > 1 && ctx.measureText(v).width > opts.maxWidth) v = v.slice(0, -1)
    if (v !== value) v = v.trimEnd() + '…'
  }
  ctx.fillText(v, x, y)
}
