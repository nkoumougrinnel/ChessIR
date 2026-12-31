/** Organisateur : toutes ses décisions de la saison, sur les matchs et sur les joueurs, avec leur raison (maquette Decisions). */
import { useEffect, useState } from 'react'
import { Gavel } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import type { MatchLog } from '../../lib/types'
import { EmptyState, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { TIMEZONE } from '../tonight/clock'
import { nextWeekday } from '../tonight/Rest'
import { fetchDecisionLog, fetchOrganizerDecisions, type OrganizerDecision } from './api'
import { maskFor, maskNoun } from '../shadows/rules'
import { DECISION_ACTIONS, decisionLine, playerDecisionLine } from './decisions'
import { OrgaTitle } from './parts'

/** Ce qui donnait déjà un résultat au match avant une décision. */
const RESULT_ACTIONS = ['declare', 'detect', 'admin_set', 'link_game'] as const
interface Entry {
  id: string
  at: string
  actor: string | null
  title: string
  body: string
}

const DAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const dayOf = (iso: string) => {
  const s = DAY.format(new Date(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export default function DecisionsPage() {
  const { matches, roundById, nameOf, profiles, tournament } = useChampionship()
  const [log, setLog] = useState<MatchLog[] | null>(null)
  const [onPlayers, setOnPlayers] = useState<OrganizerDecision[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    fetchDecisionLog([...new Set([...DECISION_ACTIONS, ...RESULT_ACTIONS])]).then(setLog, () => setError(true))
    if (tournament) fetchOrganizerDecisions(tournament.id).then(setOnPlayers, () => setError(true))
  }, [tournament])

  const header = (
    <>
      <PageHeader title="" back="/organiser" />
      <OrgaTitle>Décisions</OrgaTitle>
      <p className="mt-3 text-[17px] leading-snug text-muted">Les joueurs concernés voient chaque décision et sa raison.</p>
    </>
  )
  if (error) return <>{header}<ErrorBox>Impossible de charger les décisions. Vérifie ta connexion.</ErrorBox></>
  if (!log || !onPlayers) return <PageLoader />

  const byId = new Map(matches.map((m) => [m.id, m]))
  const isOrganizer = (id: string | null) => !!id && profiles.get(id)?.role === 'admin'
  const onMatches = log.filter((l) => (DECISION_ACTIONS as readonly string[]).includes(l.action) && byId.has(l.match_id) && isOrganizer(l.actor_id))
  // Une seule liste, de la plus récente à la plus ancienne : décisions sur les matchs et sur les joueurs.
  const decisions: Entry[] = [
    ...onMatches.map((d) => {
      const m = byId.get(d.match_id)!
      const hadResult = log.some((l) => l.match_id === d.match_id && l.created_at < d.created_at && (RESULT_ACTIONS as readonly string[]).includes(l.action))
      const playDate = roundById.get(m.round_id)?.play_date
      const line = decisionLine(d, { white: nameOf(m.white_id), black: nameOf(m.black_id), playWeekday: playDate ? nextWeekday(playDate) : '', hadResult })
      return { id: d.id, at: d.created_at, actor: d.actor_id, ...line }
    }),
    ...onPlayers.map((d) => {
      const place = d.kind === 'suspend' && d.detail ? Number(d.detail) : null
      const line = playerDecisionLine(d, profiles.get(d.profile_id)?.display_name ?? '?', place ? maskNoun(maskFor(place).name) : undefined)
      return { id: d.id, at: d.created_at, actor: d.actor_id, ...line }
    }),
  ].sort((a, b) => b.at.localeCompare(a.at))

  return (
    <div className="pb-6">
      {header}
      {decisions.length === 0 ? (
        <div className="mt-8"><EmptyState icon={Gavel} title="Aucune décision pour l’instant">Chaque décision prise sur un match s’affichera ici.</EmptyState></div>
      ) : (
        <ul className="mt-5 border-b border-line">
          {decisions.map((d) => (
            <li key={d.id} className="border-t border-line py-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[17px] font-semibold">{d.title}</p>
                <p className="shrink-0 text-[15px] text-muted">{dayOf(d.at)}</p>
              </div>
              <p className="mt-1 text-[16px] leading-snug text-muted">{d.body}</p>
              {d.actor && <p className="mt-1 text-[16px] text-gold-400">{profiles.get(d.actor)?.display_name}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
