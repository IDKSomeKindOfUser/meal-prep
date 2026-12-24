import { t } from './i18n'
import { WandSparkles, X } from 'lucide-react'
import { inRoubles } from './currency'
import { useEffect, useRef, useState } from 'react'
import { ai, AiError, type Source } from '../ai'
import { SourceNote } from '../ai/ModelLoader'
import { device } from '../ai/device'
import { answer, hear, heardByModel, type Context, type Heard, type Reply } from './assistant'
import { loadText, saveText, WISH_TEXT } from './recipeText'
import { WISH_TASK } from './wishes'
import { useMorph } from './morph'
import { Thinking } from './Thinking'

/** A phrase, not a letter. */
const MAX_WISH = 300

interface Props {
  context: Context
  /** `null`: what was understood before no longer holds. */
  onReply: (reply: Reply | null) => void
  /** There is a phrase that nobody has read yet. */
  onUnread: (unread: boolean) => void
  /** The user tried to go on without having it read. */
  nudge: boolean
}

/** Answers a phrase of the user: by rules, and with the model only what the rules do not understand. */
export default function WishField({ context, onReply, onUnread, nudge }: Props) {
  const [text, setText] = useState(() => loadText(WISH_TEXT))
  /** The phrase read last. */
  const [done, setDone] = useState('')
  const unread = text.trim() !== '' && text !== done
  useEffect(() => onUnread(unread), [unread, onUnread])
  /** What the running model is doing. */
  const [stage, setStage] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const [source, setSource] = useState<Source | 'rules' | null>(null)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  /** Without the model on the device, what the rules miss goes to Kilo. */
  const [offDevice, setOffDevice] = useState(false)
  useEffect(() => {
    let gone = false
    device.ready().then((ready) => { if (!gone) setOffDevice(!ready) }, () => { if (!gone) setOffDevice(true) })
    return () => { gone = true }
  }, [])
  const button = useRef<HTMLButtonElement>(null)
  useMorph(button, stage === null ? unread : 'stop')

  async function read() {
    const { signal } = abort.current = new AbortController()
    onReply(null)
    setSaid('')
    setSource(null)
    setError('')
    const { products, catalog } = context
    const asked = inRoubles(text)
    const heard = hear(asked, products, catalog.recipes)
    const tell = (heard: Heard, source: Source | 'rules') => {
      const reply = answer(heard, context)
      onReply(reply)
      setSaid(reply.text)
      setSource(source)
    }
    try {
      if (!heard.askModel) return tell(heard, 'rules')
      setStage(t('Запускаем нейросеть…'))
      let read: Awaited<ReturnType<typeof ai.parse>>
      try {
        read = await ai.parse(WISH_TASK, asked, {
          signal,
          onLoad: (done) => setStage(done < 1 ? t('Загружаем нейросеть в память: {percent} %', { percent: Math.floor(done * 100) }) : t('Читает пожелание…')),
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
      if (!signal.aborted) setDone(text)
    }
  }

  return (
    <div className="group">
      <div className="field">
        <label htmlFor="wish-text">{t('Своими словами')}</label>
        <textarea id="wish-text" rows={2} maxLength={MAX_WISH} value={text} disabled={stage !== null} aria-describedby="wish-hint"
          onChange={(e) => { setText(e.target.value); saveText(e.target.value, WISH_TEXT) }} />
        <p className="hint" id="wish-hint">{t('Например: «больше рыбы, уложиться в 4000», «хочу пиццу» или «что завтра на ужин?». Потом нажмите «Разобрать».')}</p>
        {offDevice && <p className="hint">{t('Нейросети на этом устройстве нет, поэтому непонятные фразы разбирает сторонний сервис Kilo. Не пишите сюда личных данных.')}</p>}
      </div>
      {stage === null
        ? <button ref={button} type="button" id="wish-read" className={unread ? 'go' : 'tonal'} disabled={text.trim() === ''} onClick={() => void read()}><WandSparkles className="bi" aria-hidden="true" />{t('Разобрать')}</button>
        : <button ref={button} type="button" id="wish-read" className="textbtn" onClick={() => abort.current?.abort()}><X className="bi" aria-hidden="true" />{t('Остановить')}</button>}
      {nudge && unread && stage === null && <p className="warn enter" role="alert">{t('Пожелание ещё не разобрано. Нажмите «Разобрать», чтобы меню его учло, или сотрите текст.')}</p>}
      <div role="status" className="reveal" data-open={stage !== null || source !== null || undefined}>
        <div className="said">
          {stage && <p><Thinking text={stage} /></p>}
          {source && <>{source === 'rules' ? <p className="hint">{t('Ответ без нейросети')}</p> : <SourceNote source={source} />}<p>{said}</p></>}
        </div>
      </div>
      {error && <p className="warn enter" role="alert">{error}</p>}
    </div>
  )
}
