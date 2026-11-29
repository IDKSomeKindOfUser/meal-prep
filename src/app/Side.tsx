import type { CSSProperties } from 'react'
import type { Report } from '../planner'
import type { Catalog } from '../planner/types'
import { SLOTS, type Slot } from '../planner/types'
import { addDays, dayMonth, weekday } from './dates'
import { DayChart } from './DayChart'
import { DishPicture } from './DishPicture'
import { GoIcon } from './parts'
import { aisleColor, AISLES, amount, COOK, count, num, rub, SLOT } from './labels'
import { cookingMinutes } from './cookOrder'
import { cookHash } from './route'
import { Ingredients } from './DishScreen'
import { checkKey } from './ShoppingScreen'
import { cookingKeys, type SavedPlan } from './storage'

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** A value against its goal. The numbers are written out, so the bar is never the only signal. */
function Meter({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const share = goal > 0 ? value / goal : 0
  return (
    <div className="meter">
      <p><span>{label}</span> <b>{num(value)}</b> из {num(goal)}{unit && ` ${unit}`}</p>
      <div className="bar" aria-hidden="true"><i style={{ inlineSize: `${Math.min(share, 1) * 100}%` }} /></div>
    </div>
  )
}

/** Ticked products of the week counted per aisle colour, in aisle order. */
function boughtByAisle(plan: SavedPlan, report: Report, week: number, catalog: Catalog) {
  const list = report.shopping.weeks[week]!
  const all = [...list.market, ...list.store]
  const checked = new Set(plan.checked ?? [])
  const bought = all.filter((i) => checked.has(checkKey(week, i.id)))
  const parts: { color: string; n: number }[] = []
  for (const color of new Set([...AISLES.map(([, c]) => c), 'var(--control)'])) {
    const n = bought.filter((i) => aisleColor(catalog.ingredient(i.id).category) === color).length
    if (n > 0) parts.push({ color, n })
  }
  return { parts, done: bought.length, all: all.length }
}

/** Bought products as one bar: a segment per aisle, in the aisle's colour. */
function Bought({ plan, report, week, catalog }: { plan: SavedPlan; report: Report; week: number; catalog: Catalog }) {
  const { parts, done, all } = boughtByAisle(plan, report, week, catalog)
  return (
    <div className="meter">
      <p><span>Куплено продуктов</span> <b>{num(done)}</b> из {num(all)}</p>
      <div className="bar" aria-hidden="true">
        {parts.map(({ color, n }) => <i key={color} style={{ inlineSize: `${(n / all) * 100}%`, background: color }} />)}
      </div>
    </div>
  )
}

/** One coloured arc of a ring, in percent of the circle. */
interface Arc { color: string; from: number; length: number }

/** Progress as a ring with the numbers beside it. Each arc has its own colour. */
function Ring({ done, all, label, arcs }: { done: number; all: number; label: string; arcs: Arc[] }) {
  return (
    <div className="ring-row">
      <svg className="ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="20" pathLength="100" />
        {done >= all && all > 0 && arcs.length === 1
          // Целое кольцо рисуем без пунктира: иначе на стыке остаётся щель.
          ? <circle cx="24" cy="24" r="20" style={{ stroke: arcs[0]!.color }} />
          : arcs.map((a, i) => (
            <circle key={i} cx="24" cy="24" r="20" pathLength="100" strokeDasharray={`${a.length} 100`}
              strokeDashoffset={-a.from} style={{ stroke: a.color }} />
          ))}
      </svg>
      <p><b>{done} из {all}</b> <span className="hint">{label}</span></p>
    </div>
  )
}

/** Share of the week's products already ticked, coloured by aisle. Arcs touch, so a full ring is closed. */
function BoughtRing({ plan, report, week, catalog }: { plan: SavedPlan; report: Report; week: number; catalog: Catalog }) {
  const { parts, done, all } = boughtByAisle(plan, report, week, catalog)
  const step = all > 0 ? 100 / all : 0
  const arcs: Arc[] = []
  let from = 0
  for (const { color, n } of parts) {
    // Дуга чуть заходит на следующую, чтобы между цветами не было щели.
    arcs.push({ color, from, length: n * step + 0.5 })
    from += n * step
  }
  if (arcs.length > 0) arcs[arcs.length - 1]!.length -= 0.5
  if (done === all && arcs.length > 1) arcs[arcs.length - 1]!.length += 0.5
  return <Ring done={done} all={all} label="куплено" arcs={arcs} />
}

/** Dishes of one cooking marked as cooked: the ring fills up in one go, not over the week. */
function CookedRing({ plan, cookDay }: { plan: SavedPlan; cookDay: number }) {
  const keys = cookingKeys(plan.settings.cookTimes, plan.settings.weeks, cookDay)
  const cooked = new Set(plan.cooked ?? [])
  const arc = keys.length > 0 ? 100 / keys.length : 0
  const gap = keys.length > 1 ? 2 : 0
  // Keys go meal by meal in SLOTS order, so the index gives the meal.
  const parts = keys.map((k, i) => ({ slot: SLOTS[i % SLOTS.length]!, done: cooked.has(k), i }))
  const arcs = parts.filter((p) => p.done).map((p) => ({ color: `var(--${p.slot})`, from: p.i * arc + gap / 2, length: arc - gap }))
  return <Ring done={arcs.length} all={keys.length} label="блюд этой готовки приготовлено" arcs={arcs} />
}

/** Raw products of every dish cooked on `day`, summed over the batches. */
export function cookingProducts(report: Report, day: number): { id: string; grams: number }[] {
  const sum = new Map<string, number>()
  for (const { block, day: portioned } of report.blocks) {
    if (block.cookDay !== day) continue
    for (const dish of portioned.dishes) for (const { id, grams } of dish.batch) sum.set(id, (sum.get(id) ?? 0) + grams)
  }
  return [...sum].map(([id, grams]) => ({ id, grams }))
}

/** Bought products of one cooking, in the order of the shopping list: by aisle, then by name. Water is left out. */
function cookingList(report: Report, day: number, catalog: Catalog) {
  const items = cookingProducts(report, day).filter((i) => catalog.ingredient(i.id).place !== null)
  const rank = (id: string) => {
    const at = AISLES.findIndex(([name]) => name === catalog.ingredient(id).category)
    return at < 0 ? AISLES.length : at
  }
  return items.sort((a, b) => rank(a.id) - rank(b.id) || catalog.ingredient(a.id).name.localeCompare(catalog.ingredient(b.id).name, 'ru'))
}

/** What the next cooking needs, grouped like the shopping list. Hidden behind a summary: it is long. */
function CookingProducts({ report, day, catalog }: { report: Report; day: number; catalog: Catalog }) {
  const items = cookingList(report, day, catalog)
  if (items.length === 0) return null
  return (
    <details className="cook-products">
      <summary>Продукты: {count(items.length, 'позиция', 'позиции', 'позиций')}</summary>
      <ul>
        {items.map(({ id, grams }) => {
          const product = catalog.ingredient(id)
          return (
            <li key={id} style={{ '--cat': aisleColor(product.category) } as CSSProperties}>
              <span>{product.name}</span> <b>{amount(product, grams)}</b>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

/** Right column of the cooking screen. */
export function CookSide({ plan, report, catalog, day }: { plan: SavedPlan; report: Report; catalog: Catalog; day: number }) {
  const items = cookingList(report, day, catalog).map(({ id, grams }) => {
    const product = catalog.ingredient(id)
    return { id, name: product.name, text: amount(product, grams) }
  })
  return (
    <aside className="side widgets cook-side" aria-label="Сводка готовки">
      <section className="widget">
        <h2>Эта готовка</h2>
        <CookedRing plan={plan} cookDay={day} />
      </section>
      {items.length > 0 && (
        <section className="widget">
          <h2>Продукты</h2>
          <p className="hint">Вес сырых продуктов на всю готовку. Нажмите на продукт, чтобы отметить его.</p>
          <Ingredients key={day} items={items} />
        </section>
      )}
    </aside>
  )
}

/** Market and store parts of the week's bill as one split bar. */
function Split({ marketCost, storeCost }: { marketCost: number; storeCost: number }) {
  const sum = marketCost + storeCost
  const market = sum > 0 ? Math.round((marketCost / sum) * 100) : 0
  return (
    <div className="meter">
      <p><span>Рынок</span> <b>{rub(marketCost)}</b> · <span>магазин</span> <b>{rub(storeCost)}</b></p>
      <div className="bar split" aria-hidden="true"><i style={{ inlineSize: `${market}%` }} /><i /></div>
      <p className="hint">На рынке {market}% чека, в магазине {100 - market}%.</p>
    </div>
  )
}

export function TodaySide({ plan, report, catalog, day, onDay }: { plan: SavedPlan; report: Report; catalog: Catalog; day: number; onDay: (day: number) => void }) {
  const { settings, start } = plan
  const week = Math.floor(day / 7)
  const next = report.cookings.find((c) => c.day >= day)
  const shopping = report.shopping.weeks[week]!
  const month = settings.weeks > 1
  return (
    <aside className="side widgets" aria-label="Сводка">
      {next && (
        <section className="widget">
          <h2>Ближайшая готовка</h2>
          <p><b>{next.day === day ? 'Сегодня' : `${capital(weekday(addDays(start, next.day)))}, ${dayMonth(addDays(start, next.day))}`}</b></p>
          <p className="hint">{count(next.dishes.length, 'блюдо', 'блюда', 'блюд')}, около {num(cookingMinutes(next.dishes))} мин</p>
          <CookedRing plan={plan} cookDay={next.day} />
          <CookingProducts report={report} day={next.day} catalog={catalog} />
          <a className="tonal" href={cookHash(next.day)}>Начать готовку<GoIcon /></a>
        </section>
      )}
      <section className="widget">
        <h2>Покупки</h2>
        <BoughtRing plan={plan} report={report} week={week} catalog={catalog} />
        <a className="tonal" href="#shopping">К списку<GoIcon /></a>
      </section>
      <section className="widget">
        <h2>Неделя</h2>
        <DayChart start={start} firstDay={week * 7} goal={settings.kcal} day={day} onDay={onDay}
          days={report.days.slice(week * 7, week * 7 + 7).map((d) => d.kcal)} />
      </section>
      <section className="widget">
        <div className="sum">
          <h2>{month ? `Чек недели ${week + 1}` : 'Чек недели'}</h2>
          <b>{rub(shopping.marketCost + shopping.storeCost)}</b>
        </div>
        <Split marketCost={shopping.marketCost} storeCost={shopping.storeCost} />
        {month && <p className="hint">За 4 недели {rub(report.shopping.total)}</p>}
      </section>
    </aside>
  )
}

export function ShoppingSide({ plan, report, week, catalog }: { plan: SavedPlan; report: Report; week: number; catalog: Catalog }) {
  const { marketCost, storeCost } = report.shopping.weeks[week]!
  return (
    <aside className="side" aria-label="Сводка покупок">
      <h2>Сводка покупок</h2>
      <Bought plan={plan} report={report} week={week} catalog={catalog} />
      <Split marketCost={marketCost} storeCost={storeCost} />
      {plan.settings.budget !== null && (
        <Meter label="Бюджет" value={Math.ceil(report.shopping.total)} goal={plan.settings.budget} unit="₽" />
      )}
    </aside>
  )
}

export function SettingsSide({ plan }: { plan: SavedPlan | null }) {
  if (!plan) return (
    <aside className="side" aria-label="Как собирается меню">
      <h2>Как собирается меню</h2>
      <ul className="facts-list">
        <li>Норма считается по анкете или берётся та, что вы введёте сами.</li>
        <li>Блюда подбираются так, чтобы день отличался от нормы не больше чем на 5% по калориям, а белка было не меньше 90%.</li>
        <li>Готовить можно заранее: меню сгруппировано по дням готовки.</li>
      </ul>
      <p className="hint">Заполните настройки и нажмите «Собрать меню»: здесь появится итог.</p>
    </aside>
  )
  const { kcal, protein, weeks, cookTimes, budget, people = 1 } = plan.settings
  return (
    <aside className="side" aria-label="Текущая норма">
      <h2>Текущая норма</h2>
      <p className="big-num"><b>{num(kcal)}</b> ккал и <b>{num(protein)}</b> г белка в день</p>
      <ul className="facts-list">
        <li>Меню на {weeks === 1 ? 'неделю' : '4 недели'}, готовка {COOK[cookTimes].toLowerCase()}{cookTimes === 7 ? '' : ' в неделю'}{people > 1 && `, на ${count(people, 'человека', 'человека', 'человек')}`}.</li>
        <li>Блюда подбираются так, чтобы день отличался от нормы не больше чем на 5% по калориям, а белка было не меньше 90%.</li>
        <li>{budget === null ? 'Бюджет не задан: меню ищет дешёвые блюда, но не ограничено суммой.' : `Бюджет ${rub(budget)} за весь срок.`}</li>
      </ul>
      <p className="hint">Новые ответы в анкете меняют норму после кнопки сборки меню.</p>
    </aside>
  )
}

export function SwapSide({ report, block, slot }: { report: Report; block: number; slot: Slot }) {
  const { day } = report.blocks[block]!
  const dish = day.dishes[SLOTS.indexOf(slot)]!
  return (
    <aside className="side" aria-label="Текущее блюдо">
      <h2>Сейчас в меню</h2>
      <span className="thumb wide"><DishPicture recipe={dish.recipe} /></span>
      <p><b>{dish.recipe.name}</b></p>
      <p className="hint">{SLOT[slot]}, готовить {dish.recipe.minutes} мин. День сейчас: {num(day.kcal)} ккал, белка {num(day.protein)} г.</p>
    </aside>
  )
}
