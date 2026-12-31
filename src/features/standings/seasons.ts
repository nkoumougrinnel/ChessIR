/** Les saisons (un championnat par mois) : liste et nom du mois. */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Tournament } from '../../lib/types'
import { TIMEZONE } from '../tonight/clock'

const MONTH = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, month: 'long' })

/** Une saison peut démarrer quelques jours avant le 1er (décembre a commencé le 29 novembre). */
const EARLY_START_DAYS = 5
const DAY_MS = 86_400_000

/** « décembre », « janvier » : le mois de la saison, même si elle a démarré fin du mois d'avant. */
export function seasonMonth(t: Tournament): string {
  return MONTH.format(new Date(new Date(t.started_at ?? t.created_at).getTime() + EARLY_START_DAYS * DAY_MS))
}

/** « Janvier 2027 » : le mois et l'année de la saison. */
export function seasonTitle(t: Tournament): string {
  const d = new Date(new Date(t.started_at ?? t.created_at).getTime() + EARLY_START_DAYS * DAY_MS)
  return capitalize(`${MONTH.format(d)} ${d.getUTCFullYear()}`)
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

/** Le mois qui suit une saison : « janvier » après décembre. */
export function nextSeasonMonth(t: Tournament): string {
  const d = new Date(new Date(t.started_at ?? t.created_at).getTime() + EARLY_START_DAYS * DAY_MS)
  return MONTH.format(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 15)))
}
