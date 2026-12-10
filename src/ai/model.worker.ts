import { MLCEngine } from '@mlc-ai/web-llm'
import { pickGreedily } from './greedy'
import { watchGpu } from './gpu'

const MODEL = 'Qwen3.5-2B-q4f16_1-MLC'

/** Without a job the model is only loaded. */
export interface ModelRequest { id: number; job?: { system: string; schema: string; maxTokens: number; text: string } }
export type ModelAnswer = { id: number } & ({ load: number } | { text: string } | { error: string })

const answer = (message: ModelAnswer) => self.postMessage(message)
const gpu = watchGpu()
let engine: MLCEngine | null = null

async function load(id: number): Promise<MLCEngine> {
  // The chip may be taken away while the model waits; the model is gone with it.
  if (engine && !gpu.isLost()) return engine
  gpu.stage('загрузка')
  const fresh = new MLCEngine({ initProgressCallback: ({ progress }) => answer({ id, load: progress }) })
  await fresh.reload(MODEL)
  // The text has been read by the first token; the rest are short steps.
  pickGreedily(fresh, gpu.shortSteps)
  return engine = fresh
}

async function work({ id, job }: ModelRequest) {
  try {
    const ready = await load(id)
    if (!job) return answer({ id, text: '' })
    // A model that is already in memory reports no progress of its own.
    answer({ id, load: 1 })
    gpu.stage('ответ')
    await ready.resetChat()
    const { choices } = await ready.chat.completions.create({
      messages: [{ role: 'system', content: job.system }, { role: 'user', content: job.text }],
      temperature: 0,
      max_tokens: job.maxTokens,
      response_format: { type: 'json_object', schema: job.schema },
      extra_body: { enable_thinking: false },
    })
    answer({ id, text: choices[0]?.message.content ?? '' })
  } catch (e) {
    answer({ id, error: `${String(e)} ${await gpu.report()}` })
  }
}

// One at a time: the model holds a single conversation.
let last = Promise.resolve()
self.onmessage = ({ data }: MessageEvent<ModelRequest>) => {
  last = last.then(() => work(data))
}
