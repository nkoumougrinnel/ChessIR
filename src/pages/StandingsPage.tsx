import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Crown, Trophy, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Share2 } from 'lucide-react'
import { useShareActions } from '../hooks/useShareActions'
import { useChampionship } from '../state/championship'
import { fetchWeekSnapshots, fetchWeekStandings } from '../lib/api'
import { withoutSuspended } from '../lib/ranking'
import type { StandingRow } from '../lib/types'
import { Avatar, EmptyState, PageHeader, PageLoader, Segmented, Spinner, cx } from '../components/ui'
import { TeamsTab } from '../components/TeamsTab'
import { ChristmasTab } from '../components/Christmas'
import { pad2, weekRange } from '../lib/format'

export default function StandingsPage() {
  const { loading, standings, weeks, me, activeWeek, tournament, participants, teams } = useChampionship()
  type Tab = 'general' | 'week' | 'teams' | 'xmas'
  const [picked, setTab] = useState<Tab | null>(null)
  // Par défaut, l'onglet de la phase en cours de DECEMBER CROWN.
  const tab: Tab =
    picked ?? (tournament?.phase === 'teams' ? 'teams' : tournament?.phase === 'christmas' || tournament?.phase === 'crowns' ? 'xmas' : 'general')
  const shareActions = useShareActions()
  const [weekIdx, setWeekIdx] = useState(0) // index dans `weeks` (0 = plus récente)
  const [weekRows, setWeekRows] = useState<StandingRow[] | null>(null)
  const week = weeks[weekIdx] ?? null

  // Évolution des places : classement actuel comparé à la dernière semaine clôturée
  // (ou à l'avant-dernière s'il n'y a pas de semaine en cours).
  const closed = weeks.filter((w) => w.status === 'closed')
  const refWeek = activeWeek ? closed[0] : closed[1]
  const [prevRank, setPrevRank] = useState<Map<string, number>>(new Map())
  // Les suspendus n'apparaissent pas dans les classements (les rangs sont recalculés).
  const isSuspended = (id: string) => participants.find((p) => p.id === id)?.status === 'suspended'
  useEffect(() => {
    if (!refWeek) return setPrevRank(new Map())
    fetchWeekSnapshots(refWeek.id)
      .then((s) => setPrevRank(new Map(withoutSuspended(s, isSuspended).map((x) => [x.participant_id, x.rank]))))
      .catch(() => setPrevRank(new Map()))
  }, [refWeek?.id])

  useEffect(() => {
    if (tab !== 'week' || !week) return
    setWeekRows(null)
    fetchWeekStandings(week.id)
      .then((r) => setWeekRows(withoutSuspended(r, isSuspended)))
      .catch(() => setWeekRows([]))
  }, [tab, week, standings])

  if (loading) return <PageLoader />

  // À rang égal (ex. tout le monde à 0 point en début de tournoi), le mieux noté d'abord.
  const noteOf = new Map(participants.map((p) => [p.id, p.rating ?? 0]))
  const rows = [...(tab === 'general' ? standings : (weekRows ?? []))].sort(
    (a, b) => a.rank - b.rank || (noteOf.get(b.participant_id) ?? 0) - (noteOf.get(a.participant_id) ?? 0),
  )

  return (
    <>
      <PageHeader
        title="Classement"
        icon={Trophy}
        right={
          rows.length > 0 ? (
            <button
              onClick={() => shareActions.standings(rows, { week: tab === 'week' ? (week ?? undefined) : undefined, myId: me?.id })}
              className="grid size-10 place-items-center rounded-full text-gold-300 hover:bg-white/5"
              aria-label="Partager le classement"
            >
              <Share2 size={20} />
            </button>
          ) : undefined
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'general', label: 'Général' },
          { value: 'week', label: 'Semaine' },
          ...(teams.length > 0 || tournament?.phase === 'teams' ? [{ value: 'teams' as const, label: 'Équipes' }] : []),
          ...(tournament?.phase === 'christmas' || tournament?.phase === 'crowns' ? [{ value: 'xmas' as const, label: 'Noël' }] : []),
        ]}
      />

      {tab === 'week' && week && (
        <div className="mb-3 flex items-center justify-between">
          <button
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-white/5 disabled:opacity-30"
            disabled={weekIdx >= weeks.length - 1}
            onClick={() => setWeekIdx((i) => i + 1)}
            aria-label="Semaine précédente"
          >
            <ChevronLeft size={20} />
          </button>
          <p className="text-center text-[13px] text-muted">
            <span className="block font-semibold text-ink">{week.kind === 'christmas' ? 'Semaine de Noël' : `Semaine ${pad2(week.number)}`}</span>
            {weekRange(week.start_date, week.kind)} · {week.id === activeWeek?.id ? 'en cours' : 'clôturée'}
          </p>
          <button
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-white/5 disabled:opacity-30"
            disabled={weekIdx === 0}
            onClick={() => setWeekIdx((i) => i - 1)}
            aria-label="Semaine suivante"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}

      {tab === 'xmas' ? (
        <ChristmasTab />
      ) : tab === 'teams' ? (
        <TeamsTab />
      ) : tab === 'week' && week && !weekRows ? (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Trophy} title="Classement vide">
          {tab === 'week' ? 'Aucune semaine jouée pour le moment.' : 'Aucun participant inscrit pour le moment.'}
        </EmptyState>
      ) : (
        <Table rows={rows} myId={me?.id} prevRank={tab === 'general' ? prevRank : undefined} />
      )}
      {tab !== 'teams' && tab !== 'xmas' && (
      <p className="mt-3 text-center text-[11px] leading-relaxed text-faint">
        Victoire 3 pts · Nul 1 pt · Défaite 0 pt · Exempt {tournament?.bye_points ?? 0} pt. Égalité départagée par le nombre de victoires
        {tab === 'general' && ', puis par le Buchholz (points cumulés des adversaires rencontrés)'}.
        {participants.some((p) => p.rating != null) &&
          ' Note : note Chess IR (type Elo), recalculée après chaque partie validée ; elle sert aux appariements et aux qualifications.'}
      </p>
      )}
    </>
  )
}

function Table({ rows, myId, prevRank }: { rows: StandingRow[]; myId?: string; prevRank?: Map<string, number> }) {
  const { avatarOf, participantById } = useChampionship()
  const leaderPoints = useMemo(() => rows[0]?.points ?? 0, [rows])
  // Note Chess IR (tournois depuis décembre 2026) : colonne affichée seulement si elle existe.
  const noteOf = (id: string) => participantById.get(id)?.rating ?? null
  const withNote = rows.some((r) => noteOf(r.participant_id) != null)
  // Sur téléphone, N et D disparaissent pour laisser la place aux noms (ils restent dans la fiche du joueur).
  const cols = withNote
    ? 'grid-cols-[1.4rem_1fr_repeat(2,1.35rem)_2.3rem_2.1rem] min-[430px]:grid-cols-[1.4rem_1fr_repeat(4,1.35rem)_2.3rem_2.1rem]'
    : 'grid-cols-[1.4rem_1fr_repeat(2,1.35rem)_2.1rem] min-[430px]:grid-cols-[1.4rem_1fr_repeat(4,1.35rem)_2.1rem]'
  return (
    <div className="card overflow-hidden">
      <div className={cx('grid items-center gap-1 border-b border-white/[0.06] px-3 py-2.5 text-[11px] font-semibold tracking-wide text-faint uppercase', cols)}>
        <span>#</span>
        <span>Joueur</span>
        <span className="text-center" title="Matchs joués">J</span>
        <span className="text-center" title="Victoires">V</span>
        <span className="hidden text-center min-[430px]:block" title="Nuls">N</span>
        <span className="hidden text-center min-[430px]:block" title="Défaites">D</span>
        {withNote && (
          <span className="text-right" title="Note Chess IR (Elo interne, mise à jour après chaque partie validée)">
            Note
          </span>
        )}
        <span className="text-right">Pts</span>
      </div>
      <ol>
        {rows.map((r, i) => {
          const mine = r.participant_id === myId
          const rank = r.rank
          return (
            <li key={r.participant_id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>

              <Link
                to={`/joueurs/${r.participant_id}`}
                className={cx(
                  'grid items-center gap-1 border-b border-white/[0.04] px-3 py-2.5 text-[14px] transition-colors hover:bg-white/[0.03]',
                  cols,
                  mine && 'border-l-2 border-l-gold-400 bg-gold-400/10',
                )}
              >
                <span className={cx('font-display text-[16px] font-bold', rank <= 3 ? 'text-gold-300' : 'text-muted')}>{rank}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="hidden min-[360px]:block"><Avatar name={r.display_name} color={r.avatar_color} size={26} src={avatarOf(r.profile_id)} /></span>
                  <span className={cx('truncate font-medium', r.participant_status === 'suspended' && 'text-faint line-through')}>
                    {r.display_name}
                  </span>
                  {r.rank === 1 && r.points > 0 && r.points === leaderPoints && (
                    <Crown size={15} className="shrink-0 text-gold-400" aria-label="Leader" />
                  )}
                  <RankMove before={prevRank?.get(r.participant_id)} now={r.rank} />
                </span>
                <span className="text-center text-muted">{r.played}</span>
                <span className="text-center text-win">{r.wins}</span>
                <span className="hidden text-center text-draw min-[430px]:block">{r.draws}</span>
                <span className="hidden text-center text-loss min-[430px]:block">{r.losses}</span>
                {withNote && (
                  <span className="text-right text-[12px] tabular-nums text-muted">
                    {noteOf(r.participant_id) ?? '—'}
                  </span>
                )}
                <span className="text-right font-display text-[17px] font-bold">{r.points}</span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function RankMove({ before, now }: { before?: number; now: number }) {
  if (!before || before === now) return null
  const up = before > now
  return (
    <span
      className={cx('inline-flex shrink-0 items-center text-[11px] font-semibold', up ? 'text-win' : 'text-loss')}
      title={up ? `Gagne ${before - now} place(s) depuis la semaine dernière` : `Perd ${now - before} place(s)`}
    >
      {up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
      {Math.abs(before - now)}
    </span>
  )
}
