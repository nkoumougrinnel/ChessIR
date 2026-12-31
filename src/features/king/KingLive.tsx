/** Pendant les combats, pour tous : le score, les 12 Ombres, le combat en cours (maquette RoiDirect). */
import { Crown } from 'lucide-react'
import { cx, EmptyState, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { chessComProfile } from '../../lib/format'
import { Note } from '../participation/ui'
import { ShadowMask } from '../shadows/ShadowMask'
import { KING_PLACE } from '../shadows/rules'
import { useLiveDetection } from '../tonight/BeforeGame'
import { useKing, type King, type KingItem } from './useKing'

const MASK = 72
const CELL_MASK = 48

/** Cherche la partie sur Chess.com pendant le combat en cours. */
function Detect({ matchId }: { matchId: string }) {
  useLiveDetection(matchId)
  return null
}

function Cell({ b }: { b: KingItem }) {
  const label = b.state === 'beaten' ? 'Bat le Roi' : b.state === 'held' ? 'Battue' : b.state === 'live' ? 'En direct' : b.time
  return (
    <li className={cx('flex flex-col items-center gap-2 rounded-[14px] bg-night-800 px-1 py-3', b.state === 'live' && 'ring-2 ring-gold-400')}>
      <ShadowMask place={b.place} size={CELL_MASK} className={b.state === 'held' ? 'opacity-45' : undefined} />
      <span className={cx('text-[14px]', b.state === 'beaten' || b.state === 'live' ? 'font-semibold text-gold-400' : 'text-muted', b.state === 'later' && 'text-ink')}>{label}</span>
    </li>
  )
}

export function KingLive({ k }: { k: King }) {
  const { profiles } = useChampionship()
  const live = k.bouts.find((b) => b.state === 'live') ?? null
  const gameId = live?.match?.chesscom_game_id
  const kingUser = k.kingId ? profiles.get(k.kingId)?.chesscom_username : null
  const watchUrl = gameId ? `https://www.chess.com/game/live/${gameId}` : kingUser ? chessComProfile(kingUser) : null
  return (
    <>
      <div className="-mx-4 flex items-center justify-between gap-2 bg-night-800 px-5 pt-2 pb-6">
        <ShadowMask place={KING_PLACE} size={MASK} />
        <p className="font-display text-[clamp(56px,18vw,76px)] leading-none font-extrabold tracking-[-3px]">
          {k.score.king} – {k.score.shadows}
        </p>
        {live ? <ShadowMask place={live.place} size={MASK} /> : <span style={{ width: MASK }} />}
      </div>
      <ul className="mt-4 grid grid-cols-4 gap-2">{k.bouts.map((b) => <Cell key={b.match_id} b={b} />)}</ul>
      {live && (
        <>
          <Detect matchId={live.match_id} />
          <p className="mt-6 text-center text-[18px] font-semibold">{live.shadowName} contre {k.kingName}</p>
          {watchUrl && (
            <a href={watchUrl} target="_blank" rel="noreferrer" className="btn-gold mt-4 h-[58px] w-full rounded-[14px] font-display text-[20px]">
              Regarder sur Chess.com
            </a>
          )}
        </>
      )}
      <Note>Le podium s’affiche après le dernier combat.</Note>
    </>
  )
}

/** /roi : les 12 combats. */
export default function KingPage() {
  const k = useKing()
  if (k.loading) return <PageLoader />
  return (
    <>
      <PageHeader title="" back />
      {k.bouts.length > 0 ? <KingLive k={k} /> : <EmptyState icon={Crown} title="Le Roi n’est pas encore descendu">Ses 12 combats ont lieu du vendredi 29 au dimanche 31.</EmptyState>}
    </>
  )
}
