import { Crown, Gift, HeartCrack, Share2, Swords, Ticket, Trophy, Zap } from 'lucide-react'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { useSurvival } from '../hooks/useSurvival'
import { EVENT_NAME, type Tie } from '../lib/christmas'
import { TICKETS, type CrownState } from '../lib/crowns'
import { START_HEARTS, SURVIVAL_ROUNDS } from '../lib/survival'
import { useShareActions } from '../hooks/useShareActions'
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

/**
 * Classement de la Survie : un tableau clair, sans texte superflu.
 * Trait doré sous le 8e survivant (la « ligne des Rois »), puis les éliminés à part.
 */
export function SurvivalTable() {
  const { nameOf, me } = useChampionship()
  const sv = useSurvival()
  if (sv.loading) return <Spinner />
  const cols = 'grid grid-cols-[1.4rem_1fr_auto_1.8rem_2.4rem] items-center gap-2'
  const firstOut = sv.ranking.findIndex((r) => !r.alive)
  const cut = !sv.groupsAssigned && sv.alive.length > 8 ? 8 : null
  return (
    <div className="overflow-hidden rounded-xl bg-white/[0.03] text-[13px]">
      <div className={cx(cols, 'border-b border-white/[0.06] px-3 py-2 text-[10px] font-semibold tracking-wide text-faint uppercase')}>
        <span>#</span>
        <span>Joueur</span>
        <span className="text-center">Cœurs</span>
        <span className="text-right" title="Victoires">V</span>
        <span className="text-right" title="Note gagnée pendant la Survie">Note</span>
      </div>
      <ol>
        {sv.ranking.map((r, i) => (
          <li key={r.participant_id}>
            {i === firstOut && (
              <p className="border-y border-white/[0.06] bg-white/[0.02] px-3 py-1 text-[10px] font-semibold tracking-wide text-faint uppercase">Éliminés</p>
            )}
            <div
              className={cx(
                cols,
                'border-b border-white/[0.04] px-3 py-1.5',
                !r.alive && 'text-faint',
                r.participant_id === me?.id && 'border-l-2 border-l-gold-400 bg-gold-400/10',
              )}
            >
              <span className="text-right text-faint">{r.rank}</span>
              <span className="min-w-0 truncate">{nameOf(r.participant_id)}</span>
              {r.alive ? (
                <Hearts n={r.hearts} small />
              ) : (
                <span className="flex items-center justify-center gap-1 text-[11px]">
                  <HeartCrack size={12} /> T{r.eliminated_round}
                </span>
              )}
              <span className="text-right text-[12px]">{r.wins}</span>
              <span className={cx('text-right text-[12px] tabular-nums', r.rating_gain > 0 ? 'text-win' : r.rating_gain < 0 ? 'text-loss' : 'text-faint')}>
                {r.rating_gain > 0 ? '+' : ''}
                {r.rating_gain}
              </span>
            </div>
            {cut != null && r.alive && r.rank === cut && (
              <p className="flex items-center gap-2 px-3 py-0.5 text-[10px] font-semibold tracking-wide text-gold-300 uppercase">
                <span className="h-px flex-1 bg-gold-400/50" /> <Crown size={11} /> Ligne des Rois <span className="h-px flex-1 bg-gold-400/50" />
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Onglet « Noël » du classement : la Survie, puis les tableaux et la Course aux Couronnes. */
export function ChristmasTab() {
  const { nameOf, tournament, me } = useChampionship()
  const { started, groupsAssigned, kingsKo, cup, xmatches, crowns } = useChristmas()
  const sv = useSurvival()
  const shareActions = useShareActions()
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
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 font-display text-[18px] font-semibold">❤️ La Survie</h2>
          {sv.lastRound > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[12px] text-muted">
              Tour {sv.lastRound}/{SURVIVAL_ROUNDS} · {sv.alive.length} debout
            </span>
          )}
          {sv.lastRound > 0 && (
            <button
              onClick={() => shareActions.survival(sv.ranking, sv.lastRound, me?.id)}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-gold-300"
              aria-label="Partager la Survie"
            >
              <Share2 size={16} />
            </button>
          )}
        </div>
        <SurvivalTable />
        <details className="mt-3 text-[12px] text-faint">
          <summary className="cursor-pointer select-none text-muted">Règles</summary>
          <p className="mt-1.5 leading-relaxed">
            3 cœurs au départ. Défaite : −1 ❤️. Nul : rien ne bouge. ⚡ Battre un joueur noté 300 points de plus (note au tirage) rend un cœur (3
            maximum). À 0 cœur, éliminé. Après le tour 6, les 8 derniers debout deviennent les Rois.
          </p>
        </details>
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
export function CrownRace({ state, busy, onTiebreak }: { state: CrownState; busy?: string | null; onTiebreak?: (t: Tie) => void }) {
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
      {!state.ticketsDone ? (
        <div className="mb-2">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-faint">
            <Ticket size={13} /> Duels pour un ticket : {TICKETS[state.event]} tickets, puis le finaliste battu
          </p>
          {state.ticketsPublished ? (
            <>
              <Bracket title="Sam. 26 · perdants des quarts" ties={state.duels.sat} busy={busy} onTiebreak={onTiebreak} />
              {state.duels.sun.some((t) => t.legs.length > 0) && (
                <Bracket title="Dim. 27 · perdants des demies contre gagnants du samedi" ties={state.duels.sun} busy={busy} onTiebreak={onTiebreak} />
              )}
            </>
          ) : (
            <p className="rounded-xl bg-white/[0.03] px-3 py-2 text-[13px] text-muted">
              Sam. 26 : les 4 perdants des quarts. Dim. 27 : les 2 perdants des demies entrent en jeu. Les 2 vainqueurs du dimanche
              gagnent un ticket.
            </p>
          )}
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
