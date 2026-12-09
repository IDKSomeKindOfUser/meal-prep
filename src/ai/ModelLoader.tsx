import { useEffect, useRef, useState } from 'react'
import type { Source } from './ai'
import { download, isDownloaded, isSupported, MODEL_SIZE } from './device'

/** Says where the text was read. */
export const SourceNote = ({ source }: { source: Source }) => (
  <p className="hint">{source === 'device' ? 'Разобрано на устройстве' : 'Разобрано через сервер'}</p>
)

/** Offers to download the model. Shows nothing when it is there or does not fit the device. */
export function ModelLoader() {
  const [offered, setOffered] = useState(false)
  /** From 0 to 1; null when not loading. */
  const [done, setDone] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => {
    let gone = false
    Promise.all([isDownloaded(), isSupported()]).then(([has, fits]) => { if (!gone) setOffered(!has && fits) }, () => {})
    return () => { gone = true; abort.current?.abort() }
  }, [])

  async function start() {
    const { signal } = abort.current = new AbortController()
    setFailed(false)
    setDone(0)
    try {
      await download({ signal, onLoad: setDone })
      setOffered(false)
    } catch {
      if (!signal.aborted) setFailed(true)
    } finally {
      setDone(null)
    }
  }

  if (!offered) return null
  const percent = Math.floor((done ?? 0) * 100)
  return (
    <div className="model-loader">
      {done === null ? (
        <>
          <p className="hint">Нейросеть может работать на этом устройстве, без отправки текста на сервер. Загрузка: {(MODEL_SIZE / 1000).toFixed(1).replace('.', ',')} ГБ, лучше по Wi-Fi.</p>
          <button type="button" className="tonal" onClick={() => void start()}>Скачать нейросеть</button>
        </>
      ) : (
        <>
          <div className="progress">
            <p>Загрузка нейросети: {percent} %</p>
            <div className="track" role="progressbar" aria-label="Загрузка нейросети" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <i style={{ scale: `${done} 1` }} />
            </div>
          </div>
          <button type="button" className="textbtn" onClick={() => abort.current?.abort()}>Отмена</button>
        </>
      )}
      <p className="warn" role="status">{failed ? 'Не удалось загрузить нейросеть. Проверьте сеть и свободное место.' : ''}</p>
    </div>
  )
}
