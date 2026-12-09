import { afterEach, describe, expect, it, vi } from 'vitest'
import { device, IDLE } from './device'
import type { ModelAnswer, ModelRequest } from './model.worker'

const workers: FakeWorker[] = []
/** Answers at once unless told to keep silent. */
class FakeWorker {
  static silent = false
  onmessage?: (event: { data: ModelAnswer }) => void
  terminate = vi.fn()
  constructor() { workers.push(this) }
  postMessage({ id }: ModelRequest) {
    if (!FakeWorker.silent) this.onmessage?.({ data: { id, text: '{}' } })
  }
}
const ask = () => device.parse({ id: 'trial', system: '', schema: {}, maxTokens: 1 }, 'борщ')

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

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
