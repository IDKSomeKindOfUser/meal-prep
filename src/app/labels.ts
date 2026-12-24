import { lang, LOCALE, t } from './i18n'
import type { Allergen, Ingredient, Lactose, MealType } from '../data/types'
import { shown, SIGN } from './currency'
import type { Profile } from '../planner/norm'
import type { Cards } from './cards'
import type { Look } from './look'
import type { Missing } from '../planner'
import { LEMON_WEDGES } from '../planner/portions'
import type { Kind, Meat } from '../planner/prefer'
import type { CookTimes, Diet, Slot } from '../planner/types'

export const SLOT: Record<Slot, string> = { breakfast: t('Завтрак'), lunch: t('Обед'), dinner: t('Ужин'), snack: t('Перекус'), snack2: t('Второй перекус') }
export const MEAL: Record<MealType, string> = { breakfast: t('Завтрак'), main: t('Обед или ужин'), snack: t('Перекус') }
export const ALLERGEN: Record<Allergen, string> = {
  gluten: t('Глютен'), milk: t('Молоко'), eggs: t('Яйца'), fish: t('Рыба'), crustaceans: t('Ракообразные'),
  peanuts: t('Арахис'), nuts: t('Орехи'), soy: t('Соя'), sesame: t('Кунжут'), mustard: t('Горчица'),
}
export const BUTTON_LOOK: Record<Look['buttons'], string> = { old: t('Прежние'), k1: t('Пломба'), k2: t('Эмаль'), k3: t('Лента'), k4: t('Штамп'), k5: t('Защёлка') }
export const CHIP_LOOK: Record<Look['chips'], string> = { old: t('Прежние'), ch1: t('Капли'), ch2: t('Кассета'), ch3: t('Флажки'), ch4: t('Чек') }
export const CARD_LOOK: Record<Cards, string> = { side: t('Тарелка справа'), top: t('Тарелка сверху'), photo: t('Крупное фото'), time: t('Время суток'), pocket: t('Карман'), box: t('Контейнер'), juice: t('Сок') }
export const SCHEME: Record<Look['scheme'], string> = { market: t('Прежние'), c1: t('Бумага'), c2: t('Море'), c3: t('Хвоя'), c4: t('Терракота'), c5: t('Инжир'), c6: t('Гуава'), c7: t('Васаби'), c8: t('Шафран'), c9: t('Лагуна'), c10: t('Вишня') }
export const LACTOSE: Record<Lactose, string> = { yes: t('Можно'), low: t('Немного'), none: t('Нельзя') }
export const DIET: Record<Diet, string> = { any: t('Обычное'), vegetarian: t('Вегетарианское'), vegan: t('Веганское') }
export const ACTIVITY: Record<Profile['activity'], string> = {
  low: t('Почти без движения'), light: t('Прогулки или 1–3 тренировки в неделю'), medium: t('3–5 тренировок в неделю'),
  high: t('6–7 тренировок в неделю'), veryHigh: t('Тяжёлая физическая работа'),
}
export const GOAL: Record<Profile['goal'], string> = { lose: t('Похудеть'), keep: t('Держать вес'), gain: t('Набрать') }
export const MEAT: Record<Meat, string> = {
  chicken: t('Курица'), turkey: t('Индейка'), beef: t('Говядина'), pork: t('Свинина'), fish: t('Рыба и креветки'), none: t('Без мяса'),
}
export const KIND: Record<Kind, string> = {
  porridge: t('Каши'), soup: t('Супы'), pasta: t('Паста и лапша'), rice: t('С рисом'), buckwheat: t('С гречкой'),
  potato: t('С картошкой'), legumes: t('Чечевица и бобовые'), wrap: t('Лаваш и тортильи'), bake: t('Запеканки и выпечка'), eggs: t('Яйца и омлеты'), cottage: t('С творогом'),
  spicy: t('Острое'), vegetables: t('Много овощей'), sweet: t('Фрукты и сладкое'), dairy: t('Молочное'),
}
export const COOK: Record<CookTimes, string> = { 1: t('1 раз'), 2: t('2 раза'), 3: t('3 раза'), 7: t('Каждый день') }

const HELP: Record<Missing['helps'][number]['limit'], string> = {
  allergens: t('аллергены'), excluded: t('исключённые продукты'), spicy: t('острое'), tools: t('техника'),
  lactose: t('лактоза'), diet: t('питание'), storage: t('срок хранения (готовьте чаще)'),
}

/** What stands in the way of every meal that has no dishes; repeats between blocks are merged. */
export function missingLines(missing: Missing[]): string[] {
  const lines = missing.map(({ slot, helps }) =>
    `${SLOT[slot]}: ${
      helps.length > 0
        ? `${helps.length > 1 ? t('ослабьте одно из ограничений') : t('ослабьте ограничение')}: ${helps.map((h) => HELP[h.limit]).join(', ')}.`
        : t('мешают несколько ограничений сразу, ослабьте хотя бы два.')
    }`)
  return [...new Set(lines)]
}

const rubles = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** A sum in roubles, shown in the chosen currency. */
export function money(roubles: number): string {
  const { amount, currency } = shown(roubles)
  if (currency === 'RUB') return `${rubles.format(Math.ceil(amount))}\u00a0₽`
  return `${(amount < 100 ? cents : rubles).format(amount)}\u00a0${SIGN[currency]}`
}
export const num = (n: number) => rubles.format(n)

const plural = new Intl.PluralRules('ru-RU')
export function count(n: number, one: string, few: string, many: string): string {
  if (lang === 'en') return `${n} ${t(n === 1 ? one : many)}`
  const form = plural.select(n)
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`
}
export const daysCount = (n: number) => count(n, 'день', 'дня', 'дней')

/** `+12`, `−12` or `0`. */
export function signed(n: number): string {
  const r = Math.round(n)
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${num(Math.abs(r))}`
}
/** The same for a sum in roubles. */
export function signedMoney(roubles: number): string {
  const r = Math.round(roubles)
  if (r === 0) return `0\u00a0${SIGN[shown(0).currency]}`
  return `${r > 0 ? '+' : '−'}${money(Math.abs(r))}`
}

/** Usual weight of one vegetable sold by weight: the count in brackets helps to pick them by eye. */
export const VEG_PIECE: Record<string, number> = {
  potato: 150, onion: 100, carrot: 120, pepper: 150, tomato: 120, cucumber: 120,
  zucchini: 300, broccoli: 400, daikon: 500,
}

/** `≈ 1½ шт.` for a vegetable sold by weight, or an empty string for less than a quarter or another product. */
export function vegPieces(id: string, grams: number): string {
  const piece = VEG_PIECE[id]
  if (!piece) return ''
  const halves = Math.round((grams / piece) * 2)
  if (halves === 0) return ''
  const whole = Math.floor(halves / 2)
  return `≈ ${whole > 0 ? num(whole) : ''}${halves % 2 ? '½' : ''} ${t('шт.')}`
}

/** An amount in a recipe. A lemon is counted in wedges and garlic in cloves. */
export function amount(product: Ingredient, grams: number): string {
  const { id, pieceGrams } = product
  if (pieceGrams === null) {
    const pieces = vegPieces(id, grams)
    return pieces ? `${num(grams)} ${t('г')} (${pieces})` : `${num(grams)} ${t('г')}`
  }
  if (id === 'lemon') return count(Math.round((grams * LEMON_WEDGES) / pieceGrams), 'долька', 'дольки', 'долек')
  const pieces = Math.round(grams / pieceGrams)
  if (id === 'garlic') return count(pieces, 'зубчик', 'зубчика', 'зубчиков')
  return `${num(pieces)} ${t('шт.')} (${num(grams)} ${t('г')})`
}

/** How a swap changes a day: `up` is better, `down` is worse. Calories are better closer to the goal either way. */
export function goalTone(before: number, after: number, goal: number): '' | 'up' | 'down' {
  if (after === before) return ''
  return Math.abs(after - goal) < Math.abs(before - goal) ? 'up' : 'down'
}

/** Protein above the goal does no harm: only a growing shortfall is worse, only a shrinking one is better. */
export function proteinTone(before: number, after: number, goal: number): '' | 'up' | 'down' {
  if (after < before) return after < goal ? 'down' : ''
  if (after > before) return before < goal ? 'up' : ''
  return ''
}

/** Shopping aisles in the order of the list, and the colour of each in the ring. */
export const AISLES: [string, string][] = [
  ['Овощи', 'var(--t-leaf)'], ['Фрукты', 'var(--t-berry)'], ['Мясо', 'var(--t-chili)'],
  ['Рыба и креветки', 'var(--t-sea)'], ['Яйца и молочное', 'var(--breakfast)'], ['Крупы и хлеб', 'var(--t-spice)'],
  ['Консервы', 'var(--t-olive)'], ['Бакалея и соусы', 'var(--i-dairy)'],
]
export const aisleColor = (category: string) => AISLES.find(([name]) => name === category)?.[1] ?? 'var(--control)'
