/** Écran « Payer » : l'opérateur, le numéro à qui envoyer, la référence du SMS. */
import { useState, type ReactNode } from 'react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, Spinner, cx } from '../../components/ui'
import { formatPhone } from '../participation/phone'
import { SEASON } from '../participation/season'
import { BigButton, TextLink } from '../participation/ui'
import { declareFee } from './api'
import { FEE_LABEL, OPERATORS, REFERENCE_LENGTH, cleanReference, isReference, type Operator } from './rules'

const COPIED_MS = 2000

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-7 grid grid-cols-[44px_1fr] gap-x-4">
      <span className="grid size-11 place-items-center rounded-full bg-night-700 font-display text-[18px] font-bold">{n}</span>
      <h2 className="self-center text-[18px] font-semibold leading-snug">{title}</h2>
      <div className="col-start-2 mt-3">{children}</div>
    </section>
  )
}

export function PayForm({ initialOperator, onSent, later }: { initialOperator?: Operator | null; onSent: () => void; later?: boolean }) {
  const { tournament, feeNumbers } = useChampionship()
  const [operator, setOperator] = useState<Operator>(initialOperator ?? 'mtn')
  const [reference, setReference] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const number = feeNumbers[operator]
  const name = OPERATORS.find(([k]) => k === operator)![1]

  async function copy() {
    if (!number) return
    await navigator.clipboard?.writeText(number).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), COPIED_MS)
  }

  async function send() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      await declareFee(tournament.id, operator, reference)
      onSent()
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  return (
    <div className="pb-4">
      <h1 className="font-display text-[clamp(52px,17vw,76px)] leading-none font-extrabold tracking-[-3px]">{FEE_LABEL}</h1>
      <p className="mt-2 text-[17px] text-muted">Ta cotisation pour {SEASON.name}</p>

      <Step n={1} title="Choisis ton opérateur">
        <div className="grid grid-cols-2 gap-3" role="radiogroup">
          {OPERATORS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={operator === key}
              onClick={() => setOperator(key)}
              className={cx(
                'min-h-[52px] rounded-[14px] text-[18px] font-semibold',
                operator === key ? 'border-2 border-ink bg-ink text-night-950' : 'border-2 border-night-400 hover:bg-white/[0.04]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </Step>

      <Step n={2} title={`Envoie ${FEE_LABEL} à ce numéro`}>
        {number ? (
          <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-[14px] bg-night-800 px-5">
            <span className="font-display text-[20px] font-bold tabular-nums">{formatPhone(number)}</span>
            <button type="button" onClick={() => void copy()} className="min-h-11 text-[16px] font-semibold underline underline-offset-4">
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
        ) : (
          <p className="rounded-[14px] bg-night-800 px-5 py-4 text-[15px] text-muted">
            L'organisateur n'a pas encore donné son numéro {name}. Choisis l'autre opérateur, ou reviens un peu plus tard.
          </p>
        )}
      </Step>

      <Step n={3} title="Note la référence reçue par SMS">
        <label htmlFor="fee-ref" className="mb-2 block text-[15px] text-muted">Les {REFERENCE_LENGTH} derniers chiffres suffisent</label>
        <input
          id="fee-ref"
          className="input h-[54px] text-[18px] tabular-nums"
          inputMode="numeric"
          autoComplete="off"
          placeholder="4821"
          value={reference}
          onChange={(e) => setReference(cleanReference(e.target.value))}
        />
      </Step>

      <ErrorBox>{error}</ErrorBox>
      <div className="mt-8">
        <BigButton onClick={() => void send()} disabled={!number || !isReference(reference) || busy}>
          {busy ? <Spinner className="text-night-950" /> : 'J’ai payé'}
        </BigButton>
      </div>
      {later && (
        <div className="mt-3 text-center">
          <TextLink to="/">Payer plus tard</TextLink>
        </div>
      )}
    </div>
  )
}
