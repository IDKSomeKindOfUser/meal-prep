import { t } from './i18n'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, ArrowLeftRight, Check, ChevronRight, Clock, Copy, Drumstick, Feather, Flame, Weight } from 'lucide-react'
import type { Recipe } from '../data/types'
import type { PortionedDish } from '../planner/portions'
import type { Block } from '../planner/schedule'
import { frozenDays } from '../planner/schedule'
import type { Slot } from '../planner/types'
import type { Report } from '../planner'
import { weightOf } from '../planner/weight'
import { DishPicture } from './DishPicture'
import { num, SLOT } from './labels'
import { swap } from './transition'
import { useSwipe } from './swipe'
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

/** Calories, protein and time as chips of a `.facts` list, each with its own colored icon. */
export function MacroFacts({ kcal, protein, minutes }: { kcal: number; protein?: number; minutes: number }) {
  return (
    <>
      <li className="ico kcal"><Flame aria-hidden="true" />{t('{n} ккал', { n: num(kcal) })}</li>
      {protein !== undefined && <li className="ico protein"><Drumstick aria-hidden="true" />{t('{n} г белка', { n: num(protein) })}</li>}
      <li className="ico mins"><Clock aria-hidden="true" />{t('{n} мин', { n: minutes })}</li>
    </>
  )
}

/** «Лёгкое» or «тяжёлое» in a `.chips-info` list; an ordinary dish has no chip. */
export function WeightChip({ recipe }: { recipe: Recipe }) {
  const weight = weightOf(recipe)
  if (weight === null) return null
  return weight === 'light' ? <li><Feather aria-hidden="true" />{t('лёгкое')}</li> : <li><Weight aria-hidden="true" />{t('тяжёлое')}</li>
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

export function DishField({ slot, dish, href, note, big, cooked, swap }: { slot: Slot; dish: PortionedDish; href: string; note?: string; big?: boolean; cooked?: boolean; swap?: SwipeSwap }) {
  const swipe = useSwipe(swap?.open ?? false, swap?.onOpen ?? (() => {}))
  return (
    <li className={`dish${big ? ' big' : ''}${swap ? ` swipe${swap.open ? ' open' : ''}` : ''}`} data-slot={slot} {...tintProps(dishTints(dish.recipe))} {...(swap && swipe)}>
      {swap && <a className="swipe-action" href={swap.href} tabIndex={-1} aria-hidden="true"><ArrowLeftRight aria-hidden="true" /><span>{t('Заменить')}</span></a>}
      <div>
        <h2><a href={href}>{t(dish.recipe.name)}<GoIcon /></a></h2>
        <ul className="facts">
          <li>{SLOT[slot]}</li>
          <MacroFacts kcal={dish.kcal} protein={dish.protein} minutes={dish.recipe.minutes} />
          {cooked && <li className="cooked">{t('Приготовлено')}</li>}
        </ul>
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
