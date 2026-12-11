import { copyPrefer, isWish, type Kind, type Prefer } from '../planner/prefer'
import { violations } from '../planner/constraints'
import type { Catalog, Settings } from '../planner/types'
import type { Form } from './form'

/** Answers of the short questions before a rebuild. `keep` leaves the setting as it is. */
export interface Answers extends Prefer {
  effort: 'keep' | 'simple' | 'any'
  dairy: 'keep' | 'none'
}

/** The quickest dishes when simple ones are asked for, in minutes. */
export const SIMPLE_MINUTES = 30

export function answersFrom(prefer: Prefer | undefined): Answers {
  return { ...copyPrefer(prefer ?? { meats: [], kinds: [] }), effort: 'keep', dairy: 'keep' }
}

/** A kind of dish is either wanted or not: choosing it on one side takes it off the other. */
export const want = <A extends Prefer>(a: A, kinds: Kind[]): A => ({ ...a, kinds, avoid: (a.avoid ?? []).filter((k) => !kinds.includes(k)) })
export const refuse = <A extends Prefer>(a: A, avoid: Kind[]): A => ({ ...a, avoid, kinds: a.kinds.filter((k) => !avoid.includes(k)) })

/** `undefined` when there is no wish, so plans without wishes stay as they were saved. */
export function preferOf(a: Prefer): Prefer | undefined {
  return isWish(a) ? copyPrefer(a) : undefined
}

const minutes = (a: Answers, now: number | null) => (a.effort === 'simple' ? SIMPLE_MINUTES : a.effort === 'any' ? null : now)
const allergens = <T extends string>(a: Answers, now: T[]) =>
  a.dairy === 'none' && !now.includes('milk' as T) ? [...now, 'milk' as T] : now

/**
 * Answers never lift a ban: "without dairy" only adds one, the settings screen removes it.
 * `cookDay`: only that cooking is rebuilt, so its wishes are kept apart and the others stay as they were.
 */
export function applyToSettings(settings: Settings, a: Answers, cookDay?: number): Settings {
  const common = { maxMinutes: minutes(a, settings.maxMinutes), allergens: allergens(a, settings.allergens) }
  if (cookDay !== undefined)
    return { ...settings, ...common, preferAt: { ...settings.preferAt, [cookDay]: copyPrefer(a) } }
  const { prefer: _, preferAt: __, ...rest } = settings
  const prefer = preferOf(a)
  return { ...rest, ...common, ...(prefer && { prefer }) }
}

export function applyToForm(form: Form, a: Answers, cookDay?: number): Form {
  const now = form.maxMinutes === '' ? null : Number(form.maxMinutes)
  const next = minutes(a, now)
  return {
    ...form, maxMinutes: next === null ? '' : String(next), allergens: allergens(a, form.allergens),
    ...(cookDay === undefined && { prefer: copyPrefer(a) }),
  }
}

/** "Without dairy" only makes sense when some breakfast still fits: the book may have none. */
export function canDropMilk(settings: Settings, catalog: Catalog): boolean {
  const limits = { ...settings, allergens: [...settings.allergens, 'milk' as const] }
  return catalog.recipes.some((r) => r.type === 'breakfast' && violations(r, limits, catalog.ingredient).length === 0)
}
