import type { Allergen, Ingredient, Lactose, MealType } from '../data/types'
import { shown, SIGN } from './currency'
import type { Profile } from '../planner/norm'
import type { Missing } from '../planner'
import { LEMON_WEDGES } from '../planner/portions'
import type { Kind, Meat } from '../planner/prefer'
import type { CookTimes, Diet, Slot } from '../planner/types'

export const SLOT: Record<Slot, string> = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин', snack: 'Перекус', snack2: 'Второй перекус' }
export const MEAL: Record<MealType, string> = { breakfast: 'Завтрак', main: 'Обед или ужин', snack: 'Перекус' }
export const ALLERGEN: Record<Allergen, string> = {
  gluten: 'Глютен', milk: 'Молоко', eggs: 'Яйца', fish: 'Рыба', crustaceans: 'Ракообразные',
  peanuts: 'Арахис', nuts: 'Орехи', soy: 'Соя', sesame: 'Кунжут', mustard: 'Горчица',
}
export const LACTOSE: Record<Lactose, string> = { yes: 'Можно', low: 'Немного', none: 'Нельзя' }
export const DIET: Record<Diet, string> = { any: 'Обычное', vegetarian: 'Вегетарианское', vegan: 'Веганское' }
export const ACTIVITY: Record<Profile['activity'], string> = {
  low: 'Почти без движения', light: 'Прогулки или 1–3 тренировки в неделю', medium: '3–5 тренировок в неделю',
  high: '6–7 тренировок в неделю', veryHigh: 'Тяжёлая физическая работа',
}
export const GOAL: Record<Profile['goal'], string> = { lose: 'Похудеть', keep: 'Держать вес', gain: 'Набрать' }
export const MEAT: Record<Meat, string> = {
  chicken: 'Курица', turkey: 'Индейка', beef: 'Говядина', pork: 'Свинина', fish: 'Рыба и креветки', none: 'Без мяса',
}
export const KIND: Record<Kind, string> = {
  porridge: 'Каши', soup: 'Супы', pasta: 'Паста и лапша', rice: 'С рисом', buckwheat: 'С гречкой',
  potato: 'С картошкой', legumes: 'Чечевица и бобовые', wrap: 'Лаваш и тортильи', bake: 'Запеканки и выпечка', eggs: 'Яйца и омлеты', cottage: 'С творогом',
  spicy: 'Острое', vegetables: 'Много овощей', sweet: 'Фрукты и сладкое', dairy: 'Молочное',
}
export const COOK: Record<CookTimes, string> = { 1: '1 раз', 2: '2 раза', 3: '3 раза', 7: 'Каждый день' }

const HELP: Record<Missing['helps'][number]['limit'], string> = {
  allergens: 'аллергены', excluded: 'исключённые продукты', spicy: 'острое', tools: 'техника',
  lactose: 'лактоза', diet: 'питание', storage: 'срок хранения (готовьте чаще)',
}

/** What stands in the way of every meal that has no dishes; repeats between blocks are merged. */
export function missingLines(missing: Missing[]): string[] {
  const lines = missing.map(({ slot, helps }) =>
    `${SLOT[slot]}: ${
      helps.length > 0
        ? `${helps.length > 1 ? 'ослабьте одно из ограничений' : 'ослабьте ограничение'}: ${helps.map((h) => HELP[h.limit]).join(', ')}.`
        : 'мешают несколько ограничений сразу, ослабьте хотя бы два.'
    }`)
  return [...new Set(lines)]
}

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** A sum in roubles, shown in the chosen currency. */
export function money(roubles: number): string {
  const { amount, currency } = shown(roubles)
  if (currency === 'RUB') return `${rubles.format(Math.ceil(amount))}\u00a0₽`
  return `${(amount < 100 ? cents : rubles).format(amount)}\u00a0${SIGN[currency]}`
}
export const num = (n: number) => rubles.format(n)

const plural = new Intl.PluralRules('ru-RU')
export function count(n: number, one: string, few: string, many: string): string {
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
  return `≈ ${whole > 0 ? num(whole) : ''}${halves % 2 ? '½' : ''} шт.`
}

/** An amount in a recipe. A lemon is counted in wedges and garlic in cloves. */
export function amount(product: Ingredient, grams: number): string {
  const { id, pieceGrams } = product
  if (pieceGrams === null) {
    const pieces = vegPieces(id, grams)
    return pieces ? `${num(grams)} г (${pieces})` : `${num(grams)} г`
  }
  if (id === 'lemon') return count(Math.round((grams * LEMON_WEDGES) / pieceGrams), 'долька', 'дольки', 'долек')
  const pieces = Math.round(grams / pieceGrams)
  if (id === 'garlic') return count(pieces, 'зубчик', 'зубчика', 'зубчиков')
  return `${num(pieces)} шт. (${num(grams)} г)`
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
