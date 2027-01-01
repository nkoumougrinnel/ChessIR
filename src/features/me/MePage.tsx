/** Onglet « Moi » : qui je suis, où j'en suis, et les liens vers mes matchs, les règles et les réglages. */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { useProgress } from '../../hooks/useProgress'
import { useEarnedIds } from '../distinctions/useEarned'
import { Badge } from '../distinctions/Badge'
import { PageLoader } from '../../components/ui'
import { ShadowBanner } from '../shadows/ShadowBanner'
import { RankChart } from './RankChart'
import { FirstSteps } from './FirstSteps'
import { rankJourney } from './rules'
import { useMyFee } from '../fee/useMyFee'
import { useBalance } from '../tokens/useBalance'
import { tokensWord } from '../tokens/rules'
import { FramedAvatar } from '../shop/FramedAvatar'
import { isLastDayOfMonth } from '../share/rules'

const BADGES_SHOWN = 5

function Row({ to, label, value }: { to: string; label: string; value?: string }) {
  return (
    <Link to={to} className="flex min-h-[56px] items-center gap-3 border-t border-line text-[17px] font-semibold">
      <span className="flex-1">{label}</span>
      {value && <span className="text-[15px] font-normal text-muted">{value}</span>}
      <ChevronRight size={18} className="text-faint" />
    </Link>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-display text-[34px] leading-none font-extrabold">{value}</p>
      <p className="mt-1 text-[15px] text-muted">{label}</p>
    </div>
  )
}

function Me() {
  const { profile } = useAuth()
  const { me, achievements, avatarOf, tournament, features } = useChampionship()
  const progress = useProgress(me?.id)
  const fee = useMyFee()
  const balance = useBalance()
  const { earned } = useEarnedIds(profile?.id)
  if (!profile) return <PageLoader />
  const live = progress.live
  const unlocked = achievements.filter((a) => earned?.has(a.id))
  const journey = rankJourney(progress.points.map((p) => p.rank))
  const plural = (n: number, word: string) => `${word}${n > 1 ? 's' : ''}`

  return (
    <>
      <div className="-mx-4 -mt-4 flex items-center gap-4 bg-night-800 px-5 py-7">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[clamp(30px,10vw,44px)] leading-none font-extrabold tracking-[-1.5px] [overflow-wrap:anywhere]">{profile.display_name}</h1>
          {me?.rating != null && <p className="mt-2 text-[16px] text-muted">Note Chess IR {me.rating}</p>}
        </div>
        <FramedAvatar profileId={profile.id} name={profile.display_name} color={profile.avatar_color} size={96} ring src={avatarOf(profile.id)} />
      </div>
      {tournament && <ShadowBanner profileId={profile.id} />}

      {live ? (
        <>
          <div className="mt-6 grid grid-cols-4 gap-2">
            <Stat value={live.points} label={plural(live.points, 'point')} />
            <Stat value={live.wins} label={plural(live.wins, 'victoire')} />
            <Stat value={live.draws} label={plural(live.draws, 'nulle')} />
            <Stat value={live.losses} label={plural(live.losses, 'défaite')} />
          </div>
          {live.played === 0 && <FirstSteps />}
          {journey && live.played > 0 && (
            <section className="mt-7">
              <h2 className="font-display text-[22px] font-bold">{journey}</h2>
              <RankChart data={progress.points} />
            </section>
          )}
        </>
      ) : (
        <p className="mt-6 text-[16px] text-muted">Tu n'es pas inscrit à la saison en cours.</p>
      )}

      {/* Toujours là : c'est le chemin vers « Mes distinctions », même avant la première de la saison. */}
      <section className="mt-7">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[22px] font-bold">
            {unlocked.length === 0 ? 'Distinctions' : `${unlocked.length} ${plural(unlocked.length, 'distinction')}`}
          </h2>
          <Link to="/profil/recompenses" className="inline-flex min-h-11 items-center text-[15px] text-muted">Tout voir</Link>
        </div>
        {unlocked.length === 0 ? (
          <p className="mt-1 text-[16px] text-muted">Pas encore de distinction.</p>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            {unlocked.slice(0, BADGES_SHOWN).map((a) => (
              <Badge key={a.id} achievement={a} size={48} />
            ))}
            {unlocked.length > BADGES_SHOWN && <span className="pl-1 font-display text-[20px] font-bold">+{unlocked.length - BADGES_SHOWN}</span>}
          </div>
        )}
      </section>

      <nav className="mt-7">
        {features.shop && balance !== null && <Row to="/boutique" label="Boutique" value={features.tokens ? `${balance} ${tokensWord(balance)}` : undefined} />}
        <Row to="/matchs" label="Mes matchs" value={live ? (live.played === 0 ? 'Aucun' : `${live.played} ${plural(live.played, 'joué')}`) : undefined} />
        {me && tournament?.status !== 'finished' && (
          <Row to="/cotisation" label="Cotisation" value={fee.loading ? undefined : fee.step === 'paid' ? 'Payée' : fee.step === 'declared' ? 'En vérification' : 'À payer'} />
        )}
        {me && isLastDayOfMonth() && <Row to="/partager/mois" label="Mon mois, à partager" />}
        <Row to="/regles" label="Règles de la saison" />
        <Row to="/profil/reglages" label="Réglages" value="Compte, notifications" />
      </nav>
    </>
  )
}

export default function MePage() {
  const { loading } = useChampionship()
  if (loading) return <PageLoader />
  return <Me />
}
