import { useEffect, useRef, type RefObject } from 'react'

/** How long a dialog fades out; matches `.product` in app.css. */
const LEAVE_MS = 200
/** Only phones turn the dialogs into a bottom sheet. */
const SHEET = '(max-width: 639px)'
/** A drag past this share of the sheet height closes it. */
const CLOSE_SHARE = 1 / 3
/** How far the release velocity carries the sheet, in ms. */
const PROJECT_MS = 150
/** An upward drag resists: at most this many px and a fifth of the finger. */
const RESIST_MAX = 24

/** Closes a dialog by the same path as Escape: `cancel` may be prevented, then `close()`. */
export function closeByEscape(dialog: HTMLDialogElement): boolean {
  if (!dialog.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true }))) return false
  if (dialog.open) dialog.close()
  return true
}

interface Drag {
  id: number
  startY: number
  lastY: number
  lastT: number
  velocity: number
  offset: number
  moved: boolean
}

/** Phone bottom sheet: dragging down by the grabber or the title follows the finger. */
function useSheet(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const phone = matchMedia(SHEET)
    let drag: Drag | null = null
    let swallow = false

    const onDown = (e: PointerEvent) => {
      swallow = false
      if (!phone.matches || !e.isPrimary || e.button !== 0) return
      const target = e.target instanceof Element ? e.target.closest('.grab, h2') : null
      if (!target || !dialog.contains(target)) return
      drag = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0, offset: 0, moved: false }
      try { dialog.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    }

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dt = e.timeStamp - drag.lastT
      if (dt > 0) drag.velocity = (e.clientY - drag.lastY) / dt
      drag.lastY = e.clientY
      drag.lastT = e.timeStamp
      const raw = e.clientY - drag.startY
      if (!drag.moved) {
        if (Math.abs(raw) < 4) return
        drag.moved = true
        dialog.classList.add('dragging')
      }
      e.preventDefault()
      drag.offset = raw >= 0 ? raw : -Math.min(RESIST_MAX, -raw * 0.2)
      dialog.style.translate = `0 ${drag.offset}px`
    }

    const finish = (e: PointerEvent, cancelled: boolean) => {
      if (!drag || e.pointerId !== drag.id) return
      const d = drag
      drag = null
      try { dialog.releasePointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      if (!d.moved) return
      swallow = true
      dialog.classList.remove('dragging')
      const speed = !cancelled && e.timeStamp - d.lastT < 90 && d.velocity > 0 ? d.velocity : 0
      const height = dialog.getBoundingClientRect().height
      const projected = d.offset + speed * PROJECT_MS
      if (!cancelled && d.offset > 0 && projected > height * CLOSE_SHARE) {
        // Let the release animation start from where the finger left the sheet.
        void dialog.offsetHeight
        dialog.style.translate = ''
        closeByEscape(dialog)
      } else {
        dialog.style.translate = ''
      }
    }

    const onUp = (e: PointerEvent) => finish(e, false)
    const onCancel = (e: PointerEvent) => finish(e, true)
    const onClick = (e: MouseEvent) => {
      if (!swallow) return
      swallow = false
      e.preventDefault()
      e.stopPropagation()
    }

    dialog.addEventListener('pointerdown', onDown)
    dialog.addEventListener('pointermove', onMove)
    dialog.addEventListener('pointerup', onUp)
    dialog.addEventListener('pointercancel', onCancel)
    dialog.addEventListener('click', onClick, true)
    return () => {
      dialog.removeEventListener('pointerdown', onDown)
      dialog.removeEventListener('pointermove', onMove)
      dialog.removeEventListener('pointerup', onUp)
      dialog.removeEventListener('pointercancel', onCancel)
      dialog.removeEventListener('click', onClick, true)
    }
  }, [ref])
}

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
  useSheet(ref)
  return () => {
    const done = () => {
      onClose()
      const back = opener.current
      requestAnimationFrame(() => {
        // The action of the dialog may have moved the focus already, for example to the heading of a new menu.
        const now = document.activeElement
        if (back?.isConnected && (!now || now === document.body)) back.focus({ preventScroll: true })
      })
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done()
    else timer.current = window.setTimeout(done, LEAVE_MS)
  }
}
