/** Onglet Organiser, pendant le vote : combien ont voté, et le lien vers le suivi (maquette OrgaVote). */
import { Link } from 'react-router-dom'
import { useElection } from './useElection'

export function VoteBlock() {
  const e = useElection()
  if (e.phase !== 'open') return null
  const cast = e.turnout.reduce((n, t) => n + t.cast_votes, 0)
  const voters = e.turnout.reduce((n, t) => n + t.voters, 0)
  return (
    <section className="border-b border-line py-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold">Le vote de l’élu</h2>
        <span className="shrink-0 text-[16px] text-muted">{cast} sur {voters} ont voté</span>
      </div>
      <Link to="/organiser/vote" className="mt-4 flex h-12 w-full items-center justify-center rounded-[12px] border-2 border-night-400 text-[17px] font-semibold">Suivre le vote</Link>
    </section>
  )
}
