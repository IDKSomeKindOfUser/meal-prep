import type { CSSProperties } from 'react'
import { BackLink, DishField } from './parts'
import { frozenDays } from '../planner/schedule'
import type { Report } from '../planner'
import { ALL_SLOTS, SHOWN_SLOTS } from '../planner/types'
import { cookOrder } from './cookOrder'
import { addDays, dayMonth, weekday, weekdayShort } from './dates'
import { count, daysCount } from './labels'
import { cookHash, dishHash } from './route'
import { cookedKey, type SavedPlan } from './storage'

interface Props {
  plan: SavedPlan
  report: Report
  day: number
}

export function CookScreen({ plan, report, day }: Props) {
  const date = addDays(plan.start, day)
  const rows = report.blocks
    .map((b, index) => ({ ...b, index }))
    .filter((b) => b.block.cookDay === day)
    .flatMap(({ block, day: menu, index }) =>
      SHOWN_SLOTS.flatMap((slot) => {
        const dish = menu.dishes[ALL_SLOTS.indexOf(slot)]
        return !dish ? [] : { block, index, slot, dish, minutes: dish.recipe.minutes, tools: dish.recipe.tools }
      }))
  const order = cookOrder(rows)
  const tools = [...new Set(order.steps.map((s) => s.tool))]
  // Each person gets a container for every day.
  const people = plan.settings.people ?? 1
  const portions = rows.reduce((sum, r) => sum + r.block.days, 0) * people
  const frozen = rows.reduce((sum, r) => sum + frozenDays(r.dish.recipe, r.block).length, 0) * people
  // The other cookings of the same week, to switch between them without going back.
  const week = report.cookings.filter((c) => Math.floor(c.day / 7) === Math.floor(day / 7))

  // Same card as on the "Сегодня" screen; the note says when to start and what to do with the portions.
  const row = ({ block, index, slot, dish }: (typeof rows)[number], when?: string) => {
    const frozen = frozenDays(dish.recipe, block)
    const note = [when, count(block.days * people, 'порция', 'порции', 'порций'), frozen.length > 0 && `в морозилку ${frozen.length * people} из ${block.days * people}`]
      .filter(Boolean).join(' · ')
    return <DishField key={`${index}-${slot}`} slot={slot} dish={dish} href={dishHash(index, slot)} note={note}
      cooked={plan.cooked?.includes(cookedKey(index, slot))} />
  }

  return (
    <article className="recipe">
      <div className="top"><BackLink href="#today">Назад к меню дня</BackLink></div>
      <header>
        <h1 tabIndex={-1}>Готовка: {weekday(date)}, {dayMonth(date)}</h1>
        <p className="sub">Примерно {order.minutes} минут{tools.length > 1 && `, если ${tools.slice(0, -1).join(', ')} и ${tools.at(-1)} работают одновременно`}.</p>
        {week.length > 1 && (
          <div className="tabs cooks" role="group" aria-label="Готовка недели" style={{ '--n': week.length } as CSSProperties}>
            {week.map((c) => {
              const iso = addDays(plan.start, c.day)
              const covered = new Set(c.dishes.flatMap((d) => d.days)).size
              return (
                <button key={c.day} type="button" aria-pressed={c.day === day} aria-label={`${weekday(iso)}, ${dayMonth(iso)}, на ${daysCount(covered)}`}
                  onClick={() => { if (c.day !== day) location.replace(cookHash(c.day)) }}>
                  {weekdayShort(iso)[0]!.toUpperCase() + weekdayShort(iso).slice(1)}, на {daysCount(covered)}
                </button>
              )
            })}
          </div>
        )}
      </header>
      {order.steps.length > 0 && (
        <section>
          <h2>По порядку</h2>
          <p>Самое долгое ставьте первым. Следующее блюдо — когда освободится прибор.</p>
          <ol className="meals">
            {order.steps.map((s) => row(s.item, `${s.tool[0]!.toUpperCase()}${s.tool.slice(1)}, ${s.start ? `через ${s.start} мин` : 'сразу'}`))}
          </ol>
        </section>
      )}
      {order.meanwhile.length > 0 && (
        <section>
          <h2>{order.steps.length > 0 ? 'Пока всё готовится' : 'Без готовки'}</h2>
          <ul className="meals">{order.meanwhile.map((r) => row(r))}</ul>
        </section>
      )}
      <section>
        <h2>В конце</h2>
        <p>
          Остудите блюда и разложите по {count(portions, 'контейнеру', 'контейнерам', 'контейнерам')}.
          {frozen > 0 && ` ${count(frozen, 'контейнер', 'контейнера', 'контейнеров')} уберите в морозилку, остальное в холодильник.`}
        </p>
      </section>
    </article>
  )
}
