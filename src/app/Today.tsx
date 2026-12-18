import { t } from './i18n'
import { Dices } from 'lucide-react'
import type { Report } from '../planner'
import { blocks } from '../planner/schedule'
import { ALL_SLOTS, SHOWN_SLOTS, type Catalog } from '../planner/types'
import { useEffect, useState, type CSSProperties } from 'react'
import { addDays, dayMonth, dayNumber, dayOfPlan, daysBetween, weekday, weekdayShort } from './dates'
import { ALLERGEN, daysCount, num, money } from './labels'
import { recipeAllergens } from '../data'
import type { Recipe } from '../data/types'
import { DishField, portionNote, Warnings, WeekTabs } from './parts'
import { dishHash, swapHash } from './route'
import { cookedKey, type SavedPlan } from './storage'
import { swap } from './transition'
import { Num, Phrase } from './Num'
import { MorphText } from './MorphText'
import { dishAbout } from './about'
import { currentTodayView } from './todayView'

interface Props {
  plan: SavedPlan
  report: Report
  today: string
  day: number
  onDay: (day: number) => void
  busy: boolean
  onShuffle: () => void
  catalog: Catalog
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

// Каскад карточек играет только при первом показе «Сегодня» за сессию, не при смене дня.
let cascaded = false

export function Today({ plan, report, today, day, onDay, busy, onShuffle, catalog }: Props) {
  const [cascade] = useState(() => !cascaded)
  const [opened, setOpened] = useState<{ day: number; slot: string } | null>(null)
  const [view] = useState(currentTodayView)
  useEffect(() => { cascaded = true }, [])
  const { settings, start } = plan
  const date = addDays(start, day)
  const place = dayOfPlan(start, report.days.length, today)
  const week = Math.floor(day / 7)
  const menu = report.days[day]!
  const schedule = blocks(settings.cookTimes, settings.weeks)
  const blockIndex = schedule.findIndex((b) => day >= b.firstDay && day < b.firstDay + b.days)
  const block = schedule[blockIndex]!
  const shown = SHOWN_SLOTS.map((slot) => [slot, ALL_SLOTS.indexOf(slot)] as const).filter(([, i]) => menu.dishes[i])
  // «Главное блюдо»: обед идёт первым и крупно, остальные блюда рядом под ним.
  const ordered = view === 'spotlight' ? [...shown.filter(([s]) => s === 'lunch'), ...shown.filter(([s]) => s !== 'lunch')] : shown
  const allergenNames = (recipe: Recipe) => {
    const { contains, may } = recipeAllergens(recipe, catalog.ingredient)
    const names = (list: typeof may) => list.map((a) => ALLERGEN[a].toLowerCase()).join(', ')
    return { contains: names(contains), may: names(may) }
  }
  return (
    <>
      <header>
        <h1 tabIndex={-1}><MorphText text={date === today ? `${t('Сегодня')}, ${weekday(date)}` : `${capital(weekday(date))}, ${dayMonth(date)}`} /></h1>
        <p className="sub"><Phrase ru={'{kcal} ккал, белка {protein} г'} nodes={{ kcal: <Num text={num(menu.kcal)} />, protein: <Num text={num(menu.protein)} /> }} />{day === block.cookDay && t(', готовим в этот день')}</p>
        {place.state === 'before' && <p className="note">{t('Меню начинается {date}, через {days}.', { date: dayMonth(start), days: daysCount(daysBetween(today, start)) })}</p>}
        {place.state === 'ended' && <p className="note">{t('Это меню закончилось {date}. Соберите новое, оно начнётся с сегодняшнего дня.', { date: dayMonth(addDays(start, report.days.length - 1)) })}</p>}
        <WeekTabs weeks={settings.weeks} week={week} onChange={(w) => onDay(w * 7 + (day % 7))} />
        <div className="days" role="group" aria-label={t('День')}>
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
      </header>
      <div className="today-view">
      <ul className={cascade ? 'meals cascade' : 'meals'} data-view={view} style={{ '--n': Math.max(1, ordered.length - 1) } as CSSProperties} aria-label={t('Блюда дня')}>
        {ordered.map(([slot, i]) => (
          <DishField key={slot} slot={slot} dish={menu.dishes[i]!} href={dishHash(blockIndex, slot)} note={day === block.cookDay ? undefined : portionNote(menu.dishes[i]!, block, day)} big={slot === 'lunch'} cooked={plan.cooked?.includes(cookedKey(blockIndex, slot))}
            allergens={allergenNames(menu.dishes[i]!.recipe)}
            about={dishAbout(menu.dishes[i]!.recipe, (id) => t(catalog.ingredient(id).name))}
            swap={{ href: swapHash(blockIndex, slot), open: opened?.day === day && opened.slot === slot, onOpen: (open) => setOpened(open ? { day, slot } : null) }} />
        ))}
      </ul>
      </div>
      <section className="rebuild">
        <button type="button" className="shuffle reroll" onClick={onShuffle} disabled={busy} aria-busy={busy}>
          <Dices aria-hidden="true" />
          <span><b>{busy ? t('Собираем меню…') : t('Собрать меню заново')}</b><small>{t('Пара вопросов о том, что не понравилось. Прошлое меню можно будет вернуть.')}</small></span>
        </button>
      </section>
      <section className="week-note">
        {report.shortage > 0 && (
          <p className="warn"><Phrase ru={'Не хватает {sum} до бюджета {budget}.'} nodes={{ sum: <Num text={money(report.shortage)} />, budget: money(settings.budget!) }} />{!plan.edited && ` ${t('Это самое дешёвое найденное меню.')}`}</p>
        )}
        <Warnings report={report} edited={plan.edited ?? false} />
      </section>
    </>
  )
}
