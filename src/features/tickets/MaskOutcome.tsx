/** L'Ombre défiée après son duel : elle perd son masque, ou le garde (maquettes MasquePerdu, MasqueGarde). */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { InfoRows, TextLink } from '../participation/ui'
import { cx } from '../../components/ui'
import { useMomentOnce } from '../../components/Moment'
import { GlowMask } from '../shadows/GlowMask'
import { maskFor, maskNoun, placeLabel } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { defensesOf } from './duel'

const MASK = 170

/** Perdu : le masque s'éteint doucement ; gardé : ses yeux s'allument un instant. Une fois par duel. */
function MaskBand({ matchId, place, faded, children }: { matchId: string; place: number; faded?: boolean; children: React.ReactNode }) {
  const { play, skip } = useMomentOnce(`mask:${matchId}`)
  return (
    <div onClick={play ? skip : undefined} className="-mx-4 flex flex-col items-center bg-night-800 px-5 pt-16 pb-8 text-center">
      {/* Le masque perdu reste visible, mais éteint. */}
      <GlowMask
        place={place}
        size={MASK}
        className={cx(faded && 'opacity-45', faded && play && 'animate-dim')}
        glow={!faded && play ? 'animate-glow-brief' : undefined}
      />
      <h1 className="mt-6 font-display text-[clamp(38px,12vw,46px)] leading-[.98] font-extrabold tracking-[-2px] [overflow-wrap:anywhere]">{children}</h1>
    </div>
  )
}

/** Le défiant a gagné : il prend mon masque, je prends le sien (ou je redeviens Éveillé). */
export function MaskLostScreen({ matchId, opponentId }: { matchId: string; opponentId: string }) {
  const { nameOf, profileOf, me, profiles } = useChampionship()
  const { rows } = useShadows()
  const placeOf = (profileId?: string) => rows.find((r) => r.profile_id === profileId)?.place ?? null
  const lost = placeOf(profileOf(opponentId)?.id)
  const mine = placeOf(me ? profiles.get(me.profile_id)?.id : undefined)
  if (lost === null) return null
  return (
    <>
      <MaskBand matchId={matchId} place={lost} faded>
        {nameOf(opponentId)} prend
        <br />
        {maskNoun(maskFor(lost).name)}
      </MaskBand>
      <InfoRows
        rows={[
          ['Tu deviens', mine === null ? 'Éveillé' : maskFor(mine).name],
          ...(mine === null ? [] : [['Ta place', `${placeLabel(mine)} Ombre`] as [string, string]]),
        ]}
      />
      <Link to="/ombres" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir les Ombres</Link>
      <p className="mt-3 text-center text-[15px] text-muted">Il te faut un nouveau ticket pour le reprendre.</p>
    </>
  )
}

/** J'ai repoussé le défiant : je garde mon masque. */
export function MaskKeptScreen({ matchId, opponentId }: { matchId: string; opponentId: string }) {
  const { nameOf, me, matches, profiles } = useChampionship()
  const { rows } = useShadows()
  const place = rows.find((r) => r.profile_id === (me ? profiles.get(me.profile_id)?.id : undefined))?.place ?? null
  if (place === null) return null
  return (
    <>
      <MaskBand matchId={matchId} place={place}>
        Tu gardes
        <br />
        {maskNoun(maskFor(place).name)}
      </MaskBand>
      <InfoRows
        rows={[
          ['Tu as repoussé', nameOf(opponentId)],
          ['Tes défenses', String(defensesOf(matches, me?.id))],
        ]}
      />
      <Link to="/partager/masque" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Partager mon masque</Link>
      <div className="mt-2 flex justify-center">
        <TextLink to="/ombres">Voir les Ombres</TextLink>
      </div>
    </>
  )
}
