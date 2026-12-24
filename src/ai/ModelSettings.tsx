import { t } from '../app/i18n'
import { Check, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AiError, readJson, type Task } from './ai'
import { recipeHash } from '../app/route'
import { device, isDownloaded, isSupported, remove } from './device'
import { ModelLoader } from './ModelLoader'

const TRIAL_TEXT = 'Сварил суп из картошки, моркови и курицы.'
const TRIAL: Task = {
  id: 'trial',
  system: 'Выпиши продукты из текста пользователя. Каждый продукт одним словом в начальной форме.',
  schema: { type: 'object', properties: { products: { type: 'array', items: { type: 'string' } } }, required: ['products'] },
  maxTokens: 100,
}

/** Downloads the model, tries it out and deletes it. */
export function ModelSettings() {
  const [state, setState] = useState<'checking' | 'unfit' | 'absent' | 'ready'>('checking')
  /** What the running trial is doing. */
  const [stage, setStage] = useState<string | null>(null)
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => {
    let gone = false
    Promise.all([isDownloaded(), isSupported()])
      .then(([has, fits]) => fits ? has ? 'ready' : 'absent' : 'unfit', () => 'unfit' as const)
      .then((found) => { if (!gone) setState(found) })
    return () => { gone = true; abort.current?.abort() }
  }, [])

  async function attempt() {
    const { signal } = abort.current = new AbortController()
    const start = performance.now()
    setResult('')
    setError('')
    setStage(t('Запускаем…'))
    try {
      const raw = await device.parse(TRIAL, TRIAL_TEXT, {
        signal,
        onLoad: (done) => setStage(done < 1 ? `${t('Загружаем в память')}: ${Math.floor(done * 100)} %` : t('Читает текст…')),
      })
      const { products } = readJson(raw) as { products: string[] }
      setResult(t('Работает. Ответ за {n} с: {products}.', { n: Math.round((performance.now() - start) / 1000), products: products.join(', ') }))
    } catch (e) {
      if (!signal.aborted) {
        const { message } = e instanceof AiError && e.cause instanceof Error ? e.cause : e instanceof Error ? e : new Error(String(e))
        setError(`${t('Не сработало.')} ${message}`)
      }
    } finally {
      setStage(null)
    }
  }

  async function erase() {
    setResult('')
    setError('')
    try {
      await remove()
      setState('absent')
    } catch {
      setError(t('Не удалось удалить нейросеть.'))
    }
  }

  if (state === 'checking') return <p>{t('Проверяем устройство…')}</p>
  if (state === 'unfit') return <p>{t('Этот браузер не может запустить нейросеть. Нужен свежий Chrome или Brave и видеочип с WebGPU.')}</p>
  if (state === 'absent') return <ModelLoader onReady={() => setState('ready')} />
  return (
    <>
      <p className="hint">{t('Нейросеть понимает обычные фразы. Чтобы поменять меню, нажмите «Собрать меню заново» на экране «Сегодня» и напишите, например: «замени ужин в среду на рыбу». Ещё она заполняет форму рецепта по скопированному тексту.')}</p>
      <p><a className="link" href="#today">{t('Открыть «Сегодня»')}</a> · <a className="link" href={recipeHash('new')}>{t('Рецепт из текста')}</a></p>
      <p role="status">{stage ?? (result || t('Нейросеть скачана.'))}</p>
      {stage !== null
        ? <button type="button" className="textbtn" onClick={() => abort.current?.abort()}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>
        : <>
          <button type="button" className="textbtn" onClick={() => void attempt()}><Check className="bi" aria-hidden="true" />{t('Проверить')}</button>
          <button type="button" className="textbtn" onClick={() => void erase()}><Trash2 className="bi" aria-hidden="true" />{t('Удалить')}</button>
        </>}
      {error && <p className="warn" role="alert">{error}</p>}
    </>
  )
}
