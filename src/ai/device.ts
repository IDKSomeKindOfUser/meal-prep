import type { Adapter, Progress } from './ai'
import type { ModelAnswer, ModelRequest } from './model.worker'

/** Megabytes to download. */
export const MODEL_SIZE = 1083

const DOWNLOADED = 'ai-model'
/** The names come from WebLLM. */
const MODEL_CACHE = 'webllm/model'
const WEBLLM_CACHES = [MODEL_CACHE, 'webllm/config', 'webllm/wasm']

/** The build of the model needs 16-bit numbers on the video chip. */
export async function isSupported(nav: Navigator = navigator): Promise<boolean> {
  try {
    const chip = await (nav.gpu as GPU | undefined)?.requestAdapter()
    return chip?.features.has('shader-f16') ?? false
  } catch {
    return false
  }
}

/** The mark alone is not enough: the browser may drop the files when it runs out of space. */
export const isDownloaded = async () => localStorage.getItem(DOWNLOADED) !== null && await caches.has(MODEL_CACHE)

/** Milliseconds without work after which the model leaves the memory of the video chip: it holds 2 GB there. */
export const IDLE = 60_000

let worker: Worker | null = null
let idle: ReturnType<typeof setTimeout> | undefined
let next = 0
const waiting = new Map<number, { resolve: (text: string) => void; reject: (reason: unknown) => void; onLoad?: (done: number) => void }>()

/** Also frees the memory of the video chip. */
function stop(reason: unknown) {
  clearTimeout(idle)
  worker?.terminate()
  worker = null
  for (const { reject } of waiting.values()) reject(reason)
  waiting.clear()
}

function model(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<ModelAnswer>) => {
    if ('load' in data) waiting.get(data.id)?.onLoad?.(data.load)
    else if ('error' in data) stop(new Error(data.error))
    else {
      waiting.get(data.id)?.resolve(data.text)
      waiting.delete(data.id)
      if (waiting.size === 0) idle = setTimeout(() => stop(new Error('The model was idle')), IDLE)
    }
  }
  worker.onerror = (e) => stop(new Error(e.message))
  return worker
}

function run(request: Omit<ModelRequest, 'id'>, { signal, onLoad }: Progress = {}): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    clearTimeout(idle)
    const id = next++
    const cancel = () => stop(signal?.reason)
    const settle = <T,>(done: (value: T) => void) => (value: T) => { signal?.removeEventListener('abort', cancel); done(value) }
    signal?.addEventListener('abort', cancel)
    waiting.set(id, { resolve: settle(resolve), reject: settle(reject), onLoad })
    model().postMessage({ id, ...request } satisfies ModelRequest)
  })
}

/** Downloads the model. What has arrived before a cancel stays, the next try goes on from there. */
export async function download(progress: Progress) {
  // Asks the browser not to drop the files; it may refuse, the model works anyway.
  await navigator.storage?.persist?.().catch(() => false)
  await run({}, progress)
  localStorage.setItem(DOWNLOADED, '1')
}

/** Frees the space on the disk and the memory of the video chip. */
export async function remove() {
  stop(new Error('The model was deleted'))
  localStorage.removeItem(DOWNLOADED)
  await Promise.all(WEBLLM_CACHES.map((name) => caches.delete(name)))
}

export const device: Adapter = {
  ready: async () => await isDownloaded() && await isSupported(),
  parse: ({ system, schema, maxTokens }, text, progress) => run({ job: { system, schema: JSON.stringify(schema), maxTokens, text } }, progress),
}
