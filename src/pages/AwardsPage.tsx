import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Rocket, Share2 } from 'lucide-react'
import { useShareActions } from '../hooks/useShareActions'
import { useChampionship } from '../state/championship'
import { AchievementBadge, achievementIcon, usePlayerAchievements } from '../components/achievements'
import { Avatar, PageHeader, PageLoader, cx } from '../components/ui'
import type { Achievement } from '../lib/types'
import { weekLabel } from '../lib/format'

export default function AwardsPage() {
  const { loading, me, tournament, achievements, weekById, weeks, nameOf, profileOf, avatarOf } = useChampionship()
  const all = usePlayerAchievements({ tournamentId: tournament?.id })
  const shareActions = useShareActions()

  if (loading || all === null) return <PageLoader />

  const byId = new Map(achievements.map((a) => [a.id, a]))
  const mine = all.filter((a) => a.participant_id === me?.id)
  const myCounts = new Map<string, number>()
  for (const a of mine) myCounts.set(a.achievement_id, (myCounts.get(a.achievement_id) ?? 0) + 1)
  const latestDistinction = mine
    .filter((a) => byId.get(a.achievement_id)?.kind === 'distinction')
    .sort((x, y) => (weekById.get(y.week_id ?? '')?.number ?? 0) - (weekById.get(x.week_id ?? '')?.number ?? 0))[0]
  const hero = latestDistinction ? byId.get(latestDistinction.achievement_id) : null
  const HeroIcon = hero ? achievementIcon(hero.icon) : null

  // Distinctions par semaine (les plus récentes d'abord).
  const distinctionsByWeek = weeks
    .map((w) => ({
      week: w,
      items: all.filter((a) => a.week_id === w.id && byId.get(a.achievement_id)?.kind === 'distinction'),
    }))
    .filter((x) => x.items.length > 0)

  return (
    <>
      <PageHeader title="Récompenses" back />
      <div className="space-y-6">
        {me && hero && HeroIcon && (
          <div className="relative flex flex-col items-center overflow-hidden px-4 pt-4 pb-2 text-center animate-rise">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_55%_at_50%_40%,rgba(245,184,61,0.28),transparent_70%)]"
            />
            <div className="relative grid size-32 place-items-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 size-full drop-shadow-[0_0_24px_rgba(245,184,61,0.45)]">
                <defs>
                  <linearGradient id="hero-gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe6a8" />
                    <stop offset="1" stopColor="#c47d14" />
                  </linearGradient>
                </defs>
                <path d="M50 4 L88 18 V50 C88 72 70 88 50 96 C30 88 12 72 12 50 V18 Z" fill="#17122e" stroke="url(#hero-gold)" strokeWidth="5" />
              </svg>
              <HeroIcon size={52} className="relative text-gold-300" />
            </div>
            <h2 className="relative mt-3 font-display text-[26px] font-bold">{hero.name}</h2>
            <p className="relative text-[14px] text-[#8fa8ff]">
              {latestDistinction?.week_id && weekById.get(latestDistinction.week_id)
                ? `${hero.description} · ${weekLabel(weekById.get(latestDistinction.week_id)!.number)}`
                : hero.description}
            </p>
            <button
              className="btn-gold relative mt-4 px-5 py-2.5 text-[15px]"
              onClick={() => shareActions.award(hero, latestDistinction!.participant_id, latestDistinction!.week_id)}
            >
              <Share2 size={17} /> Partager
            </button>
          </div>
        )}

        {me && (
          <>
            <BadgeBlock
              festive
              title="DECEMBER CROWN 2026"
              subtitle="Édition spéciale de décembre"
              groups={[
                { label: 'Titres', list: achievements.filter((a) => a.edition && a.kind === 'distinction' && (a.active !== false || myCounts.has(a.id))) },
                { label: 'Badges de décembre', list: achievements.filter((a) => a.edition && a.kind === 'badge' && (a.active !== false || myCounts.has(a.id))) },
              ]}
              counts={myCounts}
            />
            <BadgeBlock
              title="Distinctions de la semaine"
              subtitle="Décernées à chaque clôture de semaine"
              groups={[{ list: achievements.filter((a) => !a.edition && a.kind === 'distinction' && (a.active !== false || myCounts.has(a.id))) }]}
              counts={myCounts}
            />
            <BadgeBlock
              title="Badges permanents"
              subtitle="Valables dans tous les championnats"
              groups={[{ list: achievements.filter((a) => !a.edition && a.kind === 'badge' && (a.active !== false || myCounts.has(a.id))) }]}
              counts={myCounts}
            />
            <p className="-mt-2 flex items-center justify-center gap-2 text-[13px] text-muted">
              <Rocket size={16} className="text-gold-400" />
              {mine.length === 0 ? 'Touchez un badge pour savoir comment l’obtenir.' : 'Continue sur cette lancée !'}
            </p>
          </>
        )}

        <section>
          <h3 className="section-title mb-3">Palmarès des semaines</h3>
          {distinctionsByWeek.length === 0 ? (
            <p className="card px-4 py-4 text-center text-[14px] text-muted">
              Les distinctions sont attribuées à la clôture de chaque semaine.
            </p>
          ) : (
            <div className="space-y-3">
              {distinctionsByWeek.map(({ week, items }) => (
                <div key={week.id} className="card px-4 py-3">
                  <p className="mb-2 text-[12px] font-semibold tracking-wide text-faint uppercase">{weekLabel(week.number)}</p>
                  <ul className="space-y-2.5">
                    {items.map((pa) => {
                      const a = byId.get(pa.achievement_id)!
                      const Icon = achievementIcon(a.icon)
                      const p = profileOf(pa.participant_id)
                      return (
                        <li key={pa.id} className="flex items-center">
                          <Link to={`/joueurs/${pa.participant_id}`} className="flex min-w-0 flex-1 items-center gap-3">
                            <Icon size={20} className="shrink-0 text-gold-400" />
                            <span className="flex-1 text-[14px] text-muted">{a.name}</span>
                            <Avatar name={p?.display_name ?? '?'} color={p?.avatar_color} size={24} src={avatarOf(p?.id)} />
                            <span className="max-w-[40%] truncate font-medium">{nameOf(pa.participant_id)}</span>
                          </Link>
                          <button
                            onClick={() => shareActions.award(a, pa.participant_id, pa.week_id)}
                            className="ml-1 grid size-8 shrink-0 place-items-center rounded-lg text-faint hover:bg-white/5 hover:text-gold-300"
                            aria-label={`Partager : ${a.name}`}
                          >
                            <Share2 size={15} />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </>
  )
}

/** Un bloc de récompenses : groupes de badges, compteur, description du badge touché. */
function BadgeBlock({
  title,
  subtitle,
  groups,
  counts,
  festive = false,
}: {
  title: string
  subtitle: string
  groups: Array<{ label?: string; list: Achievement[] }>
  counts: Map<string, number>
  festive?: boolean
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const all = groups.flatMap((g) => g.list)
  if (all.length === 0) return null
  const got = all.filter((a) => counts.has(a.id)).length
  const sel = all.find((a) => a.id === picked)
  return (
    <section className={cx('card relative overflow-hidden px-3 py-4', festive && 'border-xmas-red/30')}>
      {festive && <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-br from-xmas-red/[0.10] via-transparent to-xmas-green/[0.10]" />}
      <div className="relative mb-3 flex items-end justify-between px-1">
        <div>
          <h3 className={cx('font-display text-[18px] font-bold tracking-wide', festive ? 'text-gold-gradient' : 'text-gold-300')}>
            {festive && '🎄 '}
            {title}
          </h3>
          <p className="text-[12px] text-faint">{subtitle}</p>
        </div>
        <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[12px] font-semibold text-muted">
          {got}/{all.length}
        </span>
      </div>
      <div className="relative space-y-4">
        {groups.map((g, i) =>
          g.list.length === 0 ? null : (
            <div key={i}>
              {g.label && <p className="mb-2 px-1 text-[11px] font-semibold tracking-wide text-faint uppercase">{g.label}</p>}
              <div className="grid grid-cols-4 gap-x-0.5 gap-y-2">
                {g.list.map((a) => (
                  <AchievementBadge
                    key={a.id}
                    achievement={a}
                    size={52}
                    unlocked={counts.has(a.id)}
                    count={counts.get(a.id)}
                    selected={picked === a.id}
                    onSelect={() => setPicked((p) => (p === a.id ? null : a.id))}
                  />
                ))}
              </div>
              {sel && g.list.includes(sel) && (
                <p className="mt-2 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[13px] leading-snug animate-fade">
                  <strong className="text-ink">{sel.name}</strong>
                  {counts.has(sel.id) ? <span className="text-win"> · obtenu</span> : <span className="text-faint"> · à débloquer</span>}
                  <span className="block text-muted">{sel.description}</span>
                </p>
              )}
            </div>
          ),
        )}
      </div>
    </section>
  )
}
