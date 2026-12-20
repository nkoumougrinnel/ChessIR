/**
 * DECEMBER CROWN : calendrier des 4 phases (affichage de l'Accueil).
 * La phase en cours vient de `tournaments.phase` (source de vérité, pilotée par l'admin) ;
 * les dates servent à la frise et aux comptes à rebours.
 */
import type { Tournament, TournamentPhase } from './types'
import { parseDay, toIsoDay } from './format'

export interface PhaseInfo {
  key: TournamentPhase
  label: string
  short: string
  start: string
  end: string
  pitch: string
}

export const CROWN_PHASES: PhaseInfo[] = [
  {
    key: 'qualifications',
    label: 'Qualifications',
    short: 'Qualifs',
    start: '2026-11-30',
    end: '2026-12-06',
    pitch: 'Chaque partie fait bouger ta note Chess IR : elle décidera de ton rang d’équipe et de ta qualification pour Noël.',
  },
  {
    key: 'teams',
    label: 'Guerre des Équipes',
    short: 'Équipes',
    start: '2026-12-07',
    end: '2026-12-20',
    pitch: '4 équipes de 5, formées par note. Chaque joueur affronte le joueur de même rang des équipes adverses.',
  },
  {
    key: 'christmas',
    label: 'La Survie de Noël',
    short: 'Noël',
    start: '2026-12-21',
    end: '2026-12-25',
    pitch: 'La Survie : 6 tours, 3 cœurs chacun. Les 8 derniers debout deviennent les Rois, les autres jouent la Coupe des Challengers. Finales le 25.',
  },
  {
    key: 'crowns',
    label: 'Course aux Couronnes',
    short: 'Couronnes',
    start: '2026-12-26',
    end: '2026-12-31',
    pitch: 'Le Roi et le Champion des Challengers portent une couronne. Gagne un ticket, défie le porteur, prends-la. Le 31 : le Choc entre les deux porteurs.',
  },
]

/** Ce championnat est-il DECEMBER CROWN (en cours ou terminé) ? */
export function isCrownTournament(t: Tournament | null | undefined): boolean {
  if (!t || t.status === 'draft') return false
  const started = (t.started_at ?? t.created_at ?? '').slice(0, 10)
  return started >= '2026-11-25' && started <= CROWN_PHASES[3].end
}

/** DECEMBER CROWN en cours (frise, cartes de phase). */
export function isCrownEvent(t: Tournament | null | undefined): boolean {
  return !!t && t.status === 'active' && isCrownTournament(t)
}

export function todayIso(): string {
  return toIsoDay(new Date())
}

/** Nombre de jours entiers entre aujourd'hui et une date (négatif si passée). */
export function daysUntil(iso: string, from = todayIso()): number {
  return Math.round((parseDay(iso).getTime() - parseDay(from).getTime()) / 86_400_000)
}

export function phaseIndex(phase: TournamentPhase | null | undefined): number {
  return Math.max(0, CROWN_PHASES.findIndex((p) => p.key === phase))
}

export function countdownLabel(days: number): string {
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'demain'
  return `dans ${days} j`
}
