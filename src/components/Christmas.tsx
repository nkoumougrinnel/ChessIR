import { Crown, Gift, Swords, Ticket, Trophy, Zap } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { EVENT_NAME, type GroupCup, type Tie } from '../lib/christmas'
import { TICKETS, type CrownState } from '../lib/crowns'
import { EmptyState, Spinner, cx } from './ui'

/** Onglet « Noël » du classement : Rois, Princes, Challengers, puis la Course aux Couronnes. */
export function ChristmasTab() {
  const { nameOf, tournament } = useChampionship()
  const { started, kingsCup, princesCup, cup, xmatches, crowns } = useChristmas()
  const has = (key: string) => xmatches.some((m) => m.tieKey === key && m.stage !== 'tiebreak')
  if (!started) {
    return (
      <EmptyState icon={Gift} title="Les Tournois de Noël arrivent">
        Du 21 au 25 décembre, par note Chess IR : les 4 premiers jouent le Tournoi des Rois, les 4 suivants le Tournoi des Princes, les autres
        la Coupe des Challengers.
      </EmptyState>
    )
  }
  const { clash } = crowns
  return (
    <div className="space-y-5">
      {[kingsCup, princesCup].map((g) => (
        <section key={g.event} className="card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
            <Crown size={18} className={g.event === 'kings' ? 'text-gold-400' : 'text-gold-200'} /> {EVENT_NAME[g.event].cup}
          </h2>
          <GroupTableView cup={g} />
          {has(g.final.key) && (
            <div className="mt-3">
              <Bracket title="Match pour la 3e place · 24 décembre" ties={[g.third]} />
              <Bracket title="Finale · 25 décembre" ties={[g.final]} />
            </div>
          )}
          {g.champion && (
            <p className="flex items-center gap-2 rounded-xl bg-gold-400/15 px-3 py-2.5 text-[15px] font-semibold text-gold-200">
              <Trophy size={18} /> {EVENT_NAME[g.event].champion} : {nameOf(g.champion)}
            </p>
          )}
        </section>
      ))}
      <section className="card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
          <Swords size={18} className="text-gold-400" /> Coupe des Challengers
        </h2>
        <ChallengersTableView />
        {has('C-SF1') && (
          <div className="mt-3">
            <Bracket title="Demi-finales" ties={cup.semis} />
            <Bracket title="Matchs de classement" ties={cup.placements} />
          </div>
        )}
        {has('C-F') && <Bracket title="Finale · 25 décembre" ties={[cup.final]} />}
        {cup.champion && (
          <p className="flex items-center gap-2 rounded-xl bg-gold-400/15 px-3 py-2.5 text-[15px] font-semibold text-gold-200">
            <Trophy size={18} /> Champion des Challengers : {nameOf(cup.champion)}
          </p>
        )}
      </section>
      {tournament?.phase === 'crowns' && (
        <section className="card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-display text-[18px] font-semibold">
            <Crown size={18} className="text-gold-400" /> Course aux Couronnes
          </h2>
          <div className="space-y-4">
            <CrownRace state={crowns.kings} />
            <CrownRace state={crowns.princes} />
            <CrownRace state={crowns.challengers} />
            {clash.semi.legs.length > 0 && <Bracket title="Choc · demie Princes contre Challengers" ties={[clash.semi]} />}
            {clash.final.legs.length > 0 && <Bracket title="Choc · finale contre le Roi" ties={[clash.final]} />}
            {clash.winner && (
              <p className="flex items-center gap-2 rounded-xl bg-gold-400/15 px-3 py-2.5 text-[15px] font-semibold text-gold-200">
                <Trophy size={18} /> Vainqueur du Choc : {nameOf(clash.winner)}
              </p>
            )}
          </div>
        </section>
      )}
      <p className="-mt-2 text-center text-[11px] leading-relaxed text-faint">
        Égalité en finale ou en 3e place : partie décisive en blitz le même jour ; si elle est nulle, le mieux classé l'emporte. Les parties
        décisives ne comptent ni au classement ni dans la note.
      </p>
    </div>
  )
}

/** Classement du mini-championnat des Rois ou des Princes. */
export function GroupTableView({ cup }: { cup: GroupCup }) {
  const { nameOf } = useChampionship()
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">Mini-championnat · 21 → 23 décembre</p>
      <ol className="rounded-xl bg-white/[0.03] text-[13px]">
        {cup.table.map((r) => (
          <li key={r.id} className={cx('flex items-center gap-2 border-b border-white/[0.04] px-3 py-1.5 last:border-0', r.rank <= 2 && cup.rrDone && 'text-gold-200')}>
            <span className="w-5 text-right text-faint">{r.rank}</span>
            <span className="min-w-0 flex-1 truncate">{nameOf(r.id)}</span>
            <span className="w-16 text-right text-[12px] text-faint">
              {r.wins}V {r.draws}N {r.losses}D
            </span>
            <span className="w-8 text-right font-semibold">{r.points}</span>
          </li>
        ))}
      </ol>
    </div>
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

export function ChallengersTableView() {
  const { nameOf } = useChampionship()
  const { cup } = useChristmas()
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">
        <Gift size={13} /> Classement après les 3 tours (lun. → mer.)
      </p>
      <ol className="rounded-xl bg-white/[0.03] text-[13px]">
        {cup.table.map((r) => (
          <li key={r.id} className={cx('flex items-center gap-2 border-b border-white/[0.04] px-3 py-1.5 last:border-0', r.rank <= 4 && cup.swissDone && 'text-gold-200')}>
            <span className="w-5 text-right text-faint">{r.rank}</span>
            <span className="min-w-0 flex-1 truncate">{nameOf(r.id)}</span>
            <span className="w-16 text-right text-[12px] text-faint">
              {r.wins}V {r.draws}N {r.losses}D
            </span>
            <span className="w-8 text-right font-semibold">{r.points}</span>
          </li>
        ))}
      </ol>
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
