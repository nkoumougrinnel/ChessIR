/** Moi avant le premier match : quand je joue, comment gagner un ticket, et les distinctions de janvier à gagner (maquette MoiEveille). */
import { useChampionship } from '../../state/championship'
import { Shield } from '../distinctions/Shield'
import { JANUARY } from '../distinctions/rules'
import { nextWeekday } from '../tonight/Rest'
import { useTonight } from '../tonight/useTonight'

const SHIELD = 46

export function FirstSteps() {
  const { achievements } = useChampionship()
  const { next, tonight } = useTonight()
  const first = tonight?.round.play_date ?? next?.round.play_date
  const toWin = achievements.filter((a) => a.edition === JANUARY).sort((x, y) => x.sort_order - y.sort_order)
  return (
    <>
      <section className="mt-7">
        <h2 className="font-display text-[22px] font-bold">{first ? `Ton premier match est ${nextWeekday(first)}` : 'Ton premier match arrive au tirage'}</h2>
        <p className="mt-2 text-[17px] leading-snug text-muted">Gagne 2 matchs sur 3 et tu peux recevoir un ticket pour défier une Ombre.</p>
      </section>
      {toWin.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-[22px] font-bold">Distinctions à gagner</h2>
          <div className="mt-3 flex justify-between">
            {toWin.map((a) => (
              <Shield key={a.id} achievement={a} unlocked={false} size={SHIELD} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
