import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Crown, Pencil, Shield, Swords } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { renameTeam } from '../lib/api'
import { computeTeamStandings, SUBSTITUTE_RANK, teamEncounters, TEAM_SIZE } from '../lib/teams'
import type { Team } from '../lib/types'
import { Avatar, EmptyState, cx } from './ui'

/** Rencontres et classement de la Guerre des Équipes (partagé par l'onglet et l'Accueil). */
export function useTeamStandings() {
  const { teams, participants, matches, rounds, weeks } = useChampionship()
  return useMemo(() => {
    const teamOf = new Map(participants.filter((p) => p.team_id).map((p) => [p.id, p.team_id!]))
    const teamWeekIds = new Set(weeks.filter((w) => w.kind === 'teams').map((w) => w.id))
    const roundIds = new Set(rounds.filter((r) => teamWeekIds.has(r.week_id)).map((r) => r.id))
    const encounters = teamEncounters(
      matches
        .filter((m) => roundIds.has(m.round_id))
        .map((m) => ({ roundId: m.round_id, whiteId: m.white_id, blackId: m.black_id, status: m.status, result: m.result })),
      teamOf,
    )
    return { encounters, standings: computeTeamStandings(teams.map((t) => t.id), encounters) }
  }, [teams, participants, matches, rounds, weeks])
}

/** Onglet « Équipes » du classement : classement des équipes, compositions, rencontres. */
export function TeamsTab() {
  const { teams, rounds, weeks, me } = useChampionship()
  const { encounters, standings } = useTeamStandings()
  const teamWeekIds = new Set(weeks.filter((w) => w.kind === 'teams').map((w) => w.id))
  const teamRounds = rounds.filter((r) => teamWeekIds.has(r.week_id))
  const byId = new Map(teams.map((t) => [t.id, t]))

  if (teams.length === 0) {
    return (
      <EmptyState icon={Shield} title="Pas encore d'équipes">
        Les 4 équipes seront formées à la fin des qualifications, par chapeaux selon la note Chess IR.
      </EmptyState>
    )
  }

  const roundLabel = (roundId: string) => {
    const r = teamRounds.find((x) => x.id === roundId)
    const w = weeks.find((x) => x.id === r?.week_id)
    const idx = [...weeks].filter((x) => x.kind === 'teams').sort((a, b) => a.number - b.number).findIndex((x) => x.id === w?.id)
    return `Semaine ${idx === 0 ? 'A' : 'B'} · Ronde ${r?.number ?? '?'}`
  }

  const roundOrder = (roundId: string) => {
    const r = teamRounds.find((x) => x.id === roundId)
    const w = weeks.find((x) => x.id === r?.week_id)
    return (w?.number ?? 0) * 10 + (r?.number ?? 0)
  }

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="grid grid-cols-[1.4rem_1fr_repeat(2,1.35rem)_2.2rem_2.1rem] min-[430px]:grid-cols-[1.4rem_1fr_repeat(4,1.35rem)_2.2rem_2.1rem] items-center gap-1 border-b border-white/[0.06] px-3 py-2.5 text-[11px] font-semibold tracking-wide text-faint uppercase">
          <span>#</span>
          <span>Équipe</span>
          <span className="text-center" title="Rencontres jouées">J</span>
          <span className="text-center" title="Rencontres gagnées">V</span>
          <span className="hidden text-center min-[430px]:block" title="Égalités">N</span>
          <span className="hidden text-center min-[430px]:block" title="Rencontres perdues">D</span>
          <span className="text-right" title="Duels gagnés">Duels</span>
          <span className="text-right">Pts</span>
        </div>
        <ol>
          {standings.map((s) => {
            const t = byId.get(s.teamId)!
            const mine = me?.team_id === t.id
            return (
              <li
                key={s.teamId}
                className={cx(
                  'grid grid-cols-[1.4rem_1fr_repeat(2,1.35rem)_2.2rem_2.1rem] min-[430px]:grid-cols-[1.4rem_1fr_repeat(4,1.35rem)_2.2rem_2.1rem] items-center gap-1 border-b border-white/[0.04] px-3 py-2.5 text-[14px]',
                  mine && 'border-l-2 border-l-gold-400 bg-gold-400/10',
                )}
              >
                <span className={cx('font-display text-[16px] font-bold', s.rank === 1 ? 'text-gold-300' : 'text-muted')}>{s.rank}</span>
                <span className="truncate font-medium">{t.name}</span>
                <span className="text-center text-muted">{s.played}</span>
                <span className="text-center text-win">{s.won}</span>
                <span className="hidden text-center text-draw min-[430px]:block">{s.drawn}</span>
                <span className="hidden text-center text-loss min-[430px]:block">{s.lost}</span>
                <span className="text-right text-[13px] text-muted">{s.duelsWon}</span>
                <span className="text-right font-display text-[17px] font-bold">{s.points}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="-mt-3 text-center text-[11px] leading-relaxed text-faint">
        Rencontre gagnée 3 pts · égalité 1 pt · perdue 0 pt (l'équipe qui marque le plus de points sur les {TEAM_SIZE} duels l'emporte). Départage : duels
        gagnés, puis confrontation directe.
      </p>

      <section className="grid gap-3 sm:grid-cols-2">
        {[...teams]
          .sort((a, b) => a.number - b.number)
          .map((t) => (
            <TeamCard key={t.id} team={t} />
          ))}
      </section>

      {encounters.length > 0 && (
        <section>
          <h2 className="section-title mb-2.5 flex items-center gap-2">
            <Swords size={16} className="text-gold-400" /> Rencontres
          </h2>
          <ul className="card divide-y divide-white/[0.06]">
            {[...encounters].sort((x, y) => roundOrder(x.roundId) - roundOrder(y.roundId)).map((e) => (
              <li key={`${e.roundId}${e.teamA}${e.teamB}`} className="flex items-center gap-2 px-4 py-2.5 text-[14px]">
                <span className="w-28 shrink-0 text-[11px] text-faint">{roundLabel(e.roundId)}</span>
                <span className={cx('min-w-0 flex-1 truncate text-right', e.finished && e.scoreA > e.scoreB && 'font-semibold')}>{byId.get(e.teamA)?.name}</span>
                <span className="shrink-0 rounded-md bg-white/5 px-2 py-0.5 text-[12px] tabular-nums">
                  {fmt(e.scoreA)} – {fmt(e.scoreB)}
                </span>
                <span className={cx('min-w-0 flex-1 truncate', e.finished && e.scoreB > e.scoreA && 'font-semibold')}>{byId.get(e.teamB)?.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))

function TeamCard({ team }: { team: Team }) {
  const { participants, nameOf, profileOf, avatarOf, me, profiles, reload } = useChampionship()
  const members = participants.filter((p) => p.team_id === team.id).sort((a, b) => (a.team_rank ?? 9) - (b.team_rank ?? 9))
  const isCaptain = !!me && me.team_id === team.id && me.team_rank === 1
  const isAdmin = [...profiles.values()].some((p) => p.id === me?.profile_id && p.role === 'admin')
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(team.name)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setError(null)
    try {
      await renameTeam(team.id, name)
      await reload()
      setEditing(false)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className={cx('card p-3.5', me?.team_id === team.id && 'border-gold-400/50')}>
      {editing ? (
        <div className="mb-2 flex gap-2">
          <input className="input py-1.5 text-[14px]" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} autoFocus />
          <button className="btn-gold px-3 py-1.5" onClick={() => void save()} aria-label="Enregistrer le nom">
            <Check size={16} />
          </button>
        </div>
      ) : (
        <p className="mb-2 flex items-center gap-2 font-display text-[17px] font-semibold">
          <Shield size={16} className="shrink-0 text-gold-400" />
          <span className="min-w-0 flex-1 truncate">{team.name}</span>
          {(isCaptain || isAdmin) && (
            <button
              className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink"
              onClick={() => setEditing(true)}
              aria-label="Renommer l'équipe"
              title="Renommer l'équipe"
            >
              <Pencil size={14} />
            </button>
          )}
        </p>
      )}
      {error && <p className="mb-2 text-[12px] text-loss">{error}</p>}
      {isCaptain && team.name.startsWith('Équipe ') && !editing && (
        <p className="mb-2 rounded-lg bg-gold-400/10 px-2.5 py-1.5 text-[12px] text-gold-200">Capitaine : choisissez le nom de votre équipe !</p>
      )}
      <ul className="space-y-1.5 text-[13px]">
        {members.map((m) => {
          const p = profileOf(m.id)
          return (
            <li key={m.id}>
              <Link to={`/joueurs/${m.id}`} className="flex items-center gap-2 rounded-lg hover:bg-white/[0.03]">
                <RankBadge rank={m.team_rank ?? 0} />
                <Avatar name={p?.display_name ?? '?'} color={p?.avatar_color} size={22} src={avatarOf(p?.id)} />
                <span className={cx('min-w-0 flex-1 truncate', m.id === me?.id && 'font-semibold text-gold-200')}>{nameOf(m.id)}</span>
                <span className="text-[12px] text-faint">{m.rating}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function RankBadge({ rank }: { rank: number }) {
  const captain = rank === 1
  const sub = rank === SUBSTITUTE_RANK
  return (
    <span
      className={cx(
        'grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold',
        captain ? 'bg-gold-400 text-night-950' : sub ? 'bg-white/10 text-muted' : 'bg-white/[0.08] text-ink',
      )}
      title={captain ? 'Capitaine (rang 1)' : sub ? 'Remplaçant' : `Rang ${rank}`}
    >
      {captain ? <Crown size={12} /> : sub ? 'R' : rank}
    </span>
  )
}

