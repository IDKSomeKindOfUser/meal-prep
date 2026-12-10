import { useEffect, useRef, useState } from 'react'
import { ai, AiError, type Source } from '../ai'
import { SourceNote } from '../ai/ModelLoader'
import { answer, hear, heardByModel, type Context, type Heard, type Reply } from './assistant'
import { loadText, saveText, WISH_TEXT } from './recipeText'
import { WISH_TASK } from './wishes'

/** A phrase, not a letter. */
const MAX_WISH = 300

interface Props {
  context: Context
  /** `null`: what was understood before no longer holds. */
  onReply: (reply: Reply | null) => void
}

/** Answers a phrase of the user: by rules, and with the model only what the rules do not understand. */
export default function WishField({ context, onReply }: Props) {
  const [text, setText] = useState(() => loadText(WISH_TEXT))
  /** What the running model is doing. */
  const [stage, setStage] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const [source, setSource] = useState<Source | 'rules' | null>(null)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  async function read() {
    const { signal } = abort.current = new AbortController()
    onReply(null)
    setSaid('')
    setSource(null)
    setError('')
    const { products, catalog } = context
    const heard = hear(text, products, catalog.recipes)
    const tell = (heard: Heard, source: Source | 'rules') => {
      const reply = answer(heard, context)
      onReply(reply)
      setSaid(reply.text)
      setSource(source)
    }
    try {
      if (!heard.askModel) return tell(heard, 'rules')
      setStage('Запускаем нейросеть…')
      let read: Awaited<ReturnType<typeof ai.parse>>
      try {
        read = await ai.parse(WISH_TASK, text, {
          signal,
          onLoad: (done) => setStage(done < 1 ? `Загружаем нейросеть в память: ${Math.floor(done * 100)} %` : 'Читает пожелание…'),
        })
      } catch (e) {
        if (signal.aborted) return
        // Without the model something is still understood.
        if (e instanceof AiError && (heard.kind !== 'unclear' || e.kind === 'unavailable')) return tell(heard, 'rules')
        throw e
      }
      if (signal.aborted) return
      tell(heardByModel(heard, read.value, products), read.source)
    } catch (e) {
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
        <p className="hint" id="wish-hint">Например: «больше рыбы, уложиться в 4000», «хочу пиццу» или «что завтра на ужин?».</p>
      </div>
      {stage === null
        ? <button type="button" className="tonal" disabled={text.trim() === ''} onClick={() => void read()}>Разобрать</button>
        : <button type="button" className="textbtn" onClick={() => abort.current?.abort()}>Остановить</button>}
      <div role="status">
        {stage && <p>{stage}</p>}
        {source && <>{source === 'rules' ? <p className="hint">Ответ без нейросети</p> : <SourceNote source={source} />}<p>{said}</p></>}
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
  )
}
