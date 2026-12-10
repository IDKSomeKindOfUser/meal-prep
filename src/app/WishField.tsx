import { useEffect, useRef, useState } from 'react'
import { ai, AiError, type Source } from '../ai'
import { SourceNote } from '../ai/ModelLoader'
import type { Ingredient } from '../data/types'
import { readPhrase } from './phrase'
import { loadText, saveText, WISH_TEXT } from './recipeText'
import { readWish, WISH_TASK, type Wish } from './wishes'

/** A phrase, not a letter. */
const MAX_WISH = 300

interface Props {
  products: Ingredient[]
  /** May throw with a text for the user. `null`: what was understood before no longer holds. */
  onWish: (wish: Wish | null) => void
}

/** Reads a wish in the words of the user: by rules, and with the model only what the rules do not understand. */
export default function WishField({ products, onWish }: Props) {
  const [text, setText] = useState(() => loadText(WISH_TEXT))
  /** What the running model is doing. */
  const [stage, setStage] = useState<string | null>(null)
  const [source, setSource] = useState<Source | 'rules' | null>(null)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  async function read() {
    const { signal } = abort.current = new AbortController()
    onWish(null)
    setSource(null)
    setError('')
    const { answer, left } = readPhrase(text, products)
    const byRules = () => {
      const wish = readWish(answer, text, products)
      onWish({ ...wish, unknown: [...new Set([...wish.unknown, ...left])] })
      setSource('rules')
    }
    try {
      if (left.length === 0) return byRules()
      setStage('Запускаем нейросеть…')
      const { value, source } = await ai.parse(WISH_TASK, text, {
        signal,
        onLoad: (done) => setStage(done < 1 ? `Загружаем нейросеть в память: ${Math.floor(done * 100)} %` : 'Читает пожелание…'),
      })
      if (signal.aborted) return
      onWish(readWish(value, text, products))
      setSource(source)
    } catch (e) {
      if (signal.aborted) return
      // Without the model something is still understood.
      if (e instanceof AiError) try { return byRules() } catch (byRules) { if (e.kind === 'unavailable') e = byRules }
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setStage(null)
    }
  }

  return (
    <div className="group">
      <div className="field">
        <label htmlFor="wish-text">Своими словами</label>
        <textarea id="wish-text" rows={2} maxLength={MAX_WISH} value={text} disabled={stage !== null} aria-describedby="wish-hint"
          onChange={(e) => { setText(e.target.value); saveText(e.target.value, WISH_TEXT) }} />
        <p className="hint" id="wish-hint">Например: «больше рыбы, уложиться в 4000» или «замени ужин в среду на рыбу».</p>
      </div>
      {stage === null
        ? <button type="button" className="tonal" disabled={text.trim() === ''} onClick={() => void read()}>Разобрать</button>
        : <button type="button" className="textbtn" onClick={() => abort.current?.abort()}>Остановить</button>}
      <div role="status">
        {stage && <p>{stage}</p>}
        {source && <><p>Проверьте ниже, как понято пожелание.</p>{source === 'rules' ? <p className="hint">Разобрано без нейросети</p> : <SourceNote source={source} />}</>}
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
  )
}
