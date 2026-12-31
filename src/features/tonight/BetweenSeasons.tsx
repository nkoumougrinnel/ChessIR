/** Entre deux saisons (maquette EntreSaisons) : qui a gagné le mois, ma place, la prochaine saison. */
import { useChampionship } from '../../state/championship'
import { usePush } from '../../lib/push'
import { BigButton, InfoRows, TextLink } from '../participation/ui'
import { usePodium } from '../podium/usePodium'
import { ShadowMask } from '../shadows/ShadowMask'
import { capitalize, nextSeasonMonth, seasonMonth } from '../standings/seasons'
import { ordinal, orderStandings } from '../standings/rules'

/** Les rayons bleus derrière le masque, avec les couleurs du thème. */
const RAYS = 'repeating-conic-gradient(from 0deg at 50% 40%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
/** Le masque de la 1re place, celui du vainqueur du mois. */
const WINNER_PLACE = 1
const MASK = 220

export function BetweenSeasons() {
  const { tournament, standings, me, participantById } = useChampionship()
  const push = usePush()
  const podium = usePodium()
  if (!tournament) return null
  const rows = orderStandings(standings, (id) => participantById.get(id)?.rating)
  const winner = rows[0]
  const mine = rows.find((r) => r.participant_id === me?.id)
  const month = seasonMonth(tournament)

  return (
    <>
      <div className="-mx-4 -mt-16 flex flex-col items-center px-5 pt-24 pb-10 text-center" style={{ background: RAYS }}>
        <ShadowMask place={WINNER_PLACE} size={MASK} />
        <h1 className="mt-8 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px] [overflow-wrap:anywhere]">
          {winner ? `${winner.display_name} gagne ${month}` : `${capitalize(month)} est fini`}
        </h1>
      </div>
      <InfoRows
        rows={[
          ...(mine ? [['Toi', `${ordinal(mine.rank)}, ${mine.points} point${mine.points > 1 ? 's' : ''}`] as [string, string]] : []),
          [capitalize(nextSeasonMonth(tournament)), 'Bientôt'],
        ]}
      />
      {push.status === 'off' && <BigButton onClick={() => void push.enable()} disabled={push.busy}>Me prévenir à l’ouverture</BigButton>}
      {push.status === 'on' && <p className="mt-6 text-center text-[16px] text-muted">Tu seras prévenu à l’ouverture.</p>}
      {podium.published && <div className="mt-4 flex justify-center"><TextLink to="/podium">Revoir le podium</TextLink></div>}
    </>
  )
}
