import { useEffect, useRef, useState } from 'react'

const calm = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const phraseKey = (text: string) => text.replace(/\d+/g, '#')

/** The phrase of the running model shimmers and a new phrase changes with a soft rise. */
export function Thinking({ text }: { text: string }) {
  const [shown, setShown] = useState(text)
  const [old, setOld] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  if (shown !== text) {
    setShown(text)
    if (phraseKey(shown) !== phraseKey(text)) setOld(calm() ? '' : shown)
  }

  useEffect(() => {
    if (!old) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOld(''), 300)
    return () => clearTimeout(timer.current)
  }, [old])

  return (
    <span className={old ? 'think is-swapping' : 'think'}>
      {old && <i className="think-sizer" aria-hidden="true">{old.length > text.length ? old : text}</i>}
      {old && <span key={`old:${phraseKey(old)}`} className="think-leave" aria-hidden="true">{old}</span>}
      <span key={phraseKey(text)} className="think-text" data-text={text}>{text}</span>
    </span>
  )
}
