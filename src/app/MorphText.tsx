import { useEffect, useState, type CSSProperties } from 'react'

const calm = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A heading whose letters flow into the new wording one after another. */
export function MorphText({ text }: { text: string }) {
  const [shown, setShown] = useState(text)
  const [old, setOld] = useState('')

  if (shown !== text) {
    setShown(text)
    setOld(calm() ? '' : shown)
  }

  useEffect(() => {
    if (!old) return
    const longest = Math.max([...old].length, [...shown].length)
    const id = setTimeout(() => setOld(''), Math.max(0, (longest - 1) * 15 + 210))
    return () => clearTimeout(id)
  }, [old, shown])

  const chars = (value: string) => [...value].map((ch, i) => (
    <span key={i} className="morph-char" style={{ '--i': i } as CSSProperties}>{ch}</span>
  ))

  return (
    <span className={old ? 'morph is-morphing' : 'morph'}>
      <span className="sr-only">{text}</span>
      {old && <span key={`old:${old}`} className="morph-layer morph-old" aria-hidden="true">{chars(old)}</span>}
      <span key={`new:${text}`} className="morph-layer" aria-hidden="true">{chars(text)}</span>
    </span>
  )
}
