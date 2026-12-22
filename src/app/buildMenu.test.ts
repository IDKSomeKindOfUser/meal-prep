import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlanAnswer, PlanRequest } from './planner.worker'

class FakeWorker {
  static made: FakeWorker[] = []
  onmessage: ((e: { data: { id: number; answer: PlanAnswer } }) => void) | null = null
  onerror: ((e: { message: string }) => void) | null = null
  onmessageerror: (() => void) | null = null
  postMessage = vi.fn<(message: { id: number; request: PlanRequest }) => void>()
  terminate = vi.fn()

  constructor() {
    FakeWorker.made.push(this)
  }

  /** Answers the request that was posted under the number `call`. */
  answer(call: number, answer: PlanAnswer) {
    this.onmessage!({ data: { id: this.postMessage.mock.calls[call]![0].id, answer } })
  }
}

// The worker only carries these through, so their contents do not matter.
const request = (name: string) => ({ name }) as unknown as PlanRequest
const answer = (name: string) => ({ name }) as unknown as PlanAnswer

// The module keeps its worker between calls, so every test imports it anew.
let buildMenu: typeof import('./buildMenu').buildMenu

beforeEach(async () => {
  FakeWorker.made = []
  vi.stubGlobal('Worker', FakeWorker)
  vi.resetModules()
  ;({ buildMenu } = await import('./buildMenu'))
})

afterEach(() => vi.unstubAllGlobals())

describe('Сборка меню через worker', () => {
  it('отдаёт ответ, пришедший не по порядку, своему запросу', async () => {
    const first = buildMenu(request('первый'))
    const second = buildMenu(request('второй'))
    const worker = FakeWorker.made[0]!

    worker.answer(1, answer('на второй'))
    worker.answer(0, answer('на первый'))

    await expect(first).resolves.toEqual(answer('на первый'))
    await expect(second).resolves.toEqual(answer('на второй'))
  })

  it('держит один worker на несколько запросов, в том числе после ответа', async () => {
    const first = buildMenu(request('первый'))
    void buildMenu(request('второй'))
    FakeWorker.made[0]!.answer(0, answer('на первый'))
    await first
    void buildMenu(request('третий'))

    expect(FakeWorker.made).toHaveLength(1)
    expect(FakeWorker.made[0]!.postMessage.mock.calls.map(([message]) => message.request))
      .toEqual([request('первый'), request('второй'), request('третий')])
  })

  it.each([
    ['ошибки worker', (worker: FakeWorker) => worker.onerror!({ message: 'сломался' }), 'сломался'],
    ['нечитаемого ответа', (worker: FakeWorker) => worker.onmessageerror!(), 'The answer of the planner could not be read.'],
  ])('после %s отклоняет всех ожидающих и запускает новый worker', async (_, breakWorker, message) => {
    const pending = Promise.allSettled([buildMenu(request('первый')), buildMenu(request('второй'))])
    const broken = FakeWorker.made[0]!

    breakWorker(broken)

    const rejected = { status: 'rejected', reason: new Error(message) }
    expect(await pending).toEqual([rejected, rejected])
    expect(broken.terminate).toHaveBeenCalledOnce()

    const next = buildMenu(request('третий'))
    expect(FakeWorker.made).toHaveLength(2)
    FakeWorker.made[1]!.answer(0, answer('на третий'))
    await expect(next).resolves.toEqual(answer('на третий'))
  })
})
