import { Timer as TimerIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Struck } from './Drawn'
import { t } from './i18n'
import { splitTimes } from './stepTime'
import { useTicks } from './ticks'
import { celebrate } from './confetti'
import { useMorph } from './morph'

function clock(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** Created on the tap that starts a timer: browsers only allow sound after a user gesture. */
let audio: AudioContext | null = null
function wakeAudio() {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch { /* no sound in this browser */ }
}

/** Three short beeps and a vibration when a timer ends. */
function ring() {
  navigator.vibrate?.([300, 150, 300, 150, 300])
  if (!audio) return
  const t = audio.currentTime
  for (let i = 0; i < 3; i++) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0, t + i * 0.4)
    gain.gain.linearRampToValueAtTime(0.3, t + i * 0.4 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.4 + 0.3)
    osc.connect(gain).connect(audio.destination)
    osc.start(t + i * 0.4)
    osc.stop(t + i * 0.4 + 0.32)
  }
}

export function timerLeftShare(left: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, left / total))
}

/** A time span in a step: a tap starts a countdown, another tap stops it. */
function Timer({ text, seconds }: { text: string; seconds: number }) {
  const [end, setEnd] = useState<number | null>(null)
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (end === null) return
    const tick = () => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setLeft(s)
      if (s === 0) { setEnd(null); ring() }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [end])
  const running = end !== null
  const done = !running && left === 0
  const button = useRef<HTMLButtonElement>(null)
  useMorph(button, running ? 'run' : done ? 'done' : 'idle')
  return (
    <>
    <button ref={button} type="button" className="timer" data-on={running || undefined} data-ending={(running && left <= 10) || undefined}
      aria-label={running ? t('Остановить таймер, осталось {time}', { time: clock(left) }) : t('Запустить таймер на {time}', { time: text })}
      onClick={() => { if (running) { setEnd(null); setLeft(seconds) } else { wakeAudio(); setLeft(seconds); setEnd(Date.now() + seconds * 1000) } }}>
      {running
        ? <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" opacity=".3" />
            <circle className="timer-ring" cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - timerLeftShare(left, seconds)} />
          </svg>
        : <TimerIcon aria-hidden="true" />}
      {running ? clock(left) : done ? t('Готово') : text}
    </button>
    <span className="sr-only" role="status">{done ? t('Таймер на {time} закончился', { time: text }) : ''}</span>
    </>
  )
}

/** Steps with a tick for each one and timers; keeps the screen awake while cooking. */
export function Steps({ steps, scope }: { steps: string[]; scope?: string }) {
  const [done, tick] = useTicks<number>(scope, 'steps', (i) => i < steps.length)
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    const take = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { lock = l }, () => {}) }
    take()
    document.addEventListener('visibilitychange', take)
    return () => { document.removeEventListener('visibilitychange', take); void lock?.release() }
  }, [])
  const total = steps.length
  const toggle = (i: number) => {
    if (!done.has(i) && done.size + 1 === total) celebrate('dish')
    tick(i)
  }
  return (
    <>
    {total > 0 && (
      <div className="progress">
        <p aria-live="polite">{t('{done} из {total} {steps}', { done: done.size, total, steps: total % 10 === 1 && total % 100 !== 11 ? t('шага') : t('шагов') })}</p>
        {/* Not <progress>: browsers do not animate its fill. */}
        <div className="track" role="progressbar" aria-label={t('Сделано шагов')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done.size}>
          <i style={{ scale: `${done.size / total} 1` }} />
        </div>
      </div>
    )}
    <ol className="steps">
      {steps.map((s, i) => {
        const times = splitTimes(s).filter((p) => typeof p !== 'string')
        return (
          <li key={i} className={done.has(i) ? 'ticked' : undefined}>
            <span className="step-box" aria-hidden="true">
              <span className="step-num">{i + 1}</span>
              <svg className="step-tick" viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            <label>
              <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} />
              <span><Struck text={s} /></span>
            </label>
            {times.length > 0 && <span className="timers">{times.map((t, k) => <Timer key={k} {...t} />)}</span>}
          </li>
        )
      })}
    </ol>
    </>
  )
}
