import type { CSSProperties } from 'react'
import { BackLink, DishField } from './parts'
import { frozenDays } from '../planner/schedule'
import type { Report } from '../planner'
import { ALL_SLOTS, SHOWN_SLOTS } from '../planner/types'
import { t } from './i18n'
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
    const note = [when, count(block.days * people, 'порция', 'порции', 'порций'), frozen.length > 0 && t('в морозилку {n} из {all}', { n: frozen.length * people, all: block.days * people })]
      .filter(Boolean).join(' · ')
    return <DishField key={`${index}-${slot}`} slot={slot} dish={dish} href={dishHash(index, slot)} note={note}
      cooked={plan.cooked?.includes(cookedKey(index, slot))} />
  }

  return (
    <article className="recipe">
      <div className="top"><BackLink href="#today">{t('Назад к меню дня')}</BackLink></div>
      <header className="cook-head">
        <h1 tabIndex={-1}>{t('Готовка: {day}, {date}', { day: weekday(date), date: dayMonth(date) })}</h1>
        <p className="sub">{t('Примерно {n} минут', { n: order.minutes })}{tools.length > 1 && t(', если {list} и {last} работают одновременно', { list: tools.slice(0, -1).map((x) => t(x)).join(', '), last: t(tools.at(-1)!) })}.</p>
        {week.length > 1 && (
          <div className="tabs cooks" role="group" aria-label={t('Готовка недели')} style={{ '--n': week.length } as CSSProperties}>
            {week.map((c) => {
              const iso = addDays(plan.start, c.day)
              const covered = new Set(c.dishes.flatMap((d) => d.days)).size
              return (
                <button key={c.day} type="button" aria-pressed={c.day === day} aria-label={`${weekday(iso)}, ${dayMonth(iso)}, ${t('на {days}', { days: daysCount(covered) })}`}
                  onClick={() => { if (c.day !== day) location.replace(cookHash(c.day)) }}>
                  {weekdayShort(iso)[0]!.toUpperCase() + weekdayShort(iso).slice(1)}, {t('на {days}', { days: daysCount(covered) })}
                </button>
              )
            })}
          </div>
        )}
      </header>
      {order.steps.length > 0 && (
        <section>
          <h2>{t('По порядку')}</h2>
          <p>{t('Самое долгое ставьте первым. Следующее блюдо — когда освободится прибор.')}</p>
          <ol className="meals cook-list">
            {order.steps.map((s) => row(s.item, `${t(s.tool)[0]!.toUpperCase()}${t(s.tool).slice(1)}, ${s.start ? t('через {n} мин', { n: s.start }) : t('сразу')}`))}
          </ol>
        </section>
      )}
      {order.meanwhile.length > 0 && (
        <section>
          <h2>{order.steps.length > 0 ? t('Пока всё готовится') : t('Без готовки')}</h2>
          <ul className="meals cook-list">{order.meanwhile.map((r) => row(r))}</ul>
        </section>
      )}
      <section>
        <h2>{t('В конце')}</h2>
        <p>
          {t('Остудите блюда и разложите по {containers}.', { containers: count(portions, 'контейнеру', 'контейнерам', 'контейнерам') })}
          {frozen > 0 && ` ${t('{containers} уберите в морозилку, остальное в холодильник.', { containers: count(frozen, 'контейнер', 'контейнера', 'контейнеров') })}`}
        </p>
      </section>
    </article>
  )
}
