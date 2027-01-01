/** La dernière semaine sur « Ce soir » : le lundi 25 (maquette DerniereSemaine), puis après le dernier match (maquette FinGeneral). */
import { useNavigate } from 'react-router-dom'
import { Flame } from 'lucide-react'
import { cx } from '../../components/ui'
import { BigButton, InfoRows, TextLink } from '../participation/ui'
import { Band } from '../tonight/parts'
import { ordinal } from '../standings/rules'
import { bestStreak, matchesLeft, moveLine, podiumLine, seriesWithinReach, SERIES_TARGET, WIN_POINTS, FINAL_WEEK } from './rules'
import { useFinale } from './useFinale'

/** Le programme de la semaine ; en doré, les soirs où je joue (les deux matchs généraux, pour tous). */
const PROGRAM: Array<{ day: string; title: string; sub: string; mine?: boolean }> = [
  { day: 'Mar. 26', title: 'Ton match', sub: 'Classement général, pour tous', mine: true },
  { day: 'Mer. 27', title: 'Les 6 duels de titres', sub: 'Ombres basses contre hautes' },
  { day: 'Jeu. 28', title: 'Ton dernier match', sub: 'Classement général, pour tous', mine: true },
  { day: 'Ven. à dim.', title: 'Le Roi contre les 12 Ombres', sub: '4 combats par soir' },
  { day: 'Dim. 31', title: 'Le podium', sub: 'Après le dernier combat' },
]

/** Lundi 25 : les points qui restent, ma distance au podium, le programme et La Série si elle est encore possible. */
export function FinalWeekScreen() {
  const navigate = useNavigate()
  const { ordered, games, myId } = useFinale()
  const left = matchesLeft(FINAL_WEEK.monday)
  const series = seriesWithinReach(games, left)
  return (
    <>
      <Band>
        <h1 className="font-display text-[clamp(52px,17vw,76px)] leading-[.95] font-extrabold tracking-[-3px]">
          {left * WIN_POINTS} points
          <br />à prendre
        </h1>
        <p className="mt-4 text-[17px] text-muted">{podiumLine(ordered, myId)}</p>
      </Band>
      <ul className="mt-2">
        {PROGRAM.map((p) => (
          <li key={p.day} className="grid min-h-[63px] grid-cols-[34%_1fr] items-center gap-3 border-b border-line py-2">
            <span className={cx('font-display text-[17px] font-bold', p.mine && 'text-gold-400')}>{p.day}</span>
            <span>
              <span className="block text-[17px] font-semibold">{p.title}</span>
              <span className="block text-[15px] text-muted">{p.sub}</span>
            </span>
          </li>
        ))}
      </ul>
      {series && (
        <div className="mt-5 flex items-center gap-4 rounded-[18px] bg-night-800 px-4 py-4">
          <span className="grid h-[46px] w-10 shrink-0 place-items-center bg-gold-400 [clip-path:polygon(50%_0,100%_14%,100%_50%,50%_100%,0_50%,0_14%)]">
            <Flame size={18} className="text-night-950" strokeWidth={2.6} />
          </span>
          <span>
            <span className="block text-[17px] font-semibold">La Série est à ta portée</span>
            <span className="block text-[15px] text-muted">{series}</span>
          </span>
        </div>
      )}
      <BigButton onClick={() => navigate('/classement')}>Voir le classement</BigButton>
    </>
  )
}

/** Jeudi 28, après mon dernier match : ma place au classement général et mon bilan du mois. */
export function FinalResultScreen() {
  const navigate = useNavigate()
  const { mine, games, previousRank } = useFinale()
  if (!mine) return null
  return (
    <>
      <Band className="pb-10">
        <p className="font-display text-[clamp(96px,32vw,140px)] leading-[.9] font-extrabold tracking-[-6px]">{ordinal(mine.rank)}</p>
        <p className="mt-4 font-display text-[clamp(26px,8vw,32px)] leading-tight font-extrabold tracking-[-1px]">au classement général</p>
        {moveLine(previousRank, mine.rank) && <p className="mt-3 text-[17px] text-muted">{moveLine(previousRank, mine.rank)}</p>}
      </Band>
      <InfoRows
        rows={[
          ['Tes points', mine.points],
          ['Tes victoires', `${mine.wins} sur ${mine.played}`],
          ['La Série', bestStreak(games) >= SERIES_TARGET ? 'Gagnée' : 'Pas cette fois'],
        ]}
      />
      <BigButton onClick={() => navigate('/classement')}>Voir le classement final</BigButton>
      <div className="mt-3 flex justify-center">
        <TextLink to="/roi">Voir ce qui se passe demain</TextLink>
      </div>
    </>
  )
}
