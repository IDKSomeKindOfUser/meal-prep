const MB = 2 ** 20
const seconds = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',')

/** Follows the video chip, to tell why the model failed: its own error only says that a buffer is gone. */
export interface GpuWatch {
  /** Starts counting the commands of a new stage. */
  stage: (name: string) => void
  isLost: () => boolean
  /** Waits a moment, because the loss of the chip is announced after the error it causes. */
  report: () => Promise<string>
}

/** Call before the chip is first used. */
export function watchGpu(prototype: Pick<GPUAdapter, 'requestDevice'> = GPUAdapter.prototype, patience = 1000): GpuWatch {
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
