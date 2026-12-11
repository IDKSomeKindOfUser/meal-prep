import { t } from './i18n'
import type { Ingredient } from '../data/types'
import { ALLERGEN, money } from './labels'
import type { Extra, Wish } from './wishes'

/** One thing understood from a phrase, with what the wish is without it. */
export interface Part { key: string; label: string; drop: (x: Extra) => Extra }

const without = <K extends 'allergens' | 'excluded' | 'tools'>(key: K, value: string) =>
  (x: Extra): Extra => ({ ...x, [key]: (x[key] as string[]).filter((v) => v !== value) })

/** The limits in a wish, for the user to check. */
export function wishParts(wish: Wish, ingredient: (id: string) => Ingredient): Part[] {
  return [
    ...(wish.budget !== null ? [{ key: 'budget', label: t('Бюджет {sum}', { sum: money(wish.budget) }), drop: (x: Extra) => ({ ...x, budget: null }) }] : []),
    ...(wish.minutes !== null ? [{ key: 'minutes', label: t('До {n} минут', { n: wish.minutes }), drop: (x: Extra) => ({ ...x, minutes: null }) }] : []),
    ...wish.allergens.map((a) => ({ key: `allergen-${a}`, label: t('Аллергия: {name}', { name: ALLERGEN[a].toLowerCase() }), drop: without('allergens', a) })),
    ...wish.excluded.map((id) => ({ key: `excluded-${id}`, label: t('Исключить: {name}', { name: t(ingredient(id).name) }), drop: without('excluded', id) })),
    ...wish.tools.map((tool) => ({ key: `tool-${tool}`, label: t('Не использовать: {name}', { name: t(tool) }), drop: without('tools', tool) })),
    ...(wish.mild ? [{ key: 'mild', label: t('Без острого'), drop: (x: Extra) => ({ ...x, mild: false }) }] : []),
    ...(wish.noLactose ? [{ key: 'lactose', label: t('Без лактозы'), drop: (x: Extra) => ({ ...x, noLactose: false }) }] : []),
  ]
}

export const NOTHING: Extra = { allergens: [], excluded: [], tools: [], mild: false, noLactose: false, budget: null, minutes: null }

/** What is left of the wish when the user unchecks some of it. */
export const keep = (wish: Extra, parts: Part[], off: string[]): Extra =>
  parts.filter((p) => off.includes(p.key)).reduce((x, p) => p.drop(x), wish)
