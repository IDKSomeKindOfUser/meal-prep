import { LOCALE, t } from '../app/i18n'
import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import type { Source } from './ai'
import { download, isDownloaded, isSupported, MODEL_SIZE } from './device'

/** Says where the text was read. */
export const SourceNote = ({ source }: { source: Source }) => (
  <p className="hint">{source === 'device' ? t('Разобрано на устройстве') : t('Разобрано через сервер')}</p>
)

/** Offers to download the model. Shows nothing when it is there or does not fit the device. */
export function ModelLoader({ onReady }: { onReady?: () => void }) {
  const [offered, setOffered] = useState(false)
  /** From 0 to 1; null when not loading. */
  const [done, setDone] = useState<number | null>(null)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => {
    let gone = false
    Promise.all([isDownloaded(), isSupported()]).then(([has, fits]) => { if (!gone) setOffered(!has && fits) }, () => {})
    return () => { gone = true; abort.current?.abort() }
  }, [])

  async function start() {
    const { signal } = abort.current = new AbortController()
    setError('')
    setDone(0)
    // A phone that locks its screen stops the download.
    const lock = navigator.wakeLock?.request('screen').catch(() => undefined)
    try {
      // The count starts over when the files go into the memory.
      await download({ signal, onLoad: (now) => setDone((before) => Math.max(before ?? 0, now)) })
      setOffered(false)
      onReady?.()
    } catch (e) {
      if (!signal.aborted) setError(shortError(e instanceof Error ? e.message : String(e)))
    } finally {
      void lock?.then((l) => l?.release())
      setDone(null)
    }
  }

  const percent = Math.floor((done ?? 0) * 100)
  return (
    <div className="reveal" data-open={offered || undefined} inert={!offered}><div>
    <div className="model-loader">
      {done === null ? (
        <>
          <p className="hint">{t('Нейросеть может работать на этом устройстве, без отправки текста на сервер. Загрузка: {size} ГБ, лучше по Wi-Fi.', { size: (MODEL_SIZE / 1000).toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</p>
          <button type="button" className="tonal" onClick={() => void start()}><Download className="bi" aria-hidden="true" />{t('Скачать нейросеть')}</button>
        </>
      ) : (
        <>
          <div className="progress">
            <p>{t('Загрузка нейросети')}: {percent} %</p>
            <div className="track" role="progressbar" aria-label={t('Загрузка нейросети')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <i style={{ scale: `${done} 1` }} />
            </div>
          </div>
          <p className="hint">{t('Не закрывайте этот экран, иначе загрузка остановится. Продолжить можно с того же места.')}</p>
          <button type="button" className="textbtn" onClick={() => abort.current?.abort()}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>
        </>
      )}
      <p className="warn" role={error ? 'alert' : 'status'}>{error && `${t('Не удалось загрузить нейросеть. Проверьте сеть и свободное место.')} (${error})`}</p>
    </div>
    </div></div>
  )
}

// The report of the video chip matters only when the chip was lost; after a network failure it is noise.
function shortError(message: string): string {
  const i = message.indexOf(' Видеочип не отключался')
  return i === -1 ? message : message.slice(0, i)
}
