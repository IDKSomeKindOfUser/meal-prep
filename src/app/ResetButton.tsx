import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { t } from './i18n'

/** How long the longest farewell of the button lasts; matches `.reset[data-leaving]` and `.reset-row` in app.css and buttons.css. */
const LEAVE_MS = 900

interface Props {
  shown: boolean
  /** The focus is on the previous element by then, if there is one. Otherwise move it here: the button is about to go. */
  onReset: (e: MouseEvent<HTMLButtonElement>) => void
  label?: string
  icon?: ReactNode
  disabled?: boolean
  /** Class of a line of its own around the button: the line folds after the farewell, so what is below does not jump. */
  row?: string
}

/** «Сбросить» and its kin come and go with `shown`. While the button leaves it stays in the page, but cannot be focused or pressed. */
export function ResetButton({ shown, onReset, label = t('Сбросить'), icon = <RotateCcw className="bi" aria-hidden="true" />, disabled, row }: Props) {
  const [kept, setKept] = useState(shown)
  // A leaving button keeps its last words: «Вернуть все цены (3)» must not turn into (0).
  const [words, setWords] = useState(label)
  if (shown && words !== label) setWords(label)
  useEffect(() => {
    if (shown) { setKept(true); return }
    const id = setTimeout(() => setKept(false), LEAVE_MS)
    return () => clearTimeout(id)
  }, [shown])
  if (!shown && !kept) return null
  const button = (
    <button type="button" className="textbtn reset" disabled={shown && disabled} data-leaving={!shown || undefined} aria-hidden={!shown || undefined} tabIndex={shown ? undefined : -1}
      onClick={(e) => { (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus({ preventScroll: true }); onReset(e) }}>
      {icon}{shown ? label : words}
    </button>
  )
  return row === undefined ? button : <div className={`reset-row ${row}`.trim()} data-leaving={!shown || undefined}><div>{button}</div></div>
}
