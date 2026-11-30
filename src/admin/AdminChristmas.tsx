import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Crown, Play, Send, Swords, Trophy } from 'lucide-react'
import { Bracket, ChallengersTableView, CrownRace, GroupTableView } from '../components/Christmas'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { admin } from '../lib/api'
import {
  challengersKnockout,
  challengersSwiss,
  EVENT_NAME,
  groupRounds,
  KINGS_COUNT,
  PRINCES_COUNT,
  qualify,
  ROUND_OF,
  tieMatches,
  tiebreakMatch,
  type ChristmasEvent,
  type GroupCup,
  type NewXMatch,
  type Tie,
} from '../lib/christmas'
import {
  challengeMatch,
  christmasAwards,
  clashMatch,
  crownAwards,
  loyalAwards,
  revengeMatch,
  ticketRounds,
  CLASH_ROUND,
  REVENGE_ROUND,
  TICKET_ROUNDS,
  type CrownState,
} from '../lib/crowns'
import { computeTeamStandings, teamEncounters } from '../lib/teams'
import { ErrorBox, PageLoader, Spinner } from '../components/ui'
import { AdminCard } from './AdminLayout'
import { nextMonday, parseDay } from '../lib/format'
import { CROWN_PHASES, isCrownEvent, todayIso } from '../lib/phases'

export default function AdminChristmas() {
  const { loading, tournament } = useChampionship()
  const xmas = useChristmas()
  if (loading) return <PageLoader />
  if (!tournament || tournament.status !== 'active') {
    return (
      <p className="card px-4 py-4 text-[14px] text-muted">
        Le championnat doit être <Link to="/admin" className="text-gold-300 underline">démarré</Link>.
      </p>
    )
  }
  return <div className="space-y-4">{xmas.started ? <Running /> : <Launch />}</div>
}

/** Action asynchrone avec état « occupé », erreur et rechargement. */
function useRunner() {
  const { reload } = useChampionship()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    setError(null)
    try {
      await fn()
      await reload()
    } catch (e) {
      setError((e as Error).message)
      await reload()
    } finally {
      setBusy(null)
    }
  }
  return { busy, error, run }
}

/* ----------------------------- Lancement ----------------------------- */

function Launch() {
  const { tournament, participants, activeWeek, nameOf } = useChampionship()
  // DECEMBER CROWN : les Tournois de Noël commencent le lundi 21/12.
  const [startDate, setStartDate] = useState(() => {
    const planned = CROWN_PHASES[2].start
    return isCrownEvent(tournament) && planned >= todayIso() ? planned : nextMonday()
  })
  const { busy, error, run } = useRunner()
  const active = participants.filter((p) => p.status === 'active')
  const rated = active.map((p) => ({ id: p.id, rating: p.rating ?? 0 }))
  const q = qualify(rated)
  const ratingOf = new Map(rated.map((p) => [p.id, p.rating]))
  const isMonday = parseDay(startDate).getDay() === 1

  const launch = () =>
    run('launch', async () => {
      if (!window.confirm('Lancer les Tournois de Noël ? Les 3 journées des mini-championnats et des Challengers seront publiées.')) return
      const weekId = await admin.startChristmas(tournament!.id, startDate, q.kings, q.princes, q.challengers)
      const kings = groupRounds(q.kings, 'kings')
      const princes = groupRounds(q.princes, 'princes')
      const swiss = challengersSwiss(q.challengers.map((id) => ({ id, rating: ratingOf.get(id) ?? 0 })))
      for (let r = 0; r < 3; r++) await admin.addChristmasMatches(weekId, r + 1, [...kings[r], ...princes[r], ...(swiss[r] ?? [])])
    })

  const ready = q.kings.length === KINGS_COUNT && q.princes.length === PRINCES_COUNT && q.challengers.length >= 2

  return (
    <AdminCard title="Lancer les Tournois de Noël">
      <p className="mb-3 text-[13px] text-muted">
        Qualification par note Chess IR : les {KINGS_COUNT} premiers jouent le <strong className="text-ink">Tournoi des Rois</strong>, les{' '}
        {PRINCES_COUNT} suivants le <strong className="text-ink">Tournoi des Princes</strong>, les autres la{' '}
        <strong className="text-ink">Coupe des Challengers</strong>. Rois et Princes : mini-championnat (lun. → mer.), 3e place jeudi, finale
        vendredi.
      </p>
      {activeWeek && <ErrorBox>Clôturez d'abord la semaine en cours (Semaines & tirage).</ErrorBox>}
      <div className="grid gap-3 sm:grid-cols-3">
        <QualList title="Rois" icon={<Crown size={15} className="text-gold-400" />} ids={q.kings} nameOf={nameOf} ratingOf={ratingOf} />
        <QualList title="Princes" icon={<Crown size={15} className="text-gold-200" />} ids={q.princes} nameOf={nameOf} ratingOf={ratingOf} />
        <QualList title="Challengers" icon={<Swords size={15} className="text-gold-400" />} ids={q.challengers} nameOf={nameOf} ratingOf={ratingOf} />
      </div>
      <label className="mt-3 block">
        <span className="label">Lundi de début</span>
        <input type="date" className="input w-auto" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </label>
      {!isMonday && <ErrorBox>La date choisie doit être un lundi.</ErrorBox>}
      <ErrorBox>{error}</ErrorBox>
      <button className="btn-gold mt-3" disabled={busy !== null || !!activeWeek || !isMonday || !ready} onClick={() => void launch()}>
        {busy ? <Spinner className="text-night-950" /> : <Play size={17} />} Lancer les Tournois de Noël
      </button>
    </AdminCard>
  )
}

function QualList({ title, icon, ids, nameOf, ratingOf }: { title: string; icon: React.ReactNode; ids: string[]; nameOf: (id: string) => string; ratingOf: Map<string, number> }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3">
      <p className="mb-2 flex items-center gap-1.5 font-display text-[15px] font-semibold">
        {icon} {title} <span className="text-[12px] font-normal text-faint">· {ids.length}</span>
      </p>
      <ol className="space-y-0.5 text-[13px]">
        {ids.map((id, i) => (
          <li key={id} className="flex gap-2">
            <span className="w-5 text-right text-faint">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
            <span className="text-[12px] text-faint">{ratingOf.get(id)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ----------------------------- En cours ----------------------------- */

function Running() {
  const { week, kingsCup, princesCup, cup, xmatches } = useChristmas()
  const { busy, error, run } = useRunner()
  const has = (key: string) => xmatches.some((m) => m.tieKey === key && m.stage !== 'tiebreak')
  const add = (round: number, ms: NewXMatch[]) => admin.addChristmasMatches(week!.id, round, ms)
  const addTiebreak = (tie: Tie, event: ChristmasEvent, stage: string) =>
    run(`tb-${tie.key}`, async () => {
      const m = tiebreakMatch(tie, event)
      if (m) await add(ROUND_OF[stage] ?? 5, [m])
    })
  const semisDone = cup.semis.every((t) => t.status === 'decided')
  const knockout = challengersKnockout(cup.table)

  return (
    <>
      {week?.status === 'closed' && <p className="card px-4 py-3 text-[13px] text-muted">La semaine de Noël est clôturée.</p>}
      {[kingsCup, princesCup].map((g) => (
        <GroupAdmin key={g.event} cup={g} busy={busy} has={has} run={run} add={add} onTiebreak={(t, e, s) => void addTiebreak(t, e, s)} />
      ))}

      <AdminCard title="Coupe des Challengers">
        <ChallengersTableView />
        {!has('C-SF1') && (
          <button
            className="btn-gold my-3 text-[14px]"
            disabled={!cup.swissDone || busy !== null}
            onClick={() =>
              void run('c-ko', () =>
                add(4, [
                  ...knockout.semis.flatMap((t) => tieMatches(t, 'challengers', 'semi', false)),
                  ...knockout.placements.flatMap((t) => tieMatches(t, 'challengers', 'placement', false)),
                ]),
              )
            }
          >
            <Send size={16} /> Publier demies et matchs de classement (jeu.)
          </button>
        )}
        {has('C-SF1') && <Bracket title="Demi-finales · jeu." ties={cup.semis} busy={busy} onTiebreak={(t) => void addTiebreak(t, 'challengers', 'semi')} />}
        {has('C-SF1') && <Bracket title="Matchs de classement · jeu." ties={cup.placements} busy={busy} />}
        {has('C-SF1') && !has('C-F') && (
          <button
            className="btn-gold mb-3 text-[14px]"
            disabled={!semisDone || busy !== null}
            onClick={() => void run('c-f', () => add(5, tieMatches(cup.final, 'challengers', 'final', false)))}
          >
            <Send size={16} /> Publier la finale (ven.)
          </button>
        )}
        {has('C-F') && <Bracket title="Finale · ven." ties={[cup.final]} busy={busy} onTiebreak={(t) => void addTiebreak(t, 'challengers', 'final')} />}
        {cup.champion && <Champion label="Champion des Challengers" id={cup.champion} />}
      </AdminCard>
      <ErrorBox>{error}</ErrorBox>
      {kingsCup.champion && princesCup.champion && cup.champion && <CrownsAdmin />}
    </>
  )
}

/** Rois ou Princes : mini-championnat, puis 3e place (jeu.) et finale (ven.). */
function GroupAdmin({
  cup,
  busy,
  has,
  run,
  add,
  onTiebreak,
}: {
  cup: GroupCup
  busy: string | null
  has: (key: string) => boolean
  run: (key: string, fn: () => Promise<void>) => Promise<void>
  add: (round: number, ms: NewXMatch[]) => Promise<void>
  onTiebreak: (t: Tie, event: ChristmasEvent, stage: string) => void
}) {
  const name = EVENT_NAME[cup.event]
  const published = has(cup.final.key)
  return (
    <AdminCard title={name.cup}>
      <GroupTableView cup={cup} />
      {!published && (
        <button
          className="btn-gold my-3 text-[14px]"
          disabled={!cup.rrDone || busy !== null}
          onClick={() =>
            void run(`${cup.event}-f`, async () => {
              await add(4, tieMatches(cup.third, cup.event, 'third', false))
              await add(5, tieMatches(cup.final, cup.event, 'final', false))
            })
          }
        >
          <Send size={16} /> Publier la 3e place (jeu.) et la finale (ven.)
        </button>
      )}
      {published && (
        <div className="mt-3">
          <Bracket title="Match pour la 3e place · jeu." ties={[cup.third]} busy={busy} onTiebreak={(t) => onTiebreak(t, cup.event, 'third')} />
          <Bracket title="Finale · ven." ties={[cup.final]} busy={busy} onTiebreak={(t) => onTiebreak(t, cup.event, 'final')} />
        </div>
      )}
      {cup.champion && <Champion label={name.champion} id={cup.champion} />}
    </AdminCard>
  )
}

/* ------------------------- Course aux Couronnes ------------------------- */

function CrownsAdmin() {
  const { tournament, teams, participants, matches, rounds, weeks } = useChampionship()
  const { week, crowns, ratingOf, kingsCup, princesCup, cup } = useChristmas()
  const { busy, error, run } = useRunner()
  const [info, setInfo] = useState<string | null>(null)
  const started = tournament?.phase === 'crowns'
  const add = (round: number, ms: NewXMatch[]) => admin.addChristmasMatches(week!.id, round, ms)
  const { clash } = crowns

  const launch = () =>
    run('launch', async () => {
      if (!window.confirm('Lancer la Course aux Couronnes ? Les 2 manches à tickets des Challengers (sam. 26 et dim. 27) seront publiées.')) return
      await admin.startCrowns(tournament!.id)
      const s = crowns.challengers
      const r = ticketRounds(s.eliminated.map((id) => ({ id, rating: ratingOf.get(id) ?? 0 })), 'challengers')
      for (let i = 0; i < TICKET_ROUNDS.length; i++) await add(TICKET_ROUNDS[i], r[i] ?? [])
    })

  /** Équipe championne : membres de l'équipe en tête de la Guerre des Équipes. */
  function teamChampions(): string[] {
    const teamOf = new Map(participants.filter((p) => p.team_id).map((p) => [p.id, p.team_id!]))
    const ids = new Set(rounds.filter((r) => weeks.some((w) => w.id === r.week_id && w.kind === 'teams')).map((r) => r.id))
    const enc = teamEncounters(
      matches.filter((m) => ids.has(m.round_id)).map((m) => ({ roundId: m.round_id, whiteId: m.white_id, blackId: m.black_id, status: m.status, result: m.result })),
      teamOf,
    )
    const top = computeTeamStandings(teams.map((t) => t.id), enc).find((r) => r.rank === 1)
    return top && top.played > 0 ? participants.filter((p) => p.team_id === top.teamId).map((p) => p.id) : []
  }

  const award = () =>
    run('award', async () => {
      setInfo(null)
      const ended = clash.final.status === 'decided'
      const list = [
        ...crownAwards(crowns.kings, crowns.princes, crowns.challengers, clash),
        ...christmasAwards([kingsCup.final, princesCup.final, cup.final], [...cup.semis]),
        // Fidélité : seulement une fois tout terminé (après le Choc du 31).
        ...(ended
          ? loyalAwards(
              matches.filter((m) => m.tournament_id === tournament!.id).map((m) => ({ white: m.white_id, black: m.black_id, status: m.status })),
              participants.filter((p) => p.status === 'active').map((p) => p.id),
            )
          : []),
        ...teamChampions().map((id) => ({ participantId: id, code: 'team_champions', note: 'Équipe championne de la Guerre des Équipes' })),
      ]
      let given = 0
      for (const a of list) {
        try {
          await admin.award(a.participantId, a.code, week!.id, a.note)
          given++
        } catch (e) {
          if (!/déjà attribuée/.test((e as Error).message)) throw e
        }
      }
      setInfo(`${given} titre(s) ou badge(s) décerné(s) (${list.length - given} déjà attribué(s)).`)
    })

  const clashTb = (t: Tie) =>
    run(`tb-${t.key}`, async () => {
      const m = tiebreakMatch(t, 'clash')
      if (m) await add(CLASH_ROUND, [m])
    })

  return (
    <AdminCard title="Course aux Couronnes (26 → 31 déc.)">
      {!started ? (
        <>
          <p className="mb-3 text-[13px] text-muted">
            Les trois champions portent une couronne. Rois et Princes : le 4e, puis le 3e, puis le finaliste défient le porteur (28 → 30).
            Challengers : 2 manches à tickets (26-27), 5 tickets, puis la file des défis.
          </p>
          <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => void launch()}>
            {busy === 'launch' ? <Spinner className="text-night-950" /> : <Crown size={16} />} Lancer la Course aux Couronnes
          </button>
        </>
      ) : (
        <>
          {[crowns.kings, crowns.princes, crowns.challengers].map((s) => (
            <div key={s.event} className="mb-4">
              <CrownRace state={s} />
              <CrownActions state={s} busy={busy} onPublish={(key, round, m) => void run(key, () => add(round, [m]))} />
            </div>
          ))}

          <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">Choc des Couronnes · jeu. 31</p>
          {clash.semi.legs.length > 0 ? (
            <Bracket title="Demie : Princes contre Challengers (10 %)" ties={[clash.semi]} busy={busy} onTiebreak={(t) => void clashTb(t)} />
          ) : (
            <button
              className="btn-gold mb-3 text-[14px]"
              disabled={busy !== null || !crowns.princes.finalHolder || !crowns.challengers.finalHolder}
              onClick={() => {
                const m = clashMatch(clash.semi)
                if (m) void run('clash-sf', () => add(CLASH_ROUND, [m]))
              }}
            >
              <Send size={16} /> Publier la demie : Princes contre Challengers
            </button>
          )}
          {clash.final.legs.length > 0 ? (
            <Bracket title="Finale contre le Roi (5 %)" ties={[clash.final]} busy={busy} onTiebreak={(t) => void clashTb(t)} />
          ) : (
            clash.semi.status === 'decided' && (
              <button
                className="btn-gold mb-3 text-[14px]"
                disabled={busy !== null || !crowns.kings.finalHolder}
                onClick={() => {
                  const m = clashMatch(clash.final)
                  if (m) void run('clash-f', () => add(CLASH_ROUND, [m]))
                }}
              >
                <Send size={16} /> Publier la finale contre le Roi
              </button>
            )
          )}
          {clash.winner && <Champion label="Vainqueur du Choc des Couronnes" id={clash.winner} />}
          <button className="btn-ghost mt-3 text-[14px]" disabled={busy !== null} onClick={() => void award()}>
            {busy === 'award' ? <Spinner className="size-4" /> : <Award size={16} className="text-gold-400" />} Décerner les titres et badges
          </button>
          <p className="mt-1 text-[11px] text-faint">
            Sans risque de doublon : à relancer après chaque étape (défis, Choc). Inclut l'équipe championne.
          </p>
          {info && <p className="mt-2 text-[13px] text-emerald-300">{info}</p>}
        </>
      )}
      <ErrorBox>{error}</ErrorBox>
    </AdminCard>
  )
}

const DAY: Record<number, string> = { 8: 'lun. 28', 9: 'mar. 29', 10: 'mer. 30', 11: 'jeu. 31' }

function CrownActions({ state, busy, onPublish }: { state: CrownState; busy: string | null; onPublish: (key: string, round: number, m: NewXMatch) => void }) {
  const { nameOf } = useChampionship()
  const ch = challengeMatch(state)
  const rev = revengeMatch(state)
  if (!state.ticketsDone) return <p className="text-[12px] text-faint">Les défis se publient une fois les manches à tickets validées.</p>
  if (ch && state.next)
    return (
      <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(state.next!.key, state.next!.round, ch)}>
        <Send size={16} /> Publier le défi ({DAY[state.next.round]}) : {nameOf(ch.white)} contre {nameOf(ch.black)}
      </button>
    )
  if (rev)
    return (
      <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(`rev-${state.event}`, REVENGE_ROUND, rev)}>
        <Send size={16} /> Publier la revanche du champion (jeu. 31)
      </button>
    )
  return null
}

function Champion({ label, id }: { label: string; id: string }) {
  const { nameOf } = useChampionship()
  return (
    <p className="mt-2 flex items-center gap-2 rounded-xl bg-gold-400/15 px-3 py-2.5 text-[15px] font-semibold text-gold-200">
      <Trophy size={18} /> {label} : {nameOf(id)}
    </p>
  )
}
