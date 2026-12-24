import { useState } from 'react'
import { cookedKey, type SavedPlan } from './storage'

/**
 * Отметки шагов и продуктов на экране блюда. Лежат отдельно от меню и только в этом браузере:
 * в аккаунт не уходят. Хранятся для одного меню, с новым меню старые стираются.
 */
const KEY = 'ticks'
type Part = 'steps' | 'products'
type Saved = Record<string, Partial<Record<Part, unknown>> | null>

const menuOf = (scope: string) => scope.slice(0, scope.indexOf('|'))
export const tickScope = (plan: Pick<SavedPlan, 'start' | 'seed'>, block: number, slot: string, recipeId: string) =>
  `${plan.start} ${plan.seed}|${cookedKey(block, slot)}|${recipeId}`

function read(): Saved {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved as Saved : {}
  } catch {
    return {}
  }
}

export function loadTicks(scope: string | undefined, part: Part): (string | number)[] {
  const list = scope && read()[scope]?.[part]
  return Array.isArray(list) ? list.filter((x) => typeof x === (part === 'steps' ? 'number' : 'string')) : []
}

export function saveTicks(scope: string | undefined, part: Part, values: (string | number)[]) {
  if (!scope) return
  const kept = Object.entries(read()).filter(([k]) => menuOf(k) === menuOf(scope))
  const all: Saved = Object.fromEntries(kept)
  all[scope] = { ...all[scope], [part]: values }
  // Хранилище закрыто или заполнено: отметки останутся до перезагрузки, как раньше.
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* см. выше */ }
}

/** Отметки списка; без `scope` живут, пока экран открыт. */
export function useTicks<T extends string | number>(scope: string | undefined, part: Part, exists: (id: T) => boolean) {
  const [ticks, setTicks] = useState(() => new Set((loadTicks(scope, part) as T[]).filter(exists)))
  const toggle = (id: T) => {
    const next = new Set(ticks)
    if (!next.delete(id)) next.add(id)
    setTicks(next)
    saveTicks(scope, part, [...next])
  }
  return [ticks, toggle] as const
}
