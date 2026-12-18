import type { CSSProperties, Ref } from 'react'
import { t } from './i18n'

/** A heading that appears word by word: the whole phrase is read once, the words are only shown. */
export function Words({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true">{i > 0 && ' '}<span className="word" style={{ '--i': i } as CSSProperties}>{w}</span></span>
      ))}
    </>
  )
}

/** The end of shopping: a basket with a tick is drawn by a line, then the words come. */
export function AllBought({ n, ref }: { n: number; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="all-bought">
      <svg className="drawn" viewBox="0 0 120 100" width="120" height="100" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="draw d1" pathLength="1" d="M26 40 H94 L88 90 Q60 94 32 90 Z" />
        <path className="draw d2" pathLength="1" d="M44 40 C44 24 76 24 76 40" />
        <path className="draw d3" pathLength="1" d="M47 65 L56 74 L74 55" />
        <path className="draw d4" pathLength="1" d="M98 30 L104 24 M100 38 L108 38 M90 22 L90 14" />
      </svg>
      <h2><Words text={t('Всё куплено')} /></h2>
      <p>{t('Отмечено {n} из {n}. Можно готовить.', { n })}</p>
    </div>
  )
}

/** A hand-drawn line under the first heading. */
export function DrawnLine() {
  return (
    <svg className="drawn-line" viewBox="0 0 200 12" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path className="draw" pathLength="1" d="M4 8 C 40 2, 90 11, 130 6 S 180 7, 196 5" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** A wave of fixed half-waves, long enough for any word; each word shows only its start. */
const WAVE = `M0 10 Q 5.5 5.5, 11 10 T${Array.from({ length: 54 }, (_, k) => ` ${22 + k * 11} 10`).join(' T')}`

/**
 * A bought item, a done step or a ticked ingredient, crossed out by a wavy hand-drawn line.
 * Every word has its own piece of the wave, so a name on two lines is crossed out on both;
 * the pieces are drawn one after another, left to right.
 */
export function Struck({ text }: { text: string }) {
  const words = text.split(' ')
  return (
    <span className="struck" style={{ '--n': words.length } as CSSProperties}>
      {words.map((w, i) => (
        <span key={i}>{i > 0 && ' '}<span className="sw" style={{ '--i': i } as CSSProperties}>{w}<svg className="strike" viewBox="0 0 600 20" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
          <path vectorEffect="non-scaling-stroke" d={WAVE} />
        </svg></span></span>
      ))}
    </span>
  )
}

/** Short rays around a checkbox; they fly out once when an item is checked. */
export function Burst() {
  return <span className="burst" aria-hidden="true"><i /><i /><i /><i /></span>
}

/** Plays the rays of a `Burst`. A new check restarts them at once. */
export function burst(el: Element | null) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  el.querySelectorAll('i').forEach((line, k) => {
    const a = 45 + k * 90
    line.getAnimations().forEach((x) => x.cancel())
    line.animate([
      { transform: `rotate(${a}deg) translateY(-3px) scaleY(.5)`, opacity: 1 },
      { transform: `rotate(${a}deg) translateY(-15px) scaleY(1)`, opacity: 0 },
    ], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' })
  })
}
