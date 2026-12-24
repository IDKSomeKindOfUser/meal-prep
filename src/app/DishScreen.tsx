import type { CSSProperties } from 'react'
import { Struck } from './Drawn'
import { spiceText, stepsOf, t } from './i18n'
import { BackLink, CoverMeal, Measure, tintProps, WeightChip, WeightNote } from './parts'
import { dishTints } from './tints'
import { ArrowLeftRight, Check, ChefHat, Clock, Pencil, Refrigerator, Scale, ShoppingBasket, Snowflake, TriangleAlert } from 'lucide-react'
import { recipeAllergens } from '../data'
import type { Report } from '../planner'
import { frozenDays, type Block } from '../planner/schedule'
import { ALL_SLOTS, slotsOf, type Catalog, type Slot } from '../planner/types'
import { addDays, dayMonth, weekday, weekdayShort } from './dates'
import { DishPicture } from './DishPicture'
import { ALLERGEN, amount, count, daysCount, num, SLOT } from './labels'
import { Steps } from './Steps'
import { recipeHash, swapHash } from './route'
import { cookedKey, type SavedPlan } from './storage'
import { celebrate } from './confetti'
import { tickScope, useTicks } from './ticks'

interface Props {
  plan: SavedPlan
  report: Report
  catalog: Catalog
  /** The recipe was added by the user. */
  isOwn: (recipeId: string) => boolean
  block: number
  slot: Slot
  onSwap: () => void
  onCooked: (key: string, cooked: boolean) => void
}

/** The days a block is eaten on. */
export function blockDays(start: string, block: Block): string {
  const first = addDays(start, block.firstDay)
  const last = addDays(start, block.firstDay + block.days - 1)
  return block.days === 1 ? `${weekday(first)}, ${dayMonth(first)}` : `${weekdayShort(first)} – ${weekdayShort(last)}, ${dayMonth(first)} – ${dayMonth(last)}`
}

/** Список продуктов: нажатие отмечает продукт, он зачёркивается. */
export function Ingredients({ items, scope }: { scope?: string; items: { id: string; name: string; text: string; group?: { name: string; color: string } }[] }) {
  const [got, toggle] = useTicks<string>(scope, 'products', (id) => items.some((i) => i.id === id))
  // Подряд идущие продукты одного вида — один список с заголовком; без вида — один общий список.
  const parts: { group?: { name: string; color: string }; list: typeof items }[] = []
  for (const i of items) {
    const last = parts.at(-1)
    if (last && last.group?.name === i.group?.name) last.list.push(i)
    else parts.push({ group: i.group, list: [i] })
  }
  return (
    <>
      {parts.map(({ group, list }) => (
        <div key={group?.name ?? ''}>
          {group && <h3 className="aisle" style={{ '--cat': group.color } as CSSProperties}>{group.name}</h3>}
          <ul className="amounts">
            {list.map((i) => (
              <li key={i.id} className={got.has(i.id) ? 'ticked' : undefined}>
                <label>
                  <input type="checkbox" checked={got.has(i.id)} onChange={() => toggle(i.id)} />
                  <span><Struck text={i.name} /></span><b><Struck text={i.text} /></b>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

export function DishScreen({ plan, report, catalog, isOwn, block: index, slot, onSwap, onCooked }: Props) {
  const { block, day } = report.blocks[index]!
  const dish = day.dishes[ALL_SLOTS.indexOf(slot)]!
  const { recipe } = dish
  const frozen = frozenDays(recipe, block)
  const percent = Math.round(dish.scale * 100)
  const portion = Math.round((recipe.cookedGrams * dish.scale) / 10) * 10
  // A portion for every day and every person.
  const served = block.days * (plan.settings.people ?? 1)
  const { contains, may } = recipeAllergens(recipe, catalog.ingredient)
  const names = (list: typeof may) => list.map((a) => ALLERGEN[a].toLowerCase()).join(', ')
  const source = recipe.source as { name: string; url: string } | null
  const cook = addDays(plan.start, block.cookDay)
  const key = cookedKey(index, slot)
  const cooked = plan.cooked?.includes(key) ?? false
  const scope = tickScope(plan, index, slot, recipe.id)
  // Блюда той же готовки: когда отмечено последнее, праздник больше.
  const session = report.blocks.flatMap((b, i) => (b.block.cookDay === block.cookDay ? slotsOf(plan.menu[i]!).map((s) => cookedKey(i, s)) : []))
  const last = session.every((k) => k === key || plan.cooked?.includes(k))
  return (
    <article className="recipe">
      <div className="top"><BackLink href="#today">{t('Назад к меню дня')}</BackLink><span className="top-name" aria-hidden="true">{t(recipe.name)}</span></div>
      <div className="dish hero" data-slot={slot} {...tintProps(dishTints(recipe))}>
        <h1 tabIndex={-1}>{t(recipe.name)}</h1>
        <p>{SLOT[slot]}, {blockDays(plan.start, block)}</p>
        <dl className="macros" aria-label={t('Одна порция')}>
          <div><dt>{t('ккал')}</dt><dd>{num(dish.kcal)}</dd></div>
          <div><dt>{t('белки, г')}</dt><dd>{num(dish.protein)}</dd></div>
          <div><dt>{t('жиры, г')}</dt><dd>{num(dish.fat)}</dd></div>
          <div><dt>{t('углеводы, г')}</dt><dd>{num(dish.carbs)}</dd></div>
        </dl>
        <DishPicture recipe={recipe} />
        <CoverMeal slot={slot} />
        <ul className="chips-info" aria-label={t('Коротко о блюде')}>
          <li className="mins"><Clock aria-hidden="true" /><Measure text={t('около {n} мин.', { n: recipe.minutes })} n={String(recipe.minutes)} /></li>
          <li className="mins"><Scale aria-hidden="true" /><Measure text={t('порция ≈ {n} г', { n: num(portion) })} n={num(portion)} /></li>
          <WeightChip recipe={recipe} />
          <li className="keep"><Refrigerator aria-hidden="true" /><Measure text={t('в холодильнике {days}', { days: daysCount(recipe.keepDays) })} n={String(recipe.keepDays)} /></li>
          {recipe.freezable && <li className="cold"><Snowflake aria-hidden="true" /><span>{t('можно заморозить')}</span></li>}
          {contains.length > 0 && <li className="warnchip"><TriangleAlert aria-hidden="true" />{names(contains)}</li>}
          {may.length > 0 && <li className="warnchip maybe"><TriangleAlert aria-hidden="true" />{t('возможно, {list}', { list: names(may) })}</li>}
        </ul>
        <dl className="about">
          <div><dt>{t('Готовим')}</dt><dd>{weekday(cook)}, {dayMonth(cook)}</dd></div>
          {frozen.length > 0 && <div><dt>{t('В морозилку')}</dt><dd>{t('порции на {days}', { days: frozen.map((d) => weekdayShort(addDays(plan.start, d))).join(', ') })}</dd></div>}
        </dl>
        <div className="actions">
          <button type="button" className="tonal" data-on={cooked || undefined} onClick={(e) => { if (!cooked) celebrate(last ? 'cooking' : 'dish', e.currentTarget); onCooked(key, !cooked) }}>
            <Check aria-hidden="true" />{cooked ? t('Приготовлено') : t('Отметить приготовленным')}
          </button>
          <a className="go" href={swapHash(index, slot)} onClick={onSwap}><ArrowLeftRight className="bi" aria-hidden="true" />{t('Заменить блюдо')}</a>
          {isOwn(recipe.id) && <a className="back" href={recipeHash(recipe.id)}><Pencil aria-hidden="true" />{t('Изменить рецепт')}</a>}
        </div>
      </div>
      <div className="cols" data-slot-mark={slot}>
      <section className="panel">
        <h2><ShoppingBasket aria-hidden="true" />{t('Продукты')}</h2>
        <p>{t('На {portions}, вес сырых продуктов. Готовое блюдо разделите на {served} {word} по ≈ {n} г. Нажмите на продукт, чтобы отметить его.', { portions: count(served, 'порцию', 'порции', 'порций'), served, word: served === 1 ? t('порцию') : t('равные порции'), n: num(portion) })}</p>
        <Ingredients key={scope} scope={scope} items={dish.batch.map(({ id, grams }) => { const product = catalog.ingredient(id); return { id, name: t(product.name), text: amount(product, grams) } })} />
        {recipe.spices && <p className="note">{t('Специи: {list}.', { list: spiceText(recipe.spices) })}</p>}
        <WeightNote recipe={recipe} />
      </section>
      <section className="panel">
        <h2><ChefHat aria-hidden="true" />{t('Как готовить')}</h2>
        {Math.abs(percent - 100) > 5 && (
          <p>{percent > 100 ? t('Шаги написаны для обычной порции. Ваша порция больше на {n}%: граммы в шагах берите на столько же больше.', { n: Math.abs(percent - 100) }) : t('Шаги написаны для обычной порции. Ваша порция меньше на {n}%: граммы в шагах берите на столько же меньше.', { n: Math.abs(percent - 100) })}</p>
        )}
        {recipe.steps.length === 0 && <p>{t('Шаги не записаны.')}</p>}
        <Steps key={scope} scope={scope} steps={stepsOf(recipe)} />
        <p className="note">{t('Всего выйдет ≈ {total} г готового блюда: на {portions} по ≈ {n} г.', { total: num(portion * served), portions: count(served, 'порцию', 'порции', 'порций'), n: num(portion) })}</p>
        {source && <p className="note">{t('Источник:')} <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></p>}
      </section>
      </div>
    </article>
  )
}
