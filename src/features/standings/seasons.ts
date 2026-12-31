/** Les saisons (un championnat par mois) : liste et nom du mois. */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { isCrownTournament } from '../../lib/phases'
import type { Tournament } from '../../lib/types'
import { TIMEZONE } from '../tonight/clock'

const MONTH = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, month: 'long' })

/** « décembre », « janvier ». DECEMBER CROWN a commencé fin novembre : il reste « décembre ». */
export function seasonMonth(t: Tournament): string {
  if (isCrownTournament(t)) return 'décembre'
  return MONTH.format(new Date(t.started_at ?? t.created_at))
}

export const capitalize = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`

/** Championnats lancés, du plus récent au plus ancien. */
export async function fetchSeasons(): Promise<Tournament[]> {
  const { data, error } = await supabase
    .from('tournaments')
    .select('*')
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as Tournament[]
}

export function useSeasons() {
  const [seasons, setSeasons] = useState<Tournament[] | null>(null)
  useEffect(() => {
    let alive = true
    fetchSeasons()
      .then((s) => alive && setSeasons(s))
      .catch(() => alive && setSeasons([]))
    return () => {
      alive = false
    }
  }, [])
  return seasons
}
