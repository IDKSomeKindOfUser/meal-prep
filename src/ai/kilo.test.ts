import { describe, expect, it, vi } from 'vitest'
import { AiError, type Task } from './ai'
import { KILO_MODEL, KILO_URL, makeKilo } from './kilo'

const task: Task = { id: 'recipe', system: 'Выпиши продукты.', schema: { type: 'object' }, maxTokens: 100 }
const kind = (promise: Promise<unknown>) => promise.then(() => 'no error', (e: unknown) => (e instanceof AiError ? e.kind : e))
const reply = (content: unknown, finish = 'stop') => ({ choices: [{ finish_reason: finish, message: { role: 'assistant', content } }] })
const answer = (status: number, body: unknown = reply('{"a":1}')) =>
  vi.fn<typeof fetch>(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))

describe('the Kilo gateway', () => {
  it('sends the instruction, the text and the schema, without a key and without thinking', async () => {
    const send = answer(200)
    expect(await makeKilo(send).parse(task, 'борщ')).toBe('{"a":1}')
    const [url, init] = send.mock.calls[0]!
    expect(url).toBe(KILO_URL)
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('authorization')).toBeNull()
    expect(JSON.parse(String(init?.body))).toEqual({
      model: KILO_MODEL,
      reasoning: { enabled: false },
      max_tokens: 100,
      messages: [{ role: 'system', content: 'Выпиши продукты.' }, { role: 'user', content: 'борщ' }],
      response_format: { type: 'json_schema', json_schema: { name: 'recipe', strict: true, schema: { type: 'object' } } },
    })
  })

  it('is always ready: it needs no download and no sign-in', async () => {
    expect(await makeKilo(answer(200)).ready()).toBe(true)
  })

  it.each([[429, 'busy'], [413, 'too-long'], [400, 'failed'], [404, 'failed'], [500, 'failed'], [503, 'failed']])('explains status %i', async (status, want) => {
    expect(await kind(makeKilo(answer(status, { error: { message: 'x' } })).parse(task, 'борщ'))).toBe(want)
  })

  it.each([
    ['an empty answer', reply('')],
    ['a blank answer', reply('  \n')],
    ['no answer', reply(null)],
    ['an answer cut by the token limit', reply('{"a":', 'length')],
    ['an error inside a 200', { error: { message: 'Provider returned error', code: 429 } }],
    ['no choices', { choices: [] }],
    ['not JSON at all', '<html>oops</html>'],
  ])('fails on %s', async (_, body) => {
    expect(await kind(makeKilo(answer(200, body)).parse(task, 'борщ'))).toBe('failed')
  })

  it('explains a lost connection and a timeout', async () => {
    expect(await kind(makeKilo(async () => { throw new TypeError('Failed to fetch') }).parse(task, 'борщ'))).toBe('offline')
    expect(await kind(makeKilo(async () => { throw new DOMException('timed out', 'TimeoutError') }).parse(task, 'борщ'))).toBe('offline')
  })

  it('stops the request when the person cancels', async () => {
    const send = answer(200)
    const cancel = new AbortController()
    await makeKilo(send).parse(task, 'борщ', { signal: cancel.signal })
    const signal = send.mock.calls[0]![1]!.signal!
    expect(signal.aborted).toBe(false)
    cancel.abort()
    expect(signal.aborted).toBe(true)
  })
})
