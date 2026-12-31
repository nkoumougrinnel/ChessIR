/** Briques du vote : initiales en rond, et une ligne par équipe (élu, participation). */
import { useChampionship } from '../../state/championship'
import { TeamMasks } from '../teams/parts'
import { teamName } from '../teams/rules'
import type { Candidate, Turnout } from './rules'
import { votesLabel } from './rules'

/** « GA » dans un rond (maquettes Voter, EluResultat). */
export function Initials({ name, size }: { name: string; size: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-night-600 font-display font-bold text-ink" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {name.slice(0, 2).toUpperCase()}
    </span>
  )
}

/** Une équipe : ses masques, son nom, la participation ; à droite l'élu (ou qui passe), ou « En attente ». */
export function ElectionRow({ team, turnout, winner, candidates }: { team: number; turnout?: Turnout; winner?: string; candidates: Candidate[] }) {
  const { profiles } = useChampionship()
  const alone = candidates.length === 1
  const who = winner ?? (alone ? candidates[0].profile_id : undefined)
  const sub = candidates.length === 0 ? 'Pas d’Éveillé' : alone ? 'Un seul Éveillé' : votesLabel(turnout?.cast_votes ?? 0, turnout?.voters ?? 0)
  const right = who ? `${profiles.get(who)?.display_name ?? '—'}${alone ? ', d’office' : ''}` : candidates.length === 0 ? 'Pas d’élu' : 'En attente'
  return (
    <li className="flex min-h-[76px] items-center gap-4 border-b border-line py-3">
      <TeamMasks team={team} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[19px] font-bold">{teamName(team)}</span>
        <span className="block text-[15px] text-muted">{sub}</span>
      </span>
      <span className={who ? 'shrink-0 text-right text-[17px] font-semibold' : 'shrink-0 text-right text-[17px] text-muted'}>{right}</span>
    </li>
  )
}
