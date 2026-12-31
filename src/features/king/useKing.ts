/** Les combats du Roi : chaque combat avec son Ombre, son état et son heure ; ce soir ; le mien. */
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { useNow } from '../../components/challenge'
import { eveningClock } from '../tonight/clock'
import { useShadows } from '../shadows/useShadows'
import { KING_PLACE } from '../shadows/rules'
import { fetchKing } from './api'
import { boutState, boutTime, kingScore, type KingBout } from './rules'

const MINUTE = 60_000

export function useKing() {
  const { session } = useAuth()
  const { tournament, matches, participants, profiles } = useChampionship()
  const { rows } = useShadows()
  const now = useNow(MINUTE)
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchKing>> | null>(null)
  const id = tournament?.id
  const uid = session?.user.id

  const load = useCallback(async () => {
    if (!id) return setData({ bouts: [], watching: false })
    try {
      setData(await fetchKing(id, uid))
    } catch {
      setData((d) => d ?? { bouts: [], watching: false })
    }
  }, [id, uid])
  // Un combat lancé doit apparaître vite : on relit chaque minute.
  useEffect(() => void load(), [load, now])

  const tz = tournament?.timezone ?? 'Africa/Douala'
  const today = eveningClock(new Date(now)).date
  const kingId = rows.find((r) => r.place === KING_PLACE)?.profile_id ?? null
  const items = (data?.bouts ?? []).map((b: KingBout) => {
    const match = matches.find((m) => m.id === b.match_id)
    const shadowId = participants.find((p) => p.id === match?.white_id)?.profile_id ?? null
    return {
      ...b,
      match,
      shadowId,
      shadowName: shadowId ? (profiles.get(shadowId)?.display_name ?? '—') : '—',
      state: boutState(b, match),
      time: boutTime(b.starts_at, tz),
      date: eveningClock(new Date(b.starts_at)).date,
    }
  })
  const tonight = items.filter((b) => b.date === today)
  return {
    loading: data === null,
    reload: load,
    now,
    today,
    watching: data?.watching ?? false,
    bouts: items,
    tonight,
    kingId,
    kingName: kingId ? (profiles.get(kingId)?.display_name ?? 'Le Roi') : 'Le Roi',
    isKing: !!uid && uid === kingId,
    mine: items.find((b) => b.shadowId === uid) ?? null,
    score: kingScore(items.map((b) => b.state)),
  }
}
export type King = ReturnType<typeof useKing>
export type KingItem = King['bouts'][number]
