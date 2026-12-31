/** Champs du formulaire de compte : libellé, aide, erreur sous le champ. */
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cx } from '../../components/ui'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | null; hint?: ReactNode }

export function Field({ label, error, hint, className, ...input }: Props) {
  const id = useId()
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className={cx('input', error && 'border-loss focus:border-loss', className)}
        {...input}
      />
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-[13px] text-loss">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-faint">{hint}</p>
      )}
    </div>
  )
}

export function PasswordField(props: Omit<Props, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Field {...props} type={shown ? 'text' : 'password'} className="pr-12" />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        className="absolute top-[27px] right-0 grid h-11 w-12 place-items-center text-faint hover:text-ink"
        aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}
