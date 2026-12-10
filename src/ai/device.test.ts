import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiError } from './ai'
import { device, IDLE, RETRY } from './device'
import type { ModelAnswer, ModelRequest } from './model.worker'

const workers: FakeWorker[] = []
/** Answers at once unless told to keep silent. */
class FakeWorker {
  static silent = false
  /** How many answers from now on are errors. */
  static broken = 0
  onmessage?: (event: { data: ModelAnswer }) => void
  terminate = vi.fn()
  constructor() { workers.push(this) }
  postMessage({ id }: ModelRequest) {
    if (FakeWorker.broken-- > 0) this.onmessage?.({ data: { id, error: 'device lost' } })
    else if (!FakeWorker.silent) this.onmessage?.({ data: { id, text: '{}' } })
  }
}
const ask = () => device.parse({ id: 'trial', system: '', schema: {}, maxTokens: 1 }, 'борщ')

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); FakeWorker.silent = false; FakeWorker.broken = 0 })

describe('the memory of the video chip', () => {
  it('is freed after a pause, but not while the model works', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('Worker', FakeWorker)
    await ask()
    vi.advanceTimersByTime(IDLE - 1)
    await ask()
    vi.advanceTimersByTime(IDLE - 1)
    expect(workers).toHaveLength(1)
    FakeWorker.silent = true
    void ask()
    vi.advanceTimersByTime(IDLE * 2)
    expect(workers[0]?.terminate).not.toHaveBeenCalled()
    workers[0]?.onmessage?.({ data: { id: 2, text: '{}' } })
    vi.advanceTimersByTime(IDLE)
    expect(workers[0]?.terminate).toHaveBeenCalledOnce()
  })
})

describe('a model that breaks off', () => {
  const attempt = async (broken: number, signal?: AbortSignal) => {
    vi.useFakeTimers()
    vi.stubGlobal('Worker', FakeWorker)
    FakeWorker.broken = broken
    // A worker of the test before may still be there: only the new ones are counted.
    const result = device.parse({ id: 'trial', system: '', schema: {}, maxTokens: 1 }, 'борщ', { signal }).catch((e: unknown) => e)
    const before = workers.length
    await vi.advanceTimersByTimeAsync(RETRY)
    return { result: await result, restarted: workers.length - before }
  }
  it('is started afresh', async () => expect(await attempt(1)).toEqual({ result: '{}', restarted: 1 }))
  it('is not started for the third time, and the reason is kept', async () => {
    const { result, restarted } = await attempt(2)
    expect(restarted).toBe(1)
    expect(result).toBeInstanceOf(AiError)
    expect(result).toMatchObject({ kind: 'chip', cause: { message: 'device lost' } })
  })
  it('stays off when the user has stopped it meanwhile', async () => {
    const abort = new AbortController()
    queueMicrotask(() => abort.abort())
    expect((await attempt(1, abort.signal)).restarted).toBe(0)
  })
})
