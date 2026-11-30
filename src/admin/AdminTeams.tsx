import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Coins, Pencil, RefreshCw, Save, Shuffle, Users, X } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { admin, renameTeam } from '../lib/api'
import { formTeams, makePots, TEAM_SIZE } from '../lib/teams'
import type { Participant, Team, TournamentPhase } from '../lib/types'
import { Avatar, ErrorBox, PageLoader, Spinner, cx } from '../components/ui'
import { AdminCard } from './AdminLayout'
import { RankBadge } from '../components/TeamsTab'

/** Cotisation DECEMBER CROWN (FCFA) et répartition des prix (part de la cagnotte). */
export const FEE_FCFA = 500
export const PRIZES = [
  { label: 'Porteur de la couronne des Rois (31/12)', share: 0.3 },
  { label: 'Porteur de la couronne des Challengers (31/12)', share: 0.2 },
  { label: 'Porteur de la couronne des Princes (31/12)', share: 0.1 },
  { label: 'Choc · vainqueur de la demie Princes contre Challengers', share: 0.1 },
  { label: 'Choc · vainqueur de la finale contre le Roi', share: 0.05 },
]

export const PHASES: Array<{ value: TournamentPhase; label: string; dates: string }> = [
  { value: 'qualifications', label: 'Qualifications', dates: '30/11 → 6/12' },
  { value: 'teams', label: 'La Guerre des Équipes', dates: '7/12 → 20/12' },
  { value: 'christmas', label: 'Les Tournois de Noël', dates: '21/12 → 25/12' },
  { value: 'crowns', label: 'La Course aux Couronnes', dates: '26/12 → 31/12' },
]

export default function AdminTeams() {
  const { loading, tournament, teams, weeks } = useChampionship()
  const [reforming, setReforming] = useState(false)
  if (loading) return <PageLoader />
  if (!tournament || tournament.status !== 'active') {
    return (
      <p className="card px-4 py-4 text-[14px] text-muted">
        Le championnat doit être <Link to="/admin" className="text-gold-300 underline">démarré</Link> pour former les équipes.
      </p>
    )
  }
  const locked = weeks.some((w) => w.kind === 'teams')
  return (
    <div className="space-y-4">
      <PhaseCard />
      {teams.length === 0 || reforming ? (
        <Formation onDone={() => setReforming(false)} onCancel={teams.length ? () => setReforming(false) : undefined} />
      ) : (
        <TeamsBoard locked={locked} onReform={() => setReforming(true)} />
      )}
      <FeesCard />
    </div>
  )
}

/* ----------------------------- Phase ----------------------------- */

function PhaseCard() {
  const { tournament, teams, activeWeek, reload } = useChampionship()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const idx = PHASES.findIndex((p) => p.value === tournament!.phase)
  const next = PHASES[idx + 1]

  async function goNext() {
    if (!next) return
    if (!window.confirm(`Passer à la phase « ${next.label} » ?`)) return
    setBusy(true)
    setError(null)
    try {
      await admin.setPhase(tournament!.id, next.value)
      await reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminCard title="Phase du tournoi">
      <ol className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PHASES.map((p, i) => (
          <li
            key={p.value}
            className={cx(
              'rounded-xl px-3 py-2 text-[13px]',
              i === idx ? 'border border-gold-400/60 bg-gold-400/10 text-ink' : i < idx ? 'bg-white/[0.03] text-faint line-through' : 'bg-white/[0.03] text-muted',
            )}
          >
            <p className="font-semibold">{p.label}</p>
            <p className="text-[11px]">{p.dates}</p>
          </li>
        ))}
      </ol>
      {next && next.value === 'teams' && (
        <p className="mb-2 text-[13px] text-muted">
          {teams.length === 0
            ? 'Formez et enregistrez les équipes ci-dessous, clôturez la semaine de qualifications, puis passez à la phase suivante.'
            : activeWeek
              ? 'Clôturez la semaine en cours (Semaines & tirage) avant de passer à la phase suivante.'
              : 'Les équipes sont prêtes : vous pouvez lancer la Guerre des Équipes.'}
        </p>
      )}
      <ErrorBox>{error}</ErrorBox>
      {next?.value === 'teams' && (
        <button className="btn-gold mt-1" disabled={busy || teams.length === 0 || !!activeWeek} onClick={() => void goNext()}>
          {busy ? <Spinner className="text-night-950" /> : <Users size={17} />} Passer à « {next.label} »
        </button>
      )}
      {next?.value === 'christmas' && (
        <p className="text-[13px] text-muted">
          Après la semaine B, clôturez-la puis lancez les{' '}
          <Link to="/admin/noel" className="text-gold-300 underline">
            Tournois de Noël
          </Link>{' '}
          (qualification automatique par note).
        </p>
      )}
      {next?.value === 'crowns' && <p className="text-[12px] text-faint">La Course aux Couronnes arrive dans une prochaine mise à jour.</p>}
    </AdminCard>
  )
}

/* --------------------------- Formation --------------------------- */

function Formation({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const { tournament, participants, nameOf, reload } = useChampionship()
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const active = participants.filter((p) => p.status === 'active')
  const rated = active.map((p) => ({ id: p.id, rating: p.rating ?? 0 }))
  const ratingOf = new Map(rated.map((p) => [p.id, p.rating]))

  const plan = useMemo(() => {
    try {
      return { teams: formTeams(rated, { teamCount: 4, seed }) }
    } catch (e) {
      return { error: (e as Error).message }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, active.length])
  const pots = makePots(rated, 4)

  async function save() {
    if (!plan.teams) return
    if (!window.confirm('Enregistrer ces 4 équipes ? Les joueurs verront leur équipe dans l’application.')) return
    setBusy(true)
    setError(null)
    try {
      await admin.saveTeams(tournament!.id, plan.teams.map(({ number, name, members }) => ({ number, name, members })))
      await reload()
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminCard
      title="Formation des équipes"
      action={
        onCancel && (
          <button className="grid size-8 place-items-center rounded-full hover:bg-white/5" onClick={onCancel} aria-label="Annuler">
            <X size={18} />
          </button>
        )
      }
    >
      <p className="mb-3 text-[13px] text-muted">
        Par note Chess IR : chapeau 1 = les 4 meilleurs (capitaines), tirés au sort entre les équipes ; pour les chapeaux suivants, le plus fort
        rejoint l'équipe dont la somme des notes est la plus faible. {active.length} joueur(s) actif(s)
        {active.length > 4 * TEAM_SIZE && ` · ${active.length - 4 * TEAM_SIZE} remplaçant(s) dans l'équipe la plus faible`}.
      </p>

      <details className="mb-3 rounded-xl bg-white/[0.03] px-3 py-2 text-[13px]">
        <summary className="cursor-pointer font-medium">Voir les chapeaux</summary>
        <ol className="mt-2 space-y-1.5">
          {pots.map((pot, i) => (
            <li key={i}>
              <span className="mr-2 font-semibold text-gold-300">Chapeau {i + 1}</span>
              <span className="text-muted">{pot.map((p) => `${nameOf(p.id)} (${p.rating})`).join(' · ')}</span>
            </li>
          ))}
        </ol>
      </details>

      {plan.error && <ErrorBox>{plan.error}</ErrorBox>}
      {plan.teams && (
        <div className="grid gap-3 sm:grid-cols-2">
          {plan.teams.map((t) => (
            <div key={t.number} className="rounded-xl bg-white/[0.03] p-3">
              <p className="mb-2 flex items-center justify-between font-display text-[16px] font-semibold">
                {t.name} <span className="text-[12px] font-normal text-muted">Σ {t.sum}</span>
              </p>
              <ul className="space-y-1 text-[13px]">
                {t.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2">
                    <RankBadge rank={m.rank} />
                    <span className="min-w-0 flex-1 truncate">{nameOf(m.id)}</span>
                    <span className="text-[12px] text-faint">{ratingOf.get(m.id)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <ErrorBox>{error}</ErrorBox>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost text-[14px]" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>
          <Shuffle size={16} /> Retirer le chapeau 1
        </button>
        <button className="btn-gold text-[14px]" disabled={busy || !plan.teams} onClick={() => void save()}>
          {busy ? <Spinner className="text-night-950" /> : <Save size={16} />} Enregistrer les équipes
        </button>
      </div>
    </AdminCard>
  )
}

/* ---------------------------- Équipes ---------------------------- */

function TeamsBoard({ locked, onReform }: { locked: boolean; onReform: () => void }) {
  const { teams, participants } = useChampionship()
  return (
    <AdminCard
      title="Équipes"
      action={
        !locked && (
          <button className="btn-ghost px-3 py-1.5 text-[13px]" onClick={onReform}>
            <RefreshCw size={14} /> Refaire
          </button>
        )
      }
    >
      {locked && <p className="mb-3 text-[12px] text-faint">La Guerre des Équipes a commencé : la composition est figée.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((t) => (
          <TeamCard key={t.id} team={t} members={participants.filter((p) => p.team_id === t.id).sort((a, b) => (a.team_rank ?? 9) - (b.team_rank ?? 9))} />
        ))}
      </div>
    </AdminCard>
  )
}

function TeamCard({ team, members }: { team: Team; members: Participant[] }) {
  const { nameOf, profileOf, avatarOf, reload } = useChampionship()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(team.name)
  const [error, setError] = useState<string | null>(null)
  const sum = members.filter((m) => (m.team_rank ?? 9) <= TEAM_SIZE).reduce((s, m) => s + (m.rating ?? 0), 0)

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
    <div className="rounded-xl bg-white/[0.03] p-3">
      {editing ? (
        <div className="mb-2 flex gap-2">
          <input className="input py-1.5 text-[14px]" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} autoFocus />
          <button className="btn-gold px-3 py-1.5" onClick={() => void save()} aria-label="Enregistrer le nom">
            <Check size={16} />
          </button>
        </div>
      ) : (
        <p className="mb-2 flex items-center gap-2 font-display text-[16px] font-semibold">
          <span className="min-w-0 flex-1 truncate">{team.name}</span>
          <span className="text-[12px] font-normal text-muted">Σ {sum}</span>
          <button className="grid size-7 place-items-center rounded-lg text-faint hover:bg-white/5 hover:text-ink" onClick={() => setEditing(true)} aria-label="Renommer">
            <Pencil size={14} />
          </button>
        </p>
      )}
      {error && <p className="mb-2 text-[12px] text-loss">{error}</p>}
      <ul className="space-y-1.5 text-[13px]">
        {members.map((m) => {
          const p = profileOf(m.id)
          return (
            <li key={m.id} className="flex items-center gap-2">
              <RankBadge rank={m.team_rank ?? 0} />
              <Avatar name={p?.display_name ?? '?'} color={p?.avatar_color} size={22} src={avatarOf(p?.id)} />
              <span className="min-w-0 flex-1 truncate">{nameOf(m.id)}</span>
              <span className="text-[12px] text-faint">{m.rating}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* --------------------------- Cotisations --------------------------- */

function FeesCard() {
  const { participants, nameOf, reload } = useChampionship()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const active = participants.filter((p) => p.status === 'active').sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), 'fr'))
  const paid = active.filter((p) => p.fee_paid).length
  const pot = paid * FEE_FCFA
  const fmt = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} FCFA`

  async function toggle(p: Participant) {
    setBusy(p.id)
    setError(null)
    try {
      await admin.setFeePaid(p.id, !p.fee_paid)
      await reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <AdminCard title="Cotisations et cagnotte">
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-white/[0.03] px-3 py-2">
          <p className="text-[12px] text-faint">Payé</p>
          <p className="font-display text-[22px] font-bold">
            {paid} / {active.length}
          </p>
        </div>
        <div className="rounded-xl bg-gold-400/10 px-3 py-2">
          <p className="flex items-center gap-1 text-[12px] text-gold-200">
            <Coins size={13} /> Cagnotte ({FEE_FCFA} FCFA / joueur)
          </p>
          <p className="font-display text-[22px] font-bold text-gold-300">{fmt(pot)}</p>
        </div>
      </div>
      <ul className="mb-3 space-y-1 text-[12px] text-muted">
        {PRIZES.map((p) => (
          <li key={p.label} className="flex justify-between gap-2">
            <span>{p.label} · {p.share * 100} %</span>
            <span className="text-ink">{fmt(pot * p.share)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-2 text-faint">
          <span>Frais d'organisation · 25 %</span>
          <span>{fmt(pot * 0.25)}</span>
        </li>
      </ul>
      <ErrorBox>{error}</ErrorBox>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {active.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => void toggle(p)}
              disabled={busy === p.id}
              className={cx(
                'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition-colors',
                p.fee_paid ? 'bg-win/10 text-ink' : 'bg-white/[0.03] text-muted hover:bg-white/[0.06]',
              )}
            >
              {busy === p.id ? <Spinner className="size-4" /> : p.fee_paid ? <Check size={15} className="text-win" /> : <span className="size-[15px] rounded border border-white/20" />}
              <span className="min-w-0 flex-1 truncate">{nameOf(p.id)}</span>
              <span className="text-[11px]">{p.fee_paid ? 'payé' : 'à payer'}</span>
            </button>
          </li>
        ))}
      </ul>
    </AdminCard>
  )
}
