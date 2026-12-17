import type { CSSProperties } from 'react'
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
export function AllBought({ n }: { n: number }) {
  return (
    <div className="all-bought">
      <svg className="drawn" viewBox="0 0 120 100" width="120" height="100" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
      <path className="draw" pathLength="1" d="M4 8 C 40 2, 90 11, 130 6 S 180 7, 196 5" stroke-width="3" stroke-linecap="round" />
    </svg>
  )
}
