import { useEffect, useRef, useState } from 'react'
import { WandSparkles, X } from 'lucide-react'
import { t } from './i18n'
import { ai, MAX_TEXT, type Source } from '../ai'
import type { Progress } from '../ai/ai'
import { isDownloaded, isSupported } from '../ai/device'
import { ModelLoader, SourceNote } from '../ai/ModelLoader'
import type { Ingredient } from '../data/types'
import { draftFromText, recipeTask } from './fromText'
import type { RecipeDraft } from './own'
import { loadText, saveText } from './recipeText'
import { useMorph } from './morph'
import { askConfirm } from './confirm'
import { Thinking } from './Thinking'

interface Props {
  products: Ingredient[]
  /** Whether the form already holds something. */
  changed: boolean
  onDraft: (draft: RecipeDraft) => void
}

/** Reads a recipe from the text: the model on this device when it is there, otherwise Kilo. */
export async function fillFromText(text: string, products: Ingredient[], progress: Progress = {}): Promise<{ draft: RecipeDraft; source: Source }> {
  const { value, source } = await ai.parse(recipeTask(text), text, progress)
  try {
    return { draft: draftFromText(value, text, products), source }
  } catch {
    throw new Error(t('Нейросеть не нашла здесь рецепта. Проверьте текст.'))
  }
}

/** Fills the form from a pasted recipe. Uses the model on the device, or Kilo when there is none. */
export default function RecipeFromText({ products, changed, onDraft }: Props) {
  const [state, setState] = useState<'unfit' | 'absent' | 'ready'>('unfit')
  const [text, setText] = useState(loadText)
  /** What the running model is doing. */
  const [stage, setStage] = useState<string | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const live = useRef(true)
  useMorph(button, stage === null)
  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])
  useEffect(() => {
    let gone = false
    Promise.all([isDownloaded(), isSupported()])
      .then(([has, fits]) => fits ? has ? 'ready' : 'absent' : 'unfit', () => 'unfit' as const)
      .then((found) => { if (!gone) setState(found) })
    return () => { gone = true; abort.current?.abort() }
  }, [])

  async function read() {
    if (changed && !await askConfirm({ text: t('Заполнить форму заново? Введённое пропадёт.'), yes: t('Заполнить заново'), danger: true })) return
    if (!live.current) return
    const { signal } = abort.current = new AbortController()
    setSource(null)
    setError('')
    setStage(state === 'ready' ? t('Запускаем нейросеть…') : t('Читает рецепт…'))
    try {
      const { draft, source } = await fillFromText(text, products, {
        signal,
        onLoad: (done) => setStage(done < 1 ? t('Загружаем нейросеть в память: {percent} %', { percent: Math.floor(done * 100) }) : t('Читает рецепт…')),
      })
      onDraft(draft)
      setSource(source)
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : t('Нейросеть не справилась с текстом. Попробуйте ещё раз или напишите иначе.'))
    } finally {
      setStage(null)
    }
  }

  return (
    <div className="reveal" data-open="true"><div>
    <form className="settings from-text" onSubmit={(e) => { e.preventDefault(); void read() }}>
      <section className="group">
        <h2>{t('Из текста')}</h2>
        {state === 'absent' && <ModelLoader onReady={() => setState('ready')} />}
        <div className="field">
          <label htmlFor="recipe-text">{t('Текст рецепта')}</label>
          <textarea id="recipe-text" rows={6} maxLength={MAX_TEXT} value={text} disabled={stage !== null} aria-describedby="recipe-text-hint"
            onChange={(e) => { setText(e.target.value); saveText(e.target.value) }} />
          <p className="hint" id="recipe-text-hint">{t('Вставьте рецепт, и нейросеть заполнит форму ниже. Сохраните её сами, когда проверите.')}</p>
          {state !== 'ready' && <p className="hint">{t('Нейросети на этом устройстве нет, поэтому текст рецепта разбирает сторонний сервис Kilo. Не пишите сюда личных данных.')}</p>}
        </div>
        {stage === null
          ? <button ref={button} type="submit" className="tonal" disabled={text.trim() === ''}><WandSparkles className="bi" aria-hidden="true" />{t('Разобрать')}</button>
          : <button ref={button} type="button" className="textbtn" onClick={() => abort.current?.abort()}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>}
        <div role="status" className="reveal" data-open={stage !== null || source !== null || undefined}>
          <div className="said">
            {stage && <p><Thinking text={stage} /></p>}
            {source && <><p>{t('Форма заполнена. Проверьте продукты, вес и аллергены специй, допишите остальное.')}</p><SourceNote source={source} /></>}
          </div>
        </div>
        {error && <p className="warn enter" role="alert">{error}</p>}
      </section>
    </form>
    </div></div>
  )
}
