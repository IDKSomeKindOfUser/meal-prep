import { t } from '../app/i18n'
/** What a model has to make of a text. The id is all the server gets: it keeps its own copy of the tasks. */
export interface Task { id: string; system: string; schema: object; maxTokens: number }
/** Where the text was read. */
export type Source = 'device' | 'server'
export interface Progress {
  signal?: AbortSignal
  /** From 0 to 1, while the model loads. */
  onLoad?: (done: number) => void
}
export interface Adapter {
  ready: () => Promise<boolean>
  /** Returns the answer as the model wrote it. */
  parse: (task: Task, text: string, progress?: Progress) => Promise<string>
}

/** Characters. Longer texts do not fit into the model together with the answer. */
export const MAX_TEXT = 4000

const MESSAGES = {
  'too-long': t('Текст слишком длинный, сократите его до {n} знаков.', { n: MAX_TEXT }),
  unavailable: t('На этом устройстве нейросеть недоступна.'),
  signin: t('Войдите в аккаунт, чтобы нейросеть работала через сервер.'),
  busy: t('Слишком много запросов. Попробуйте позже.'),
  offline: t('Нейросеть не отвечает. Проверьте сеть и попробуйте ещё раз.'),
  chip: t('Видеочип не справился с нейросетью. Закройте другие вкладки и приложения и попробуйте ещё раз.'),
  failed: t('Нейросеть не справилась с текстом. Попробуйте ещё раз или напишите иначе.'),
}

/** A failure with a message for the user. */
export class AiError extends Error {
  /** `cause`: what exactly has happened, for a bug report. */
  constructor(readonly kind: keyof typeof MESSAGES, cause?: unknown) {
    super(MESSAGES[kind], { cause })
  }
}

/** Qwen writes an empty thought before the answer even when thinking is off. */
export function readJson(raw: string): unknown {
  const fence = '```'
  return JSON.parse(raw.replace(/^\s*<think>[\s\S]*?<\/think>/, '').trim()
    .replace(new RegExp(`^${fence}(?:json)?\\s*([\\s\\S]*?)\\s*${fence}$`), '$1'))
}

/** Reads the text on the device, or on the server when the device cannot. The value has only been parsed, not checked. */
export function makeAi(device: Adapter, server: Adapter) {
  return {
    async parse(task: Task, text: string, progress: Progress = {}): Promise<{ value: unknown; source: Source }> {
      if (text.length > MAX_TEXT) throw new AiError('too-long')
      let error = new AiError('unavailable')
      for (const [source, adapter] of [['device', device], ['server', server]] as const) {
        try {
          if (!await adapter.ready()) continue
          progress.signal?.throwIfAborted()
          return { value: readJson(await adapter.parse(task, text, progress)), source }
        } catch (e) {
          progress.signal?.throwIfAborted()
          error = e instanceof AiError ? e : new AiError('failed')
        }
      }
      throw error
    },
  }
}
