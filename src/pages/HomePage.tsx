import { Link } from 'react-router-dom'
import { ArrowUp, ArrowDown, CalendarDays, Crown, ChevronRight, Trophy, UserPlus, BellRing, Sparkles, Swords } from 'lucide-react'
import { useAuth } from '../state/auth'
import { useChampionship } from '../state/championship'
import { useByesOf, useGamesOf } from '../components/matches'
import { useProgress } from '../hooks/useProgress'
import { useChristmas } from '../hooks/useChristmas'
import { BellButton, Brand, Logo } from '../components/Layout'
import { Avatar, EmptyState, PageLoader, cx } from '../components/ui'
import { InstallCard } from '../components/InstallCard'
import { NextMatchCard } from '../components/NextMatchCard'
import { PushCard } from '../components/PushCard'
import { CrownPalmares, CrownTimeline, MyPhaseCard } from '../components/PhaseCards'
import { isCrownEvent, isCrownTournament } from '../lib/phases'
import { isChristmasSeason } from '../lib/season'
import { FestiveBanner, Garland } from '../components/Festive'
import { weekLabel, weekRange } from '../lib/format'
import { useSeason } from '../features/participation/useSeason'
import { SeasonFlow } from '../features/participation/SeasonFlow'
import { BeforeDrawCard } from '../features/participation/BeforeDrawCard'

export default function HomePage() {
  const { profile } = useAuth()
  const { loading, tournament, me, activeWeek, weeks, nameOf, avatarOf, chesscomGames } = useChampionship()
  const xmas = useChristmas()
  const games = useGamesOf(me?.id, profile?.id)
  const progress = useProgress(me?.id)
  const season = useSeason()
  const currentWeek = activeWeek ?? weeks[0] ?? null
  const weekGames = games.filter((g) => g.week.id === currentWeek?.id).sort((a, b) => a.round.number - b.round.number)
  const weekByes = useByesOf(me?.id, currentWeek?.id)
  const toAnswer = games.filter((g) => g.needsMyAnswer)
  // Parties trouvées sur Chess.com pour des matchs encore à jouer : à accepter.
  // Le prochain match à jouer est mis en avant par sa propre carte : la bannière ne signale que les autres.
  const nextId = weekGames.filter((g) => g.match.status === 'scheduled').sort((x, y) => x.round.number - y.round.number)[0]
    ?.match.id
  const detected = games.filter(
    (g) =>
      g.match.status === 'scheduled' &&
      g.match.id !== nextId &&
      chesscomGames.some((c) => c.match_id === g.match.id && c.confidence === 'certain'),
  )

  if (loading) return <PageLoader />
  // Inscription à la saison : l'écran revient tant que le joueur n'a pas participé.
  if (season.loading || season.error || season.step !== 'none') return <SeasonFlow season={season} />

  // Après le Choc du 31, le palmarès remplace la frise et la carte de phase.
  const crown = isCrownEvent(tournament) && xmas.crowns.clash.final.status !== 'decided'
  const beforeDraw = !!me && !!tournament && tournament.status !== 'finished' && weeks.length === 0
  const played = weekGames.filter((g) => g.match.status !== 'scheduled').length

  return (
    <>
      <header className="flex h-16 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo size={30} />
          <Brand />
        </div>
        <BellButton />
      </header>
      {isChristmasSeason() && <Garland />}

      {!tournament && (
        <EmptyState icon={Trophy} title="Aucun championnat pour l'instant">
          L'administrateur n'a pas encore créé le championnat. Revenez bientôt !
        </EmptyState>
      )}

      {tournament && (
        <div className="space-y-3.5">
          <FestiveBanner />

          {/* Urgences d'abord */}
          {me && toAnswer.length > 0 && (
            <Link to={`/matchs/${toAnswer[0].match.id}`} className="card flex items-center gap-3 border-violet/50 px-4 py-3.5 animate-rise">
              <BellRing size={22} className="text-[#b3a9ff]" />
              <p className="flex-1 text-[14px]">
                {toAnswer.length === 1
                  ? `${nameOf(toAnswer[0].opponentId)} attend votre confirmation`
                  : `${toAnswer.length} résultats attendent votre confirmation`}
              </p>
              <ChevronRight size={18} className="text-faint" />
            </Link>
          )}
          {me && detected.length > 0 && (
            <Link to={`/matchs/${detected[0].match.id}`} className="card flex items-center gap-3 border-win/40 px-4 py-3.5 animate-rise">
              <Sparkles size={22} className="text-win" />
              <p className="flex-1 text-[14px]">Partie trouvée sur Chess.com contre {nameOf(detected[0].opponentId)} : confirmez le résultat</p>
              <ChevronRight size={18} className="text-faint" />
            </Link>
          )}

          {isCrownTournament(tournament) && <CrownPalmares />}

          {/* L'action du jour */}
          {beforeDraw && <BeforeDrawCard />}
          {me && !beforeDraw && !(isCrownTournament(tournament) && !crown && tournament.phase === 'crowns') && <NextMatchCard games={weekGames} weekOpen={!!activeWeek} />}

          {/* Moi : identité, note, rang, points, objectif de la phase */}
          {me && progress.live && (
            <section className="card overflow-hidden animate-rise [animation-delay:60ms]">
              <Link to="/profil" className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.03]">
                <Avatar name={profile?.display_name ?? ''} color={profile?.avatar_color} size={46} ring src={avatarOf(profile?.id)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[18px] font-semibold uppercase">{profile?.display_name}</p>
                  <p className="text-[13px] text-muted">
                    Note <span className="font-semibold text-ink">{me.rating ?? '—'}</span> · {progress.live.points} pt
                    {progress.live.points > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-[26px] leading-none font-bold text-gold-gradient">#{progress.live.rank}</p>
                  <p className="text-[11px] text-faint">/ {progress.totalPlayers} aux points</p>
                  {progress.rankDelta !== null && progress.rankDelta !== 0 && <RankDelta delta={progress.rankDelta} />}
                </div>
              </Link>
              {crown && <MyPhaseCard embedded />}
            </section>
          )}

          {/* Où en est la compétition */}
          {beforeDraw || (isCrownTournament(tournament) && !crown) ? null : crown ? (
            <CrownTimeline weekLabel={activeWeek || tournament.phase === 'christmas' || tournament.phase === 'crowns' ? undefined : 'tirage à venir'} />
          ) : (
            <div className="card flex items-center gap-3.5 px-4 py-3.5 animate-rise">
              <div className="grid size-11 place-items-center rounded-xl bg-violet/15 text-[#b3a9ff]">
                <CalendarDays size={24} />
              </div>
              <div className="flex-1">
                <p className="font-display text-[19px] font-semibold">{currentWeek ? weekLabel(currentWeek.number) : tournament.name}</p>
                <p className="text-[13px] text-muted">{currentWeek ? weekRange(currentWeek.start_date, currentWeek.kind) : 'En attente du premier tirage'}</p>
              </div>
              <span className={cx('rounded-full px-3 py-1 text-[12px] font-semibold', activeWeek ? 'bg-win/15 text-win' : 'bg-white/5 text-muted')}>
                {activeWeek ? 'En cours' : tournament.status === 'finished' ? 'Terminé' : currentWeek ? 'Clôturée' : 'Bientôt'}
              </span>
            </div>
          )}

          {!me && season.isKing && (
            <EmptyState icon={Crown} title="Tu es le Roi">
              Tu ne joues pas le classement : les 12 Ombres te défient du 29 au 31 janvier.{' '}
              <Link to="/ombres" className="text-gold-300 underline">Voir les Ombres</Link>
            </EmptyState>
          )}
          {!me && !season.isKing && (
            <EmptyState icon={UserPlus} title="Pas encore inscrit">
              {tournament.status === 'finished'
                ? 'Ton compte est prêt. La prochaine saison arrive bientôt.'
                : `Ton compte est prêt. Les inscriptions à « ${tournament.name} » ne sont pas encore ouvertes.`}
              {!profile?.chesscom_username && (
                <>
                  {' '}
                  Pense à{' '}
                  <Link to="/profil/modifier" className="text-gold-300 underline">
                    renseigner ton pseudo Chess.com
                  </Link>
                  .
                </>
              )}
            </EmptyState>
          )}

          {/* Ma semaine, en une ligne */}
          {me && (weekGames.length > 0 || weekByes.length > 0) && (
            <Link to="/matchs" className="card card-hover flex items-center gap-3 px-4 py-3 animate-rise [animation-delay:180ms]">
              <Swords size={18} className="text-gold-400" />
              <p className="flex-1 text-[14px]">
                {weekGames.length} match{weekGames.length > 1 ? 's' : ''} cette semaine ·{' '}
                <span className="text-muted">
                  {played} joué{played > 1 ? 's' : ''}
                  {weekByes.length > 0 && ` · ${weekByes.length} exempt`}
                </span>
              </p>
              <ChevronRight size={18} className="text-faint" />
            </Link>
          )}

          {/* Cagnotte : simple rappel discret, tant que la participation n'est pas notée */}
          {me && isCrownEvent(tournament) && !me.fee_paid && (
            <p className="px-1 text-center text-[12px] text-faint">
              💰 Pense à ta participation à la cagnotte · <span className="text-muted">500 FCFA</span> auprès de l'organisateur
            </p>
          )}

          {me && <PushCard placement="home" />}
          <InstallCard dismissible />
        </div>
      )}
    </>
  )
}

function RankDelta({ delta }: { delta: number }) {
  const up = delta > 0
  return (
    <p className={cx('mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-semibold', up ? 'text-win' : 'text-loss')}>
      {up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
      {Math.abs(delta)} place{Math.abs(delta) > 1 ? 's' : ''}
    </p>
  )
}
