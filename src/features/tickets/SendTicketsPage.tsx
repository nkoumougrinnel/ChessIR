/** Organisateur : vérifier et envoyer les tickets du prochain soir de duel (maquette EnvoiTickets). */
import { useEffect, useMemo, useState } from 'react'
import { Ticket } from 'lucide-react'
import { EmptyState, ErrorBox, PageHeader, PageLoader, useToast } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { BigButton } from '../participation/ui'
import { sendTickets, type Candidate } from './api'
import { KIND_ORDER, SECTION_TITLE, ticketsTitle, whenLabel, type TicketKind } from './rules'
import { TicketRow } from './TicketRow'
import { useTicketNight } from './useTicketNight'

type Picks = Partial<Record<TicketKind, string[]>>

const proposedPicks = (candidates: Candidate[]): Picks =>
  Object.fromEntries(KIND_ORDER.map((k) => [k, candidates.filter((c) => c.kind === k && c.proposed).map((c) => c.profile_id)]))

export default function SendTicketsPage() {
  const night = useTicketNight()
  const { profiles } = useChampionship()
  const { toast, toastNode } = useToast()
  const [picks, setPicks] = useState<Picks>({})
  const [changing, setChanging] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (night.candidates) setPicks(proposedPicks(night.candidates))
  }, [night.candidates])

  const byId = useMemo(() => new Map((night.candidates ?? []).map((c) => [c.profile_id, c])), [night.candidates])
  const nameOf = (id: string) => profiles.get(id)?.display_name ?? 'Joueur'
  const chosen = KIND_ORDER.flatMap((k) => picks[k] ?? [])

  if (night.error) return <><PageHeader title="" back="/organiser" /><ErrorBox>{night.error}</ErrorBox></>
  if (!night.candidates || !night.sent) return <PageLoader />

  function replace(kind: TicketKind, from: string, to: string | null) {
    setPicks((p) => ({ ...p, [kind]: (p[kind] ?? []).flatMap((id) => (id !== from ? [id] : to ? [to] : [])) }))
    setChanging(null)
  }

  async function send() {
    if (!night.tournamentId) return
    setBusy(true)
    setError(null)
    try {
      const n = await sendTickets(night.tournamentId, night.date, chosen)
      toast(`${n} ticket${n > 1 ? 's' : ''} envoyé${n > 1 ? 's' : ''}`)
      await night.reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  const alreadySent = night.sent.length > 0
  const shown = alreadySent ? night.sent.map((t) => ({ ...t, place: byId.get(t.profile_id)?.place ?? null })) : chosen.map((id) => byId.get(id)!)
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <h1 className="font-display text-[clamp(38px,12.5vw,50px)] leading-[1] font-extrabold tracking-[-2px]">
        {ticketsTitle(alreadySent ? night.sent.length : chosen.length, night.date, night.today)}
      </h1>
      <p className="mt-4 text-[17px] leading-snug text-muted">
        {alreadySent
          ? `Envoyés. Ils ont jusqu'à ${whenLabel(night.date, night.today) === 'demain' ? 'demain ' : ''}midi pour choisir.`
          : "L'app les a choisis sur les 3 derniers matchs de chacun. Tu vérifies, tu envoies."}
      </p>
      {shown.length === 0 && !alreadySent && (
        <div className="mt-8">
          <EmptyState icon={Ticket} title="Personne n'a de ticket">
            Il faut au moins 2 victoires sur ses 3 derniers matchs, et 3 pour viser une Ombre haute.
          </EmptyState>
        </div>
      )}
      {KIND_ORDER.map((kind) => {
        const rows = shown.filter((r) => r.kind === kind)
        if (rows.length === 0) return null
        const others = night.candidates!.filter((c) => c.kind === kind && !chosen.includes(c.profile_id))
        return (
          <section key={kind} className="mt-7">
            <h2 className="border-b border-line pb-3 font-display text-[20px] font-bold">{SECTION_TITLE[kind]}</h2>
            <div className="divide-y divide-line">
              {rows.map((r) => (
                <div key={r.profile_id}>
                  <TicketRow
                    kind={kind}
                    name={nameOf(r.profile_id)}
                    place={r.place}
                    wins={r.wins}
                    played={r.played}
                    action={
                      !alreadySent && (
                        <button onClick={() => setChanging(changing === r.profile_id ? null : r.profile_id)} className="min-h-11 text-[17px] font-medium underline underline-offset-4">
                          Changer
                        </button>
                      )
                    }
                  />
                  {changing === r.profile_id && (
                    <div className="mb-3 rounded-[12px] bg-night-800 px-4 py-1">
                      {others.map((o) => (
                        <button key={o.profile_id} onClick={() => replace(kind, r.profile_id, o.profile_id)} className="block min-h-11 w-full py-2 text-left text-[16px]">
                          {nameOf(o.profile_id)} <span className="text-muted">· {o.wins} sur {o.played}</span>
                        </button>
                      ))}
                      <button onClick={() => replace(kind, r.profile_id, null)} className="block min-h-11 w-full py-2 text-left text-[16px] text-muted">
                        Personne, retirer ce ticket
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}
      {error && <div className="mt-6"><ErrorBox>{error}</ErrorBox></div>}
      {!alreadySent && chosen.length > 0 && (
        <BigButton onClick={send} disabled={busy}>
          {busy ? 'Envoi…' : `Envoyer ${chosen.length > 1 ? `les ${chosen.length} tickets` : 'le ticket'}`}
        </BigButton>
      )}
      {toastNode}
    </div>
  )
}
