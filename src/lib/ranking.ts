/**
 * Retire les joueurs suspendus d'un classement et recalcule les rangs :
 * chaque joueur remonte d'autant de places qu'il y avait de suspendus devant lui
 * (les ex æquo restent ex æquo). Les données en base ne changent pas.
 */
export function withoutSuspended<T extends { participant_id: string; rank: number }>(rows: T[], isSuspended: (id: string) => boolean): T[] {
  const gone = rows.filter((r) => isSuspended(r.participant_id)).map((r) => r.rank)
  if (gone.length === 0) return rows
  return rows
    .filter((r) => !isSuspended(r.participant_id))
    .map((r) => ({ ...r, rank: r.rank - gone.filter((g) => g < r.rank).length }))
}
