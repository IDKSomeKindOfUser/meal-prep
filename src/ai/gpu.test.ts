import { describe, expect, it } from 'vitest'
import { watchGpu } from './gpu'

/** A video chip that can be lost on purpose. */
function fakeChip() {
  let lose!: (info: { reason: string; message: string }) => void
  const events = new EventTarget()
  const sent: string[] = []
  const working: (() => void)[] = []
  const device = Object.assign(events, {
    createCommandEncoder() {
      const list: string[] = []
      return {
        beginComputePass: ({ label }: { label: string }) => { list.push(label) },
        copyBufferToBuffer: () => { list.push('copy') },
        finish: () => ({ list }),
      }
    },
    lost: new Promise((resolve) => { lose = resolve }),
    createBuffer: ({ size }: { size: number }) => ({ size, destroy() { sent.push('destroy') }, mapAsync: async () => { sent.push('map') } }),
    queue: {
      submit: (commands: { list: string[] }[]) => { sent.push(commands.map(({ list }) => list.join(' ')).join(' | ')) },
      writeBuffer: (_buffer: unknown, _offset: number, data: Uint8Array) => { sent.push(`write ${data[0]}`) },
      onSubmittedWorkDone: () => new Promise<void>((resolve) => { working.push(resolve) }),
    },
  })
  const adapter = {
    info: { vendor: 'arm', architecture: 'valhall', description: '' },
    limits: { maxBufferSize: 2 ** 30 },
    requestDevice: async () => device,
  }
  const chip = adapter as unknown as GPUAdapter
  /** The chip finishes what it has been given so far. */
  const finish = async () => {
    for (const done of working.splice(0)) done()
    await new Promise((resolve) => setTimeout(resolve))
  }
  return { chip, sent, lose, finish, fail: (message: string) => events.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message } })) }
}

describe('watching the video chip', () => {
  it('tells why the chip was lost, also when that comes after the error', async () => {
    const { chip, lose } = fakeChip()
    const watch = watchGpu(chip)
    const device = await chip.requestDevice()
    watch.stage('ответ')
    device.queue.submit([device.createCommandEncoder().finish()])
    device.queue.submit([device.createCommandEncoder().finish()])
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

  it('sends a long list of commands in short parts, in the same order', async () => {
    const { chip, sent, finish } = fakeChip()
    const watch = watchGpu(chip, 0, 2)
    const device = await chip.requestDevice()
    watch.stage('ответ')
    const encoder = device.createCommandEncoder()
    for (const label of ['a', 'b', 'c']) encoder.beginComputePass({ label })
    encoder.copyBufferToBuffer({} as GPUBuffer, 0, {} as GPUBuffer, 0, 4)
    for (const label of ['d', 'e']) encoder.beginComputePass({ label })
    device.queue.submit([encoder.finish()])
    await finish()
    expect(sent).toEqual(['a b', 'c copy d', 'e'])
    expect(await watch.report()).toContain('команд 3,')
  })

  it('sends a short step whole, until the next stage', async () => {
    const { chip, sent, finish } = fakeChip()
    const watch = watchGpu(chip, 0, 1)
    const device = await chip.requestDevice()
    const step = async () => {
      const encoder = device.createCommandEncoder()
      for (const label of ['a', 'b']) encoder.beginComputePass({ label })
      device.queue.submit([encoder.finish()])
      await finish()
    }
    watch.stage('ответ')
    watch.shortSteps()
    await step()
    expect(sent).toEqual(['a b'])
    watch.stage('ответ')
    await step()
    expect(sent).toEqual(['a b', 'a', 'b'])
  })

  it('gives the chip more only when it is done, and keeps the order of everything else', async () => {
    const { chip, sent, finish } = fakeChip()
    watchGpu(chip, 0, 1, 2)
    const device = await chip.requestDevice()
    const buffer = device.createBuffer({ size: 4, usage: 0 })
    const encoder = device.createCommandEncoder()
    for (const label of ['a', 'b', 'c', 'd']) encoder.beginComputePass({ label })
    device.queue.submit([encoder.finish()])
    const data = new Uint8Array([7])
    device.queue.writeBuffer(buffer, 0, data)
    data[0] = 8
    let mapped = false
    void buffer.mapAsync(1).then(() => { mapped = true })
    buffer.destroy()
    expect(sent).toEqual(['a', 'b'])
    await finish()
    expect(sent).toEqual(['a', 'b', 'c', 'd', 'write 7', 'map', 'destroy'])
    expect(mapped).toBe(true)
  })
})
