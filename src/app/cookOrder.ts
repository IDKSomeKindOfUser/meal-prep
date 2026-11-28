/** Tools that cook on their own, in order of priority. The stove is the fallback. */
const MAIN = ['духовка', 'аэрогриль'] as const
const NO_COOK = 'без готовки'

interface Cookable {
  minutes: number
  tools: string[]
}

export interface CookStep<T> {
  item: T
  tool: string
  /** Minutes from the start of cooking. */
  start: number
}

/**
 * Order of cooking for one day. Each tool cooks its dishes one by one, the longest first,
 * and the tools work at the same time. No-cook dishes are done while something cooks.
 */
export function cookOrder<T extends Cookable>(items: T[]) {
  const meanwhile = items.filter((i) => i.tools.includes(NO_COOK))
  const free = new Map<string, number>()
  const steps: CookStep<T>[] = []
  for (const item of [...items].filter((i) => !meanwhile.includes(i)).sort((a, b) => b.minutes - a.minutes)) {
    const tool = MAIN.find((t) => item.tools.includes(t)) ?? 'плита'
    const start = free.get(tool) ?? 0
    free.set(tool, start + item.minutes)
    steps.push({ item, tool, start })
  }
  steps.sort((a, b) => a.start - b.start || b.item.minutes - a.item.minutes)
  const handsOnly = meanwhile.reduce((sum, i) => sum + i.minutes, 0)
  return { steps, meanwhile, minutes: Math.max(handsOnly, ...free.values()) }
}

/** Одно число времени готовки для «Сегодня», боковой панели и экрана готовки. */
export function cookingMinutes(dishes: { recipe: { minutes: number; tools: string[] } }[]): number {
  return cookOrder(dishes.map((d) => ({ minutes: d.recipe.minutes, tools: d.recipe.tools }))).minutes
}

/** All products of one cooking: the same product from several dishes is added up. */
export function sumBatches(batches: readonly (readonly { id: string; grams: number }[])[]): { id: string; grams: number }[] {
  const total = new Map<string, number>()
  for (const { id, grams } of batches.flat()) total.set(id, (total.get(id) ?? 0) + grams)
  return [...total].map(([id, grams]) => ({ id, grams }))
}
