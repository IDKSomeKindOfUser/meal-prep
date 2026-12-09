import { describe, expect, it, vi } from 'vitest'
import { AiError, makeAi, MAX_TEXT, readJson, type Adapter, type Task } from './ai'
import { isSupported } from './device'
import { makeServer } from './server'

const task: Task = { id: 'recipe', system: 'Выпиши продукты.', schema: { type: 'object' }, maxTokens: 100 }

/** Answers with the text, or fails with the error. */
const stub = (answer: string | Error, ready = true) => ({
  ready: async () => ready,
  parse: vi.fn<Adapter['parse']>(async () => {
    if (answer instanceof Error) throw answer
    return answer
  }),
})
const kind = (promise: Promise<unknown>) => promise.then(() => 'no error', (e: unknown) => (e instanceof AiError ? e.kind : e))

describe('choosing where the text is read', () => {
  it('takes the device when the model is there, and keeps the text off the server', async () => {
    const server = stub('{"a":2}')
    expect(await makeAi(stub('{"a":1}'), server).parse(task, 'борщ')).toEqual({ value: { a: 1 }, source: 'device' })
    expect(server.parse).not.toHaveBeenCalled()
  })

  it('takes the server when the device is not ready', async () => {
    const device = stub('{"a":1}', false)
    expect(await makeAi(device, stub('{"a":2}')).parse(task, 'борщ')).toEqual({ value: { a: 2 }, source: 'server' })
    expect(device.parse).not.toHaveBeenCalled()
  })

  it.each([['fails', new Error('device lost')], ['answers with cut JSON', '{"a":']])('takes the server when the device %s', async (_, answer) => {
    expect(await makeAi(stub(answer), stub('{"a":2}')).parse(task, 'борщ')).toEqual({ value: { a: 2 }, source: 'server' })
  })

  it('tells why when both fail', async () => {
    expect(await kind(makeAi(stub(new Error('device lost')), stub(new AiError('signin'))).parse(task, 'борщ'))).toBe('signin')
    expect(await kind(makeAi(stub('нет'), stub('нет')).parse(task, 'борщ'))).toBe('failed')
    expect(await kind(makeAi(stub('', false), stub('', false)).parse(task, 'борщ'))).toBe('unavailable')
  })

  it('does not go on to the server after the user cancels', async () => {
    const abort = new AbortController()
    const device: Adapter = { ready: async () => true, parse: async () => { abort.abort(); throw abort.signal.reason } }
    const server = stub('{}')
    await expect(makeAi(device, server).parse(task, 'борщ', { signal: abort.signal })).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }))
    expect(server.parse).not.toHaveBeenCalled()
  })

  it('refuses a text that is too long before any model sees it', async () => {
    const device = stub('{}')
    expect(await kind(makeAi(device, stub('{}')).parse(task, 'я'.repeat(MAX_TEXT + 1)))).toBe('too-long')
    expect(device.parse).not.toHaveBeenCalled()
  })
})

describe('the answer of a model', () => {
  it.each([
    ['plain JSON', '{"a":1}'],
    ['JSON after an empty thought', '<think>\n\n</think>\n\n{"a":1}'],
    ['JSON in a code block', '```json\n{"a":1}\n```'],
  ])('reads %s', (_, raw) => expect(readJson(raw)).toEqual({ a: 1 }))

  it('throws on a thought that never ended', () => expect(() => readJson('<think>{"a":1}')).toThrow())
})

describe('the device', () => {
  const gpu = (features: string[] | null) => ({ gpu: { requestAdapter: async () => (features ? { features: new Set(features) } : null) } }) as unknown as Navigator

  it('does not fit without WebGPU, without a video chip or without 16-bit numbers', async () => {
    expect(await isSupported({} as Navigator)).toBe(false)
    expect(await isSupported(gpu(null))).toBe(false)
    expect(await isSupported(gpu([]))).toBe(false)
  })

  it('fits with all of them', async () => expect(await isSupported(gpu(['shader-f16']))).toBe(true))
})

describe('the server', () => {
  const answer = (status: number, body: unknown = {}) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))

  it('sends only the name of the task and the text, as the signed-in user', async () => {
    const send = answer(200, { text: '{"a":1}' })
    expect(await makeServer(async () => 'token', send).parse(task, 'борщ')).toBe('{"a":1}')
    const [url, init] = send.mock.calls[0]!
    expect(url).toBe('/api/ai')
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer token')
    expect(JSON.parse(String(init?.body))).toEqual({ task: 'recipe', text: 'борщ' })
  })

  it('asks to sign in without sending anything', async () => {
    const send = answer(200)
    expect(await kind(makeServer(async () => null, send).parse(task, 'борщ'))).toBe('signin')
    expect(send).not.toHaveBeenCalled()
  })

  it.each([[401, 'signin'], [400, 'too-long'], [429, 'busy'], [404, 'failed'], [500, 'failed']])('explains status %i', async (status, want) => {
    expect(await kind(makeServer(async () => 'token', answer(status)).parse(task, 'борщ'))).toBe(want)
  })

  it('explains a lost connection', async () => {
    expect(await kind(makeServer(async () => 'token', async () => { throw new TypeError('Failed to fetch') }).parse(task, 'борщ'))).toBe('offline')
  })
})
