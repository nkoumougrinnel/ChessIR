/** Tous mes matchs, toutes saisons confondues (vue `participant_games`). */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { ParticipantGame } from '../../lib/types'
import { useChampionship } from '../../state/championship'

export interface MyGames {
  games: ParticipantGame[]
  /** Participant adverse → profil, pour retrouver le nom dans les saisons passées. */
  opponentProfile: Map<string, string>
}

async function fetchMyGames(profileId: string): Promise<MyGames> {
  const mine = await supabase.from('participants').select('id').eq('profile_id', profileId)
  if (mine.error) throw mine.error
  const ids = mine.data.map((p) => p.id as string)
  if (!ids.length) return { games: [], opponentProfile: new Map() }
  const games = await supabase.from('participant_games').select('*').in('participant_id', ids).order('play_date', { ascending: false })
  if (games.error) throw games.error
  const rows = games.data as ParticipantGame[]
  const opponents = [...new Set(rows.map((g) => g.opponent_id))]
  const opp = opponents.length ? await supabase.from('participants').select('id, profile_id').in('id', opponents) : { data: [], error: null }
  if (opp.error) throw opp.error
  return { games: rows, opponentProfile: new Map((opp.data ?? []).map((p) => [p.id as string, p.profile_id as string])) }
}

/** Recharge quand un match de la saison en cours change. */
export function useMyGames(profileId: string | undefined) {
  const { matches } = useChampionship()
  const [data, setData] = useState<MyGames | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!profileId) return
    let alive = true
    fetchMyGames(profileId)
      .then((d) => alive && (setData(d), setError(false)))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [profileId, matches])
  return { data, error }
}
