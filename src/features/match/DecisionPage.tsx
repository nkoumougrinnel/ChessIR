/** /matchs/:id/decision : ce que l'organisateur a décidé sur un match, et pourquoi (écran Decision). */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import * as api from '../../lib/api'
import type { MatchLog, MatchResult } from '../../lib/types'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { whatsappLink } from '../participation/phone'
import { InfoRows } from '../participation/ui'
import { OutlineLink } from '../tonight/parts'

const DECISIONS = new Set(['admin_set', 'admin_unplayed', 'admin_reset'])

export default function DecisionPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { matches, nameOf, participantById, organizerWhatsapp } = useChampionship()
  const [log, setLog] = useState<MatchLog[] | null>(null)
  const match = matches.find((m) => m.id === id)

  useEffect(() => {
    if (id) api.fetchMatchLog(id).then(setLog).catch(() => setLog([]))
  }, [id])

  if (!log) return <PageLoader />
  const decision = [...log].reverse().find((l) => DECISIONS.has(l.action))
  const header = <PageHeader title="" back />
  if (!match || !decision) return <>{header}<ErrorBox>L'organisateur n'a pris aucune décision sur ce match.</ErrorBox></>

  const white = nameOf(match.white_id)
  const black = nameOf(match.black_id)
  const winnerOf = (r: MatchResult) => (r === 'white_win' ? white : black)
  const [what, points] =
    decision.action === 'admin_set' && decision.result
      ? decision.result === 'draw'
        ? ['Partie nulle', '+1 chacun']
        : [`Victoire de ${winnerOf(decision.result)}`, `+3 pour ${winnerOf(decision.result)}`]
      : decision.action === 'admin_unplayed'
        ? ['Match non joué', 'Aucun']
        : ['À rejouer', 'Aucun pour l’instant']
  const myId = [...participantById.values()].find((p) => p.profile_id === profile?.id)?.id
  const other = myId === match.white_id ? black : myId === match.black_id ? white : null

  return (
    <>
      {header}
      <h1 className="font-display text-[clamp(40px,12vw,52px)] leading-[1.02] font-extrabold tracking-[-2px]">Décision de l'organisateur</h1>
      <InfoRows rows={[['Match', `${white} contre ${black}`], ['Décision', what], ['Points', points]]} />
      {decision.comment && (
        <section className="mt-7">
          <h2 className="font-display text-[22px] font-bold">Sa raison</h2>
          <p className="mt-2 text-[17px] leading-snug">« {decision.comment} »</p>
          {other && <p className="mt-2 text-[15px] text-muted">{other} lit la même chose que toi.</p>}
        </section>
      )}
      <Link to="/" className="btn-gold mt-8 h-[58px] w-full rounded-[14px] font-display text-[20px]">J'ai compris</Link>
      {organizerWhatsapp && <OutlineLink href={whatsappLink(organizerWhatsapp)}>Lui répondre sur WhatsApp</OutlineLink>}
    </>
  )
}
