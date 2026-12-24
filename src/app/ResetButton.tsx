import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { t } from './i18n'

/** How long the longest farewell of the button lasts; matches `.reset[data-leaving]` in app.css and buttons.css. */
const LEAVE_MS = 900

/** «Сбросить» comes and goes with `shown`. While it leaves it stays in the page, but cannot be focused or pressed. */
export function ResetButton({ shown, onReset }: { shown: boolean; onReset: () => void }) {
  // Kept in the page while leaving: Firefox hides `hidden` at once and the motion disappears.
  const [kept, setKept] = useState(shown)
  useEffect(() => {
    if (shown) { setKept(true); return }
    const id = setTimeout(() => setKept(false), LEAVE_MS)
    return () => clearTimeout(id)
  }, [shown])
  return (
    <button type="button" className="textbtn reset" hidden={!shown && !kept} data-leaving={!shown || undefined} aria-hidden={!shown || undefined} tabIndex={shown ? undefined : -1}
      onClick={(e) => { (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus({ preventScroll: true }); onReset() }}>
      <RotateCcw className="bi" aria-hidden="true" />{t('Сбросить')}
    </button>
  )
}
