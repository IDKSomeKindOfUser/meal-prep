import { describe, expect, it } from 'vitest'
import { watchGpu } from './gpu'

/** A video chip that can be lost on purpose. */
function fakeChip() {
  let lose!: (info: { reason: string; message: string }) => void
  const events = new EventTarget()
  const device = Object.assign(events, {
    lost: new Promise((resolve) => { lose = resolve }),
    createBuffer: ({ size }: { size: number }) => ({ size, destroy() {} }),
    queue: { submit() {} },
  })
  const adapter = {
    info: { vendor: 'arm', architecture: 'valhall', description: '' },
    limits: { maxBufferSize: 2 ** 30 },
    requestDevice: async () => device,
  }
  const chip = adapter as unknown as GPUAdapter
  return { chip, lose, fail: (message: string) => events.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message } })) }
}

describe('watching the video chip', () => {
  it('tells why the chip was lost, also when that comes after the error', async () => {
    const { chip, lose } = fakeChip()
    const watch = watchGpu(chip)
    const device = await chip.requestDevice()
    watch.stage('ответ')
    device.queue.submit([])
    device.queue.submit([])
    const report = watch.report()
    lose({ reason: 'unknown', message: 'Out of memory' })
    expect(await report).toContain('Видеочип отключился: unknown, Out of memory.')
    expect(await report).toContain('Этап: ответ, 0,0 с, команд 2,')
    expect(await report).toContain('Видеочип: arm valhall, буфер до 1024 МБ.')
    expect(watch.isLost()).toBe(true)
  })

  it('counts the memory once per buffer', async () => {
    const { chip } = fakeChip()
    const watch = watchGpu(chip, 0)
    const device = await chip.requestDevice()
    const buffer = device.createBuffer({ size: 3 * 2 ** 20, usage: 0 })
    device.createBuffer({ size: 2 ** 20, usage: 0 })
    buffer.destroy()
    buffer.destroy()
    expect(await watch.report()).toContain('Видеопамять: 1 МБ, наибольшая 4 МБ.')
  })

  it('keeps the first error of the chip and says when the chip is still there', async () => {
    const { chip, fail } = fakeChip()
    const watch = watchGpu(chip, 0)
    await chip.requestDevice()
    fail('Buffer is too big')
    fail('Buffer is invalid')
    expect(await watch.report()).toContain('Видеочип не отключался. Ошибка чипа: Buffer is too big.')
    expect(watch.isLost()).toBe(false)
  })
})
