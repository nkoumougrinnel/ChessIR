/**
 * Les soirs des duels de fin de saison, à l'écran Ce soir : l'élu choisit, puis avant 22 h
 * l'attaque ou la défense, après le duel le résultat ; ceux qui ne jouent pas voient la liste.
 * Pendant la partie (défi, direct, confirmation), l'écran ordinaire du match reste.
 */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { TonightHeader } from '../tonight/parts'
import type { TonightMatch } from '../tonight/useTonight'
import { isDuel, maskMoment } from '../tickets/duel'
import { NightList } from './NightList'
import { ChosenScreen, DuelAfter, DuelEve } from './TitleScreens'
import { useNextMatch } from './useNextMatch'
import type { TitleNight } from './useTitleNight'

export type TitleMoment = 'chosen' | 'eve' | 'after' | 'list'

/** Ce que le duel de fin de saison montre maintenant, ou null (l'écran ordinaire). */
export function titleMoment(n: TitleNight, state: string, tonight: TonightMatch | null): TitleMoment | null {
  if (!n.round || n.loading) return null
  if (n.round === 'elus' && n.phase === 'choose') return n.meChooser ? 'chosen' : null
  if (n.phase !== 'set' || n.today !== n.window?.play_date) return null
  if (tonight && isDuel(tonight.match) && n.myDuel) {
    if (state === 'day') return 'eve'
    const moment = state === 'done' ? maskMoment(tonight.match, tonight.color) : null
    // L'élu (gagné ou non) et l'Ombre basse tombée ont leur écran ; les autres gardent les écrans du masque.
    if (state === 'done' && (tonight.color === 'white' || (n.round === 'elus' && moment === 'lost'))) return 'after'
    return null
  }
  return (state === 'rest' || state === 'no-draw') && n.duels.length > 0 ? 'list' : null
}

export function TitleTonight({ n, moment, tonight, now, team }: { n: TitleNight; moment: TitleMoment; tonight: TonightMatch | null; now: number; team: number | null }) {
  const next = useNextMatch(n.window?.play_date ?? n.today)
  return (
    <>
      <TonightHeader now={now} band="night" />
      {moment === 'chosen' && team && <ChosenScreen team={team} picked={!!n.myPicks} />}
      {moment === 'eve' && <DuelEve tm={tonight!} night={n} />}
      {moment === 'after' && <DuelAfter tm={tonight!} night={n} />}
      {moment === 'list' && <NightList night={n} nextMatch={next} />}
    </>
  )
}

/** Mardi soir : l'Ombre basse classe les hautes avant mercredi 15 h (lien vers ChoixHaute). */
export function TitleChoiceCard({ n }: { n: TitleNight }) {
  if (n.round !== 'titres' || n.phase !== 'choose' || !n.meChooser) return null
  return (
    <Link to="/duels-fin/titres/choix" className="mt-4 flex min-h-[64px] items-center gap-3 rounded-[16px] bg-night-800 px-5 py-4">
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{n.myPicks ? 'Ton ordre est enregistré' : 'Mercredi, tu défies une Ombre haute'}</span>
        <span className="block text-[15px] text-muted">{n.myPicks ? 'Tu peux le changer avant mercredi 15 h' : 'Classe-les avant mercredi 15 h'}</span>
      </span>
      <ChevronRight size={20} />
    </Link>
  )
}
