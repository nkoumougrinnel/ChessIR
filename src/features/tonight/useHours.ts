/** L'heure d'un soir donné : celle de son tirage, ou le réglage en cours pour un soir pas encore tiré. */
import { useCallback } from 'react'
import { useChampionship } from '../../state/championship'
import { hourLabel, hoursOf, type Hours } from './clock'

export function useHoursOn() {
  const { rounds, matchHours } = useChampionship()
  const hoursOn = useCallback(
    (date: string | null | undefined): Hours => {
      const round = date ? (rounds.find((r) => r.play_date === date && r.number <= 3) ?? rounds.find((r) => r.play_date === date)) : null
      return round ? hoursOf(round) : matchHours
    },
    [rounds, matchHours],
  )
  /** « 22 h » pour ce soir-là. */
  const startOn = useCallback((date: string | null | undefined) => hourLabel(hoursOn(date).start), [hoursOn])
  return { hoursOn, startOn }
}
