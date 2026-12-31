/** Profil d'un autre joueur (maquette ProfilJoueur) : son masque, sa saison, ses distinctions, nos matchs. */
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { useProgress } from '../../hooks/useProgress'
import { usePlayerAchievements } from '../../components/achievements'
import { Medal } from '../distinctions/Shield'
import { ErrorBox, PageHeader, PageLoader, cx } from '../../components/ui'
import { ShadowBanner } from '../shadows/ShadowBanner'
import { FramedAvatar } from '../shop/FramedAvatar'
import { useMyGames } from '../me/myGames'
import { dayMonth, outcomeOf, pillOf } from '../me/pills'

const BADGES_SHOWN = 5
const RECENT = 3
const plural = (n: number, word: string) => `${word}${n > 1 ? 's' : ''}`

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-display text-[34px] leading-none font-extrabold">{value}</p>
      <p className="mt-1 text-[15px] text-muted">{label}</p>
    </div>
  )
}

export default function PlayerPage() {
  const { participantId } = useParams()
  const { profile: mine } = useAuth()
  const { loading, participantById, profiles, achievements, avatarOf } = useChampionship()
  const participant = participantId ? participantById.get(participantId) : undefined
  const profile = participant ? profiles.get(participant.profile_id) : undefined
  const progress = useProgress(participant?.id)
  const awards = usePlayerAchievements({ participantId: participant?.id })
  const { data: games, error } = useMyGames(profile?.id)
  const [allBadges, setAllBadges] = useState(false)

  if (loading) return <PageLoader />
  if (!participant || !profile) return <><PageHeader title="" back /><ErrorBox>Ce joueur n’existe pas.</ErrorBox></>
  if (profile.id === mine?.id) return <Navigate to="/profil" replace />

  const live = progress.live
  const counts = new Map<string, number>()
  for (const a of awards ?? []) counts.set(a.achievement_id, (counts.get(a.achievement_id) ?? 0) + 1)
  const unlocked = achievements.filter((a) => counts.has(a.id))
  const opponentName = (opponentId: string) => profiles.get(games?.opponentProfile.get(opponentId) ?? '')?.display_name ?? 'Joueur'
  const played = (games?.games ?? []).filter((g) => outcomeOf(g) !== null)
  // Nos matchs, vus de mon côté : ses défaites sont mes victoires.
  const versus = played.filter((g) => games?.opponentProfile.get(g.opponent_id) === mine?.id)
  const myWins = versus.filter((g) => outcomeOf(g) === 'L').length
  const theirWins = versus.filter((g) => outcomeOf(g) === 'W').length

  return (
    <>
      <div className="-mx-4 -mt-4 bg-night-800 px-5 pt-3 pb-7">
        <button onClick={() => history.back()} aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></button>
        <div className="mt-1 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[clamp(30px,10vw,44px)] leading-none font-extrabold tracking-[-1.5px] [overflow-wrap:anywhere]">{profile.display_name}</h1>
            {participant.rating != null && <p className="mt-2 text-[16px] text-muted">Note Chess IR {participant.rating}</p>}
          </div>
          <FramedAvatar profileId={profile.id} name={profile.display_name} color={profile.avatar_color} size={96} ring src={avatarOf(profile.id)} />
        </div>
      </div>
      <ShadowBanner profileId={profile.id} />

      {live && (
        <div className="mt-6 grid grid-cols-4 gap-2">
          <Stat value={live.points} label={plural(live.points, 'point')} />
          <Stat value={live.wins} label={plural(live.wins, 'victoire')} />
          <Stat value={live.draws} label={plural(live.draws, 'nulle')} />
          <Stat value={live.losses} label={plural(live.losses, 'défaite')} />
        </div>
      )}

      {unlocked.length > 0 && (
        <section className="mt-7">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[22px] font-bold">{unlocked.length} {plural(unlocked.length, 'distinction')}</h2>
            {unlocked.length > BADGES_SHOWN && !allBadges && (
              <button onClick={() => setAllBadges(true)} className="inline-flex min-h-11 items-center text-[15px] text-muted">Tout voir</button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {(allBadges ? unlocked : unlocked.slice(0, BADGES_SHOWN)).map((a) => (
              <Medal key={a.id} achievement={a} shape="round" size={48} />
            ))}
            {!allBadges && unlocked.length > BADGES_SHOWN && <span className="pl-1 font-display text-[20px] font-bold">+{unlocked.length - BADGES_SHOWN}</span>}
          </div>
        </section>
      )}

      {versus.length > 0 && mine && (
        <div className="mt-7 flex items-center gap-3 border-y border-line py-5">
          <FramedAvatar profileId={mine.id} name={mine.display_name} color={mine.avatar_color} size={48} src={avatarOf(mine.id)} />
          <span className={cx('font-display text-[44px] leading-none font-extrabold', myWins > theirWins && 'text-gold-400')}>{myWins}</span>
          <p className="flex-1 text-center text-[15px] leading-snug text-muted">Toi contre lui<br />en {versus.length} {plural(versus.length, 'match')}</p>
          <span className={cx('font-display text-[44px] leading-none font-extrabold', theirWins > myWins && 'text-gold-400')}>{theirWins}</span>
          <FramedAvatar profileId={profile.id} name={profile.display_name} color={profile.avatar_color} size={48} src={avatarOf(profile.id)} />
        </div>
      )}

      <section className="mt-7">
        <h2 className="mb-2 font-display text-[22px] font-bold">Ses derniers matchs</h2>
        {error ? (
          <ErrorBox>Impossible de charger ses matchs. Vérifie ta connexion.</ErrorBox>
        ) : !games ? (
          <PageLoader />
        ) : played.length === 0 ? (
          <p className="border-t border-line py-4 text-[16px] text-muted">Pas encore de match joué.</p>
        ) : (
          <ul>
            {played.slice(0, RECENT).map((g) => {
              const [label, cls] = pillOf(g)
              return (
                <li key={g.match_id}>
                  <Link to={`/matchs/${g.match_id}`} className="flex min-h-[64px] items-center gap-3 border-t border-line py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-semibold">{opponentName(g.opponent_id)}</span>
                      <span className="block text-[15px] text-muted">{dayMonth(g.play_date)}</span>
                    </span>
                    <span className={cx('shrink-0 rounded-full px-4 py-1.5 text-[15px] font-semibold', cls)}>{label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
