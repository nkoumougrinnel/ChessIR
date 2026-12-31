/**
 * Barre du bas : Ce soir, Ombres, Classement, Moi (+ Organiser pour l'organisateur).
 * L'Arène et les Matchs ne sont plus des onglets : « Ce soir » y mène. Leurs anciens
 * liens (/arene, /matchs) marchent toujours, car les notifications les utilisent.
 */
import { Link, useLocation } from 'react-router-dom'
import { cx } from '../../components/ui'

interface Tab {
  to: string
  label: string
  /** Autres chemins qui allument cet onglet. */
  also?: string[]
}

const TABS: Tab[] = [
  { to: '/', label: 'Ce soir', also: ['/ce-soir', '/arene', '/matchs'] },
  { to: '/ombres', label: 'Ombres' },
  { to: '/classement', label: 'Classement' },
  { to: '/profil', label: 'Moi', also: ['/joueurs', '/recompenses', '/regles', '/notifications'] },
]
const ORGANIZER: Tab = { to: '/organiser', label: 'Organiser', also: ['/admin'] }

function isOn(tab: Tab, path: string) {
  if (tab.to === '/') return path === '/' || !!tab.also?.some((p) => path.startsWith(p))
  return path.startsWith(tab.to) || !!tab.also?.some((p) => path.startsWith(p))
}

export function TabBar({ organizer, attention }: { organizer: boolean; attention: number }) {
  const { pathname } = useLocation()
  const tabs = organizer ? [...TABS, ORGANIZER] : TABS
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-night-950/95 backdrop-blur-lg">
      <div className="mx-auto flex max-w-lg">
        {tabs.map((tab) => {
          const on = isOn(tab, pathname)
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={on ? 'page' : undefined}
              className={cx(
                'relative flex min-h-14 flex-1 flex-col items-center justify-end pb-3 text-[14px] font-medium whitespace-nowrap transition-colors',
                on ? 'font-bold text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {/* Le petit soleil au-dessus de l'onglet actif. */}
              <span aria-hidden className={cx('mb-1 h-2.5 w-5 rounded-t-full', on ? 'bg-gold-400' : 'bg-transparent')} />
              {tab.label}
              {tab.to === '/' && attention > 0 && (
                <span
                  className="absolute top-1.5 right-[22%] grid min-w-[17px] place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-bold text-night-950"
                  aria-label={`${attention} action(s) en attente`}
                >
                  {attention}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
