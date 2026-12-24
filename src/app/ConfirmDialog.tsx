import { useEffect, useRef, useSyncExternalStore } from 'react'
import { answer, current, subscribe } from './confirm'
import { t } from './i18n'
import { Check, Trash2, X } from 'lucide-react'

/** The first sentence is the heading, the rest goes under it. */
function split(text: string): [string, string] {
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i)
    if (ch === '«') depth++
    else if (ch === '»') depth = Math.max(0, depth - 1)
    else if (depth === 0 && '.!?'.includes(ch)) return [text.slice(0, i + 1), text.slice(i + 1).trim()]
  }
  return [text, '']
}

/** Host of the confirmation window. Mounted once at the root, above any open product dialog. */
export function ConfirmDialog() {
  const q = useSyncExternalStore(subscribe, current, current)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  // Keep the last question on screen while the dialog fades out.
  const last = useRef(q)
  if (q) last.current = q
  const view = q ?? last.current

  useEffect(() => {
    const el = dialog.current
    if (!el || !q) return
    if (!el.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      el.showModal()
    }
    cancel.current?.focus()
    return () => {
      // Unmounting the host while a question is open counts as a refusal.
      if (current() === q) answer(false)
    }
  }, [q])

  useEffect(() => {
    const el = dialog.current
    if (!el || q) return
    if (el.open) el.close()
    const back = opener.current
    opener.current = null
    if (back?.isConnected) back.focus({ preventScroll: true })
  }, [q])

  const [title, rest] = view ? split(view.text) : ['', '']

  return (
    <dialog ref={dialog} className="confirm" role="alertdialog"
      aria-labelledby={view ? 'confirm-title' : undefined} aria-describedby={rest ? 'confirm-text' : undefined}
      onCancel={(e) => { e.preventDefault(); answer(false) }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        answer(false)
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        const r = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (outside) answer(false)
      }}>
      {view && (
        <>
          <h2 id="confirm-title">{title}</h2>
          {rest && <p id="confirm-text">{rest}</p>}
          <div className="confirm-acts">
            <button type="button" className="confirm-yes" data-danger={view.danger || undefined} onClick={() => answer(true)}>{view.danger ? <Trash2 className="bi" aria-hidden="true" /> : <Check className="bi" aria-hidden="true" />}{view.yes}</button>
            <button ref={cancel} type="button" className="confirm-no" onClick={() => answer(false)}><X className="bi" aria-hidden="true" />{view.no ?? t('Отмена')}</button>
          </div>
        </>
      )}
    </dialog>
  )
}
