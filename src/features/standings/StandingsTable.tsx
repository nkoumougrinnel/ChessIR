/** Le tableau du classement : ma ligne en clair, J · V · Note · Pts. */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { cx } from '../../components/ui'
import type { StandingRow } from '../../lib/types'
import { FramedAvatar } from '../shop/FramedAvatar'

const COLS = 'grid-cols-[1.5rem_1fr_1.3rem_1.3rem_2.4rem_2rem] min-[375px]:grid-cols-[1.7rem_1fr_1.6rem_1.6rem_2.6rem_2.2rem]'

export function RankMove({ before, now, onLight = false }: { before?: number; now: number; onLight?: boolean }) {
  if (!before || before === now) return null
  const up = before > now
  return (
    <span
      className={cx('inline-flex shrink-0 items-center text-[12px] font-semibold', onLight ? 'text-night-700' : up ? 'text-win' : 'text-loss')}
      title={up ? `Gagne ${before - now} place(s) depuis la semaine dernière` : `Perd ${now - before} place(s)`}
    >
      <span aria-hidden className="mr-0.5 text-[9px]">{up ? '▲' : '▼'}</span>
      {Math.abs(before - now)}
    </span>
  )
}

export function StandingsTable({
  rows,
  myProfileId,
  prevRank,
  linkable = true,
}: {
  rows: StandingRow[]
  myProfileId?: string
  prevRank?: Map<string, number>
  /** Fiche du joueur : seulement pour la saison en cours. */
  linkable?: boolean
}) {
  const { avatarOf } = useChampionship()
  return (
    <div className="-mx-4">
      <div className={cx('grid items-center gap-1.5 px-4 pb-2 text-[13px] text-muted', COLS)}>
        <span />
        <span className="min-[375px]:pl-9">Joueur</span>
        <span className="text-center">J</span>
        <span className="text-center">V</span>
        <span className="text-right">Note</span>
        <span className="text-right">Pts</span>
      </div>
      <ol>
        {rows.map((r) => {
          const mine = r.profile_id === myProfileId
          const line = (
            <>
              <span className="font-display text-[18px] font-bold">{r.rank}</span>
              <span className="flex min-w-0 items-center gap-2.5">
                {/* Sur petit écran, l'avatar laisse sa place au nom (16 caractères). */}
                <span className="hidden shrink-0 min-[375px]:block">
                  <FramedAvatar profileId={r.profile_id} name={r.display_name} color={r.avatar_color} size={28} src={avatarOf(r.profile_id)} />
                </span>
                <span className="truncate text-[15px] font-semibold min-[375px]:text-[16px]">{r.display_name}</span>
                <RankMove before={prevRank?.get(r.participant_id)} now={r.rank} onLight={mine} />
              </span>
              <span className={cx('text-center text-[14px] tabular-nums', mine ? 'text-night-700' : 'text-muted')}>{r.played}</span>
              <span className={cx('text-center text-[14px] tabular-nums', mine ? 'text-night-700' : 'text-muted')}>{r.wins}</span>
              <span className={cx('text-right text-[14px] tabular-nums', mine ? 'text-night-700' : 'text-muted')}>{r.rating ?? '—'}</span>
              <span className="text-right font-display text-[19px] font-extrabold tabular-nums">{r.points}</span>
            </>
          )
          const cls = cx('grid min-h-[42px] items-center gap-1.5 px-4', COLS, mine ? 'bg-ink text-night-950' : 'hover:bg-white/[0.03]')
          return (
            <li key={r.participant_id}>
              {linkable ? <Link to={`/joueurs/${r.participant_id}`} className={cls}>{line}</Link> : <div className={cls}>{line}</div>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
