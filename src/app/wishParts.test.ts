import { expect, it } from 'vitest'
import { ingredients } from '../data'
import { keep, wishParts } from './wishParts'
import type { Wish } from './wishes'

const wish: Wish = {
  like: { meats: ['fish'], kinds: [] }, allergens: ['nuts'], excluded: ['nuts', 'pork'], tools: ['духовка'],
  mild: true, noLactose: true, budget: 4000, minutes: 30, swap: null, unknown: [],
}
const parts = wishParts(wish, (id) => ingredients.get(id)!)

it('shows every limit of the wish, none missing', () => {
  const none = keep(wish, parts, parts.map((p) => p.key))
  expect(none).toMatchObject({ allergens: [], excluded: [], tools: [], mild: false, noLactose: false, budget: null, minutes: null })
})
it('drops only what is unchecked', () => {
  expect(keep(wish, parts, ['excluded-nuts'])).toEqual({ ...wish, excluded: ['pork'] })
  expect(keep(wish, parts, [])).toBe(wish)
})
