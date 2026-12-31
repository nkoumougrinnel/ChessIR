/** Cotisation pas réglée à temps : le joueur n'est plus au tirage, ses points restent (maquette HorsTirage). */
import { Link } from 'react-router-dom'
import { InfoRows } from '../participation/ui'
import { SEASON } from '../participation/season'
import { Band, WriteOrganizer } from './FeeFlow'
import { FEE_LABEL } from './rules'

export function OffDraw() {
  return (
    <>
      <Band kicker="Cotisation" title="Tu n’es plus au tirage">
        <p className="text-[17px] font-semibold">Le délai du {SEASON.returningPayBy} est passé.</p>
      </Band>
      <InfoRows
        rows={[
          ['À payer', FEE_LABEL],
          ['Tes points', 'Gardés'],
          ['Ton retour', 'Au tirage suivant'],
        ]}
      />
      <Link to="/cotisation" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Payer maintenant</Link>
      <WriteOrganizer />
    </>
  )
}
