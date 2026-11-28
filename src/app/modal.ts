import { useEffect, useRef, type RefObject } from 'react'

/** How long a dialog fades out; matches `.product` in app.css. */
const LEAVE_MS = 200

/**
 * Opens the dialog when mounted. Returns the `close` handler for it: it waits for the fade-out
 * before the parent unmounts the dialog, then puts the focus back on the control that opened it.
 */
export function useModal(ref: RefObject<HTMLDialogElement | null>, onClose: () => void): () => void {
  const opener = useRef<HTMLElement | null>(null)
  const timer = useRef(0)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
    }
    return () => clearTimeout(timer.current)
  }, [ref])
  return () => {
    const done = () => {
      onClose()
      const back = opener.current
      if (back?.isConnected) requestAnimationFrame(() => back.focus())
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done()
    else timer.current = window.setTimeout(done, LEAVE_MS)
  }
}
