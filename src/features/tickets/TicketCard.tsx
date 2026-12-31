/** Les deux formes dorées du ticket : la grande (écran Ticket) et la petite (Ce soir, Ombres). */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { ShadowMask } from '../shadows/ShadowMask'

/** Les deux encoches rondes d'un ticket, sur les bords, à la hauteur donnée. */
function Notches({ top }: { top: string }) {
  return (
    <>
      <span aria-hidden className={cx('absolute -left-4 size-8 -translate-y-1/2 rounded-full bg-night-800', top)} />
      <span aria-hidden className={cx('absolute -right-4 size-8 -translate-y-1/2 rounded-full bg-night-800', top)} />
    </>
  )
}

/** La grande carte : nom du ticket, titre, masque ; sous les pointillés, les heures et la forme. */
export function BigTicket({ name, title, place, left, right, foot }: {
  name: string
  title: ReactNode
  place: number
  left: [string, string]
  right: [string, string]
  foot: string
}) {
  return (
    <div className="relative mt-8 overflow-hidden rounded-[18px] bg-gold-400 text-night-950">
      <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-10">
        <div className="min-w-0">
          <p className="text-[17px] font-semibold">{name}</p>
          <h2 className="mt-1 font-display text-[clamp(30px,10vw,40px)] leading-[1] font-extrabold tracking-[-1.5px]">{title}</h2>
        </div>
        <ShadowMask place={place} size={80} onGold className="mt-2" />
      </div>
      <div aria-hidden className="mx-5 border-t-[3px] border-dashed border-night-950" />
      <Notches top="top-[calc(100%-172px)]" />
      <div className="grid grid-cols-2 gap-3 px-6 pt-6">
        {[left, right].map(([k, v]) => (
          <div key={k}>
            <p className="text-[16px]">{k}</p>
            <p className="font-display text-[28px] font-extrabold">{v}</p>
          </div>
        ))}
      </div>
      <p className="px-6 pt-8 pb-6 text-[16px]">{foot}</p>
    </div>
  )
}

/** « Tu as un ticket · À utiliser avant midi · Ouvrir mon ticket » (maquette SoirTicket). */
export function SmallTicket({ title, sub, link, place }: { title: string; sub: string; link?: { to: string; label: string }; place: number }) {
  return (
    <div className="relative mt-6 flex items-center gap-4 overflow-hidden rounded-[18px] bg-gold-400 px-8 py-6 text-night-950">
      <Notches top="top-1/2" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[clamp(24px,8vw,30px)] leading-tight font-extrabold tracking-[-1px]">{title}</p>
        <p className="text-[16px]">{sub}</p>
        {link && (
          <Link to={link.to} className="mt-2 inline-flex min-h-11 items-center text-[17px] font-semibold underline underline-offset-4">
            {link.label}
          </Link>
        )}
      </div>
      <ShadowMask place={place} size={56} onGold />
    </div>
  )
}
