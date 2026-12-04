import { planMenu, type Menu, type Missing } from '../planner'
import { makeCatalog, type PriceOverrides } from './catalog'
import type { Own } from './own'
import type { Settings } from '../planner/types'

/** `previous`: the menu being rebuilt, so that the new one changes every cooking; `onlyCookDay`: only that cooking changes. */
export interface PlanRequest { settings: Settings; seed: number; prices: PriceOverrides; own: Own; previous?: Menu; onlyCookDay?: number }
export type PlanAnswer = { ok: true; menu: Menu } | { ok: false; missing: Missing[] }

self.onmessage = ({ data: { id, request } }: MessageEvent<{ id: number; request: PlanRequest }>) => {
  const result = planMenu(request.settings, makeCatalog(request.prices, request.own), request.seed, request.previous, undefined, request.onlyCookDay)
  const answer: PlanAnswer = result.ok ? { ok: true, menu: result.menu } : result
  self.postMessage({ id, answer })
}
