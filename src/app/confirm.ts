export interface Question {
  text: string
  yes: string
  no?: string
  danger?: boolean
}

let open: Question | null = null
let resolve: ((ok: boolean) => void) | null = null
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((fn) => fn())

/** Asks the user to confirm an action. A new question cancels the old one with `false`. */
export function askConfirm(q: Question): Promise<boolean> {
  resolve?.(false)
  open = q
  return new Promise<boolean>((done) => {
    resolve = done
    notify()
  })
}

/** Answers the open question. Without a question it does nothing. */
export function answer(ok: boolean) {
  if (!open) return
  const done = resolve
  open = null
  resolve = null
  notify()
  done?.(ok)
}

/** The open question, the same reference until it changes. */
export function current(): Question | null {
  return open
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
