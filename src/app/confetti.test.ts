import { afterEach, describe, expect, it, vi } from 'vitest'
import vercel from '../../vercel.json'

const fire = vi.fn()
const create = vi.fn((_canvas?: unknown, _options?: { useWorker?: boolean }) => fire)
const shared = Object.assign(vi.fn(), { create, shapeFromText: vi.fn(() => ({})) })
vi.mock('canvas-confetti', () => ({ default: shared }))

afterEach(() => vi.unstubAllGlobals())

describe('Конфетти', () => {
  it('рисуются без фонового скрипта: политика сайта не пускает скрипт из памяти', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('document', { documentElement: {} })
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '#ff8a65' }))
    const { celebrate } = await import('./confetti')
    celebrate('dish')
    await vi.waitFor(() => expect(fire).toHaveBeenCalled())
    expect(create.mock.calls[0]?.[1]?.useWorker).toBe(false)
    // The shared instance of the library always asks for a worker.
    expect(shared).not.toHaveBeenCalled()
    const policy = vercel.headers[0]!.headers.find((h) => h.key === 'Content-Security-Policy')!.value
    expect(policy).toMatch(/worker-src 'self'(;|$)/)
  })
})
