/**
 * Les duels de fin de saison vus par l'écran : dimanche les élus défient les Ombres basses,
 * mercredi les basses défient les hautes. Fonctions pures, testées dans tests/titles.test.ts.
 */
import { LAST_HIGH_PLACE, SHADOW_COUNT } from '../shadows/rules'

export type TitleRound = 'elus' | 'titres'
export const TITLE_ROUNDS: TitleRound[] = ['elus', 'titres']

export interface TitleWindow {
  play_date: string
  opens: string
  closes: string
}
export interface Chooser {
  profile_id: string
  /** 1 : servi en premier. */
  serve: number
  /** null : un élu (Éveillé). */
  place: number | null
}
export interface Target {
  place: number
  profile_id: string
}

/** Les places qu'on peut défier : les basses le dimanche, les hautes le mercredi. */
export const targetPlaces = (round: TitleRound) =>
  round === 'elus'
    ? Array.from({ length: SHADOW_COUNT - LAST_HIGH_PLACE }, (_, i) => LAST_HIGH_PLACE + 1 + i)
    : Array.from({ length: LAST_HIGH_PLACE }, (_, i) => i + 1)

/** Avant l'ouverture du choix, pendant, puis après 15 h (les duels sont fixés). */
export function titlePhase(now: number, w: TitleWindow | null): 'none' | 'before' | 'choose' | 'set' {
  if (!w) return 'none'
  if (now < Date.parse(w.opens)) return 'before'
  return now < Date.parse(w.closes) ? 'choose' : 'set'
}

/** Toucher une Ombre l'ajoute à la fin de mon ordre ; la toucher encore l'en retire. */
export const togglePick = (order: number[], place: number) =>
  order.includes(place) ? order.filter((p) => p !== place) : [...order, place]

/**
 * « Ton équipe a gagné la semaine : tu es servi en premier. », « Ton équipe est 4e de la semaine : tu es servi en 2e. »,
 * « Tu es la 9e Ombre : tu es servi en 3e. » (une équipe sans élu ne passe pas son tour aux autres).
 */
export function servedLine(round: TitleRound, serve: number, place: number | null, teamRank: number | null): string {
  const order = serve === 1 ? 'premier' : `${serve}e`
  if (round === 'titres') return `Tu es la ${place}e Ombre : tu es servi en ${order}.`
  const team = teamRank === 1 ? 'Ton équipe a gagné la semaine' : teamRank ? `Ton équipe est ${teamRank}e de la semaine` : 'Ton équipe'
  return `${team} : tu es servi en ${order}.`
}

/** « ton premier choix », « ton 2e choix », ou « choisi par l'app ». */
export function choiceLine(picks: number[] | null, place: number): string {
  const i = picks?.indexOf(place) ?? -1
  if (i < 0) return 'choisi par l’app'
  return i === 0 ? 'ton premier choix' : `ton ${i + 1}e choix`
}

/** Le duel est réglé : validé, ou tranché par l'organisateur. */
export const settled = (m: { status: string; result: string | null } | undefined) => !!m && m.status === 'validated' && !!m.result

/** « 1 masque change de main », « 3 masques changent de main », « Aucun masque ne change de main ». */
export function handsLine(changes: number): string {
  if (changes === 0) return 'Aucun masque ne change de main'
  return changes === 1 ? '1 masque change de main' : `${changes} masques changent de main`
}
