export const LANGS = ['ru', 'en'] as const
export type Lang = (typeof LANGS)[number]
/** Each language by its own name, so that it is found on a screen in any other. */
export const LANG_NAMES: Record<Lang, string> = { ru: 'Русский', en: 'English' }

function load(): Lang {
  try {
    return LANGS.find((l) => l === localStorage.getItem('lang')) ?? 'ru'
  } catch {
    return 'ru'
  }
}
/** The language of this visit. Another one takes effect after the page reloads. */
export const lang = load()
/** For dates and numbers. */
export const LOCALE = lang === 'en' ? 'en-GB' : 'ru-RU'

let words: Record<string, string> = {}
let spices: Record<string, string> = {}
let recipeSteps: Record<string, string[]> = {}
let phrases: typeof import('./enPhrase') | undefined

/** Must finish before the modules with texts are imported, see main.tsx. */
export async function loadWords(): Promise<void> {
  if (lang !== 'en') return
  try {
    const [{ EN }, data] = await Promise.all([import('./en'), import('./enData')])
    recipeSteps = (await import('./enSteps')).STEPS
    phrases = await import('./enPhrase')
    words = { ...EN, ...data.DATA }
    spices = data.SPICES
  } catch { /* Without the network the texts stay Russian. */ }
}

/** `false` when the browser refuses to store: a reload would then lose the menu. */
export function saveLang(next: Lang): boolean {
  try {
    localStorage.setItem('lang', next)
    return true
  } catch {
    return false
  }
}

/** A text for the reader. The Russian text is the key; `{name}` is replaced from `values`. */
export function t(ru: string, values?: Record<string, string | number>): string {
  const text = words[ru] ?? ru
  return values ? text.replace(/\{(\w+)\}/g, (hole, name: string) => String(values[name] ?? hole)) : text
}

/** A phrase of the user, in the words the rules know. `names`: see `toRussian`. */
export const inRussian = (text: string, names?: [string, string][]): string => phrases?.toRussian(text, names) ?? text
/** Words of such a phrase, to be shown to the user. */
export const asSaid = (text: string): string => phrases?.toEnglish(text) ?? text

const PREFIX: Record<string, string> = { 'по желанию: ': 'optional: ', 'настоятельно рекомендуется: ': 'strongly recommended: ' }
/** The list of spices of a dish: each item and each note is translated alone. */
export function spiceText(ru: string): string {
  if (lang !== 'en') return ru
  return ru.split(/([,;]\s*)/).map((part, i) => {
    if (i % 2) return part
    const note = Object.keys(PREFIX).find((p) => part.startsWith(p))
    const rest = note ? part.slice(note.length) : part
    return `${note ? PREFIX[note] : ''}${spices[rest] ?? (rest === 'по желанию' ? 'optional' : rest)}`
  }).join('')
}

/** Steps of a built-in dish; own dishes and dishes without a translation stay as written. */
export function stepsOf(recipe: { id: string; steps: string[] }): string[] {
  const own = lang === 'en' ? recipeSteps[recipe.id] : undefined
  return own?.length === recipe.steps.length ? own : recipe.steps
}
