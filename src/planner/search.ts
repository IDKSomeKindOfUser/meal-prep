import type { Recipe } from '../data/types'
import { portionDay, portionTotals, type DayTotals, type PortionedDay } from './portions'
import { KCAL_TOLERANCE, PROTEIN_MIN } from './report'
import type { Block } from './schedule'
import { buyingUnit } from './shopping'
import type { Catalog, Settings } from './types'

/** One recipe per slot, in the order of `ALL_SLOTS`, for every block. */
export type Picks = Recipe[][]
export type Goal = 'balanced' | 'cheapest'

const LUNCH = 1
const DINNER = 2
const SNACK = 3
const SNACK2 = 4

/** mulberry32 */
export function randomFrom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface CostRow {
  needs: Float64Array
  /** `usable` is 0 for products never bought, such as water. */
  usable: number
  min: number
  /** Grams at home before the first week. */
  home: number
  price: number
  cost: number
  /** Change of the current `change` call; `mark` tells which call it belongs to. */
  delta: number
  mark: number
  /** Need of the changed week and cost before the last `change`, for `undo`. */
  oldNeed: number
  oldCost: number
}

/** Keeps the total cost up to date while single blocks change. It runs on every search step, so it allocates nothing. */
class Cost {
  total = 0
  #rows = new Map<string, CostRow>()
  /** Rows in the order of a recipe's ingredients, the order its batch has. */
  #recipeRows = new Map<Recipe, CostRow[]>()
  #touched: CostRow[] = []
  #mark = 0
  #week = 0
  #oldTotal = 0
  /** Rows of products that are at home. */
  #homeRows: CostRow[] = []
  constructor(private catalog: Catalog, private weeks: number, private home: Record<string, number> = {}) {}

  #row(id: string): CostRow {
    let row = this.#rows.get(id)
    if (!row) {
      const unit = buyingUnit(this.catalog.ingredient(id), this.catalog.price)
      row = { needs: new Float64Array(this.weeks), usable: unit?.usable ?? 0, min: unit?.min ?? 1, home: this.home[id] ?? 0, price: unit?.cost ?? 0, cost: 0, delta: 0, mark: 0, oldNeed: 0, oldCost: 0 }
      this.#rows.set(id, row)
      if (row.home > 0) this.#homeRows.push(row)
    }
    return row
  }

  #collect(day: PortionedDay, sign: number): void {
    for (const d of day.dishes) {
      let rows = this.#recipeRows.get(d.recipe)
      if (!rows) this.#recipeRows.set(d.recipe, (rows = d.batch.map((i) => this.#row(i.id))))
      for (let k = 0; k < rows.length; k++) {
        const row = rows[k]!
        if (row.mark !== this.#mark) {
          row.mark = this.#mark
          row.delta = 0
          this.#touched.push(row)
        }
        row.delta += sign * d.batch[k]!.grams
      }
    }
  }

  change(week: number, before: PortionedDay | null, after: PortionedDay): void {
    this.#mark++
    this.#touched.length = 0
    this.#week = week
    this.#oldTotal = this.total
    if (before) this.#collect(before, -1)
    this.#collect(after, 1)
    for (const row of this.#touched) {
      if (row.delta === 0) continue
      row.oldNeed = row.needs[week]!
      row.oldCost = row.cost
      row.needs[week]! += row.delta
      if (row.usable === 0) continue
      const cost = unitsTotal(row.needs, row.usable, row.min, row.home) * row.price
      this.total += cost - row.cost
      row.cost = cost
    }
  }

  /** How much of what is at home the menu uses: 1 for every product used up. */
  homeUsed(): number {
    let used = 0
    for (const row of this.#homeRows) {
      let need = 0
      for (let w = 0; w < row.needs.length; w++) need += row.needs[w]!
      used += Math.min(1, need / row.home)
    }
    return used
  }

  /** Takes back the last `change` exactly, without recounting. */
  undo(): void {
    for (const row of this.#touched) {
      if (row.delta === 0) continue
      row.needs[this.#week] = row.oldNeed
      row.cost = row.oldCost
    }
    this.total = this.#oldTotal
  }
}

/** The sum of `unitsPerWeek` without building the array. */
function unitsTotal(needs: Float64Array, unitGrams: number, min: number, home: number): number {
  let left = home
  let total = 0
  for (let w = 0; w < needs.length; w++) {
    const need = needs[w]!
    let units = Math.max(0, Math.ceil((need - left) / unitGrams - 1e-9))
    if (units > 0) units = Math.max(units, min)
    left += units * unitGrams - need
    total += units
  }
  return total
}

function dayPenalty(day: DayTotals, s: Settings): number {
  const off = Math.abs(day.kcal / s.kcal - 1)
  const short = s.protein > 0 ? Math.max(0, 1 - day.protein / s.protein) : 0
  // Aim slightly inside the accepted range.
  const kcal = off * 10 + Math.max(0, off - KCAL_TOLERANCE * 0.9) * 2000
  const protein = short * 5 + Math.max(0, short - (1 - PROTEIN_MIN) * 0.9) * 1000
  return kcal + protein
}

/** Основа блюда: первое слово названия («плов», «паста», «суп»). */
export function dishFamily(r: Recipe): string {
  let family = families.get(r)
  if (family === undefined) families.set(r, (family = r.name.split(' ')[0]!.toLowerCase()))
  return family
}
const families = new WeakMap<Recipe, string>()

/** Weeks a dish was already seen in during one `comfortPenalty` call; reused so that the search allocates nothing. */
interface Seen { mark: number; weeks: number[] }
const seenOf = new WeakMap<Recipe, Seen>()
let comfortMark = 0

function comfortPenalty(picks: Picks, schedule: readonly Block[], s: Settings): number {
  const mark = ++comfortMark
  let penalty = 0
  for (let i = 0; i < picks.length; i++) {
    const row = picks[i]!
    if (row[LUNCH] === row[DINNER]) penalty += 10
    else if (dishFamily(row[LUNCH]!) === dishFamily(row[DINNER]!)) penalty += 6
    const week = schedule[i]!.week
    for (const r of row) {
      let seen = seenOf.get(r)
      if (!seen) seenOf.set(r, (seen = { mark: 0, weeks: [] }))
      if (seen.mark === mark) {
        for (const w of seen.weeks) penalty += w === week ? 3 : 1
        seen.weeks.push(week)
      } else {
        seen.mark = mark
        seen.weeks.length = 0
        seen.weeks.push(week)
      }
      if (s.maxMinutes !== null) penalty += 4 * Math.max(0, r.minutes / s.maxMinutes - 1)
    }
  }
  return penalty / picks.length
}

const familyPenalty = (row: readonly Recipe[]): number =>
  row[LUNCH] === row[DINNER] ? 10 : dishFamily(row[LUNCH]!) === dishFamily(row[DINNER]!) ? 6 : 0

/**
 * `comfortPenalty` kept up to date one dish at a time. Only for menus without a time limit:
 * then every part is a whole number and the order of adding does not change the sum.
 */
class Comfort {
  #counts = new Map<Recipe, number[]>()
  #families: number[]
  #family = 0
  #repeats = 0
  constructor(picks: Picks, private schedule: readonly Block[], private weeks: number) {
    this.#families = picks.map(familyPenalty)
    this.#family = this.#families.reduce((a, b) => a + b, 0)
    picks.forEach((row, i) => { for (const r of row) this.#add(r, schedule[i]!.week) })
  }

  /** Per week, and the total in the last cell. */
  #countsOf(r: Recipe): number[] {
    let c = this.#counts.get(r)
    if (!c) this.#counts.set(r, (c = Array<number>(this.weeks + 1).fill(0)))
    return c
  }

  /** Each earlier serving of the dish costs 3 in the same week and 1 in another. */
  #add(r: Recipe, week: number): void {
    const c = this.#countsOf(r)
    this.#repeats += 3 * c[week]! + (c[this.weeks]! - c[week]!)
    c[week]!++
    c[this.weeks]!++
  }

  #remove(r: Recipe, week: number): void {
    const c = this.#countsOf(r)
    c[week]!--
    c[this.weeks]!--
    this.#repeats -= 3 * c[week]! + (c[this.weeks]! - c[week]!)
  }

  /** Row `i` of `picks` already holds `next` instead of `old`. */
  replace(picks: Picks, i: number, old: Recipe, next: Recipe): void {
    const week = this.schedule[i]!.week
    this.#remove(old, week)
    this.#add(next, week)
    const family = familyPenalty(picks[i]!)
    this.#family += family - this.#families[i]!
    this.#families[i] = family
  }

  value(rows: number): number {
    return (this.#family + this.#repeats) / rows
  }
}

export interface Found {
  picks: Picks
  cost: number
}

/** A cooking left exactly as in the previous menu: a rebuild should change every one of them. */
const SAME_AS_BEFORE = 30

/** How much using up one product from home is worth; like a wish, it does not break the norm or the budget. */
const USE_HOME = 3

/** How strongly the seed's random liking of dishes can outweigh comfort; small next to the norm and the budget. */
const TASTE = 2

/** A random liking of every dish, so that different seeds settle on different good menus. */
export function tasteFrom(random: () => number): (recipe: Recipe) => number {
  const taste = new Map<string, number>()
  return (r) => {
    if (!taste.has(r.id)) taste.set(r.id, random() * TASTE)
    return taste.get(r.id)!
  }
}

/** Simulated annealing. Deterministic for a given random source unless the deadline cuts it short. */
export function search(
  start: Picks, options: readonly (readonly Recipe[])[][], schedule: readonly Block[],
  settings: Settings, catalog: Catalog, goal: Goal, steps: number, random: () => number, deadline: number,
  taste: (recipe: Recipe) => number = () => 0,
  previous?: readonly (readonly (string | undefined)[])[],
): Found {
  const picks = start.map((row) => [...row])
  const size = (row: readonly Recipe[], i: number) =>
    portionDay(row, schedule[i]!.days, settings.kcal, catalog.ingredient, settings.people)
  const costOf = (all: readonly PortionedDay[]) => {
    const cost = new Cost(catalog, settings.weeks, settings.home)
    all.forEach((d, i) => cost.change(schedule[i]!.week, null, d))
    return cost
  }
  const atHome = Object.values(settings.home ?? {}).some((grams) => grams > 0)
  // Without a budget and products at home the balanced score ignores money: the search sizes only calories and protein,
  // and the cost is counted once, for the menu found. Otherwise `days` holds whole days for `Cost`.
  const tracked = goal === 'cheapest' || settings.budget !== null || atHome
  const measure: (row: readonly Recipe[], i: number) => DayTotals = tracked ? size
    : (row, i) => portionTotals(row, schedule[i]!.days, settings.kcal, catalog.ingredient, settings.people)
  const days = picks.map(measure)
  const cost = tracked ? costOf(days as PortionedDay[]) : null
  const totalDays = schedule.reduce((a, b) => a + b.days, 0)
  const penalties = days.map((d, i) => (dayPenalty(d, settings) * schedule[i]!.days) / totalDays)

  // Parts of the score kept per row, so that a step recounts only the row it changed.
  const balanced = goal === 'balanced'
  const compared = previous?.length === picks.length
  const sameAsBefore = (i: number) => compared && picks[i]!.every((r, j) => r.id === previous[i]![j])
  const same = picks.map((_, i) => sameAsBefore(i))
  let sameCount = same.filter(Boolean).length
  // Taste is only asked for in the balanced search: its random liking is drawn on the first ask.
  const tasteOf = (row: readonly Recipe[]) => row.reduce((a, r) => a + taste(r), 0)
  const tastes = balanced ? picks.map(tasteOf) : []
  const comfort = balanced && settings.maxMinutes === null ? new Comfort(picks, schedule, settings.weeks) : null
  const update = (i: number, old: Recipe, next: Recipe) => {
    if (compared) {
      const now = sameAsBefore(i)
      sameCount += Number(now) - Number(same[i])
      same[i] = now
    }
    if (balanced) tastes[i] = tasteOf(picks[i]!)
    comfort?.replace(picks, i, old, next)
  }

  const score = () => {
    const daily = penalties.reduce((a, b) => a + b, 0)
    const repeat = sameCount * SAME_AS_BEFORE
    if (!balanced) return daily + repeat + cost!.total / totalDays / 10
    const { budget } = settings
    const over = budget !== null && cost!.total > budget ? 20 + (50 * (cost!.total - budget)) / budget : 0
    const liking = tastes.reduce((a, b) => a + b, 0) / picks.length
    const home = atHome ? (USE_HOME * cost!.homeUsed()) / picks.length : 0
    return daily + repeat + over - home + (comfort ? comfort.value(picks.length) : comfortPenalty(picks, schedule, settings)) + liking
  }

  let current = score()
  let bestScore = current
  let best: Found = { picks: picks.map((row) => [...row]), cost: cost?.total ?? 0 }
  for (let step = 0; step < steps; step++) {
    if (step % 64 === 0 && performance.now() > deadline) break
    const temperature = 2 * 0.002 ** (step / steps)
    const i = Math.floor(random() * picks.length)
    const slot = Math.floor(random() * options[i]!.length)
    const pool = options[i]![slot]!
    const old = picks[i]![slot]!
    const next = pool[Math.floor(random() * pool.length)]!
    if (next === old) continue
    // Lunch and dinner of one day are never the same dish.
    if ((slot === LUNCH && next === picks[i]![DINNER]) || (slot === DINNER && next === picks[i]![LUNCH])) continue
    // So are the two snacks of a hearty day.
    if ((slot === SNACK && next === picks[i]![SNACK2]) || (slot === SNACK2 && next === picks[i]![SNACK])) continue
    // И две похожие основы («Плов с курицей» и «Плов со свининой») в один день тоже не ставим.
    const other = slot === LUNCH ? picks[i]![DINNER] : slot === DINNER ? picks[i]![LUNCH] : undefined
    if (other && dishFamily(next) === dishFamily(other)) continue
    const oldDay = days[i]!
    const oldPenalty = penalties[i]!
    const { week, days: length } = schedule[i]!
    picks[i]![slot] = next
    const nextDay = measure(picks[i]!, i)
    days[i] = nextDay
    penalties[i] = (dayPenalty(nextDay, settings) * length) / totalDays
    cost?.change(week, oldDay as PortionedDay, nextDay as PortionedDay)
    update(i, old, next)
    const after = score()
    if (after <= current || random() < Math.exp((current - after) / temperature)) {
      current = after
      if (after < bestScore - 1e-9) {
        bestScore = after
        best = { picks: picks.map((row) => [...row]), cost: cost?.total ?? 0 }
      }
    } else {
      picks[i]![slot] = old
      days[i] = oldDay
      penalties[i] = oldPenalty
      cost?.undo()
      update(i, next, old)
    }
  }
  return tracked ? best : { picks: best.picks, cost: costOf(best.picks.map(size)).total }
}
