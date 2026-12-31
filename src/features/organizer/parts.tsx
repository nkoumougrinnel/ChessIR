/** Les morceaux communs aux écrans de l'organisateur. */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cx } from '../../components/ui'

const rowClass = 'flex min-h-[56px] items-center gap-3 border-t border-line text-[17px] font-semibold'

/** Une ligne « Nom … valeur › ». Sans `to` ni `href`, elle informe seulement. */
export function InfoLink({ to, href, label, value }: { to?: string; href?: string; label: ReactNode; value?: ReactNode }) {
  const inner = (
    <>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {value != null && <span className="shrink-0 text-[15px] font-normal text-muted">{value}</span>}
      {(to || href) && <ChevronRight size={18} className="shrink-0 text-faint" />}
    </>
  )
  if (to) return <Link to={to} className={rowClass}>{inner}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={rowClass}>{inner}</a>
  return <div className={rowClass}>{inner}</div>
}

/** Le grand titre des écrans de l'organisateur. */
export function OrgaTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cx('font-display text-[clamp(40px,12vw,48px)] leading-[1.02] font-extrabold tracking-[-2px] [overflow-wrap:anywhere]', className)}>{children}</h1>
}

/** Petit bouton à bordure, dans une ligne de liste. */
export const smallOutline = 'min-h-11 shrink-0 rounded-[12px] border-2 border-night-400 px-4 text-[15px] font-semibold hover:bg-white/[0.04] disabled:opacity-50'

/** Une ligne avec un interrupteur (Fonctions, inscriptions). */
export function SwitchRow({ label, sub, on, busy, onToggle }: { label: string; sub: string; on: boolean; busy?: boolean; onToggle: () => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      disabled={busy}
      className="flex min-h-[72px] w-full items-center gap-4 border-t border-line text-left disabled:opacity-60"
    >
      <span className="flex-1">
        <span className="block text-[17px] font-semibold">{label}</span>
        <span className="text-[14px] text-muted">{sub}</span>
      </span>
      <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors', on ? 'bg-gold-400' : 'bg-night-600')}>
        <span className={cx('absolute top-1 size-6 rounded-full transition-all', on ? 'left-7 bg-night-950' : 'left-1 bg-ink')} />
      </span>
    </button>
  )
}
