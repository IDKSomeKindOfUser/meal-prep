const MB = 2 ** 20
const seconds = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',')

/** Compute passes sent to the video chip at once. Eight slow a computer down by a fifth, one doubles the time. */
const PASSES = 8

/** Follows the video chip, to tell why the model failed: its own error only says that a buffer is gone. */
export interface GpuWatch {
  /** Starts counting the commands of a new stage. */
  stage: (name: string) => void
  isLost: () => boolean
  /** Waits a moment, because the loss of the chip is announced after the error it causes. */
  report: () => Promise<string>
}

/**
 * Sends long command lists in parts of a few compute passes. WebLLM puts the whole reading of a text into one list,
 * and phones turn the video chip off when a list takes too long.
 */
function split(device: GPUDevice, passes: number) {
  const parts = new WeakMap<GPUCommandBuffer, GPUCommandBuffer[]>()
  const createCommandEncoder = device.createCommandEncoder.bind(device)
  device.createCommandEncoder = (descriptor) => {
    const first = createCommandEncoder(descriptor)
    const finish = first.finish.bind(first)
    const beginComputePass = first.beginComputePass.bind(first)
    const copy = first.copyBufferToBuffer.bind(first) as (...args: unknown[]) => void
    const done: GPUCommandBuffer[] = []
    /** The part being filled; null means the first one. */
    let extra: GPUCommandEncoder | null = null
    let count = 0
    first.beginComputePass = (options) => {
      if (count === passes) {
        done.push(extra ? extra.finish() : finish())
        extra = createCommandEncoder(descriptor)
        count = 0
      }
      count++
      return extra ? extra.beginComputePass(options) : beginComputePass(options)
    }
    first.copyBufferToBuffer = (...args: unknown[]) => {
      if (extra) (extra.copyBufferToBuffer as (...args: unknown[]) => void)(...args)
      else copy(...args)
    }
    first.finish = (options) => {
      const last = extra ? extra.finish(options) : finish(options)
      parts.set(last, [...done, last])
      return last
    }
    return first
  }
  const submit = device.queue.submit.bind(device.queue)
  device.queue.submit = (commands) => {
    for (const list of commands) for (const part of parts.get(list) ?? [list]) submit([part])
  }
}

/** Call before the chip is first used. */
export function watchGpu(prototype: Pick<GPUAdapter, 'requestDevice'> = GPUAdapter.prototype, patience = 1000, passes = PASSES): GpuWatch {
  let name = ''
  let start = 0
  let batches = 0
  let lastBatch = 0
  let chip = ''
  let memory = 0
  let peak = 0
  let failure = ''
  let lost: GPUDeviceLostInfo | null = null
  let loss: Promise<unknown> = Promise.resolve()

  function follow(device: GPUDevice) {
    memory = peak = 0
    failure = ''
    lost = null
    loss = device.lost.then((info) => { lost = info })
    device.addEventListener('uncapturederror', ({ error }) => { failure ||= error.message })
    const createBuffer = device.createBuffer.bind(device)
    device.createBuffer = (descriptor) => {
      const buffer = createBuffer(descriptor)
      peak = Math.max(peak, memory += buffer.size)
      const destroy = buffer.destroy.bind(buffer)
      let alive = true
      buffer.destroy = () => {
        if (alive) memory -= buffer.size
        alive = false
        destroy()
      }
      return buffer
    }
    const submit = device.queue.submit.bind(device.queue)
    device.queue.submit = (commands) => {
      batches++
      lastBatch = performance.now()
      submit(commands)
    }
    // After the counting, so that every part counts.
    split(device, passes)
  }

  const requestDevice = prototype.requestDevice
  prototype.requestDevice = async function (this: GPUAdapter, descriptor) {
    const device = await requestDevice.call(this, descriptor)
    const { vendor, architecture, description } = this.info
    chip = `${[vendor, architecture, description].filter(Boolean).join(' ') || 'неизвестен'}, буфер до ${Math.floor(this.limits.maxBufferSize / MB)} МБ`
    follow(device)
    return device
  }

  return {
    stage: (next) => { name = next; start = performance.now(); batches = 0 },
    isLost: () => lost !== null,
    async report() {
      const now = performance.now()
      await Promise.race([loss, new Promise((resolve) => setTimeout(resolve, patience))])
      return [
        lost ? `Видеочип отключился: ${lost.reason}, ${lost.message || 'без пояснения'}.` : 'Видеочип не отключался.',
        failure && `Ошибка чипа: ${failure}.`,
        `Этап: ${name}, ${seconds(now - start)} с, команд ${batches}${batches ? `, последняя ${seconds(now - lastBatch)} с назад` : ''}.`,
        `Видеопамять: ${Math.ceil(memory / MB)} МБ, наибольшая ${Math.ceil(peak / MB)} МБ.`,
        `Видеочип: ${chip || 'не запускался'}.`,
      ].filter(Boolean).join(' ')
    },
  }
}
