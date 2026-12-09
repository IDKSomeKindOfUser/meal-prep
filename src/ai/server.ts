import { AiError, type Adapter } from './ai'

const TIMEOUT = 30_000

/** `token` returns the key of the signed-in user. */
export function makeServer(token: () => Promise<string | null>, send: typeof fetch = (...args) => fetch(...args)): Adapter {
  return {
    ready: async () => true,
    async parse(task, text, { signal } = {}) {
      const key = await token().catch(() => { throw new AiError('offline') })
      if (!key) throw new AiError('signin')
      const timeout = AbortSignal.timeout(TIMEOUT)
      const response = await send('/api/ai', {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ task: task.id, text }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }).catch(() => { throw new AiError('offline') })
      if (response.status === 401) throw new AiError('signin')
      if (response.status === 400) throw new AiError('too-long')
      if (response.status === 429) throw new AiError('busy')
      if (!response.ok) throw new AiError('failed')
      return (await response.json() as { text: string }).text
    },
  }
}
