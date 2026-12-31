/** Partager mon masque, une distinction, mon mois (maquettes PartagerMasque, PartagerDistinction, PartagerBilan). */
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchEarnedIds } from '../distinctions/api'
import { DECEMBER, JANUARY } from '../distinctions/rules'
import { maskFor, placeLabel } from '../shadows/rules'
import { distinctionPoster, maskPoster, monthPoster } from './posters'
import { monthLabel, ratingDelta } from './rules'
import { seasonMonth } from '../standings/seasons'
import { SharePage, type ShareSpec } from './SharePage'
import { usePosterPlayer } from './usePosterPlayer'

const EDITION_MONTH: Record<string, string> = { [JANUARY]: 'Janvier 2027', [DECEMBER]: 'Décembre 2026' }
const EDITION_KICKER: Record<string, string> = { [JANUARY]: 'Distinction de janvier', [DECEMBER]: 'Distinction de décembre' }

export function ShareMaskPage() {
  const { profile } = useAuth()
  const people = usePosterPlayer()
  const me = profile ? people.ofProfile(profile.id, profile.display_name) : null
  const spec = useMemo<ShareSpec | null>(() => {
    if (!me || me.place == null || people.loading) return null
    const place = me.place
    const line = `${maskFor(place).name}, ${placeLabel(place)} place`
    return {
      title: 'Partager mon masque',
      filename: 'chessir-masque.png',
      text: `${me.name} porte maintenant le masque de l’${maskFor(place).name}.`,
      note: 'Pour un sticker, enregistre l’image, puis touche « Créer » dans WhatsApp.',
      saveLabel: 'Enregistrer pour un sticker',
      build: () => maskPoster({ place, name: me.name, line, month: monthLabel() }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.place, people.loading, people.key])
  if (people.loading) return <PageLoader />
  if (me?.place == null) return <><PageHeader title="" back /><ErrorBox>Tu n’as pas de masque en ce moment.</ErrorBox></>
  return <SharePage spec={spec} />
}

export function ShareDistinctionPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { achievements } = useChampionship()
  const [earned, setEarned] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (profile) fetchEarnedIds(profile.id).then(setEarned, () => setEarned(new Set()))
  }, [profile])
  const a = achievements.find((x) => x.id === id)
  const spec = useMemo<ShareSpec | null>(() => {
    if (!a || !profile) return null
    return {
      title: 'Partager une distinction',
      filename: 'chessir-distinction.png',
      text: `${profile.display_name} : ${a.name} !`,
      note: 'Tu choisis laquelle montrer en la touchant dans ta liste.',
      build: () =>
        distinctionPoster({
          kicker: EDITION_KICKER[a.edition ?? ''] ?? 'Distinction',
          shape: a.edition === JANUARY ? 'shield' : 'hex',
          icon: a.icon,
          name: a.name,
          player: profile.display_name,
          month: EDITION_MONTH[a.edition ?? ''] ?? monthLabel(),
        }),
    }
  }, [a, profile])
  if (!earned) return <PageLoader />
  if (!a || !earned.has(a.id)) return <><PageHeader title="" back /><ErrorBox>Tu n’as pas encore cette distinction.</ErrorBox></>
  return <SharePage spec={spec} />
}

export function ShareMonthPage() {
  const { profile } = useAuth()
  const { me, standings, matches, achievements, tournament } = useChampionship()
  const people = usePosterPlayer()
  const [earned, setEarned] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (profile) fetchEarnedIds(profile.id).then(setEarned, () => setEarned(new Set()))
  }, [profile])
  const spec = useMemo<ShareSpec | null>(() => {
    if (!profile || !me || !earned || people.loading) return null
    const row = standings.find((s) => s.participant_id === me.id)
    const first = matches.find((m) => m.stage == null && (m.white_id === me.id || m.black_id === me.id))
    const firstRating = first ? (first.white_id === me.id ? first.white_rating_at_draw : first.black_rating_at_draw) : null
    const stats: Array<[string, string]> = [
      [row ? placeLabel(row.rank) : '—', 'place'],
      [String(row?.wins ?? 0), (row?.wins ?? 0) > 1 ? 'victoires' : 'victoire'],
      [ratingDelta(me.rating, firstRating ?? null) ?? '—', 'note'],
    ]
    const icons = achievements.filter((x) => x.edition === JANUARY && earned.has(x.id)).map((x) => x.icon)
    const player = people.ofProfile(profile.id, profile.display_name)
    const month = tournament ? seasonMonth(tournament) : 'mois'
    return {
      title: `Mon mois de ${month}`,
      filename: 'chessir-mon-mois.png',
      text: `Mon mois sur Chess IR : ${stats[0][0]} place, ${stats[1][0]} ${stats[1][1]}.`,
      note: 'Offert à tout le monde le dernier jour du mois.',
      build: () => monthPoster({ title: `Mon ${month}`, player, stats, icons, month: monthLabel() }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, me, earned, people.loading, people.key])
  if (!me) return <><PageHeader title="" back /><ErrorBox>Tu ne joues pas ce mois-ci.</ErrorBox></>
  return <SharePage spec={spec} />
}
