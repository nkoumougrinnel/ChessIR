/** Le haut du classement : mon rang en grand, l'écart avec le joueur au-dessus, mes points dans le soleil. */
import type { ReactNode } from 'react'
import { ordinal, type MyPlace } from './rules'

export function StandingsHero({ title, place, right }: { title: string; place: MyPlace | null; right?: ReactNode }) {
  return (
    <div className="relative -mx-4 -mt-4 mb-2 overflow-hidden bg-night-800 px-5 pt-5 pb-6">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="truncate font-display text-[20px] font-bold">{title}</h1>
        {right}
      </div>
      {place && (
        <>
          <div
            className="absolute -right-16 -bottom-36 grid size-72 place-items-start rounded-full bg-gold-400 text-night-950"
            aria-hidden
          />
          <div className="relative mt-3 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-display text-[clamp(72px,24vw,120px)] leading-[.9] font-extrabold tracking-[-4px]">{ordinal(place.rank)}</p>
              <p className="mt-3 truncate text-[16px]">{place.line}</p>
            </div>
            <p className="shrink-0 pb-1 text-night-950">
              <span className="font-display text-[48px] leading-none font-extrabold tracking-[-2px]">{place.points}</span>{' '}
              <span className="text-[16px] font-semibold">pt{place.points > 1 ? 's' : ''}</span>
            </p>
          </div>
        </>
      )}
    </div>
  )
}

/** Onglets soulignés, comme les maquettes (le doré reste pour le bouton principal). */
export function UnderlineTabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: Array<[T, string]> }) {
  return (
    <div className="-mx-4 mb-4 flex gap-7 border-b border-night-700 px-5" role="tablist">
      {options.map(([key, label]) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={
            value === key
              ? 'min-h-12 border-b-[3px] border-gold-400 font-display text-[18px] font-bold text-ink'
              : 'min-h-12 border-b-[3px] border-transparent font-display text-[18px] font-bold text-muted hover:text-ink'
          }
        >
          {label}
        </button>
      ))}
    </div>
  )
}
