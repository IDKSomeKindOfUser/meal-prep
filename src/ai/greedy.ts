import type { MLCEngine } from '@mlc-ai/web-llm'

/** The most likely token; `mask` has a bit for every token that the grammar allows. -1: none is allowed. */
export function best(logits: ArrayLike<number>, mask: Int32Array | null): number {
  let found = -1, top = -Infinity
  for (let i = 0; i < logits.length; i++) {
    const value = logits[i]!
    if (value > top && (!mask || (mask[i >> 5]! >>> (i & 31)) & 1)) { top = value; found = i }
  }
  return found
}

/** Private parts of WebLLM 0.2.89, which is why its version is pinned. */
interface Pipeline {
  sampleFromRawLogits(logits: unknown, config?: { response_format?: unknown }): Promise<number>
  isGrammarConstrained(format: unknown): boolean
  updateLogitsOnCPU(logits: unknown): void
  grammarMatcher: { getNextTokenBitmask(): Promise<ArrayLike<number>> }
  logitsOnCPU: { toArray(): ArrayLike<number> }
  tvm: { beginScope(): void; endScope(): void }
  device: { sync(): Promise<void> }
}

/**
 * WebLLM sorts the whole vocabulary on the video chip for every token, even at temperature 0: 4 buffers of 121 MB
 * that a phone has no room for. This picks the token on the processor instead, and calls `picked` after each one.
 */
export function pickGreedily(engine: MLCEngine, picked: () => void) {
  const pipelines = (engine as unknown as { loadedModelIdToPipeline?: Map<string, Pipeline> }).loadedModelIdToPipeline
  for (const p of pipelines?.values() ?? []) {
    const known = [p.sampleFromRawLogits, p.isGrammarConstrained, p.updateLogitsOnCPU].every((f) => typeof f === 'function')
    if (!known) continue
    p.sampleFromRawLogits = async (logits, config) => {
      const mask = p.isGrammarConstrained(config?.response_format) ? Int32Array.from(await p.grammarMatcher.getNextTokenBitmask()) : null
      p.tvm.beginScope()
      p.updateLogitsOnCPU(logits)
      p.tvm.endScope()
      await p.device.sync()
      const token = best(p.logitsOnCPU.toArray(), mask)
      if (token < 0) throw new Error('The grammar allows no token')
      picked()
      return token
    }
  }
}
