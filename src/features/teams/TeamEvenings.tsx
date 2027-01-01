/**
 * Les soirs d'équipes autour de mes parties (maquettes EquipeAnnonce, EquipeRepos, SoirExempt,
 * RencontreDirect, RencontreFin, RencontrePerdue, RencontreNulle, FinEquipes, FinEquipesAutre).
 */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { InfoRows, TextLink } from '../participation/ui'
import { useShadows } from '../shadows/useShadows'
import { maskFor } from '../shadows/rules'
import { dayLabel } from '../organizer/rules'
import { addDays } from '../draw/useWeekDraw'
import { nextWeekday } from '../tonight/Rest'
import { Band, Sub } from '../tonight/parts'
import type { Meeting } from './meetings'
import { boardWinner, legsLeft, pts, sideOf, theTeam } from './night'
import { MeetingCard, TeamMasks } from './parts'
import { TEAM_COUNT, TIE_DRAW_POINTS, TIE_WIN_POINTS } from './rules'
import { useMyTeam } from './useMyTeam'
import { useHoursOn } from '../tonight/useHours'

const GOLD = 'btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]'
const Gold = ({ to, children }: { to: string; children: string }) => <Link to={to} className={GOLD}>{children}</Link>
const Under = ({ to, children }: { to: string; children: string }) => <div className="mt-4 flex justify-center"><TextLink to={to}>{children}</TextLink></div>
const STANDINGS = '/classement?onglet=equipes'
const plural = (n: number, word: string) => `${pts(n)} ${word}${n > 1 ? 's' : ''}`

/** « Mardi 19, 22 h », pour la prochaine rencontre. */
const when = (m: Meeting | null, hour: (date: string) => string) => (m ? `${dayLabel(m.date)}, ${hour(m.date)}` : 'La semaine est finie')

/** Équipes publiées, avant le premier soir (maquette EquipeAnnonce). */
export function TeamAnnounce() {
  const t = useMyTeam()
  const { nameOf, profileOf } = useChampionship()
  const { rows } = useShadows()
  const mates = (t.teams.find((x) => x.number === t.team)?.members ?? []).filter((id) => id !== t.me?.id)
  const role = (id: string) => {
    const place = rows.find((r) => r.profile_id === profileOf(id)?.id)?.place
    return place != null ? maskFor(place).name : 'Éveillé'
  }
  return (
    <>
      <Band>
        <TeamMasks team={t.team!} size={120} />
        <h1 className="mt-6 font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2px]">Tu joues pour {theTeam(t.team!)}</h1>
      </Band>
      <h2 className="mt-6 font-display text-[22px] font-bold">Avec toi</h2>
      <ul className="mt-3">
        {mates.map((id) => (
          <li key={id} className="flex min-h-[52px] items-center justify-between gap-4 border-t border-line">
            <span className="truncate text-[17px] font-semibold">{nameOf(id)}</span>
            <span className="shrink-0 text-[15px] text-muted">{role(id)}</span>
          </li>
        ))}
      </ul>
      <Gold to="/equipe">Voir mon équipe</Gold>
      <Under to={STANDINGS}>{`Voir les ${TEAM_COUNT} équipes`}</Under>
    </>
  )
}

/** Mon adversaire à la prochaine rencontre : « De Ben, note 1130 ». */
function useNextOpponent() {
  const t = useMyTeam()
  const { nameOf, participantById } = useChampionship()
  const id = t.next ? t.opponentIn(t.next) : null
  if (!t.next) return '—'
  return id ? `${nameOf(id)}, note ${participantById.get(id)?.rating ?? '—'}` : `Personne : ${TIE_WIN_POINTS} points pour toi`
}

/** Pas de rencontre ce soir (maquette EquipeRepos). */
export function TeamRest() {
  const { startOn } = useHoursOn()
  const t = useMyTeam()
  const opponent = useNextOpponent()
  const last = t.last
  let line = ''
  if (last) {
    const s = sideOf(last, t.team!)
    const verb = !last.score.finished ? 'n’a pas fini sa rencontre' : s.mine > s.theirs ? 'a gagné' : s.mine < s.theirs ? 'a perdu' : 'a fait match nul'
    const day = last.date === addDays(t.date, -1) ? 'hier' : nextWeekday(last.date)
    line = `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${theTeam(t.team!)} ${verb}${last.score.finished ? ` ${pts(s.mine)} – ${pts(s.theirs)}` : ''}.`
  }
  return (
    <>
      <Band>
        <TeamMasks team={t.team!} size={96} />
        <h1 className="mt-6 font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2px]">Repos ce soir</h1>
        {line && <Sub>{line}</Sub>}
      </Band>
      <InfoRows
        rows={[
          ['Prochaine rencontre', when(t.next, startOn)],
          ...(t.next ? ([['Contre', theTeam(sideOf(t.next, t.team!).opponent, true)], ['Ton adversaire', opponent]] as Array<[string, string]>) : []),
        ]}
      />
      <Gold to="/equipe">Voir mon équipe</Gold>
      <Under to={STANDINGS}>Voir le classement des équipes</Under>
    </>
  )
}

/** Personne à mon échiquier en face (maquette SoirExempt). */
export function TeamBye() {
  const { startOn } = useHoursOn()
  const t = useMyTeam()
  const m = t.tonight!
  const other = sideOf(m, t.team!).opponent
  const count = t.teams.find((x) => x.number === other)?.members.length ?? 0
  return (
    <>
      <Band>
        <TeamMasks team={other} size={96} />
        <h1 className="mt-6 font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2px]">Personne en face</h1>
        <Sub>{theTeam(other, true)} n’a que {count} joueurs.</Sub>
      </Band>
      <InfoRows
        rows={[
          ['Pour toi', `${TIE_WIN_POINTS} points au général`],
          ['Pour l’équipe', '1 – 1 sur ton échiquier'],
          ['Ton prochain match', when(t.next, startOn)],
        ]}
      />
      <Gold to={`/rencontres/${m.night}/${m.home}`}>Suivre mon équipe</Gold>
      <Under to="/regles">Voir les règles</Under>
    </>
  )
}

/** Mon échiquier est décidé, la rencontre continue (maquette RencontreDirect). */
export function MeetingGoingOn() {
  const t = useMyTeam()
  const m = t.tonight!
  const left = legsLeft(m)
  return (
    <>
      <MeetingCard m={m} />
      <h2 className="mt-6 font-display text-[clamp(32px,10vw,40px)] leading-none font-extrabold tracking-[-1.5px]">Ton match est fini</h2>
      <p className="mt-3 text-[16px] text-muted">
        Il reste {plural(left, 'partie')} à tes coéquipiers. Le score bouge tout seul, et on te prévient à la fin.
      </p>
      <Under to="/equipe">Voir mon équipe</Under>
    </>
  )
}

/** La rencontre est finie (maquettes RencontreFin, RencontrePerdue, RencontreNulle). */
export function MeetingOver() {
  const { startOn } = useHoursOn()
  const t = useMyTeam()
  const m = t.tonight!
  const s = sideOf(m, t.team!)
  const b = t.boardIn(m)
  const w = b ? boardWinner(b) : null
  const myPoints = w === 'tie' ? TIE_DRAW_POINTS : w && (w === 'home') === s.home ? TIE_WIN_POINTS : 0
  const suite = t.next ? ` La suite ${nextWeekday(t.next.date)}, ${startOn(t.next.date)}.` : ''
  const share = `/partager/rencontre/${m.night}/${m.home}`
  const won = s.mine > s.theirs
  const title = won ? `${theTeam(t.team!, true)} gagne` : s.mine < s.theirs ? `${theTeam(s.opponent, true)} gagne` : 'Égalité'
  return (
    <>
      <MeetingCard m={m} />
      <h2 className="mt-6 font-display text-[clamp(32px,10vw,40px)] leading-none font-extrabold tracking-[-1.5px]">{title}</h2>
      <p className="mt-3 text-[16px] text-muted">
        {won ? `Et ${plural(myPoints, 'point')} pour toi au classement général.` : `${plural(myPoints, 'point')} pour toi.${suite}`}
      </p>
      {won ? (
        <>
          <Gold to={share}>Partager la rencontre</Gold>
          <Under to={STANDINGS}>Voir le classement des équipes</Under>
        </>
      ) : (
        <>
          <Gold to={STANDINGS}>Voir le classement des équipes</Gold>
          <Under to={share}>Partager la rencontre</Under>
        </>
      )}
    </>
  )
}
