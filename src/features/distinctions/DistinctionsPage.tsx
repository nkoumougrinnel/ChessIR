/** « Mes distinctions » : le masque porté, janvier, décembre et ce qui reste valable (maquette Distinctions). */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Share } from 'lucide-react'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { maskFor } from '../shadows/rules'
import { ShadowMask } from '../shadows/ShadowMask'
import { useShadows } from '../shadows/useShadows'
import { useEarnedIds } from './useEarned'
import { maskLine, shelves } from './rules'
import { defensesOf } from '../tickets/duel'
import { Medal, Shield } from './Shield'

export default function DistinctionsPage() {
  const { loading } = useChampionship()
  if (loading) return <PageLoader />
  return <Distinctions />
}

/** Une distinction gagnée se touche pour la partager ; une autre, pour savoir comment la gagner. */
function Badge({ to, onTap, children }: { to?: string; onTap: () => void; children: ReactNode }) {
  const cls = 'flex w-full flex-col items-center gap-1.5 text-center'
  return to ? <Link to={to} className={cls}>{children}</Link> : <button type="button" onClick={onTap} className={cls}>{children}</button>
}

function Distinctions() {
  const { profile } = useAuth()
  const { achievements, matches, me } = useChampionship()
  const { rows } = useShadows()
  const { earned, error } = useEarnedIds(profile?.id)
  const [told, setTold] = useState<string | null>(null)
  if (error) return <><PageHeader title="" back="/profil" /><ErrorBox>Impossible de charger tes distinctions. Vérifie ta connexion.</ErrorBox></>
  if (!earned || !profile) return <PageLoader />
  const shadow = rows.find((r) => r.profile_id === profile.id)
  const defenses = defensesOf(matches, me?.id)

  return (
    <div className="pb-6">
      <PageHeader
        title=""
        back="/profil"
        right={shadow && <Link to="/partager/masque" aria-label="Partager mon masque" className="-mr-2 grid size-11 place-items-center"><Share size={22} /></Link>}
      />
      <h1 className="font-display text-[clamp(36px,12vw,48px)] leading-none font-extrabold tracking-[-2px]">Mes distinctions</h1>
      <h2 className="mt-6 font-display text-[22px] font-bold">Masque porté</h2>
      {shadow ? (
        <div className="mt-3 flex items-center gap-4">
          <ShadowMask place={shadow.place} size={60} />
          <span className="min-w-0">
            <span className="block text-[17px] font-semibold">{maskFor(shadow.place).name}</span>
            <span className="text-[15px] text-muted">{maskLine(shadow.since, defenses)}</span>
          </span>
        </div>
      ) : (
        <p className="mt-2 text-[16px] text-muted">Éveillé, sans masque. Gagne des matchs pour obtenir un ticket.</p>
      )}
      {shelves(achievements, earned).map((shelf) =>
        shelf.items.length === 0 && shelf.title !== 'Janvier' ? null : (
          <section key={shelf.title} className="mt-7">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-[22px] font-bold">{shelf.title}</h2>
              <span className="text-[15px] font-semibold text-muted">{shelf.count}</span>
            </div>
            <ul className="mt-3 grid grid-cols-4 gap-x-1.5 gap-y-4">
              {shelf.items.map(({ achievement, unlocked }) => (
                <li key={achievement.id}>
                  <Badge to={unlocked ? `/partager/distinction/${achievement.id}` : undefined} onTap={() => setTold(achievement.id)}>
                    {shelf.title === 'Janvier' ? (
                      <Shield achievement={achievement} unlocked={unlocked} />
                    ) : (
                      <Medal achievement={achievement} shape={shelf.title === 'Décembre' ? 'hex' : 'round'} />
                    )}
                    <span className={unlocked ? 'text-[14px] leading-tight font-semibold' : 'text-[14px] leading-tight text-muted'}>{achievement.name}</span>
                  </Badge>
                </li>
              ))}
            </ul>
            {shelf.items.map(({ achievement }) =>
              achievement.id === told ? (
                <p key={achievement.id} className="mt-4 text-[16px] text-muted" aria-live="polite">
                  <span className="font-semibold text-ink">{achievement.name}</span> : {achievement.description}
                </p>
              ) : null,
            )}
          </section>
        ),
      )}
    </div>
  )
}
