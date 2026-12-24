import { createContext, useContext } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Crown, Gift, Shield, Swords, Ticket, Trophy, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { useSurvival } from '../hooks/useSurvival'
import { Hearts } from './Christmas'
import { useTeamStandings } from './TeamsTab'
import { CROWN_PHASES, countdownLabel, daysUntil, phaseIndex } from '../lib/phases'
import { EVENT_NAME, type Tie } from '../lib/christmas'
import { SUBSTITUTE_RANK } from '../lib/teams'
import { Avatar, cx } from './ui'
import { ddmm } from '../lib/format'

const PHASE_ICON: Record<string, LucideIcon> = { qualifications: TrendingUp, teams: Shield, christmas: Gift, crowns: Crown }

/** Frise compacte des 4 phases de DECEMBER CROWN (l'explication s'ouvre d'une touche). */
export function CrownTimeline({ weekLabel }: { weekLabel?: string }) {
  const { tournament } = useChampionship()
  const current = phaseIndex(tournament?.phase)
  const phase = CROWN_PHASES[current]
  const next = CROWN_PHASES[current + 1]
  const toNext = next ? daysUntil(next.start) : null
  return (
    <details className="card group overflow-hidden animate-rise [animation-delay:120ms]">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ol className="flex shrink-0 items-center" aria-label="Phases de DECEMBER CROWN">
          {CROWN_PHASES.map((p, i) => {
            const Icon = PHASE_ICON[p.key]
            const state = i < current ? 'done' : i === current ? 'now' : 'next'
            return (
              <li key={p.key} className="flex items-center" title={`${p.label} · ${ddmm(p.start)}`}>
                {i > 0 && <span className={cx('h-px w-1.5', i <= current ? 'bg-gold-400/60' : 'bg-white/10')} />}
                <span
                  className={cx(
                    'grid size-7 place-items-center rounded-full border',
                    state === 'now' && 'border-gold-400 bg-gold-400 text-night-950 shadow-[0_0_14px_rgba(242,193,78,0.45)]',
                    state === 'done' && 'border-gold-400/40 bg-gold-400/10 text-gold-300',
                    state === 'next' && 'border-white/10 bg-white/[0.03] text-faint',
                  )}
                >
                  <Icon size={14} />
                </span>
              </li>
            )
          })}
        </ol>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{phase.label}</p>
          <p className="truncate text-[12px] text-muted">
            {weekLabel}
            {next && toNext !== null && toNext >= 0 && (
              <span className="text-gold-200">
                {weekLabel ? ' · ' : ''}
                {next.short} {countdownLabel(toNext)}
              </span>
            )}
          </p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-faint transition group-open:rotate-90" />
      </summary>
      <div className="border-t border-white/[0.06] px-4 py-3 text-[13px] leading-snug text-muted">
        <p className="mb-1 text-[11px] font-semibold tracking-wide text-faint uppercase">
          {tournament?.name} · phase {current + 1}/{CROWN_PHASES.length}
        </p>
        {phase.pitch}
        <ul className="mt-2 space-y-0.5 text-[12px]">
          {CROWN_PHASES.map((p, i) => (
            <li key={p.key} className={cx(i === current ? 'text-ink' : 'text-faint')}>
              {ddmm(p.start)} → {ddmm(p.end)} · {p.label}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}

const Embedded = createContext(false)

/** Ce que la phase en cours signifie pour moi (carte seule, ou ligne intégrée à la carte « Moi »). */
export function MyPhaseCard({ embedded = false }: { embedded?: boolean }) {
  const { tournament, me } = useChampionship()
  if (!me) return null
  // Qualifications : rien de plus que la carte « Moi » (pas de projection sur les groupes de Noël).
  const body =
    tournament?.phase === 'teams' ? <TeamsPhase /> : tournament?.phase === 'christmas' ? <ChristmasPhase /> : tournament?.phase === 'crowns' ? <CrownsPhase /> : null
  if (!body) return null
  return <Embedded.Provider value={embedded}>{body}</Embedded.Provider>
}

function Shell({ icon: Icon, kicker, title, children, to = '/classement' }: { icon: LucideIcon; kicker: string; title: React.ReactNode; children?: React.ReactNode; to?: string }) {
  const embedded = useContext(Embedded)
  if (embedded)
    return (
      <Link to={to} className="flex items-start gap-3 border-t border-white/[0.06] px-4 py-3 hover:bg-white/[0.03]">
        <Icon size={18} className="mt-0.5 shrink-0 text-gold-400" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">{kicker}</p>
          <p className="text-[15px] leading-snug font-semibold">{title}</p>
          {children && <div className="mt-0.5 text-[12px] leading-snug text-muted">{children}</div>}
        </div>
        <ChevronRight size={16} className="mt-1 shrink-0 text-faint" />
      </Link>
    )
  return (
    <Link to={to} className="card card-hover flex items-start gap-3.5 px-4 py-3.5 animate-rise [animation-delay:60ms]">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-300">
        <Icon size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">{kicker}</p>
        <p className="font-display text-[18px] leading-snug font-semibold">{title}</p>
        {children && <div className="mt-1 text-[13px] leading-snug text-muted">{children}</div>}
      </div>
      <ChevronRight size={18} className="mt-3 shrink-0 text-faint" />
    </Link>
  )
}

function TeamsPhase() {
  const { teams, me } = useChampionship()
  const { standings } = useTeamStandings()
  const team = teams.find((t) => t.id === me!.team_id)
  if (!team) return <Shell icon={Shield} kicker="Guerre des Équipes" title="Équipes en cours de formation" />
  const st = standings.find((s) => s.teamId === team.id)
  const role = me!.team_rank === 1 ? 'Capitaine' : me!.team_rank === SUBSTITUTE_RANK ? 'Remplaçant' : `Rang ${me!.team_rank}`
  return (
    <Shell icon={Shield} kicker={`Mon équipe · ${role}`} title={team.name}>
      {st && st.played > 0 ? (
        <>
          <strong className="text-ink">
            {st.rank}
            <sup>{st.rank === 1 ? 're' : 'e'}</sup>
          </strong>{' '}
          sur {teams.length} · {st.points} pts · {st.won}V {st.drawn}N {st.lost}D
        </>
      ) : (
        <>Tu affrontes les joueurs de rang {me!.team_rank} des autres équipes.</>
      )}
    </Shell>
  )
}

function tieLine(tie: Tie, meId: string, nameOf: (id: string) => string, fmt: (n: number) => string) {
  const meA = tie.a === meId
  const opp = meA ? tie.b : tie.a
  const mine = meA ? tie.scoreA : tie.scoreB
  const theirs = meA ? tie.scoreB : tie.scoreA
  return (
    <>
      contre <strong className="text-ink">{opp ? nameOf(opp) : '—'}</strong>
      {tie.legs.some((l) => l.status === 'validated') && (
        <>
          {' '}
          · {fmt(mine)} – {fmt(theirs)}
        </>
      )}
      {tie.status === 'needs_tiebreak' && ' · partie décisive à venir'}
    </>
  )
}

const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))

function ChristmasPhase() {
  const { me, nameOf } = useChampionship()
  const { groupsAssigned, kingsKo, cup } = useChristmas()
  const sv = useSurvival()
  const id = me!.id
  // La Survie (21 → 23) : cœurs et statut.
  if (!groupsAssigned) {
    const row = sv.ranking.find((r) => r.participant_id === id)
    if (!row) return <Shell icon={Gift} kicker="La Survie" title="3 cœurs pour tenir jusqu’au mercredi" />
    return row.alive ? (
      <Shell icon={Gift} kicker={`La Survie · ${row.rank}e`} title={<Hearts n={row.hearts} />}>
        {row.wins} victoire{row.wins > 1 ? 's' : ''} · {sv.alive.length} encore en course
      </Shell>
    ) : (
      <Shell icon={Gift} kicker="La Survie" title={`Éliminé au tour ${row.eliminated_round}`}>
        Tu restes en course : Challengers jeudi et vendredi.
      </Shell>
    )
  }
  // Élimination directe (24 → 25).
  const ev = me!.christmas_event
  const ko = ev === 'kings' ? kingsKo : ev === 'challengers' ? cup : null
  if (!ko) return null
  const name = EVENT_NAME[ev as 'kings' | 'challengers']
  const stages: Array<[string, Tie[]]> = [
    ['Finale', [ko.final]],
    ['3e place', [ko.third]],
    ['Demi-finale', ko.sf],
    ['Quart de finale', ko.qf],
    ...(ev === 'challengers' ? ([['Barrage', cup.barrage]] as Array<[string, Tie[]]>) : []),
  ]
  for (const [label, ties] of stages) {
    const tie = ties.find((t) => t.a === id || t.b === id)
    if (!tie) continue
    if (label === 'Finale' && tie.winner === id) return <Shell icon={Trophy} kicker={name.cup} title={`👑 ${name.champion} !`} />
    if (tie.loser === id && label !== 'Finale' && label !== '3e place')
      return (
        <Shell icon={ev === 'kings' ? Crown : Swords} kicker={name.cup} title={`Éliminé en ${label.toLowerCase()}`}>
          {label === 'Barrage'
            ? 'Ta Coupe s’arrête ici, mais tes parties ont compté pour le classement général.'
            : 'Rendez-vous le 26 : un ticket peut encore te mener à la couronne.'}
        </Shell>
      )
    return (
      <Shell icon={ev === 'kings' ? Crown : Swords} kicker={name.cup} title={label}>
        {tieLine(tie, id, nameOf, fmtScore)}
      </Shell>
    )
  }
  return <Shell icon={ev === 'kings' ? Crown : Swords} kicker={name.cup} title="Qualifié" />
}

function CrownsPhase() {
  const { me, nameOf } = useChampionship()
  const { crowns } = useChristmas()
  const id = me!.id
  if (crowns.clash.winner === id) return <Shell icon={Trophy} kicker="Choc des Couronnes" title="🔥 Vainqueur du Choc !" />
  const tie = crowns.clash.final
  if (tie.a === id || tie.b === id)
    return (
      <Shell icon={Crown} kicker="Choc des Couronnes · 31 déc." title="Tu joues le Choc du 31">
        {tieLine(tie, id, nameOf, fmtScore)}
      </Shell>
    )
  const ev = me!.christmas_event
  const s = ev === 'kings' || ev === 'challengers' ? crowns[ev] : null
  if (!s) return null
  const crownName = EVENT_NAME[s.event].crown.toLowerCase()
  if (s.holder === id)
    return (
      <Shell icon={Crown} kicker="Course aux Couronnes" title={`👑 Tu portes la ${crownName}`}>
        {s.next?.challenger ? <>Prochain défieur : <strong className="text-ink">{nameOf(s.next.challenger)}</strong></> : 'Garde-la jusqu’au 31 !'}
      </Shell>
    )
  const step = s.steps.find((x) => x.challenger === id)
  if (step && (step.outcome === 'waiting' || step.outcome === 'pending'))
    return (
      <Shell icon={Ticket} kicker={`Course aux Couronnes · ${step.label}`} title="Ton défi pour la couronne">
        Contre le porteur du moment{s.holder ? <> (<strong className="text-ink">{nameOf(s.holder)}</strong>)</> : ''}, avec les Blancs.
      </Shell>
    )
  if (!s.ticketsDone && s.eliminated.includes(id)) {
    // Duels pour un ticket : le dernier duel où le joueur apparaît (dimanche d'abord).
    const sun = s.duels.sun.find((t) => t.a === id || t.b === id)
    const sat = s.duels.sat.find((t) => t.a === id || t.b === id)
    const tie = sun?.legs.length ? sun : (sat ?? sun)
    const day = tie === sun ? 'dim. 27' : 'sam. 26'
    if (tie?.loser === id)
      return (
        <Shell icon={Ticket} kicker="Duels pour un ticket" title="Plus de ticket possible">
          Suis la Course aux Couronnes dans Classement › Noël.
        </Shell>
      )
    return (
      <Shell
        icon={Ticket}
        kicker={`Duel pour un ticket · ${day}`}
        title={tie?.winner === id ? 'Qualifié pour le dim. 27' : tie?.legs.length ? 'Gagne et tu avances' : 'Ton duel arrive'}
      >
        {tie?.legs.length ? tieLine(tie, id, nameOf, fmtScore) : sat || sun ? 'Les 2 vainqueurs du dimanche défient le porteur de la couronne.' : 'Les duels se jouent le 26 et le 27.'}
      </Shell>
    )
  }
  return (
    <Shell icon={Crown} kicker="Course aux Couronnes" title={`Porteur : ${s.holder ? nameOf(s.holder) : '—'}`}>
      Suis les défis en direct dans Classement › Noël.
    </Shell>
  )
}

/** Palmarès de DECEMBER CROWN : affiché dès que le Choc du 31 est joué. */
export function CrownPalmares() {
  const { nameOf, teams, avatarOf, profileOf } = useChampionship()
  const { kingsKo, cup, crowns } = useChristmas()
  const { standings } = useTeamStandings()
  if (crowns.clash.final.status !== 'decided') return null
  const team = teams.find((t) => t.id === standings.find((s) => s.rank === 1 && s.played > 0)?.teamId)
  const rows: Array<{ icon: string; label: string; id?: string; text?: string }> = [
    { icon: '🔥', label: 'Vainqueur du Choc des Couronnes', id: crowns.clash.winner },
    { icon: '👑', label: 'Roi de Chess IR', id: kingsKo.champion },
    { icon: '⚔️', label: 'Champion des Challengers', id: cup.champion },
    { icon: '🏰', label: 'Couronne des Rois au 31/12', id: crowns.kings.finalHolder },
    { icon: '🛡️', label: 'Couronne des Challengers au 31/12', id: crowns.challengers.finalHolder },
    { icon: '🏳️', label: 'Équipe championne', text: team?.name },
  ]
  return (
    <section className="card relative overflow-hidden border-gold-400/40 px-4 py-4 animate-rise">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-br from-xmas-red/[0.12] via-gold-400/[0.06] to-xmas-green/[0.12]" />
      <p className="relative text-[11px] font-semibold tracking-wide text-gold-200 uppercase">DECEMBER CROWN 2026 · Palmarès</p>
      <ul className="relative mt-2.5 space-y-2">
        {rows
          .filter((r) => r.id || r.text)
          .map((r) => (
            <li key={r.label} className="flex items-center gap-3">
              <span className="w-6 text-center text-[18px]">{r.icon}</span>
              {r.id && <Avatar name={profileOf(r.id)?.display_name ?? '?'} color={profileOf(r.id)?.avatar_color} size={28} src={avatarOf(profileOf(r.id)?.id)} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{r.id ? nameOf(r.id) : r.text}</p>
                <p className="text-[11px] text-faint">{r.label}</p>
              </div>
            </li>
          ))}
      </ul>
      <Link to="/recompenses" className="relative mt-3 flex items-center justify-center gap-1 text-[13px] text-gold-300">
        Voir toutes les récompenses <ChevronRight size={15} />
      </Link>
    </section>
  )
}
