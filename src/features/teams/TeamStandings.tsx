/** L'onglet Équipes du classement (maquettes ClassementEquipes7, ClassementEquipes). */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx, Spinner } from '../../components/ui'
import { OutlineLink } from '../tonight/parts'
import { pts } from './night'
import { TeamMasks } from './parts'
import { TEAM_COUNT, teamName } from './rules'
import { SEASON } from '../participation/season'

const START = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
import { useMyTeam } from './useMyTeam'

export function TeamStandings({ tabs }: { tabs: ReactNode }) {
  const t = useMyTeam()
  const published = t.teams.length > 0
  const title = t.nightsDone > 0 ? `Après ${t.nightsDone} soir${t.nightsDone > 1 ? 's' : ''}` : 'Équipes'
  return (
    <>
      <div className="-mx-4 -mt-4 bg-night-800 px-5 pt-12">
        <h1 className="font-display text-[clamp(40px,12vw,48px)] leading-none font-extrabold tracking-[-2px]">{title}</h1>
        <div className="mt-8 [&>div]:mb-0">{tabs}</div>
      </div>
      {t.loading && t.week ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : !published ? (
        <>
          <h2 className="mt-8 font-display text-[clamp(32px,10vw,40px)] leading-[1.05] font-extrabold tracking-[-1.5px]">Elles arrivent le {START.format(new Date(`${SEASON.teamWeekStart}T12:00:00Z`))}</h2>
          <p className="mt-4 text-[17px] text-muted">{TEAM_COUNT} équipes, chacune avec une Ombre haute, une Ombre basse et des Éveillés.</p>
          <OutlineLink to="/regles">Lire les règles</OutlineLink>
        </>
      ) : (
        <>
          <div className="flex justify-between py-3 text-[14px] text-muted">
            <span>Rencontres</span>
            <span>Points de parties</span>
          </div>
          <ul className="-mx-4 border-t border-line">
            {t.standings.map((r) => (
              <li key={r.number}>
                <Link to={`/equipes/${r.number}`} className={cx('flex min-h-[76px] items-center gap-4 border-b border-line px-5', r.number === t.team && 'bg-night-800')}>
                  <span className="w-5 font-display text-[20px] font-bold">{r.rank}</span>
                  <TeamMasks team={r.number} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[20px] font-bold">{teamName(r.number)}</span>
                    <span className="block text-[14px] text-muted">{r.won} gagnée{r.won > 1 ? 's' : ''}</span>
                  </span>
                  <span className="font-display text-[24px] font-extrabold">{pts(r.gamePoints)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/equipes/programme" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir le programme</Link>
        </>
      )}
    </>
  )
}
