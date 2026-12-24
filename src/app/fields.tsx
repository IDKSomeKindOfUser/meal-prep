import { t } from './i18n'
import { ChevronDown, X } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import type { Ingredient } from '../data/types'
import { ResetButton } from './ResetButton'

export type Option<T> = readonly [T, ReactNode]
export const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((k): Option<K> => [k, labels[k]])

export function Choice<T extends string | number>({ name, legend, hint, error, options, value, onChange, disabled }: {
  /** Pass `hint` with the reason. */
  disabled?: boolean
  name: string; legend: string; hint?: string; error?: string
  options: readonly Option<T>[]; value: T | ''; onChange: (value: T) => void
}) {
  return (
    <fieldset disabled={disabled} aria-describedby={disabled && hint ? `${name}-hint` : undefined}>
      <legend>{legend}</legend>
      <div className="chips">
        {options.map(([v, label]) => (
          <label key={v} className="chip">
            <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="hint" id={disabled ? `${name}-hint` : undefined}>{hint}</p>}
      {error && <p className="warn" id={`${name}-error`}>{error}</p>}
    </fieldset>
  )
}

/** Unchecks everything. It goes away with the last check, so the focus moves to the first checkbox. */
function ClearAll({ shown, onClick }: { shown: boolean; onClick: () => void }) {
  return (
    <ResetButton row="clear" shown={shown} label={t('Снять все')} icon={<X className="bi" aria-hidden="true" />} onReset={(e) => {
      e.currentTarget.closest('.clear')?.parentElement?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
      onClick()
    }} />
  )
}

export function Checks<T extends string>({ name, legend, hint, error, options, value, onChange, clearable }: {
  /** Adds a button that unchecks everything. */
  clearable?: boolean
  /** Needed with `error`. */
  name?: string; legend: string; hint?: string; error?: string; options: readonly Option<T>[]; value: T[]; onChange: (value: T[]) => void
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {options.map(([v, label]) => (
          <label key={v} className="chip">
            <input type="checkbox" checked={value.includes(v)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined}
              onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {clearable && <ClearAll shown={value.length > 0} onClick={() => onChange([])} />}
      {hint && <p className="hint">{hint}</p>}
      {error && <p className="warn" id={`${name}-error`}>{error}</p>}
    </fieldset>
  )
}

export function Field({ label, unit, error, hint, ...input }: { label: string; unit?: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}{unit && `, ${unit}`}</label>
      <input id={id} autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-text` : undefined} {...input} />
      {(error || hint) && <p id={`${id}-text`} className={error ? 'warn' : 'hint'}>{error ?? hint}</p>}
    </div>
  )
}

/** A section that opens on click. */
export function Disclose({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="exclude">
      <button type="button" className="disclose" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {title}
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} className="reveal" data-open={open || undefined} inert={!open}>
        <div>{children}</div>
      </div>
    </div>
  )
}

/** Unwanted products by category. */
export function ProductChecks({ products, value, onChange }: { products: Ingredient[]; value: string[]; onChange: (value: string[]) => void }) {
  return (
    <div>
      <ClearAll shown={value.length > 0} onClick={() => onChange([])} />
      {[...new Set(products.map((p) => p.category))].map((category) => (
        <Checks key={category} legend={t(category)} value={value} onChange={onChange}
          options={products.filter((p) => p.category === category).map((p) => [p.id, t(p.name)] as const)} />
      ))}
    </div>
  )
}
