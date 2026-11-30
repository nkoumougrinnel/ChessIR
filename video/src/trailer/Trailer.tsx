/**
 * DECEMBER CROWN — bande-annonce (9:16, 30 i/s, 48 s).
 * Peu de mots, beaucoup de mouvement, charte Chess IR. Les pseudos n'apparaissent qu'une fois (les joueurs) ;
 * le 20e joueur reste un mystère (« ? »). Aucune prédiction de groupe ni de vainqueur.
 */
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { AppBackground, Avatar, C, card, DISPLAY, Flash, Garland, Glow, goldText, Icon, Shock, Shot, Snow, TEXT, useIn, Word } from './ui'

export const TFPS = 30
const S = {
  logo: [0, 150],
  players: [150, 360],
  month: [360, 510],
  teams: [510, 720],
  crowns: [720, 930],
  chase: [930, 1140],
  clash: [1140, 1290],
  title: [1290, 1440],
} as const
export const TRAILER_DURATION = 1440

/** Les joueurs inscrits (pseudos), couleur d'avatar de l'app ; le 20e est encore inconnu. */
const PLAYERS: Array<[string, string]> = [
  ['Ayano-ko', 'violet'],
  ['The Special one', 'violet'],
  ['De Ben', 'violet'],
  ['Sheitan', 'emerald'],
  ['Germain', 'violet'],
  ['Jovan', 'violet'],
  ['Abdourahim', 'violet'],
  ['i_amkamiiii', 'violet'],
  ['Evijo30', 'violet'],
  ['Vvicks21', 'violet'],
  ['El professor', 'violet'],
  ['Hmksenpai', 'violet'],
  ['Deus_ex_machinax', 'violet'],
  ['Rostand', 'violet'],
  ['Ange', 'violet'],
  ['_ASSER_', 'violet'],
  ['Claudec24_RC', 'violet'],
  ['Julieops', 'violet'],
  ['Ricko', 'violet'],
  ['?', 'slate'],
]

export function Trailer() {
  return (
    <AbsoluteFill style={{ background: C.night, fontFamily: TEXT }}>
      <Audio src={staticFile('trailer/score.wav')} />
      <AppBackground />
      {Object.entries(S).map(([key, [a, b]]) => {
        const Scene = SCENES[key as keyof typeof S]
        return (
          <Sequence key={key} from={a} durationInFrames={b - a}>
            <Shot len={b - a}>
              <Scene />
            </Shot>
          </Sequence>
        )
      })}
      <Snow />
      <Flash at={60} dur={14} max={0.85} />
      <Flash at={360} dur={8} max={0.5} />
      <Flash at={720} dur={10} max={0.6} />
      <Flash at={1140} dur={9} max={0.6} />
      <Flash at={1212} dur={8} max={0.5} />
      <Flash at={1290} dur={14} max={0.9} />
    </AbsoluteFill>
  )
}

const SCENES: Record<keyof typeof S, () => JSX.Element> = { logo: Logo, players: Players, month: Month, teams: Teams, crowns: Crowns, chase: Chase, clash: Clash, title: Title }

/* 1. Le logo Chess IR, comme à l'ouverture de l'app ------------------------------- */
function Logo() {
  const frame = useCurrentFrame()
  const p = useIn(4, 12, 1.1)
  const shine = interpolate(frame, [62, 100], [-0.6, 1.6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const brand = useIn(70, 14)
  const presents = useIn(100, 14)
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <Glow size={1100} opacity={frame > 60 ? 0.4 : 0.15} y={880} />
      <Shock at={60} y={880} />
      <div style={{ position: 'absolute', top: 640, transform: `scale(${interpolate(p, [0, 1], [0.4, 1])}) rotate(${(1 - p) * -12}deg)`, opacity: p }}>
        <div style={{ position: 'relative', width: 480, height: 480, borderRadius: 110, overflow: 'hidden', boxShadow: '0 30px 120px rgba(245,184,61,0.45)' }}>
          <Img src={staticFile('logo.png')} style={{ width: '100%', height: '100%' }} />
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${shine * 100 - 20}%, rgba(255,255,255,0.55) ${shine * 100}%, transparent ${shine * 100 + 20}%)` }} />
        </div>
      </div>
      <div style={{ position: 'absolute', top: 1190, opacity: brand, transform: `translateY(${(1 - brand) * 40}px)`, fontFamily: DISPLAY, fontWeight: 700, fontSize: 120, color: C.ink, letterSpacing: 2 }}>
        Chess <span style={goldText}>IR</span>
      </div>
      <div style={{ position: 'absolute', top: 1350, opacity: presents, fontFamily: DISPLAY, fontWeight: 500, fontSize: 40, letterSpacing: 16, color: C.muted }}>PRÉSENTE</div>
    </AbsoluteFill>
  )
}

/* 2. Les joueurs : le seul moment où l'on voit les pseudos ------------------------- */
function Players() {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 170, left: 40, right: 40, height: 1220, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: 22 }}>
        {PLAYERS.map(([name, color], i) => (
          <Chip key={name} name={name} color={color} at={6 + i * 5} i={i} frame={frame} />
        ))}
      </div>
      <div style={{ position: 'absolute', top: 1470, width: '100%' }}>
        <Word at={132} size={190}>
          20 joueurs
        </Word>
      </div>
    </AbsoluteFill>
  )
}

function Chip({ name, color, at, i, frame }: { name: string; color: string; at: number; i: number; frame: number }) {
  const p = useIn(at, 11)
  const float = Math.sin(frame / 18 + i) * 6
  const mystery = name === '?'
  const pulse = mystery ? 1 + Math.max(0, Math.sin(frame / 6)) * 0.06 : 1
  return (
    <div
      style={{
        ...card,
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '14px 34px 14px 14px',
        opacity: p,
        transform: `translateY(${(1 - p) * 120 + float}px) scale(${interpolate(p, [0, 1], [0.6, 1]) * pulse})`,
        border: mystery ? `2px dashed ${C.gold400}` : card.border,
      }}
    >
      <Avatar name={name} color={color} size={84} />
      <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 50, color: mystery ? C.gold300 : C.ink, whiteSpace: 'nowrap' }}>{mystery ? '???' : name}</span>
    </div>
  )
}

/* 3. Un mois : le calendrier défile ------------------------------------------------- */
function Month() {
  const frame = useCurrentFrame()
  const days = ['30 NOV', ...Array.from({ length: 31 }, (_, i) => `${i + 1} DÉC`)]
  const k = Math.round(interpolate(frame, [10, 110], [0, days.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) }))
  const [d, m] = days[k].split(' ')
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <Glow size={900} y={820} opacity={0.25} color="124,108,255" />
      <div style={{ position: 'absolute', top: 520, width: 560, ...card, overflow: 'hidden', textAlign: 'center' }}>
        <div style={{ background: `linear-gradient(180deg, ${C.red}, #a82d31)`, padding: '22px 0', fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, letterSpacing: 12, color: '#fff' }}>{m}</div>
        <div style={{ padding: '30px 0 40px', fontFamily: DISPLAY, fontWeight: 800, fontSize: 300, lineHeight: 1, ...goldText }}>{d}</div>
      </div>
      <div style={{ position: 'absolute', top: 1180, width: '100%' }}>
        <Word at={100} size={200}>
          1 mois
        </Word>
      </div>
    </AbsoluteFill>
  )
}

/* 4. Quatre équipes : les blasons tombent sur les temps ----------------------------- */
const TEAM_COLORS = [C.gold400, C.violet, '#4fe0a8', '#ff8fb0']
function Teams() {
  const frame = useCurrentFrame()
  const swords = useIn(80, 9)
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 360, left: 90, right: 90, display: 'grid', gridTemplateColumns: '1fr 1fr', rowGap: 70, justifyItems: 'center' }}>
        {TEAM_COLORS.map((c, i) => (
          <Slam key={i} at={i * 18} color={c} />
        ))}
      </div>
      <div style={{ position: 'absolute', top: 690, width: '100%', display: 'flex', justifyContent: 'center', opacity: swords, transform: `scale(${swords}) rotate(${Math.sin(frame / 8) * 4}deg)` }}>
        <Icon name="swords" size={220} glow={0.9} fill={0} stroke={1.8} />
      </div>
      <div style={{ position: 'absolute', top: 1430, width: '100%' }}>
        <Word at={110} size={180}>
          4 équipes
        </Word>
      </div>
    </AbsoluteFill>
  )
}

function Slam({ at, color }: { at: number; color: string }) {
  const p = useIn(at, 9, 0.7)
  const frame = useCurrentFrame()
  const hit = frame >= at + 6 && frame < at + 14
  return (
    <div style={{ transform: `translateY(${(1 - p) * -700}px) scale(${hit ? 1.08 : 1})`, opacity: Math.min(1, p * 2) }}>
      <Icon name="shield" size={300} color={color} fill={0.18} glow={0.8} stroke={1.4} />
    </div>
  )
}

/* 5. Trois couronnes, version Noël ------------------------------------------------- */
function Crowns() {
  return (
    <AbsoluteFill>
      <Garland y={120} />
      <Glow size={1200} y={860} opacity={0.3} />
      <div style={{ position: 'absolute', top: 560, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 40 }}>
        {[0, 1, 2].map((i) => (
          <RisingCrown key={i} i={i} />
        ))}
      </div>
      <div style={{ position: 'absolute', top: 1180, width: '100%' }}>
        <Word at={90} size={180}>
          3 couronnes
        </Word>
      </div>
    </AbsoluteFill>
  )
}

function RisingCrown({ i }: { i: number }) {
  const frame = useCurrentFrame()
  const p = useIn(8 + i * 16, 10)
  return (
    <div style={{ transform: `translateY(${(1 - p) * 500 + Math.sin(frame / 14 + i) * 10}px)`, opacity: p }}>
      <Icon name="crown" size={i === 1 ? 330 : 240} fill={0.22} glow={0.9} stroke={1.3} />
    </div>
  )
}

/* 6. La course : la couronne passe de tête en tête (anonyme) ------------------------ */
const SEATS = [
  { x: 200, y: 1150 },
  { x: 540, y: 1300 },
  { x: 880, y: 1150 },
  { x: 360, y: 820 },
  { x: 720, y: 820 },
]
const HOPS = [0, 2, 1, 4, 3, 0, 2, 4]
const HOP_AT: number[] = (() => {
  // Les passages s'accélèrent (de 30 à 14 images).
  const out: number[] = []
  let t = 20
  for (let i = 0; i < HOPS.length; i++) {
    out.push(t)
    t += Math.max(14, 30 - i * 3)
  }
  return out
})()

function Chase() {
  const frame = useCurrentFrame()
  let k = 0
  while (k < HOP_AT.length - 1 && frame >= HOP_AT[k + 1]) k++
  const from = SEATS[HOPS[Math.max(0, k - 1)]]
  const to = SEATS[HOPS[k]]
  const local = interpolate(frame, [HOP_AT[k], HOP_AT[k] + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const x = interpolate(local, [0, 1], [from.x, to.x])
  const y = interpolate(local, [0, 1], [from.y, to.y]) - Math.sin(local * Math.PI) * 220 - 150
  return (
    <AbsoluteFill>
      {SEATS.map((s, i) => (
        <Seat key={i} i={i} x={s.x} y={s.y} holder={HOPS[k] === i && local > 0.9} />
      ))}
      <div style={{ position: 'absolute', left: x - 110, top: y - 90, transform: `rotate(${(1 - local) * 30 * (k % 2 ? 1 : -1)}deg)` }}>
        <Icon name="crown" size={220} fill={0.3} glow={1} stroke={1.4} />
      </div>
      <div style={{ position: 'absolute', top: 1540, width: '100%' }}>
        <Word at={150} size={150}>
          Prends-la.
        </Word>
      </div>
    </AbsoluteFill>
  )
}

function Seat({ i, x, y, holder }: { i: number; x: number; y: number; holder: boolean }) {
  const p = useIn(i * 4, 12)
  return (
    <div style={{ position: 'absolute', left: x - 80, top: y - 80, transform: `scale(${(holder ? 1.12 : 1) * p})`, opacity: p }}>
      <Avatar name="" color={holder ? 'gold' : 'slate'} size={160} ring={holder} />
    </div>
  )
}

/* 7. Le Choc du 31 ------------------------------------------------------------------- */
function Clash() {
  const frame = useCurrentFrame()
  // Premier choc à l'entrée (temps fort à 38 s), recul, second choc à 40,4 s.
  const back = interpolate(frame, [4, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) })
  const charge = interpolate(frame, [52, 72], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => t * t })
  const sep = frame < 52 ? back : 1 - charge
  const shake = frame < 10 || (frame > 72 && frame < 84) ? Math.sin(frame * 3.3) * 14 : 0
  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake / 2}px)` }}>
      <Glow size={1300} y={900} opacity={0.4} />
      <Shock at={0} y={900} />
      <Shock at={72} y={900} />
      <div style={{ position: 'absolute', top: 260, width: '100%', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 800, fontSize: 280, lineHeight: 1, ...goldText }}>31.12</div>
      <div style={{ position: 'absolute', top: 760, left: interpolate(sep, [0, 1], [250, 40]), transform: `rotate(${sep * -18}deg)` }}>
        <Icon name="crown" size={300} fill={0.25} glow={1} color={C.violet} stroke={1.3} />
      </div>
      <div style={{ position: 'absolute', top: 760, right: interpolate(sep, [0, 1], [250, 40]), transform: `rotate(${sep * 18}deg)` }}>
        <Icon name="crown" size={300} fill={0.25} glow={1} stroke={1.3} />
      </div>
      <div style={{ position: 'absolute', top: 1300, width: '100%' }}>
        <Word at={84} size={140}>
          Le Choc
        </Word>
      </div>
    </AbsoluteFill>
  )
}

/* 8. Le titre ------------------------------------------------------------------------- */
function Title() {
  const crown = useIn(2, 10)
  const brand = useIn(40, 14)
  const dates = useIn(56, 14)
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <Glow size={1300} y={760} opacity={0.42} />
      <div style={{ position: 'absolute', top: 420, transform: `scale(${crown})`, opacity: crown }}>
        <Icon name="crown" size={300} fill={0.3} glow={1} stroke={1.3} />
      </div>
      <div style={{ position: 'absolute', top: 780, width: '100%' }}>
        <Word at={6} size={190}>
          December
        </Word>
        <Word at={12} size={190}>
          Crown
        </Word>
      </div>
      <div style={{ position: 'absolute', top: 1260, display: 'flex', alignItems: 'center', gap: 22, opacity: brand }}>
        <Img src={staticFile('logo.png')} style={{ width: 96, height: 96, borderRadius: 22 }} />
        <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, color: C.ink }}>
          Chess <span style={goldText}>IR</span>
        </span>
      </div>
      <div style={{ position: 'absolute', top: 1420, opacity: dates, fontFamily: DISPLAY, fontWeight: 500, fontSize: 40, letterSpacing: 12, color: C.muted }}>30.11 → 31.12</div>
    </AbsoluteFill>
  )
}
