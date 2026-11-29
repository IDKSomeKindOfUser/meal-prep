import { Dices } from 'lucide-react'
import type { Report } from '../planner'
import { blocks } from '../planner/schedule'
import { SHOWN_SLOTS, SLOTS } from '../planner/types'
import { useEffect, useState } from 'react'
import { addDays, dayMonth, dayNumber, dayOfPlan, daysBetween, weekday, weekdayShort } from './dates'
import { daysCount, num, rub } from './labels'
import { DishField, portionNote, Warnings, WeekTabs } from './parts'
import { dishHash } from './route'
import { cookedKey, type SavedPlan } from './storage'
import { swap } from './transition'

interface Props {
  plan: SavedPlan
  report: Report
  today: string
  day: number
  onDay: (day: number) => void
  busy: boolean
  onShuffle: () => void
  /** Moves the whole menu by `days` without rebuilding it. */
  onShift: (days: number) => void
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

// Каскад карточек играет только при первом показе «Сегодня» за сессию, не при смене дня.
let cascaded = false

export function Today({ plan, report, today, day, onDay, busy, onShuffle, onShift }: Props) {
  const [cascade] = useState(() => !cascaded)
  useEffect(() => { cascaded = true }, [])
  const { settings, start } = plan
  const date = addDays(start, day)
  const place = dayOfPlan(start, report.days.length, today)
  const week = Math.floor(day / 7)
  const menu = report.days[day]!
  const schedule = blocks(settings.cookTimes, settings.weeks)
  const blockIndex = schedule.findIndex((b) => day >= b.firstDay && day < b.firstDay + b.days)
  const block = schedule[blockIndex]!
  return (
    <>
      <header>
        <h1 tabIndex={-1}>{date === today ? `Сегодня, ${weekday(date)}` : `${capital(weekday(date))}, ${dayMonth(date)}`}</h1>
        <p className="sub">{num(menu.kcal)} ккал, белка {num(menu.protein)} г{day === block.cookDay && ', готовим в этот день'}</p>
        {place.state === 'before' && <p className="note">Меню начинается {dayMonth(start)}, через {daysCount(daysBetween(today, start))}.</p>}
        {place.state === 'ended' && <p className="note">Это меню закончилось {dayMonth(addDays(start, report.days.length - 1))}. Соберите новое, оно начнётся с сегодняшнего дня.</p>}
        <WeekTabs weeks={settings.weeks} week={week} onChange={(w) => onDay(w * 7 + (day % 7))} />
        <div className="days" role="group" aria-label="День">
          {Array.from({ length: 7 }, (_, i) => {
            const d = week * 7 + i
            const iso = addDays(start, d)
            return (
              <button key={d} type="button" aria-pressed={d === day} aria-label={`${weekday(iso)}, ${dayMonth(iso)}`}
                aria-current={iso === today ? 'date' : undefined} onClick={() => swap(() => onDay(d))}>
                {weekdayShort(iso)}<b>{dayNumber(iso)}</b>
              </button>
            )
          })}
        </div>
        <p className="shift">
          <span>Меню с {dayMonth(start)}.</span>
          <button type="button" className="textbtn" onClick={() => onShift(-1)}>На день раньше</button>
          <button type="button" className="textbtn" onClick={() => onShift(1)}>На день позже</button>
        </p>
      </header>
      <ul className={cascade ? 'meals cascade' : 'meals'} aria-label="Блюда дня">
        {SHOWN_SLOTS.map((slot) => [slot, SLOTS.indexOf(slot)] as const).map(([slot, i]) => (
          <DishField key={slot} slot={slot} dish={menu.dishes[i]!} href={dishHash(blockIndex, slot)} note={day === block.cookDay ? undefined : portionNote(menu.dishes[i]!, block, day)} big={slot === 'lunch'} cooked={plan.cooked?.includes(cookedKey(blockIndex, slot))} />
        ))}
      </ul>
      <section className="rebuild">
        <button type="button" className="shuffle reroll" onClick={onShuffle} disabled={busy} aria-busy={busy}>
          <Dices aria-hidden="true" />
          <span><b>{busy ? 'Собираем меню…' : 'Собрать меню заново'}</b><small>Пара вопросов о том, что не понравилось. Прошлое меню можно будет вернуть.</small></span>
        </button>
      </section>
      <section className="week-note">
        {report.shortage > 0 && (
          <p className="warn">Не хватает {rub(report.shortage)} до бюджета {rub(settings.budget!)}.{!plan.edited && ' Это самое дешёвое найденное меню.'}</p>
        )}
        <Warnings report={report} edited={plan.edited ?? false} />
      </section>
    </>
  )
}
