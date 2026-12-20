import { Crown, Gift, HeartCrack, Swords, Ticket, Trophy, Zap } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { useSurvival } from '../hooks/useSurvival'
import { EVENT_NAME, type Tie } from '../lib/christmas'
import { TICKETS, type CrownState } from '../lib/crowns'
import { START_HEARTS } from '../lib/survival'
import { EmptyState, Spinner, cx } from './ui'

/** Cœurs restants : ❤️ pleins, 💔 perdus. */
export function Hearts({ n, small = false }: { n: number; small?: boolean }) {
  return (
    <span className={cx('inline-flex shrink-0 gap-0.5', small ? 'text-[11px]' : 'text-[13px]')} aria-label={`${n} cœur${n > 1 ? 's' : ''} sur ${START_HEARTS}`}>
      {Array.from({ length: START_HEARTS }, (_, i) => (
        <span key={i} className={i < n ? '' : 'opacity-40 grayscale'}>
          {i < n ? '❤️' : '💔'}
        </span>
      ))}
    </span>
  )
}

/** Classement de la Survie (cœurs, statut, victoires, note gagnée). */
export function SurvivalTable() {
  const { nameOf } = useChampionship()
  const sv = useSurvival()
  if (sv.loading) return <Spinner />
  return (
    <ol className="rounded-xl bg-white/[0.03] text-[13px]">
      {sv.ranking.map((r) => (
        <li key={r.participant_id} className={cx('flex items-center gap-2 border-b border-white/[0.04] px-3 py-1.5 last:border-0', !r.alive && 'text-faint')}>
          <span className="w-5 text-right text-faint">{r.rank}</span>
          <span className="min-w-0 flex-1 truncate">{nameOf(r.participant_id)}</span>
          {r.alive ? (
            <Hearts n={r.hearts} />
          ) : (
            <span className="flex items-center gap-1 text-[11px]">
              <HeartCrack size={13} /> tour {r.eliminated_round}
            </span>
          )}
          <span className="w-9 text-right text-[12px]">{r.wins}V</span>
          <span className={cx('w-11 text-right text-[12px]', r.rating_gain > 0 ? 'text-win' : r.rating_gain < 0 ? 'text-loss' : 'text-faint')}>
            {r.rating_gain > 0 ? '+' : ''}
            {r.rating_gain}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Onglet « Noël » du classement : la Survie, puis les tableaux et la Course aux Couronnes. */
export function ChristmasTab() {
  const { nameOf, tournament } = useChampionship()
  const { started, groupsAssigned, kingsKo, cup, xmatches, crowns } = useChristmas()
  const sv = useSurvival()
  const has = (key: string) => xmatches.some((m) => m.tieKey === key && m.stage !== 'tiebreak')
  if (!started) {
    return (
      <EmptyState icon={Gift} title="La Survie arrive">
        Du 21 au 23 décembre : 6 tours, 3 cœurs chacun. Les 8 derniers debout deviennent les Rois.
      </EmptyState>
    )
  }
  const { clash } = crowns
  return (
    <div className="space-y-5">
      {groupsAssigned && (
        <>
          <section className="card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
              <Crown size={18} className="text-gold-400" /> Tournoi des Rois
            </h2>
            <Bracket title="Quarts · 24 décembre" ties={kingsKo.qf} />
            {has('K-SF1') && <Bracket title="Demies · 24 au soir" ties={kingsKo.sf} />}
            {has('K-F') && <Bracket title="Finale · 25 décembre" ties={[kingsKo.final]} />}
            {has('K-3') && <Bracket title="3e place" ties={[kingsKo.third]} />}
            {kingsKo.champion && <Winner label="Roi de Chess IR" name={nameOf(kingsKo.champion)} />}
          </section>
          <section className="card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
              <Swords size={18} className="text-gold-400" /> Coupe des Challengers
            </h2>
            {cup.barrage.length > 0 && <Bracket title="Barrage · 24 au matin" ties={cup.barrage} />}
            {has('C-QF1') && <Bracket title="Quarts · 24 au soir" ties={cup.qf} />}
            {has('C-SF1') && <Bracket title="Demies · 25 au matin" ties={cup.sf} />}
            {has('C-F') && <Bracket title="Finale · 25 au soir" ties={[cup.final]} />}
            {cup.champion && <Winner label={EVENT_NAME.challengers.champion} name={nameOf(cup.champion)} />}
          </section>
        </>
      )}
      {tournament?.phase === 'crowns' && (
        <section className="card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
            <Crown size={18} className="text-gold-400" /> Course aux Couronnes
          </h2>
          <div className="space-y-4">
            <CrownRace state={crowns.kings} />
            <CrownRace state={crowns.challengers} />
            {clash.final.legs.length > 0 && <Bracket title="Choc des Couronnes · 31 décembre" ties={[clash.final]} />}
            {clash.winner && <Winner label="Vainqueur du Choc" name={nameOf(clash.winner)} />}
          </div>
        </section>
      )}
      <section className="card p-4">
        <h2 className="mb-1 flex items-center gap-2 font-display text-[18px] font-semibold">❤️ La Survie</h2>
        <p className="mb-3 text-[12px] text-faint">
          {sv.lastRound === 0 ? 'Le tour 1 arrive.' : `Tour ${sv.lastRound}/6`} · défaite −1 cœur · ⚡ exploit (adversaire noté 300+ au-dessus) +1 cœur
        </p>
        <SurvivalTable />
      </section>
    </div>
  )
}

function Winner({ label, name }: { label: string; name: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl bg-gold-400/15 px-3 py-2.5 text-[15px] font-semibold text-gold-200">
      <Trophy size={18} /> {label} : {name}
    </p>
  )
}

export function Bracket({ title, ties, busy, onTiebreak }: { title: string; ties: Tie[]; busy?: string | null; onTiebreak?: (t: Tie) => void }) {
  const { nameOf } = useChampionship()
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))
  return (
    <div className="mb-3">
      <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">{title}</p>
      <ul className="space-y-1.5">
        {ties.map((t) => (
          <li key={t.key} className="rounded-xl bg-white/[0.03] px-3 py-2 text-[13px]">
            <div className="flex items-center gap-2">
              <span className={cx('min-w-0 flex-1 truncate', t.winner && t.winner === t.a && 'font-semibold text-gold-200')}>{t.a ? nameOf(t.a) : '—'}</span>
              <span className="shrink-0 rounded-md bg-white/5 px-2 py-0.5 tabular-nums">
                {fmt(t.scoreA)} – {fmt(t.scoreB)}
              </span>
              <span className={cx('min-w-0 flex-1 truncate text-right', t.winner && t.winner === t.b && 'font-semibold text-gold-200')}>{t.b ? nameOf(t.b) : '—'}</span>
            </div>
            {t.status === 'needs_tiebreak' && onTiebreak && (
              <button className="btn-ghost mt-2 w-full py-1.5 text-[13px]" disabled={busy !== null} onClick={() => onTiebreak(t)}>
                {busy === `tb-${t.key}` ? <Spinner className="size-4" /> : <Zap size={14} className="text-gold-400" />} Égalité : créer la partie décisive (blitz)
              </button>
            )}
            {t.decidedBy === 'tiebreak' && <p className="mt-1 text-[11px] text-faint">Départagé par la partie décisive</p>}
            {t.decidedBy === 'seed' && <p className="mt-1 text-[11px] text-faint">Partie décisive nulle : la meilleure tête de série passe</p>}
            {t.decidedBy === 'rank' && <p className="mt-1 text-[11px] text-faint">Nulle : la place revient au mieux classé après les 3 tours</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

const OUTCOME: Record<string, string> = { waiting: 'à venir', pending: 'en cours', taken: 'couronne prise !', held: 'couronne gardée', drawn: 'nulle : couronne gardée' }

/** Une couronne : porteur, tickets et file des défis. */
export function CrownRace({ state }: { state: CrownState }) {
  const { nameOf } = useChampionship()
  const title = EVENT_NAME[state.event].crown
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">
        <Crown size={13} /> {title}
      </p>
      <p className="mb-2 rounded-xl bg-gold-400/10 px-3 py-2 text-[14px]">
        Porteur : <strong className="text-gold-200">{state.holder ? nameOf(state.holder) : '—'}</strong>
      </p>
      {!state.ticketsDone && state.event === 'challengers' ? (
        <div className="mb-2">
          <p className="mb-1 flex items-center gap-1.5 text-[12px] text-faint">
            <Ticket size={13} /> Manches à tickets (sam. 26 / dim. 27) · {TICKETS[state.event]} tickets
          </p>
          <ol className="rounded-xl bg-white/[0.03] text-[13px]">
            {state.table.map((r) => (
              <li key={r.id} className={cx('flex gap-2 border-b border-white/[0.04] px-3 py-1.5 last:border-0', r.rank <= TICKETS[state.event] && 'text-gold-200')}>
                <span className="w-5 text-right text-faint">{r.rank}</span>
                <span className="min-w-0 flex-1 truncate">{nameOf(r.id)}</span>
                <span className="font-semibold">{r.points}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <ol className="space-y-1 text-[13px]">
          {state.steps.map((s) => (
            <li key={s.key} className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-1.5">
              <span className="w-24 shrink-0 text-[11px] text-faint">{s.label}</span>
              <span className="min-w-0 flex-1 truncate">{s.challenger ? nameOf(s.challenger) : '—'}</span>
              <span className={cx('text-[11px]', s.outcome === 'taken' ? 'font-semibold text-gold-300' : 'text-faint')}>{OUTCOME[s.outcome]}</span>
            </li>
          ))}
          {state.revenge.needed && (
            <li className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-1.5">
              <span className="w-24 shrink-0 text-[11px] text-faint">Revanche</span>
              <span className="min-w-0 flex-1 truncate">{state.champion ? nameOf(state.champion) : '—'}</span>
              <span className={cx('text-[11px]', state.revenge.done && state.finalHolder === state.champion ? 'font-semibold text-gold-300' : 'text-faint')}>
                {state.revenge.done ? (state.finalHolder === state.champion ? 'couronne reprise !' : 'couronne gardée') : state.revenge.match ? 'en cours' : 'à venir'}
              </span>
            </li>
          )}
        </ol>
      )}
    </div>
  )
}
