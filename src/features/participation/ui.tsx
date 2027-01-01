/** Briques visuelles communes aux écrans d'accueil et d'inscription (maquettes de janvier). */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { Knight } from '../../components/Knight'

/** Le soleil et le cavalier sur le bandeau du haut. */
/** `crop` : bandeau plus large que haut, on garde le bas de l'illustration (le soleil et le cavalier). */
/** Recadrage plus serré du bandeau : le soleil et le cavalier paraissent plus grands (maquette CeSoir). */
const CROP_VIEW = '60 60 330 340'

/** `rise` : le soleil monte derrière le cavalier à l'ouverture (Ce soir). */
export function Hero({ className, tone = 'night', crop = false, rise = false }: { className?: string; tone?: 'night' | 'gold'; crop?: boolean; rise?: boolean }) {
  const gold = tone === 'gold'
  return (
    <div aria-hidden className={cx('relative -mx-4 overflow-hidden', gold ? 'bg-gold-400' : 'bg-night-800', className)}>
      <svg viewBox={crop ? CROP_VIEW : '0 0 390 400'} preserveAspectRatio={crop ? 'xMaxYMax slice' : 'xMidYMax meet'} className="absolute inset-0 size-full">
        {!gold && <circle cx="300" cy="400" r="128" className={cx('fill-gold-400', rise && 'animate-sun [transform-box:fill-box]')} />}
        <g transform={gold ? 'translate(115 150) scale(.96)' : 'translate(206 224) scale(.96)'} className="fill-night-950">
          <path d="M76 38C66 74 64 118 70 162H50C45 128 48 98 58 76 65 61 73 50 76 38Z" />
          <path
            fillRule="evenodd"
            d="M74 162C68 118 71 76 80 48 85 38 91 29 95 18 99 32 107 40 119 45 143 55 161 72 171 92 177 106 168 120 154 118 143 117 135 111 125 111 119 120 131 131 140 143 146 151 149 156 150 162H112C112 148 109 136 101 124 106 138 107 150 106 162ZM113 71C121 66 131 70 135 78 127 83 117 80 113 71ZM153 97C151 101 153 105 158 105 160 101 158 97 153 97Z"
          />
          <rect x="38" y="169" width="124" height="14" rx="5" />
        </g>
      </svg>
    </div>
  )
}

/**
 * Bandeau d'accueil avec le titre posé dessus (maquettes Bienvenue, Participer, Inscrit) :
 * bleu avec le soleil et le cavalier en bas à droite, ou doré avec un petit cavalier au-dessus du titre.
 */
export function HeroTitle({ title, lead, tone = 'night' }: { title: ReactNode; lead?: ReactNode; tone?: 'night' | 'gold' }) {
  if (tone === 'gold')
    return (
      <div className="-mx-4 bg-gold-400 px-5 pt-14 pb-9 text-night-950 animate-rise">
        <Knight size={64} />
        <h1 className="mt-8 font-display text-[clamp(44px,14vw,56px)] leading-[.94] font-extrabold tracking-[-2.5px]">{title}</h1>
        {lead && <p className="mt-3 text-[17px] leading-snug font-semibold">{lead}</p>}
      </div>
    )
  return (
    <div className="relative">
      <Hero className="h-[46dvh] min-h-80" />
      <div className="absolute inset-x-1 top-12 animate-rise">
        <BigTitle>{title}</BigTitle>
        {lead && (
          <div className="max-w-[250px]">
            <Lead>{lead}</Lead>
          </div>
        )}
      </div>
    </div>
  )
}

/** Grand titre des écrans d'accueil. */
export function BigTitle({ children, size = 'xl' }: { children: ReactNode; size?: 'xl' | 'lg' }) {
  return (
    <h1
      className={cx(
        'font-display font-extrabold text-ink',
        size === 'xl' ? 'text-[clamp(44px,15.4vw,60px)] leading-[.94] tracking-[-3px]' : 'text-[34px] leading-[1.02] tracking-[-1.5px]',
      )}
    >
      {children}
    </h1>
  )
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[17px] leading-snug text-muted">{children}</p>
}

/** Lignes « libellé : valeur » séparées d'un filet. */
export function InfoRows({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="mt-6">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-h-[50px] items-center justify-between gap-4 border-t border-line py-2">
          <dt className="text-[15px] text-muted">{label}</dt>
          <dd className="text-right text-[15px] font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-center text-[15px] leading-snug text-muted">{children}</p>
}

/** Lien texte souligné, zone tactile de 44 px. */
export function TextLink({ to, href, onClick, children }: { to?: string; href?: string; onClick?: () => void; children: ReactNode }) {
  const cls = 'inline-flex min-h-11 items-center justify-center px-2 text-[16px] text-ink underline underline-offset-4 hover:text-gold-300'
  if (to) return <Link to={to} className={cls}>{children}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{children}</a>
  return <button type="button" onClick={onClick} className={cls}>{children}</button>
}

/** Bouton principal des écrans d'accueil : le seul bouton doré de l'écran. */
export function BigButton({ children, disabled, onClick, type = 'button' }: { children: ReactNode; disabled?: boolean; onClick?: () => void; type?: 'button' | 'submit' }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="btn-gold mt-6 min-h-[58px] w-full rounded-[14px] py-2 font-display text-[20px] leading-tight">
      {children}
    </button>
  )
}
