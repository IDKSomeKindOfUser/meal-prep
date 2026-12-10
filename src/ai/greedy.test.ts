import { describe, expect, it } from 'vitest'
import { best } from './greedy'

describe('the next token', () => {
  it('is the most likely one', () => expect(best([-3, -1, -2], null)).toBe(1))
  it('is one that the grammar allows', () => {
    const logits = Array.from({ length: 70 }, (_, i) => i)
    expect(best(logits, Int32Array.from([0, 1 << 31, 0]))).toBe(63)
    expect(best(logits, Int32Array.from([-1, 0, 0]))).toBe(31)
  })
  it('is none when the grammar allows none or the numbers are broken', () => {
    expect(best([1, 2], Int32Array.from([0]))).toBe(-1)
    expect(best([NaN, NaN], null)).toBe(-1)
  })
})
