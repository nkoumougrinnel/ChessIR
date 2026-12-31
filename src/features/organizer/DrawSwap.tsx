/** Tirage pas encore publié : remplacer un joueur d'un match par un autre du même soir (maquette EchangerJoueur). */
import { useState } from 'react'
import { PageHeader } from '../../components/ui'
import type { Pairing, RoundDraw } from '../../lib/pairing'
import { useChampionship } from '../../state/championship'
import { OrgaTitle } from './parts'

interface Candidate {
  id: string
  /** Son adversaire prévu, ou null s'il est sans adversaire. */
  against: string | null
}

/** Tous les joueurs du soir hors de ce match, du mieux noté au moins bien noté. */
function candidates(round: RoundDraw, match: Pairing, ratingOf: Map<string, number | null>): Candidate[] {
  const list: Candidate[] = round.pairings
    .filter((p) => p !== match)
    .flatMap((p) => [{ id: p.white, against: p.black }, { id: p.black, against: p.white }])
  if (round.bye) list.push({ id: round.bye, against: null })
  return list.sort((a, b) => (ratingOf.get(b.id) ?? 0) - (ratingOf.get(a.id) ?? 0))
}

export function DrawSwap({ round, match, ratingOf, onPick, onBack }: {
  round: RoundDraw
  match: Pairing
  ratingOf: Map<string, number | null>
  onPick: (out: string, inn: string) => void
  onBack: () => void
}) {
  const { nameOf } = useChampionship()
  // La maquette remplace le second joueur du match ; on peut choisir l'autre.
  const [out, setOut] = useState(match.black)
  const stays = out === match.black ? match.white : match.black
  return (
    <div className="pb-6">
      <PageHeader title="" onBack={onBack} />
      <OrgaTitle>Remplacer {nameOf(out)}</OrgaTitle>
      <p className="mt-3 text-[17px] leading-snug text-muted">
        Contre {nameOf(stays)}, note {ratingOf.get(stays) ?? '—'}. Les deux matchs s’échangent.
      </p>
      <button type="button" onClick={() => setOut(stays)} className="mt-2 min-h-11 text-[15px] text-muted underline underline-offset-4">
        Remplacer plutôt {nameOf(stays)}
      </button>
      <ul className="mt-3 border-b border-line">
        {candidates(round, match, ratingOf).map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(out, c.id)} className="flex min-h-[60px] w-full items-center gap-3 border-t border-line py-2 text-left hover:bg-white/[0.03]">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{nameOf(c.id)}</span>
                <span className="block truncate text-[15px] text-muted">{c.against ? `Prévu contre ${nameOf(c.against)}` : 'Sans adversaire'}</span>
              </span>
              <span className="shrink-0 font-display text-[18px] font-extrabold tabular-nums">{ratingOf.get(c.id) ?? '—'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
