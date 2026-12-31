/** Former les équipes : échanger un Éveillé avec un Éveillé d'une autre équipe (maquette EchangerEquipe). */
import { PageHeader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { teamName, teamOf, type FormedTeam } from '../teams/rules'
import { OrgaTitle } from './parts'

export function TeamSwap({ who, teams, isAwake, ratingOf, onPick, onBack }: {
  who: string
  teams: FormedTeam[]
  isAwake: (id: string) => boolean
  ratingOf: (id: string) => number
  onPick: (other: string) => void
  onBack: () => void
}) {
  const { nameOf } = useChampionship()
  const mine = teams.find((t) => t.members.includes(who))!
  const others = teams
    .filter((t) => t !== mine)
    .flatMap((t) => t.members.filter(isAwake).map((id) => ({ id, team: t.number })))
  return (
    <div className="pb-6">
      <PageHeader title="" onBack={onBack} />
      <OrgaTitle>Échanger {nameOf(who)}</OrgaTitle>
      <p className="mt-3 text-[17px] leading-snug text-muted">
        Équipe {teamOf(mine.number)}, note {ratingOf(who)}. Les Ombres ne changent pas d’équipe.
      </p>
      <ul className="mt-5 border-b border-line">
        {others.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => onPick(o.id)} className="flex min-h-[64px] w-full items-center gap-3 border-t border-line text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{nameOf(o.id)}</span>
                <span className="text-[15px] text-muted">Équipe : {teamName(o.team)}</span>
              </span>
              <span className="text-[17px] font-semibold">{ratingOf(o.id)}</span>
            </button>
          </li>
        ))}
      </ul>
      {others.length === 0 && <p className="mt-5 text-[16px] text-muted">Aucun autre Éveillé à échanger.</p>}
    </div>
  )
}
