/**
 * Chess IR — appariement de type suisse adapté à une programmation hebdomadaire fixe.
 *
 * Les trois rondes de la semaine sont générées en une fois, le dimanche, à partir
 * du classement disponible au moment du tirage. Module pur (aucune dépendance
 * Supabase) : il est testé unitairement et utilisé par l'espace admin pour
 * prévisualiser le tirage avant publication. La publication elle-même est
 * revalidée côté serveur par la fonction SQL `publish_week`.
 */

export interface PairingPlayer {
  id: string
  /** Points au classement général au moment du tirage. */
  points: number
  /** Rang au classement général (1 = leader). Sert de départage d'ordre. */
  rank: number
  /** Note Chess IR : si tous les joueurs en ont une, l'écart de note remplace l'écart de rang. */
  rating?: number | null
}

export interface PastGame {
  white: string
  black: string
}

export interface PairingHistory {
  /** Toutes les confrontations déjà publiées (toutes semaines confondues). */
  games: PastGame[]
  /** Participants ayant déjà été exemptés (une entrée par exemption). */
  byes: string[]
}

export interface Pairing {
  white: string
  black: string
}

export interface RoundDraw {
  round: number
  pairings: Pairing[]
  bye: string | null
}

export interface WeekDraw {
  rounds: RoundDraw[]
  /** Paires qui se rencontrent à nouveau malgré tout (inévitable si peu de joueurs). */
  repeats: Array<{ a: string; b: string; round: number }>
}

export interface DrawOptions {
  rounds?: number
  /** true pour la première semaine : ordre aléatoire, pas de regroupement par score. */
  random?: boolean
  /** Graine pour un tirage reproductible (tests, prévisualisation). */
  seed?: number
  /**
   * Appariement optimal de chaque ronde : minimise la somme des écarts (au carré)
   * sur toute la ronde, au lieu de servir les joueurs un par un depuis le haut.
   * Évite qu'il ne reste en fin de ronde deux joueurs très éloignés.
   */
  optimal?: boolean
  /**
   * Règle dure (tirages notés) : un joueur n'affronte pas plus de `maxHardGamesPerWeek`
   * adversaires notés plus de `hardGapThreshold` points au-dessus de lui dans la semaine.
   */
  hardGapThreshold?: number
  maxHardGamesPerWeek?: number
}

export const HARD_GAP_THRESHOLD = 250
export const MAX_HARD_GAMES_PER_WEEK = 1

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

export interface ColorState {
  /** blancs - noirs */
  balance: number
  /** dernières couleurs jouées, la plus récente à la fin ('w' | 'b') */
  recent: string
}

/* ------------------------------------------------------------------ */
/* Appariement d'une ronde                                             */
/* ------------------------------------------------------------------ */

interface RoundContext {
  order: string[] // joueurs triés (meilleur classement d'abord)
  ratingOf?: Map<string, number> // note Chess IR, si tous les joueurs en ont une
  scoreOf: Map<string, number>
  indexOf: Map<string, number>
  historyCount: Map<string, number> // rencontres avant cette semaine
  weekPairs: Set<string> // paires déjà formées cette semaine
  colors?: Map<string, ColorState> // équilibre des couleurs (Blancs − Noirs) avant la ronde
}

/** Coût d'une paire : écart de score, écart de classement, répétitions. */
function pairCost(ctx: RoundContext, a: string, b: string, allowHistoryRepeat: boolean): number {
  const key = pairKey(a, b)
  if (ctx.weekPairs.has(key)) return Infinity
  const hist = ctx.historyCount.get(key) ?? 0
  if (hist > 0 && !allowHistoryRepeat) return Infinity
  const scoreGap = Math.abs((ctx.scoreOf.get(a) ?? 0) - (ctx.scoreOf.get(b) ?? 0))
  const rankGap = ctx.ratingOf
    ? Math.abs(ctx.ratingOf.get(a)! - ctx.ratingOf.get(b)!) / 50 // 1 « rang » = 50 points de note
    : Math.abs((ctx.indexOf.get(a) ?? 0) - (ctx.indexOf.get(b) ?? 0))
  // Conflit de couleurs : deux joueurs qui « doivent » tous deux avoir les Blancs (ou les Noirs).
  // Sans ce coût, le moins bien classé d'une paire à égalité enchaînait les Noirs.
  const ba = ctx.colors?.get(a)?.balance ?? 0
  const bb = ctx.colors?.get(b)?.balance ?? 0
  const colorClash = ba !== 0 && Math.sign(ba) === Math.sign(bb) ? Math.min(Math.abs(ba), Math.abs(bb)) * COLOR_WEIGHT : 0
  return scoreGap * 10 + rankGap + colorClash + hist * 1000
}

/** Poids du conflit de couleurs (en « rangs » de 50 points) : 0,5 équilibre les couleurs sans élargir les écarts. */
const COLOR_WEIGHT = 0.5
const MAX_NODES = 200_000

/**
 * Recherche en profondeur avec retour arrière : le premier joueur non apparié
 * (dans l'ordre du classement) est associé au candidat de coût minimal,
 * puis on récursive. On garde la première solution complète trouvée, ce qui
 * reproduit le comportement « joueur du haut contre plus proche disponible »
 * du système suisse tout en garantissant l'absence de rencontre répétée.
 */
function matchRound(ctx: RoundContext, players: string[], allowHistoryRepeat: boolean): Array<[string, string]> | null {
  let nodes = 0
  const result: Array<[string, string]> = []
  const used = new Set<string>()

  const solve = (): boolean => {
    if (++nodes > MAX_NODES) return false
    const first = players.find((p) => !used.has(p))
    if (first === undefined) return true
    used.add(first)
    const candidates = players
      .filter((p) => !used.has(p))
      .map((p) => ({ p, c: pairCost(ctx, first, p, allowHistoryRepeat) }))
      .filter((x) => Number.isFinite(x.c))
      .sort((x, y) => x.c - y.c)
    for (const { p } of candidates) {
      used.add(p)
      result.push([first, p])
      if (solve()) return true
      result.pop()
      used.delete(p)
    }
    used.delete(first)
    return false
  }

  return solve() ? result : null
}

/**
 * Appariement optimal (programmation dynamique sur les sous-ensembles) : minimise
 * la somme des coûts au carré, ce qui pénalise fortement les gros écarts.
 * Exact jusqu'à 22 joueurs (au-delà, repli sur la recherche gloutonne).
 */
function matchRoundOptimal(ctx: RoundContext, players: string[], allowHistoryRepeat: boolean): Array<[string, string]> | null {
  const n = players.length
  if (n > 22) return matchRound(ctx, players, allowHistoryRepeat)
  const full = (1 << n) - 1
  const cost: number[][] = players.map((a) => players.map((b) => (a === b ? Infinity : pairCost(ctx, a, b, allowHistoryRepeat) ** 2)))
  const best = new Float64Array(1 << n).fill(NaN)
  const choice = new Int8Array(1 << n).fill(-1)
  const solve = (mask: number): number => {
    if (mask === full) return 0
    if (!Number.isNaN(best[mask])) return best[mask]
    let i = 0
    while (mask & (1 << i)) i++
    let res = Infinity
    let pick = -1
    for (let j = i + 1; j < n; j++) {
      if (mask & (1 << j) || !Number.isFinite(cost[i][j])) continue
      const c = cost[i][j] + solve(mask | (1 << i) | (1 << j))
      if (c < res) {
        res = c
        pick = j
      }
    }
    best[mask] = res
    choice[mask] = pick
    return res
  }
  if (!Number.isFinite(solve(0))) return null
  const out: Array<[string, string]> = []
  let mask = 0
  while (mask !== full) {
    let i = 0
    while (mask & (1 << i)) i++
    const j = choice[mask]
    out.push([players[i], players[j]])
    mask |= (1 << i) | (1 << j)
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Couleurs                                                            */
/* ------------------------------------------------------------------ */

export function assignColors(a: string, b: string, colors: Map<string, ColorState>, coin: () => number): Pairing {
  const ca = colors.get(a)!
  const cb = colors.get(b)!
  // 1. Celui qui a joué le moins souvent avec les Blancs prend les Blancs.
  if (ca.balance !== cb.balance) {
    return ca.balance < cb.balance ? { white: a, black: b } : { white: b, black: a }
  }
  // 2. Alternance : celui qui avait les Noirs à sa dernière partie prend les Blancs.
  const la = ca.recent.at(-1)
  const lb = cb.recent.at(-1)
  if (la !== lb) {
    if (la === 'b') return { white: a, black: b }
    if (lb === 'b') return { white: b, black: a }
    if (la === 'w') return { white: b, black: a }
    if (lb === 'w') return { white: a, black: b }
  }
  // 3. À égalité parfaite : tirage au sort (avant : toujours le mieux classé, au détriment des derniers).
  return coin() < 0.5 ? { white: a, black: b } : { white: b, black: a }
}

/** Pile ou face figé pour une paire et une ronde (impartial, reproductible). */
function pairCoin(a: string, b: string, round: number, salt: number): () => number {
  const [x, y] = a < b ? [a, b] : [b, a]
  let h = 2166136261 ^ salt
  for (const ch of `${x}|${y}|${round}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const v = ((h >>> 0) % 1000) / 1000
  return () => (a < b ? v : 1 - v)
}

/** Couleurs de toute la semaine pour des paires données (même règle que le tirage final). */
function colorWeek(
  week: Array<Array<[string, string]>>,
  start: () => Map<string, ColorState>,
  salt: number,
): Array<Pairing[]> {
  const colors = start()
  return week.map((pairs, r) =>
    pairs.map(([a, b]) => {
      const p = assignColors(a, b, colors, pairCoin(a, b, r, salt))
      recordColors(p, colors)
      return p
    }),
  )
}

export function recordColors(p: Pairing, colors: Map<string, ColorState>) {
  const w = colors.get(p.white)!
  const b = colors.get(p.black)!
  w.balance += 1
  w.recent += 'w'
  b.balance -= 1
  b.recent += 'b'
}

/* ------------------------------------------------------------------ */
/* Tirage hebdomadaire                                                  */
/* ------------------------------------------------------------------ */

/**
 * Génère les trois rondes d'une semaine.
 *
 * Règles appliquées, par ordre de priorité :
 *  1. Deux joueurs ne se rencontrent jamais deux fois dans la même semaine
 *     (sauf s'il y a moins de 4 joueurs, où c'est mathématiquement inévitable).
 *  2. On évite les rencontres déjà jouées les semaines précédentes ; si c'est
 *     impossible, on autorise la répétition la moins fréquente.
 *  3. On rapproche les joueurs de score/classement voisin (sauf semaine 1 : aléatoire).
 *  4. Exempt (nombre impair) : joueur le moins souvent exempté, en partant du bas
 *     du classement ; jamais deux fois exempté dans la même semaine si possible.
 *  5. Couleurs équilibrées : écart blancs/noirs minimal, alternance.
 */
export function generateWeekDraw(
  players: PairingPlayer[],
  history: PairingHistory,
  options: DrawOptions = {},
): WeekDraw {
  const roundsCount = options.rounds ?? 3
  const rng = createRng(options.seed ?? Date.now())
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new Error('Participant en double dans le tirage')
  }
  if (players.length < 2) throw new Error('Il faut au moins 2 participants pour un tirage')

  // Ordre de référence : aléatoire en semaine 1, sinon classement
  // (les égalités parfaites sont mélangées pour ne pas favoriser l'ordre alphabétique).
  const shuffled = shuffle(players, rng)
  const ordered = options.random
    ? shuffled
    : [...shuffled].sort((a, b) => b.points - a.points || a.rank - b.rank)
  const order = ordered.map((p) => p.id)

  const scoreOf = new Map(players.map((p) => [p.id, p.points]))
  const indexOf = new Map(order.map((id, i) => [id, i]))
  const historyCount = new Map<string, number>()
  const colors = new Map<string, ColorState>(order.map((id) => [id, { balance: 0, recent: '' }]))
  for (const g of history.games) {
    const k = pairKey(g.white, g.black)
    historyCount.set(k, (historyCount.get(k) ?? 0) + 1)
    const w = colors.get(g.white)
    const b = colors.get(g.black)
    if (w) {
      w.balance += 1
      w.recent += 'w'
    }
    if (b) {
      b.balance -= 1
      b.recent += 'b'
    }
  }
  const byeCount = new Map<string, number>(order.map((id) => [id, 0]))
  for (const id of history.byes) if (byeCount.has(id)) byeCount.set(id, byeCount.get(id)! + 1)

  const withRatings = players.every((p) => typeof p.rating === 'number')
  const ratingOf = withRatings ? new Map(players.map((p) => [p.id, p.rating as number])) : undefined
  // Couleurs provisoires pendant l'appariement (coût de conflit) ; recalculées à la fin.
  const cloneColors = () => new Map([...colors].map(([id, c]) => [id, { ...c }]))
  const tmpColors = cloneColors()
  const ctx: RoundContext = { order, ratingOf, scoreOf, indexOf, historyCount, weekPairs: new Set(), colors: tmpColors }
  const match = options.optimal ? matchRoundOptimal : matchRound
  const raw: Array<{ round: number; pairs: Array<[string, string]>; bye: string | null }> = []
  const byesThisWeek = new Set<string>()

  for (let r = 1; r <= roundsCount; r++) {
    // --- Exempt ---
    let bye: string | null = null
    if (order.length % 2 === 1) {
      const candidates = [...order].reverse() // du bas du classement vers le haut
      candidates.sort((a, b) => {
        const wa = byesThisWeek.has(a) ? 1 : 0
        const wb = byesThisWeek.has(b) ? 1 : 0
        return wa - wb || byeCount.get(a)! - byeCount.get(b)!
      })
      bye = candidates[0]
      byesThisWeek.add(bye)
      byeCount.set(bye, byeCount.get(bye)! + 1)
    }
    const active = order.filter((id) => id !== bye)

    // --- Appariement : d'abord sans aucune répétition, puis en tolérant l'historique ---
    let pairs = match(ctx, active, false) ?? match(ctx, active, true)
    if (!pairs) {
      // Moins de 4 joueurs : on ne peut pas éviter une répétition dans la semaine.
      const relaxed: RoundContext = { ...ctx, weekPairs: new Set() }
      pairs = match(relaxed, active, true)
    }
    if (!pairs) throw new Error(`Impossible d'apparier la ronde ${r}`)

    for (const [a, b] of pairs) {
      recordColors(assignColors(a, b, tmpColors, rng), tmpColors)
      ctx.weekPairs.add(pairKey(a, b))
    }
    raw.push({ round: r, pairs, bye })
  }

  // --- Optimisation de la semaine entière (tirages notés) ---
  const salt = Math.floor(rng() * 1e9)
  if (options.optimal && ratingOf && order.length >= 4) {
    optimizeWeek(raw, ctx, rng, {
      threshold: options.hardGapThreshold ?? HARD_GAP_THRESHOLD,
      max: options.maxHardGamesPerWeek ?? MAX_HARD_GAMES_PER_WEEK,
      startColors: cloneColors,
      salt,
    })
  }

  // --- Couleurs (recalculées sur les paires définitives) et répétitions ---
  const colored = colorWeek(raw.map((r) => r.pairs), cloneColors, salt)
  const seen = new Set<string>()
  const repeats: WeekDraw['repeats'] = []
  const rounds: RoundDraw[] = raw.map(({ round, pairs, bye }, k) => {
    for (const [a, b] of pairs) {
      const key = pairKey(a, b)
      if ((historyCount.get(key) ?? 0) > 0 || seen.has(key)) repeats.push({ a, b, round })
      seen.add(key)
    }
    return { round, pairings: colored[k], bye }
  })
  return { rounds, repeats }
}

/* ------------------------------------------------------------------ */
/* Optimisation de la semaine (recherche locale sur les 3 rondes)       */
/* ------------------------------------------------------------------ */

/** Nombre de « gros » adversaires (notés plus de `threshold` au-dessus) par joueur sur la semaine. */
export function hardGames(rounds: Array<{ pairs: Array<[string, string]> }>, ratingOf: Map<string, number>, threshold: number) {
  const count = new Map<string, number>()
  for (const r of rounds)
    for (const [a, b] of r.pairs) {
      const ra = ratingOf.get(a)!
      const rb = ratingOf.get(b)!
      if (rb - ra > threshold) count.set(a, (count.get(a) ?? 0) + 1)
      if (ra - rb > threshold) count.set(b, (count.get(b) ?? 0) + 1)
    }
  return count
}

/**
 * Améliore les paires de toute la semaine par échanges dans une même ronde :
 * (a-b, c-d) → (a-c, b-d) ou (a-d, b-c). Priorité : moins de violations de la règle dure,
 * puis plus petite somme des coûts au carré. Plusieurs départs perturbés, on garde le meilleur.
 * Contraintes conservées : pas deux fois la même paire dans la semaine.
 */
function optimizeWeek(
  raw: Array<{ round: number; pairs: Array<[string, string]>; bye: string | null }>,
  ctx: RoundContext,
  rng: () => number,
  rule: { threshold: number; max: number; startColors: () => Map<string, ColorState>; salt: number },
) {
  const ratingOf = ctx.ratingOf!
  const base = (a: string, b: string) => {
    const hist = ctx.historyCount.get(pairKey(a, b)) ?? 0
    const scoreGap = Math.abs((ctx.scoreOf.get(a) ?? 0) - (ctx.scoreOf.get(b) ?? 0))
    const gap = Math.abs(ratingOf.get(a)! - ratingOf.get(b)!) / 50
    return (scoreGap * 10 + gap + hist * 1000) ** 2
  }
  type Week = Array<Array<[string, string]>>
  const score = (w: Week): [number, number, number] => {
    let violations = 0
    for (const n of hardGames(w.map((pairs) => ({ pairs })), ratingOf, rule.threshold).values()) violations += Math.max(0, n - rule.max)
    // Couleurs : écart Blancs/Noirs de la semaine au-delà de 1 (ex. 3 Noirs sur 3).
    const bal = new Map<string, number>()
    for (const round of colorWeek(w, rule.startColors, rule.salt))
      for (const p of round) {
        bal.set(p.white, (bal.get(p.white) ?? 0) + 1)
        bal.set(p.black, (bal.get(p.black) ?? 0) - 1)
      }
    let colorBad = 0
    for (const v of bal.values()) colorBad += Math.max(0, Math.abs(v) - 1)
    let cost = 0
    for (const pairs of w) for (const [a, b] of pairs) cost += base(a, b)
    return [violations, colorBad, cost]
  }
  const better = (x: [number, number, number], y: [number, number, number]) =>
    x[0] < y[0] || (x[0] === y[0] && (x[1] < y[1] || (x[1] === y[1] && x[2] < y[2] - 1e-9)))
  const used = (w: Week, skipRound: number) => {
    const s = new Set<string>()
    w.forEach((pairs, r) => r !== skipRound && pairs.forEach(([a, b]) => s.add(pairKey(a, b))))
    return s
  }
  /** Échanges possibles dans la ronde r entre les paires i et j. */
  const swaps = (w: Week, r: number, i: number, j: number, elsewhere = used(w, r)): Array<Array<[string, string]>> => {
    const [a, b] = w[r][i]
    const [c, d] = w[r][j]
    return [
      [[a, c], [b, d]],
      [[a, d], [b, c]],
    ].filter((opt) => opt.every(([x, y]) => !elsewhere.has(pairKey(x, y)))) as Array<Array<[string, string]>>
  }
  const apply = (w: Week, r: number, i: number, j: number, opt: Array<[string, string]>): Week =>
    w.map((pairs, k) => (k !== r ? pairs : pairs.map((p, idx) => (idx === i ? opt[0] : idx === j ? opt[1] : p))))

  const descend = (start: Week): Week => {
    let w = start
    let cur = score(w)
    for (let improved = true; improved; ) {
      improved = false
      for (let r = 0; r < w.length; r++) {
        let elsewhere = used(w, r)
        for (let i = 0; i < w[r].length; i++)
          for (let j = i + 1; j < w[r].length; j++)
            for (const opt of swaps(w, r, i, j, elsewhere)) {
              const cand = apply(w, r, i, j, opt)
              const s = score(cand)
              if (better(s, cur)) {
                w = cand
                cur = s
                improved = true
                elsewhere = used(w, r)
                break
              }
            }
      }
    }
    return w
  }

  let best = descend(raw.map((r) => r.pairs))
  let bestScore = score(best)
  for (let start = 0; start < 12; start++) {
    // Départ perturbé : quelques échanges aléatoires valides, puis descente.
    let w: Week = best
    for (let k = 0; k < 6; k++) {
      const r = Math.floor(rng() * w.length)
      if (w[r].length < 2) continue
      const i = Math.floor(rng() * w[r].length)
      let j = Math.floor(rng() * (w[r].length - 1))
      if (j >= i) j++
      const opts = swaps(w, r, Math.min(i, j), Math.max(i, j))
      if (opts.length) w = apply(w, r, Math.min(i, j), Math.max(i, j), opts[Math.floor(rng() * opts.length)])
    }
    const cand = descend(w)
    const s = score(cand)
    if (better(s, bestScore)) {
      best = cand
      bestScore = s
    }
  }
  best.forEach((pairs, k) => (raw[k].pairs = pairs))
}
