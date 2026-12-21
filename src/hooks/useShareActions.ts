import { useChampionship } from '../state/championship'
import { useShare } from '../components/ShareSheet'
import { heartsText, renderAwardCard, renderDrawCard, renderMatchCard, renderStandingsCard, type SharePlayer } from '../lib/shareImage'
import { dayName, ddmm, weekLabel, weekRange } from '../lib/format'
import type { Achievement, Match, StandingRow, Week } from '../lib/types'
import { SURVIVAL_ROUNDS, exploitFor, type RankedSurvivor } from '../lib/survival'
import { stageLabel } from '../lib/christmas'

const appUrl = () => window.location.origin

/** Contenus partageables (image + message) construits à partir des données du championnat. */
export function useShareActions() {
  const share = useShare()
  const { profileOf, nameOf, roundById, weekById, rounds, matches, byes, tournament, avatarOf } = useChampionship()

  const player = (participantId: string): SharePlayer => {
    const p = profileOf(participantId)
    return { name: p?.display_name ?? 'Joueur', color: p?.avatar_color ?? 'violet', chesscom: p?.chesscom_username, photo: avatarOf(p?.id) }
  }

  return {
    /** Annonce d'un match à venir, ou résultat d'un match validé. */
    match(m: Match, hearts?: { white: number; black: number }) {
      const round = roundById.get(m.round_id)!
      const week = weekById.get(round.week_id)!
      const white = player(m.white_id)
      const black = player(m.black_id)
      const xmas = week.kind === 'christmas'
      const stage = m.stage === 'survival' ? `La Survie, tour ${round.number}` : stageLabel(m) ?? 'Noël'
      const where = xmas ? stage : `${weekLabel(week.number)}, ronde ${round.number}`
      const when = xmas
        ? `${stage} · ${dayName(round.play_date)} ${ddmm(round.play_date)}`
        : `${weekLabel(week.number)} · Ronde ${round.number} · ${dayName(round.play_date)} ${ddmm(round.play_date)}`
      const validated = m.status === 'validated' && m.result
      const text = validated
        ? m.result === 'draw'
          ? `🤝 Match nul entre ${white.name} et ${black.name} (${where}).`
          : `🏆 Victoire de ${m.result === 'white_win' ? white.name : black.name} contre ${m.result === 'white_win' ? black.name : white.name} (${where}) !`
        : `♟️ ${white.name} (Blancs) vs ${black.name} (Noirs) — ${where}. La partie commence sur Chess.com, venez suivre !`
      share({
        title: validated ? 'Partager le résultat' : 'Annoncer le match',
        text,
        filename: `chessir-${validated ? 'resultat' : 'match'}.png`,
        build: () =>
          renderMatchCard({
            kicker: validated ? 'Résultat' : 'Match du jour',
            white,
            black,
            when,
            result: validated ? m.result : null,
            hearts: m.stage === 'survival' && !validated ? hearts : undefined,
            exploit: (() => {
              if (m.stage !== 'survival' || validated) return null
              if (exploitFor(m.white_rating_at_draw, m.black_rating_at_draw)) return `⚡ Exploit possible pour ${white.name}`
              if (exploitFor(m.black_rating_at_draw, m.white_rating_at_draw)) return `⚡ Exploit possible pour ${black.name}`
              return null
            })(),
            url: appUrl(),
          }),
      })
    },

    /** Match en direct (Arène) : tout participant peut le partager au groupe. */
    live(m: Match) {
      const round = roundById.get(m.round_id)!
      const week = weekById.get(round.week_id)!
      const white = player(m.white_id)
      const black = player(m.black_id)
      const where =
        week.kind === 'christmas'
          ? m.stage === 'survival'
            ? `La Survie, tour ${round.number}`
            : (stageLabel(m) ?? 'Noël')
          : `${weekLabel(week.number)}, ronde ${round.number}`
      const watch = [white, black]
        .filter((p) => p.chesscom)
        .map((p) => `• ${p.name} : https://www.chess.com/member/${p.chesscom}`)
      share({
        title: 'Partager le direct',
        text:
          `🔴 EN DIRECT : ${white.name} (Blancs) affronte ${black.name} (Noirs) — ${where}.` +
          (watch.length ? `\nRegardez la partie sur Chess.com :\n${watch.join('\n')}` : '') +
          `\nToutes les parties en cours sont dans l'Arène 🔥`,
        filename: 'chessir-direct.png',
        build: () =>
          renderMatchCard({
            kicker: 'Arène',
            white,
            black,
            when: where,
            live: true,
            url: appUrl(),
          }),
      })
    },

    /** Classement de la Survie : cœurs restants, trait doré sous le 8e (les futurs Rois). */
    survival(ranking: RankedSurvivor[], round: number, myId?: string) {
      const alive = ranking.filter((r) => r.alive)
      const lines = alive.slice(0, 8).map((r) => `${r.rank}. ${nameOf(r.participant_id)} ${'❤️'.repeat(r.hearts)}`)
      share({
        title: 'Partager la Survie',
        text:
          `❤️ La Survie · après le tour ${round}/${SURVIVAL_ROUNDS} — ${alive.length} encore debout\n` +
          `${lines.join('\n')}` +
          (alive.length > 8 ? `\n… et ${alive.length - 8} autres en course` : '') +
          `\nLes 8 derniers debout deviennent les Rois 👑`,
        filename: 'chessir-survie.png',
        build: () =>
          renderStandingsCard({
            kicker: `La Survie · tour ${round}/${SURVIVAL_ROUNDS}`,
            title: `${alive.length} encore debout`,
            rows: ranking.map((r) => {
              const p = player(r.participant_id)
              return {
                rank: r.rank,
                name: p.name,
                color: p.color,
                photo: p.photo,
                points: r.alive ? heartsText(r.hearts) : `💔 T${r.eliminated_round}`,
                record: `${r.wins}V`,
                highlight: r.participant_id === myId,
                dim: !r.alive,
              }
            }),
            cutAfter: 8,
            note: '',
            url: appUrl(),
          }),
      })
    },

    /** Classement général ou de la semaine (10 premiers). */
    standings(rows: StandingRow[], opts: { week?: Week; myId?: string }) {
      const title = opts.week ? `Classement · ${weekLabel(opts.week.number)}` : 'Classement général'
      const top = rows.slice(0, 3).map((r) => `${['🥇', '🥈', '🥉'][r.rank - 1] ?? `${r.rank}.`} ${r.display_name} — ${r.points} pts`)
      share({
        title: 'Partager le classement',
        text: `📊 ${title}${tournament ? ` — ${tournament.name}` : ''}\n${top.join('\n')}`,
        filename: 'chessir-classement.png',
        build: () =>
          renderStandingsCard({
            kicker: opts.week ? weekRange(opts.week.start_date, opts.week.kind) : 'Classement',
            title,
            rows: rows.map((r) => ({
              rank: r.rank,
              name: r.display_name,
              color: r.avatar_color,
              photo: avatarOf(r.profile_id),
              points: r.points,
              record: `${r.wins}V ${r.draws}N ${r.losses}D`,
              highlight: r.participant_id === opts.myId,
            })),
            url: appUrl(),
          }),
      })
    },

    /** Distinction ou badge obtenu par un joueur. */
    award(a: Achievement, participantId: string, weekId?: string | null) {
      const week = weekId ? weekById.get(weekId) : undefined
      const p = player(participantId)
      share({
        title: 'Partager la récompense',
        text:
          a.kind === 'distinction'
            ? `🏅 ${p.name} est « ${a.name} »${week ? ` de la ${weekLabel(week.number).toLowerCase()}` : ''} ! ${a.description}`
            : `🎖️ ${p.name} débloque le badge « ${a.name} » : ${a.description}`,
        filename: 'chessir-recompense.png',
        build: () =>
          renderAwardCard({
            kicker: week ? weekLabel(week.number) : a.kind === 'badge' ? 'Badge débloqué' : 'Distinction',
            award: a.name,
            description: a.description,
            icon: a.icon,
            player: p,
            url: appUrl(),
          }),
      })
    },

    /** Tirage complet d'une semaine (3 rondes). */
    draw(week: Week) {
      let weekRounds = rounds.filter((r) => r.week_id === week.id).sort((a, b) => a.number - b.number)
      if (week.kind === 'christmas') {
        // Noël : on partage le dernier tour publié (Survie ou tableaux), pas toute la semaine.
        const last = weekRounds.at(-1)
        if (!last) return
        const ms = matches.filter((m) => m.round_id === last.id)
        const label = ms.some((m) => m.stage === 'survival') ? `La Survie · tour ${last.number}` : `Noël · ${dayName(last.play_date)} ${ddmm(last.play_date)}`
        const bye = byes.find((x) => x.round_id === last.id)
        share({
          title: 'Partager le tirage',
          text: `🎲 ${label} : les adversaires sont connus ! ${ms.some((m) => exploitFor(m.white_rating_at_draw, m.black_rating_at_draw) || exploitFor(m.black_rating_at_draw, m.white_rating_at_draw)) ? '⚡ Des exploits sont possibles, à vous de jouer. ' : ''}Bonne partie à tous ❤️`,
          filename: `chessir-tirage-tour-${last.number}.png`,
          build: () =>
            renderDrawCard({
              kicker: `${dayName(last.play_date)} ${ddmm(last.play_date)}`,
              title: label,
              rounds: [
                {
                  label: ms.some((m) => m.stage === 'survival') ? `Tour ${last.number} · ⚡ = exploit possible` : (stageLabel(ms[0]) ?? 'Matchs'),
                  pairs: ms.map((m) => {
                    const z = (me: number | null, them: number | null) => (exploitFor(me, them) ? ' ⚡' : '')
                    return [nameOf(m.white_id) + z(m.white_rating_at_draw, m.black_rating_at_draw), nameOf(m.black_id) + z(m.black_rating_at_draw, m.white_rating_at_draw)] as [string, string]
                  }),
                  bye: bye ? nameOf(bye.participant_id) : null,
                },
              ],
              url: appUrl(),
            }),
        })
        return
      }
      share({
        title: 'Partager le tirage',
        text: `🎲 Tirage de la ${weekLabel(week.number).toLowerCase()} (${weekRange(week.start_date, week.kind)}) : vos 3 adversaires sont connus. Bonne semaine à tous !`,
        filename: `chessir-tirage-semaine-${week.number}.png`,
        build: () =>
          renderDrawCard({
            kicker: weekRange(week.start_date, week.kind),
            title: `Tirage · ${weekLabel(week.number)}`,
            rounds: weekRounds.map((r) => ({
              label: `${dayName(r.play_date)} · Ronde ${r.number}`,
              pairs: matches.filter((m) => m.round_id === r.id).map((m) => [nameOf(m.white_id), nameOf(m.black_id)] as [string, string]),
              bye: (() => {
                const b = byes.find((x) => x.round_id === r.id)
                return b ? nameOf(b.participant_id) : null
              })(),
            })),
            url: appUrl(),
          }),
      })
    },
  }
}
