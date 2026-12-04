import type { PlanAnswer, PlanRequest } from './planner.worker'

let worker: Worker | null = null
let next = 0
const waiting = new Map<number, { resolve: (answer: PlanAnswer) => void; reject: (error: Error) => void }>()

/** Drops the worker after a failure, so that the next build starts a clean one. */
function fail(error: Error) {
  worker?.terminate()
  worker = null
  for (const { reject } of waiting.values()) reject(error)
  waiting.clear()
}

/** One worker stays alive between builds: starting it and loading the recipes again took longer than the search. */
function planner(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./planner.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<{ id: number; answer: PlanAnswer }>) => {
    const job = waiting.get(data.id)
    waiting.delete(data.id)
    job?.resolve(data.answer)
  }
  worker.onerror = (e) => fail(new Error(e.message))
  worker.onmessageerror = () => fail(new Error('The answer of the planner could not be read.'))
  return worker
}

/** Runs the search off the main thread: a month can take seconds. */
export function buildMenu(request: PlanRequest): Promise<PlanAnswer> {
  return new Promise((resolve, reject) => {
    const id = next++
    waiting.set(id, { resolve, reject })
    planner().postMessage({ id, request })
  })
}
