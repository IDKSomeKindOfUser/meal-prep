import { t } from './i18n'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowLeftRight, Check, ChevronRight, Clock, Cookie, CookingPot, Copy, Drumstick, Feather, Flame, Moon, Refrigerator, Sun, TriangleAlert, Weight, type LucideIcon } from 'lucide-react'
import type { Recipe } from '../data/types'
import type { PortionedDish } from '../planner/portions'
import type { Block } from '../planner/schedule'
import { frozenDays } from '../planner/schedule'
import type { Slot } from '../planner/types'
import type { Report } from '../planner'
import { weightOf } from '../planner/weight'
import { DishPicture } from './DishPicture'
import { daysCount, num, SLOT } from './labels'
import { swap } from './transition'
import { useSwipe } from './swipe'
import { tiltProps } from './tilt'
import { dishTints, type Tint } from './tints'

export function BackLink({ href, onClick, children }: { href: string; onClick?: (e: import("react").MouseEvent) => void; children: ReactNode }) {
  return <a className="back" href={href} onClick={onClick}><ArrowLeft aria-hidden="true" />{children}</a>
}

export const GoIcon = () => <ChevronRight className="go-icon" aria-hidden="true" />

/** Icon and label of the copy button: both states live in the DOM for the swap. */
export function CopyContent({ copied }: { copied: boolean }) {
  return (
    <>
      <span className="copy-icons"><Copy aria-hidden="true" /><Check aria-hidden="true" /></span>
      <span className="copy-label"><span className="copy-old" aria-hidden={copied || undefined}>{t('Скопировать список')}</span><span className="copy-new" aria-hidden={!copied || undefined}>{t('Скопировано')}</span></span>
    </>
  )
}

const MEAL_ICON: Record<Slot, LucideIcon> = { breakfast: Sun, lunch: CookingPot, dinner: Moon, snack: Cookie, snack2: Cookie }

/** The meal tag of a card. Its icon belongs to the new look and is hidden in the old one. */
export function MealTag({ slot, children }: { slot: Slot; children: ReactNode }) {
  const Icon = MEAL_ICON[slot]
  return <li><Icon className="nl" aria-hidden="true" />{children}</li>
}

/** The same tag on the cover of the dish screen, only in the new look: the line under the title already names the meal. */
export function CoverMeal({ slot }: { slot: Slot }) {
  const Icon = MEAL_ICON[slot]
  return <span className="hero-meal nl" aria-hidden="true"><Icon />{SLOT[slot]}</span>
}

/** «552 ккал» with the number apart from its unit, so a chip can set them in two lines. */
export function Measure({ text, n }: { text: string; n: string }) {
  const at = text.indexOf(n)
  return <span>{text.slice(0, at)}<b>{n}</b>{text.slice(at + n.length)}</span>
}

/** Calories, protein, time and shelf life as chips of a `.facts` list, each with its own colored icon. Shelf life shows only with the new chips. */
export function MacroFacts({ kcal, protein, minutes, keepDays }: { kcal: number; protein?: number; minutes: number; keepDays: number }) {
  return (
    <>
      <li className="ico kcal"><Flame aria-hidden="true" /><Measure text={t('{n} ккал', { n: num(kcal) })} n={num(kcal)} /></li>
      {protein !== undefined && <li className="ico protein"><Drumstick aria-hidden="true" /><Measure text={t('{n} г белка', { n: num(protein) })} n={num(protein)} /></li>}
      <li className="ico mins"><Clock aria-hidden="true" /><Measure text={t('{n} мин', { n: minutes })} n={String(minutes)} /></li>
      <li className="ico keep only-new" title={t('в холодильнике {days}', { days: daysCount(keepDays) })}><Refrigerator aria-hidden="true" /><Measure text={daysCount(keepDays)} n={String(keepDays)} /></li>
    </>
  )
}

/** «Лёгкое» or «тяжёлое» in a `.chips-info` list; an ordinary dish has no chip. */
export function WeightChip({ recipe }: { recipe: Recipe }) {
  const weight = weightOf(recipe)
  if (weight === null) return null
  return weight === 'light' ? <li className="weight"><Feather aria-hidden="true" /><span>{t('лёгкое')}</span></li> : <li className="weight"><Weight aria-hidden="true" /><span>{t('тяжёлое')}</span></li>
}

/** Goes with the chip: what it is based on. */
export function WeightNote({ recipe }: { recipe: Recipe }) {
  return weightOf(recipe) === null ? null : <p className="note">{t('Лёгкое блюдо или тяжёлое, сайт прикидывает по составу. Это не медицинский совет.')}</p>
}

/** The extra colors of a dish card; app.css blends them with the meal color. */
export const tintProps = (tints: Tint[]) => tints.length === 0 ? {} : {
  'data-tinted': true,
  style: { '--tint-1': `var(--t-${tints[0]})`, '--tint-2': `var(--t-${tints[1] ?? tints[0]})` } as CSSProperties,
}

export interface SwipeSwap { href: string; open: boolean; onOpen: (open: boolean) => void }

/**
 * A dish of the day. With `about` the card also carries a short description, a calories and time line
 * and the macros, which app.css shows only on a wide screen, and it tilts after the mouse.
 */
export function DishField({ slot, dish, href, note, big, cooked, swap, about, allergens }: { slot: Slot; dish: PortionedDish; href?: string; note?: string; big?: boolean; cooked?: boolean; swap?: SwipeSwap; about?: string; allergens?: { contains: string; may: string } }) {
  const swipe = useSwipe(swap?.open ?? false, swap?.onOpen ?? (() => {}))
  const rich = about !== undefined
  const pointer = rich ? {
    onPointerMove(e: PointerEvent<HTMLElement>) { if (swap) swipe.onPointerMove(e); tiltProps.onPointerMove(e) },
    onPointerLeave: tiltProps.onPointerLeave,
  } : {}
  return (
    <li className={`dish${big ? ' big' : ''}${rich ? ' rich tilt' : ''}${swap ? ` swipe${swap.open ? ' open' : ''}` : ''}`} data-slot={slot} {...tintProps(dishTints(dish.recipe))} {...(swap && swipe)} {...pointer}>
      {swap && <a className="swipe-action" href={swap.href} tabIndex={-1} aria-hidden="true"><ArrowLeftRight aria-hidden="true" /><span>{t('Заменить')}</span></a>}
      <div>
        <h2>{href ? <a href={href}>{t(dish.recipe.name)}<GoIcon /></a> : t(dish.recipe.name)}</h2>
        <ul className="facts">
          <MealTag slot={slot}>{SLOT[slot]}</MealTag>
          <MacroFacts kcal={dish.kcal} protein={dish.protein} minutes={dish.recipe.minutes} keepDays={dish.recipe.keepDays} />
          {rich && <WeightChip recipe={dish.recipe} />}
          {allergens?.contains && <li className="warnchip"><TriangleAlert aria-hidden="true" />{allergens.contains}</li>}
          {allergens?.may && <li className="warnchip maybe"><TriangleAlert aria-hidden="true" />{t('возможно, {list}', { list: allergens.may })}</li>}
          {cooked && <li className="cooked">{t('Приготовлено')}</li>}
        </ul>
        {rich && <p className="sum">{t('{n} ккал', { n: num(dish.kcal) })} · {t('{n} мин', { n: dish.recipe.minutes })}</p>}
        {about && <p className="about">{about}</p>}
        {rich && <p className="bju">{t('Белки {p} г · Жиры {f} г · Углеводы {c} г', { p: num(dish.protein), f: num(dish.fat), c: num(dish.carbs) })}</p>}
        {note && <p className="from">{note}</p>}
      </div>
      <DishPicture recipe={dish.recipe} />
    </li>
  )
}

/** Where the portion of this day comes from. */
export function portionNote(dish: PortionedDish, block: Block, day: number): string {
  if (day === block.cookDay) return t('готовим в этот день')
  return frozenDays(dish.recipe, block).includes(day) ? t('из морозилки') : t('из холодильника')
}

export function WeekTabs({ weeks, week, onChange }: { weeks: number; week: number; onChange: (week: number) => void }) {
  if (weeks === 1) return null
  return (
    <div className="tabs" role="group" aria-label={t('Неделя')}>
      {Array.from({ length: weeks }, (_, i) => (
        <button key={i} type="button" aria-pressed={i === week} aria-label={`${t('Неделя')} ${i + 1}`} onClick={() => swap(() => onChange(i))}>
          <span className="wide">{t('Неделя')}</span><span className="short">{t('Нед.')}</span> {i + 1}
        </button>
      ))}
    </div>
  )
}

export function Warnings({ report, edited, children }: { report: Report; edited: boolean; children?: ReactNode }) {
  return (
    <>
      {report.warnings.includes('kcal') && (
        <p className="note">{edited ? t('В части дней калории отличаются от нормы больше чем на 5%.') : t('В части дней калории отличаются от нормы больше чем на 5%: точнее при этих ограничениях не вышло.')}</p>
      )}
      {report.warnings.includes('protein') && (
        <p className="note">{edited ? t('В части дней белка меньше 90% цели.') : t('В части дней белка меньше 90% цели: больше при этих ограничениях не вышло.')}</p>
      )}
      {children}
    </>
  )
}
