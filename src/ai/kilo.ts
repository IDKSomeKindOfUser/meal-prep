import { AiError, type Adapter } from './ai'

export const KILO_URL = 'https://ai-gateway.kilo.ai/api/v1/chat/completions'
export const KILO_MODEL = 'nvidia/nemotron-3.5-super-vl:free'
const TIMEOUT = 30_000

interface Reply { choices?: { finish_reason?: string; message?: { content?: string | null } }[] }

/** Kilo AI Gateway: free models need no key, 200 requests an hour from one IP, then 429. Thinking is off: with it the answer often runs out of tokens. */
export function makeKilo(send: typeof fetch = (...args) => fetch(...args)): Adapter {
  return {
    ready: async () => true,
    async parse(task, text, { signal } = {}) {
      const timeout = AbortSignal.timeout(TIMEOUT)
      const response = await send(KILO_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: KILO_MODEL,
          reasoning: { enabled: false },
          max_tokens: task.maxTokens,
          messages: [{ role: 'system', content: task.system }, { role: 'user', content: text }],
          response_format: { type: 'json_schema', json_schema: { name: task.id, strict: true, schema: task.schema } },
        }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }).catch((e: unknown) => { throw new AiError('offline', e) })
      if (response.status === 429) throw new AiError('busy')
      if (response.status === 413) throw new AiError('too-long')
      if (!response.ok) throw new AiError('failed', response.status)
      const reply = await response.json().catch((e: unknown) => { throw new AiError('failed', e) }) as Reply
      const choice = reply.choices?.[0]
      const content = choice?.message?.content
      if (!content?.trim() || choice?.finish_reason === 'length') throw new AiError('failed', reply)
      return content
    },
  }
}
