import { useShareActions } from '../hooks/useShareActions'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Crown, Play, RefreshCw, Send, Share2, Shuffle, Swords, Trophy, Zap } from 'lucide-react'
import { Bracket, CrownRace, Hearts, SurvivalTable } from '../components/Christmas'
import { useChampionship } from '../state/championship'
import { useChristmas } from '../hooks/useChristmas'
import { useSurvival } from '../hooks/useSurvival'
import { admin } from '../lib/api'
import { tieMatches, tiebreakMatch, type ChristmasEvent, type ChristmasStage, type NewXMatch, type Tie } from '../lib/christmas'
import { challengeMatch, christmasAwards, clashMatch, crownAwards, loyalAwards, nextTicketDuels, revengeMatch, CLASH_ROUND, REVENGE_ROUND, type CrownState } from '../lib/crowns'
import { drawSurvivalRound, exploitFor, repartition, roundDate, SURVIVAL_ROUNDS, type SurvivalDraw } from '../lib/survival'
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
  if (!xmas.started) return <SurvivalLaunch />
  if (!xmas.groupsAssigned) return <SurvivalAdmin />
  return (
    <div className="space-y-4">
      <KnockoutAdmin />
      {xmas.kingsKo.champion && xmas.cup.champion && <CrownsAdmin />}
    </div>
  )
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

/** Ajoute des matchs à une ronde de la semaine de Noël, à sa date. */
function useAddRound() {
  const { week } = useChristmas()
  return (round: number, ms: NewXMatch[], bye: string | null = null) => admin.addChristmasRound(week!.id, round, roundDate(week!.start_date, round), ms, bye)
}

/* ----------------------------- Lancement ----------------------------- */

function SurvivalLaunch() {
  const { tournament, participants, activeWeek } = useChampionship()
  const [startDate, setStartDate] = useState(() => {
    const planned = CROWN_PHASES[2].start
    return isCrownEvent(tournament) && planned >= todayIso() ? planned : nextMonday()
  })
  const { busy, error, run } = useRunner()
  const n = participants.filter((p) => p.status === 'active').length
  const isMonday = parseDay(startDate).getDay() === 1
  return (
    <AdminCard title="Lancer la semaine de Noël : la Survie">
      <p className="mb-3 text-[13px] text-muted">
        6 tours (2 par jour, du lundi au mercredi). Chaque joueur part avec 3 cœurs : une défaite en coûte un, un exploit (battre un joueur noté
        300 points de plus) en rend un. Mercredi soir : 8 Rois, les autres Challengers. {n} joueur{n > 1 ? 's' : ''} actif{n > 1 ? 's' : ''}.
      </p>
      {activeWeek && <ErrorBox>Clôturez d'abord la semaine en cours (Semaines & tirage).</ErrorBox>}
      <label className="block">
        <span className="label">Lundi de début</span>
        <input type="date" className="input w-auto" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </label>
      {!isMonday && <ErrorBox>La date choisie doit être un lundi.</ErrorBox>}
      <ErrorBox>{error}</ErrorBox>
      <button
        className="btn-gold mt-3"
        disabled={busy !== null || !!activeWeek || !isMonday}
        onClick={() => void run('launch', async () => void (await admin.startSurvival(tournament!.id, startDate)))}
      >
        {busy ? <Spinner className="text-night-950" /> : <Play size={17} />} Lancer la Survie
      </button>
    </AdminCard>
  )
}

/* ----------------------------- La Survie ----------------------------- */

function SurvivalAdmin() {
  const shareActions = useShareActions()
  const { tournament, nameOf, participantById, matches, roundById } = useChampionship()
  const sv = useSurvival()
  const addRound = useAddRound()
  const { busy, error, run } = useRunner()
  const [seed, setSeed] = useState(() => Date.now())
  const [preview, setPreview] = useState<SurvivalDraw | null>(null)
  const [showSplit, setShowSplit] = useState(false)
  if (sv.loading) return <PageLoader />

  const heartsOf = new Map(sv.ranking.map((r) => [r.participant_id, r.hearts]))
  const ratingNow = (id: string) => participantById.get(id)?.rating ?? 0
  const pending = matches.filter((m) => m.stage === 'survival' && roundById.get(m.round_id)?.number === sv.lastRound && m.status !== 'validated' && m.status !== 'unplayed')
  const canDraw = sv.nextRound <= SURVIVAL_ROUNDS && sv.lastSettled && sv.alive.length >= 2

  const prepare = (s = seed) => {
    setSeed(s)
    setPreview(drawSurvivalRound(sv.alive.map((r) => ({ id: r.participant_id, hearts: r.hearts, rating: ratingNow(r.participant_id) })), sv.history, s))
  }
  const publish = () =>
    run('publish', async () => {
      if (!preview) return
      const ms: NewXMatch[] = preview.pairings.map((p) => ({ white: p.white, black: p.black, event: 'survival', stage: 'survival' }))
      await addRound(sv.nextRound, ms, preview.bye)
      setPreview(null)
    })

  const split = repartition(sv.ranking)

  return (
    <div className="space-y-4">
      <AdminCard title={`La Survie · ${sv.lastRound === 0 ? 'aucun tour joué' : `tour ${sv.lastRound}/${SURVIVAL_ROUNDS}`}`}>
        <SurvivalTable />
        {sv.lastRound > 0 && sv.week && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-gold px-3 py-2 text-[14px]" onClick={() => shareActions.draw(sv.week!)}>
              <Share2 size={15} /> Partager le tirage du tour {sv.lastRound}
            </button>
            <button className="btn-ghost px-3 py-2 text-[14px]" onClick={() => shareActions.survival(sv.ranking, sv.lastRound)}>
              <Share2 size={15} /> Partager le classement
            </button>
          </div>
        )}
      </AdminCard>

      <AdminCard title={sv.nextRound <= SURVIVAL_ROUNDS ? `Tour ${sv.nextRound}` : 'Tours terminés'}>
        {!sv.lastSettled && (
          <p className="mb-3 rounded-xl bg-warn/10 px-3 py-2 text-[13px] text-warn">
            Tour {sv.lastRound} : {pending.length} match{pending.length > 1 ? 's' : ''} à régler (valider, ou trancher dans Matchs) avant le tirage suivant.
          </p>
        )}
        {canDraw && !preview && (
          <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => prepare()}>
            <Shuffle size={16} /> Préparer le tour {sv.nextRound} ({sv.alive.length} en vie)
          </button>
        )}
        {preview && (
          <>
            <ul className="mb-3 space-y-1.5">
              {preview.pairings.map((p) => {
                const xw = exploitFor(ratingNow(p.white), ratingNow(p.black))
                const xb = exploitFor(ratingNow(p.black), ratingNow(p.white))
                return (
                  <li key={p.white} className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate">
                      ⚪ {nameOf(p.white)} <Hearts n={heartsOf.get(p.white) ?? 3} small /> {xw && <Zap size={12} className="inline text-gold-300" />}
                    </span>
                    <span className="text-faint">contre</span>
                    <span className="min-w-0 flex-1 truncate text-right">
                      {xb && <Zap size={12} className="inline text-gold-300" />} <Hearts n={heartsOf.get(p.black) ?? 3} small /> {nameOf(p.black)} ⚫
                    </span>
                  </li>
                )
              })}
              {preview.bye && <li className="px-3 text-[12px] text-faint">Exempt : {nameOf(preview.bye)} (aucun cœur perdu)</li>}
            </ul>
            {preview.rematches.length > 0 && <p className="mb-2 text-[12px] text-warn">Rematch inévitable : {preview.rematches.map(([a, b]) => `${nameOf(a)} – ${nameOf(b)}`).join(', ')}</p>}
            {preview.toughDoubles.length > 0 && (
              <p className="mb-2 text-[12px] text-warn">
                Inévitable : 2e adversaire noté 300+ au-dessus aujourd'hui pour {preview.toughDoubles.map(nameOf).join(', ')}. Essayez « Nouveau tirage ».
              </p>
            )}
            <div className="flex gap-2">
              <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => void publish()}>
                {busy === 'publish' ? <Spinner className="text-night-950" /> : <Send size={16} />} Publier le tour {sv.nextRound}
              </button>
              <button className="btn-ghost text-[14px]" disabled={busy !== null} onClick={() => prepare(seed + 1)}>
                <RefreshCw size={15} /> Nouveau tirage
              </button>
            </div>
            <p className="mt-2 text-[11px] text-faint">
              {roundDate(sv.week!.start_date, sv.nextRound).split('-').reverse().slice(0, 2).join('/')} · ⚡ = exploit possible (adversaire noté 300+ au-dessus)
            </p>
          </>
        )}
        {sv.nextRound > SURVIVAL_ROUNDS && sv.lastSettled && <p className="text-[13px] text-muted">Les 6 tours sont joués : passez à la répartition.</p>}
      </AdminCard>

      <AdminCard title="Répartition : 8 Rois, les autres Challengers">
        {!showSplit ? (
          <>
            <p className="mb-3 text-[13px] text-muted">
              Après le dernier tour (ou plus tôt, s'il ne reste que 8 survivants). Les groupes sont calculés à partir du classement de la Survie
              au moment du clic.
            </p>
            <button className="btn-ghost text-[14px]" disabled={!sv.lastSettled || sv.lastRound === 0} onClick={() => setShowSplit(true)}>
              <Crown size={16} className="text-gold-400" /> Préparer la répartition
            </button>
          </>
        ) : !split.ok ? (
          <ErrorBox>{split.error}</ErrorBox>
        ) : (
          <>
            <p className="mb-3 text-[13px] text-muted">
              N = {split.n} · Challengers C = {split.challengers.length} · qualifiés d'office E = {split.direct.length} · barrage B = {split.barrage.length * 2}{' '}
              joueurs ({split.barrage.length} match{split.barrage.length > 1 ? 's' : ''})
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white/[0.03] p-3">
                <p className="mb-2 flex items-center gap-1.5 font-display text-[15px] font-semibold">
                  <Crown size={15} className="text-gold-400" /> Rois
                </p>
                <ol className="space-y-0.5 text-[13px]">
                  {split.kings.map((id, i) => (
                    <li key={id}>
                      {i + 1}. {nameOf(id)} {split.rescued.includes(id) && <span className="text-[11px] text-gold-300">repêché</span>}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-3">
                <p className="mb-2 flex items-center gap-1.5 font-display text-[15px] font-semibold">
                  <Swords size={15} className="text-gold-400" /> Challengers
                </p>
                <p className="text-[12px] text-faint">Qualifiés d'office</p>
                <ol className="mb-2 text-[13px]">
                  {split.direct.map((id) => (
                    <li key={id}>{nameOf(id)}</li>
                  ))}
                  {split.direct.length === 0 && <li className="text-faint">aucun</li>}
                </ol>
                <p className="text-[12px] text-faint">Barrage</p>
                <ul className="text-[13px]">
                  {split.barrage.map(([a, b]) => (
                    <li key={a}>
                      {nameOf(a)} <span className="text-faint">contre</span> {nameOf(b)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                className="btn-gold text-[14px]"
                disabled={busy !== null}
                onClick={() => {
                  if (!window.confirm('Valider la répartition ? La Survie sera terminée.')) return
                  void run('split', () => admin.assignChristmasGroups(tournament!.id, split.kings, split.challengers))
                }}
              >
                {busy === 'split' ? <Spinner className="text-night-950" /> : <Crown size={16} />} Valider la répartition
              </button>
              <button className="btn-ghost text-[14px]" onClick={() => setShowSplit(false)}>
                Fermer
              </button>
            </div>
          </>
        )}
      </AdminCard>
      <ErrorBox>{error}</ErrorBox>
    </div>
  )
}

/* ----------------------------- Élimination directe ----------------------------- */

function KnockoutAdmin() {
  const { kingsKo, cup, xmatches } = useChristmas()
  const addRound = useAddRound()
  const { busy, error, run } = useRunner()
  const [withThird, setWithThird] = useState(true)
  const has = (key: string) => xmatches.some((m) => m.tieKey === key && m.stage !== 'tiebreak')
  const decided = (ties: Tie[]) => ties.length > 0 && ties.every((t) => t.status === 'decided')
  const ko = (ties: Tie[], event: ChristmasEvent, stage: ChristmasStage) => ties.flatMap((t) => tieMatches(t, event, stage, false))
  const tiebreak = (t: Tie, event: ChristmasEvent) =>
    void run(`tb-${t.key}`, async () => {
      const m = tiebreakMatch(t, event)
      if (m) await addRound(t.legs[0]?.round ?? 10, [m])
    })

  const step = (key: string, label: string, ready: boolean, fn: () => Promise<void>, shown: boolean) =>
    shown && (
      <button key={key} className="btn-gold mb-2 w-full text-[14px]" disabled={!ready || busy !== null} onClick={() => void run(key, fn)}>
        {busy === key ? <Spinner className="text-night-950" /> : <Send size={16} />} {label}
      </button>
    )

  return (
    <>
      <AdminCard title="À publier">
        {step('r7', 'Jeu. matin : quarts des Rois et barrage des Challengers', true, () => addRound(7, [...ko(kingsKo.qf, 'kings', 'qf'), ...ko(cup.barrage, 'challengers', 'barrage')]), !has('K-QF1'))}
        {step('k-sf', 'Jeu. soir : demies des Rois', decided(kingsKo.qf), () => addRound(8, ko(kingsKo.sf, 'kings', 'sf')), has('K-QF1') && !has('K-SF1'))}
        {step('c-qf', 'Jeu. soir : quarts des Challengers', cup.barrage.length === 0 || decided(cup.barrage), () => addRound(8, ko(cup.qf, 'challengers', 'qf')), has('K-QF1') && !has('C-QF1'))}
        {step('c-sf', 'Ven. matin : demies des Challengers', decided(cup.qf), () => addRound(9, ko(cup.sf, 'challengers', 'sf')), has('C-QF1') && !has('C-SF1'))}
        {step('k-f', `Ven. soir : finale des Rois${withThird ? ' et 3e place' : ''}`, decided(kingsKo.sf), () => addRound(10, [...ko([kingsKo.final], 'kings', 'final'), ...(withThird ? ko([kingsKo.third], 'kings', 'third') : [])]), has('K-SF1') && !has('K-F'))}
        {has('K-SF1') && !has('K-F') && (
          <label className="mb-2 flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={withThird} onChange={(e) => setWithThird(e.target.checked)} /> Avec le match pour la 3e place des Rois
          </label>
        )}
        {step('c-f', 'Ven. soir : finale des Challengers', decided(cup.sf), () => addRound(10, ko([cup.final], 'challengers', 'final')), has('C-SF1') && !has('C-F'))}
        <p className="text-[11px] text-faint">Un match sec par tour ; en cas de nulle, créez la partie de départage depuis le tableau ci-dessous.</p>
      </AdminCard>

      <AdminCard title="Tournoi des Rois">
        <Bracket title="Quarts · jeu." ties={kingsKo.qf} busy={busy} onTiebreak={(t) => tiebreak(t, 'kings')} />
        {has('K-SF1') && <Bracket title="Demies · jeu. soir" ties={kingsKo.sf} busy={busy} onTiebreak={(t) => tiebreak(t, 'kings')} />}
        {has('K-F') && <Bracket title="Finale · ven. 25" ties={[kingsKo.final]} busy={busy} onTiebreak={(t) => tiebreak(t, 'kings')} />}
        {has('K-3') && <Bracket title="3e place · ven. 25" ties={[kingsKo.third]} busy={busy} onTiebreak={(t) => tiebreak(t, 'kings')} />}
        {kingsKo.champion && <Champion label="Roi de Chess IR" id={kingsKo.champion} />}
      </AdminCard>

      <AdminCard title="Coupe des Challengers">
        {cup.barrage.length > 0 && <Bracket title="Barrage · jeu. matin" ties={cup.barrage} busy={busy} onTiebreak={(t) => tiebreak(t, 'challengers')} />}
        <Bracket title="Quarts · jeu. soir" ties={cup.qf} busy={busy} onTiebreak={(t) => tiebreak(t, 'challengers')} />
        {has('C-SF1') && <Bracket title="Demies · ven. matin" ties={cup.sf} busy={busy} onTiebreak={(t) => tiebreak(t, 'challengers')} />}
        {has('C-F') && <Bracket title="Finale · ven. 25" ties={[cup.final]} busy={busy} onTiebreak={(t) => tiebreak(t, 'challengers')} />}
        {cup.champion && <Champion label="Champion des Challengers" id={cup.champion} />}
      </AdminCard>
      <ErrorBox>{error}</ErrorBox>
    </>
  )
}

/* ------------------------- Course aux Couronnes ------------------------- */

function CrownsAdmin() {
  const { tournament, teams, participants, matches, rounds, weeks } = useChampionship()
  const { week, crowns, kingsKo, cup } = useChristmas()
  const addRound = useAddRound()
  const { busy, error, run } = useRunner()
  const [info, setInfo] = useState<string | null>(null)
  const started = tournament?.phase === 'crowns'
  const { clash } = crowns

  const launch = () =>
    run('launch', async () => {
      if (!window.confirm('Lancer la Course aux Couronnes ? Les duels pour un ticket du sam. 26 (perdants des quarts) seront publiés.')) return
      await admin.startCrowns(tournament!.id)
      for (const s of [crowns.kings, crowns.challengers]) {
        const next = nextTicketDuels(s)
        if (next?.round === 11) await addRound(next.round, next.matches)
      }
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
        ...crownAwards(crowns.kings, crowns.challengers, clash),
        ...christmasAwards([kingsKo.final, cup.final], [...kingsKo.qf, ...kingsKo.sf, ...cup.barrage, ...cup.qf, ...cup.sf]),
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
    void run(`tb-${t.key}`, async () => {
      const m = tiebreakMatch(t, 'clash')
      if (m) await addRound(CLASH_ROUND, [m])
    })

  return (
    <AdminCard title="Course aux Couronnes (26 → 31 déc.)">
      {!started ? (
        <>
          <p className="mb-3 text-[13px] text-muted">
            Le Roi et le Champion des Challengers portent une couronne. Dans chaque tableau, duels pour un ticket : sam. 26 entre les 4
            perdants des quarts, dim. 27 les 2 perdants des demies contre les 2 gagnants du samedi. Les 2 vainqueurs du dimanche gagnent un
            ticket. Un défi par jour : ticket n°2 le 28, ticket n°1 le 29, finaliste battu le 30. Le 31 : revanches éventuelles, puis le Choc.
          </p>
          <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => void launch()}>
            {busy === 'launch' ? <Spinner className="text-night-950" /> : <Crown size={16} />} Lancer la Course aux Couronnes
          </button>
        </>
      ) : (
        <>
          {[crowns.kings, crowns.challengers].map((s) => (
            <div key={s.event} className="mb-4">
              <CrownRace
                state={s}
                busy={busy}
                onTiebreak={(t) =>
                  void run(`tb-${t.key}`, async () => {
                    const m = tiebreakMatch(t, s.event as ChristmasEvent)
                    if (m) await addRound(t.legs[0]?.round ?? 11, [m])
                  })
                }
              />
              <CrownActions state={s} busy={busy} onPublish={(key, round, ms) => void run(key, () => addRound(round, ms))} />
            </div>
          ))}
          <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-faint uppercase">Choc des Couronnes · jeu. 31</p>
          {clash.final.legs.length > 0 ? (
            <Bracket title="Rois contre Challengers" ties={[clash.final]} busy={busy} onTiebreak={clashTb} />
          ) : (
            <button
              className="btn-gold mb-3 text-[14px]"
              disabled={busy !== null || !crowns.kings.finalHolder || !crowns.challengers.finalHolder}
              onClick={() => {
                const m = clashMatch(clash.final)
                if (m) void run('clash', () => addRound(CLASH_ROUND, [m]))
              }}
            >
              <Send size={16} /> Publier le Choc des Couronnes
            </button>
          )}
          {clash.winner && <Champion label="Vainqueur du Choc des Couronnes" id={clash.winner} />}
          <button className="btn-ghost mt-3 text-[14px]" disabled={busy !== null} onClick={() => void award()}>
            {busy === 'award' ? <Spinner className="size-4" /> : <Award size={16} className="text-gold-400" />} Décerner les titres et badges
          </button>
          {info && <p className="mt-2 text-[13px] text-emerald-300">{info}</p>}
        </>
      )}
      <ErrorBox>{error}</ErrorBox>
    </AdminCard>
  )
}

const DAY: Record<number, string> = { 13: 'lun. 28', 14: 'mar. 29', 15: 'mer. 30', 16: 'jeu. 31' }

function CrownActions({ state, busy, onPublish }: { state: CrownState; busy: string | null; onPublish: (key: string, round: number, ms: NewXMatch[]) => void }) {
  const { nameOf } = useChampionship()
  const ch = challengeMatch(state)
  const rev = revengeMatch(state)
  if (!state.ticketsDone) {
    const duels = nextTicketDuels(state)
    if (duels && duels.round === 12)
      return (
        <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(`duels-${state.event}`, 12, duels.matches)}>
          <Send size={16} /> Publier les duels du dim. 27
        </button>
      )
    if (duels && duels.round === 11)
      return (
        <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(`duels-${state.event}`, 11, duels.matches)}>
          <Send size={16} /> Publier les duels du sam. 26
        </button>
      )
    return <p className="text-[12px] text-faint">Les défis se publient une fois les duels pour un ticket décidés (nulle : partie de départage).</p>
  }
  if (ch && state.next)
    return (
      <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(state.next!.key, state.next!.round, [ch])}>
        <Send size={16} /> Publier le défi ({DAY[state.next.round]}) : {nameOf(ch.white)} contre {nameOf(ch.black)}
      </button>
    )
  if (rev)
    return (
      <button className="btn-gold text-[14px]" disabled={busy !== null} onClick={() => onPublish(`rev-${state.event}`, REVENGE_ROUND, [rev])}>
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
