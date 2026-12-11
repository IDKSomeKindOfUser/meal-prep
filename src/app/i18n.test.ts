import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EN } from './en'

const raw = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
// Vite names a file of this folder `./x` and the others `../x`.
const sources = Object.entries(raw).filter(([f]) => !f.includes('.test.'))
  .map(([f, text]) => ({ file: f.startsWith('../') ? f.slice(3) : `app/${f.slice(2)}`, text }))

/** Screens that are translated already; the rest are stage 43б. */
const DONE = [
  'App.tsx', 'app/SettingsScreen.tsx', 'app/Today.tsx', 'app/Side.tsx', 'app/DayChart.tsx', 'app/parts.tsx', 'app/fields.tsx',
  'app/AccountForm.tsx', 'app/cloud.ts', 'app/form.ts', 'app/labels.ts', 'app/Welcome.tsx', 'ai/ModelLoader.tsx', 'ai/ModelSettings.tsx', 'ai/ai.ts',
  'app/CreditsScreen.tsx', 'app/Steps.tsx', 'app/WishField.tsx', 'app/RecipesScreen.tsx', 'app/SwapScreen.tsx', 'app/PricesScreen.tsx', 'app/HomeDialog.tsx', 'app/RecipeFromText.tsx', 'app/CookScreen.tsx', 'app/ShoppingScreen.tsx', 'app/ProductDialog.tsx', 'app/DishScreen.tsx', 'app/RebuildDialog.tsx', 'app/DishesScreen.tsx', 'app/RecipeScreen.tsx', 'app/wishParts.ts', 'app/own.ts',
]
/** Russian that stays in a translated file: it is data or a text for the model, not for the reader. */
const KEPT: Record<string, RegExp> = {
  'app/labels.ts': /^ {2}\['/,
  'ai/ModelSettings.tsx': /^const TRIAL_TEXT|^ {2}system:/,
  'ai/ModelLoader.tsx': /message\.indexOf\(/,
  'ai/ai.ts': /system|RegExp|\.match|\.test\(/,
}
const CALL = /\b(?:t|count)\(\s*(?:[^'"`()]+(?:\([^()]*\))?[^'"`()]*,\s*)?'((?:[^'\\]|\\.)*)'/g
/** The forms of a counted word: English needs only the first and the last. */
const FORMS = /'([А-Яа-яё]+)', '([А-Яа-яё]+)', '([А-Яа-яё]+)'(?=\))/g
const withoutComments = (text: string) => text.replace(/\{?\/\*[\s\S]*?\*\/\}?/g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|\s)\/\/.*$/gm, '$1')

let saved: Record<string, string>
beforeEach(() => {
  saved = {}
  vi.resetModules()
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v } })
})
afterEach(() => vi.unstubAllGlobals())

async function english() {
  saved.lang = 'en'
  const i18n = await import('./i18n')
  await i18n.loadWords()
  return i18n
}

test('без выбора язык русский, текст не меняется', async () => {
  const { t, lang } = await import('./i18n')
  expect(lang).toBe('ru')
  expect(t('Настройки')).toBe('Настройки')
  expect(t('Через {n} дней', { n: 3 })).toBe('Через 3 дней')
})

test('выбранный английский действует со следующего открытия', async () => {
  const { t, lang } = await english()
  expect(lang).toBe('en')
  expect(t('Настройки')).toBe('Settings')
})

test('незнакомое значение в памяти браузера не ломает язык', async () => {
  saved.lang = 'fr'
  expect((await import('./i18n')).lang).toBe('ru')
})

test('язык не меняется, если браузер не даёт сохранять: перезагрузка стёрла бы меню', async () => {
  const { saveLang } = await import('./i18n')
  expect(saveLang('en')).toBe(true)
  expect(saved.lang).toBe('en')
  vi.stubGlobal('localStorage', { setItem: () => { throw new Error('denied') } })
  expect(saveLang('ru')).toBe(false)
})

test('числа, даты и множественное число по-английски', async () => {
  await english()
  const { count, num, money, SLOT } = await import('./labels')
  const { dayMonth, weekday } = await import('./dates')
  expect(num(12345)).toBe('12,345')
  expect(money(1200)).toBe('1,200 ₽')
  expect(count(1, 'день', 'дня', 'дней')).toBe('1 day')
  expect(count(21, 'день', 'дня', 'дней')).toBe('21 days')
  expect(dayMonth('2026-12-11')).toBe('11 December')
  expect(weekday('2026-12-11')).toBe('Friday')
  expect(SLOT.lunch).toBe('Lunch')
})

test('в английском словаре нет кириллицы и потерянных подстановок', () => {
  const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(String).sort()
  for (const [ru, en] of Object.entries(EN)) {
    expect(en, ru).not.toMatch(/[А-Яа-яЁё]/)
    expect(holes(en), ru).toEqual(holes(ru))
  }
})

test('у каждой фразы из кода есть перевод', () => {
  expect(sources.length).toBeGreaterThan(50)
  const missing = sources.flatMap(({ file, text }) => [...withoutComments(text).matchAll(CALL), ...[...text.matchAll(FORMS)].flatMap((m) => [[m[0], m[1]], [m[0], m[3]]])]
    .map((m) => m[1]!).filter((s) => /[А-Яа-я]/.test(s) && !(s in EN)).map((s) => `${file}: ${s}`))
  expect(missing).toEqual([])
})

test('на переведённых экранах весь русский текст проходит через словарь', () => {
  expect(sources.filter(({ file }) => DONE.includes(file))).toHaveLength(DONE.length)
  const left = sources.filter(({ file }) => DONE.includes(file)).flatMap(({ file, text }) =>
    withoutComments(text).split('\n').filter((line) => !KEPT[file]?.test(line))
      .map((line) => line.replace(FORMS, (all, one: string, _few, many: string) => (one in EN && many in EN ? '' : all)).replace(/'((?:[^'\\]|\\.)*)'/g, (all, s: string) => (s in EN ? '' : all)))
      .filter((line) => /[А-Яа-яЁё]/.test(line)).map((line) => `${file}: ${line.trim()}`))
  expect(left).toEqual([])
})

test('все продукты, блюда и кухни переведены, без кириллицы и лишних фигурных скобок', async () => {
  const { t, spiceText } = await english()
  const { recipes, ingredients } = await import('../data')
  for (const name of [...recipes.map((r) => r.name), ...[...ingredients.values()].map((i) => i.name), ...new Set(recipes.map((r) => r.cuisine))]) {
    expect(t(name), name).not.toMatch(/[А-Яа-яЁё]/)
  }
  for (const r of recipes) expect(spiceText(r.spices), r.id).not.toMatch(/[А-Яа-яЁё]/)
  expect(spiceText('чили; по желанию: имбирь, зира')).toBe('chili; optional: ginger, cumin')
})

test('по-русски названия и специи не меняются', async () => {
  const { t, spiceText } = await import('./i18n')
  expect(t('Сырники + ягоды')).toBe('Сырники + ягоды')
  expect(spiceText('соль, перец')).toBe('соль, перец')
})

test('шаги всех блюд переведены: число шагов и цифры совпадают, кириллицы нет', async () => {
  const { STEPS } = await import('./enSteps')
  const { recipes } = await import('../data')
  const nums = (s: string[]) => [...new Set(s.join(' ').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) ?? [])].sort()
  for (const r of recipes) {
    const en = STEPS[r.id]
    expect(en, r.id).toBeDefined()
    expect(en!.length, r.id).toBe(r.steps.length)
    expect(nums(en!), r.id).toEqual(nums(r.steps))
    expect(en!.join(' '), r.id).not.toMatch(/[А-Яа-яЁё]/)
  }
})

test('время в английских шагах находится', async () => {
  const { splitTimes } = await import('./stepTime')
  expect(splitTimes('Bake 5–6 minutes.').some((p) => typeof p !== 'string')).toBe(true)
  expect(splitTimes('Chill for 1 hour.').some((p) => typeof p !== 'string')).toBe(true)
})
