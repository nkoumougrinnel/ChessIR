/** La fiche d'une place : son masque, qui la tient, depuis quand, sa forme. */
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { useGamesOf } from '../../components/matches'
import { ErrorBox, PageLoader, cx } from '../../components/ui'
import type { Outcome } from '../../lib/format'
import { InfoRows } from '../participation/ui'
import { ShadowMask } from './ShadowMask'
import { useShadows } from './useShadows'
import { ALL_PLACES, heldLine, maskFor, placeLabel } from './rules'
import { useDuelNight } from '../tickets/useDuelNight'
import { ChallengeWithTicket, tonightLine } from './ShadowDuel'
import { FramedAvatar } from '../shop/FramedAvatar'

const RECENT_GAMES = 3
/** Largeur du grand masque : 170 px de haut (repère 60 × 72). */
const LARGE_MASK = 142
const LETTER: Record<Outcome, string> = { win: 'V', draw: 'N', loss: 'D' }

function RecentForm({ outcomes }: { outcomes: Outcome[] }) {
  if (outcomes.length === 0) return <span className="text-muted">Pas encore de match</span>
  return (
    <span className="flex gap-2" aria-label={outcomes.map((o) => LETTER[o]).join(', ')}>
      {outcomes.map((o, i) => (
        <span
          key={i}
          className={cx(
            'grid size-10 place-items-center rounded-lg border-2 font-display text-[17px] font-extrabold',
            o === 'win' ? 'border-ink bg-ink text-night-950' : 'border-ink text-ink',
          )}
        >
          {LETTER[o]}
        </span>
      ))}
    </span>
  )
}

export default function ShadowPage() {
  const place = Number(useParams().place)
  const { profiles, participants, avatarOf } = useChampionship()
  const { loading, error, byPlace } = useShadows()
  const row = byPlace.get(place)
  const profile = row ? profiles.get(row.profile_id) : undefined
  const participant = row ? participants.find((p) => p.profile_id === row.profile_id) : undefined
  const games = useGamesOf(participant?.id)
  const night = useDuelNight()
  const navigate = useNavigate()
  const tonight = tonightLine(place, night, (id) => profiles.get(id)?.display_name ?? 'un Éveillé')
  const recent = games
    .filter((g) => g.outcome)
    .sort((a, b) => b.week.number - a.week.number || b.round.number - a.round.number)
    .slice(0, RECENT_GAMES)
    .map((g) => g.outcome!)

  if (!ALL_PLACES.includes(place)) return <div className="pt-6"><ErrorBox>Cette place n'existe pas.</ErrorBox></div>
  if (loading) return <PageLoader />

  return (
    <div className="-mx-4 pb-4">
      <header className="bg-night-900 px-5 pt-3 pb-7">
        <Link to="/ombres" className="-ml-2 grid size-11 place-items-center text-ink" aria-label="Retour aux Ombres">
          <ChevronLeft size={28} />
        </Link>
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-[clamp(52px,17vw,76px)] leading-none font-extrabold tracking-[-3px]">{placeLabel(place)}</p>
          <ShadowMask place={place} size={LARGE_MASK} />
        </div>
        {error && <ErrorBox>Impossible de charger cette place. Vérifie ta connexion.</ErrorBox>}
        {profile && row ? (
          <>
            <div className="mt-6 flex items-center gap-3">
              <FramedAvatar profileId={profile.id} name={profile.display_name} color={profile.avatar_color} size={56} ring src={avatarOf(profile.id)} />
              <h1 className="min-w-0 truncate font-display text-[clamp(30px,10vw,44px)] leading-none font-extrabold tracking-[-1.5px]">
                {profile.display_name}
              </h1>
            </div>
            <p className="mt-2 text-[15px] text-muted">{heldLine(place, row.since)}</p>
          </>
        ) : (
          !error && <p className="mt-6 text-[17px] text-muted">{maskFor(place).name} · place libre</p>
        )}
      </header>
      {profile && (
        // Le bas de la fiche est sur le bleu plus clair, jusqu'à la barre d'onglets (maquette FicheOmbre).
        <div className="-mb-32 min-h-[50dvh] bg-night-800 px-5 pt-1 pb-32">
          <InfoRows
            rows={[
              ['3 derniers matchs', <RecentForm key="form" outcomes={recent} />],
              ['Note Chess IR', participant?.rating ?? profile.declared_elo ?? '—'],
              ...(tonight ? [['Ce soir', tonight] as [string, string]] : []),
            ]}
          />
          {participant && (
            <Link to={`/joueurs/${participant.id}`} className="flex min-h-[52px] items-center justify-between border-y border-line text-[16px] font-semibold">
              Son profil complet <ChevronRight size={20} className="text-muted" />
            </Link>
          )}
          <ChallengeWithTicket night={night} place={place} name={profile.display_name} onDone={() => navigate('/ticket')} />
        </div>
      )}
    </div>
  )
}
