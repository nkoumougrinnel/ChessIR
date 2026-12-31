/**
 * Le duel de fin de saison du moment : dimanche (élus) ou mercredi (titres), avec le choix
 * qui s'ouvre avant (dimanche midi, mardi 18 h). Qui choisit, les cibles, les duels du soir.
 */
import { useCallback, useEffect, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { useNow } from '../../components/challenge'
import { eveningClock } from '../tonight/clock'
import { fetchNightDuels, type NightDuel } from '../tickets/api'
import { fetchRound, fetchWindow, settleTitles } from './api'
import { TITLE_ROUNDS, titlePhase, type TitleRound, type TitleWindow } from './rules'

const MINUTE = 60_000
type RoundData = Awaited<ReturnType<typeof fetchRound>> & { duels: NightDuel[] }

export function useTitleNight() {
  const { tournament, weeks, me, matches, participants, roundById } = useChampionship()
  const now = useNow(MINUTE)
  const id = tournament?.id
  const hasTeams = weeks.some((w) => w.kind === 'teams')
  const [windows, setWindows] = useState<Partial<Record<TitleRound, TitleWindow | null>> | null>(null)
  const [data, setData] = useState<RoundData | null>(null)

  useEffect(() => {
    if (!id || !hasTeams) return setWindows({})
    Promise.all(TITLE_ROUNDS.map((r) => fetchWindow(id, r))).then(
      ([elus, titres]) => setWindows({ elus, titres }),
      () => setWindows({}),
    )
  }, [id, hasTeams])

  const today = eveningClock(new Date(now)).date
  // Le soir du duel, ou pendant le choix qui le précède.
  const round =
    TITLE_ROUNDS.find((r) => {
      const w = windows?.[r]
      return !!w && (w.play_date === today || titlePhase(now, w) === 'choose')
    }) ?? null
  const window = round ? (windows?.[round] ?? null) : null
  const phase = titlePhase(now, window)

  const load = useCallback(async () => {
    if (!id || !round || !window) return setData(null)
    try {
      const [r, duels] = await Promise.all([fetchRound(id, round), fetchNightDuels(id, window.play_date)])
      setData({ ...r, duels })
    } catch {
      setData(null)
    }
  }, [id, round, window])
  useEffect(() => void load(), [load])

  // Après 15 h, le premier qui passe déclenche l'attribution.
  const kind = round === 'elus' ? 'elected' : 'title'
  const duels = (data?.duels ?? []).filter((d) => d.kind === kind)
  useEffect(() => {
    if (phase === 'set' && id && round && data && duels.length === 0) settleTitles(id, round).then(load, () => undefined)
  }, [phase, id, round, data, duels.length, load])

  const myId = me?.profile_id
  const matchOf = (d: NightDuel) => {
    const black = participants.find((p) => p.profile_id === d.target)?.id
    return matches.find((m) => m.stage === 'duel' && m.black_id === black && roundById.get(m.round_id)?.play_date === window?.play_date)
  }
  const myDuel = duels.find((d) => d.attacker === myId || d.target === myId) ?? null
  return {
    loading: windows === null || (!!round && data === null),
    round,
    phase,
    window,
    today,
    reload: load,
    choosers: data?.choosers ?? [],
    targets: data?.targets ?? [],
    myPicks: data?.myPicks ?? null,
    meChooser: data?.choosers.find((c) => c.profile_id === myId) ?? null,
    duels,
    myDuel,
    matchOf,
  }
}
export type TitleNight = ReturnType<typeof useTitleNight>
