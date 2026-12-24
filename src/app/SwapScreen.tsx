import { t } from './i18n'
import { BackLink } from './parts'
import { useMemo, useRef, type MouseEvent } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { alternatives, type Alternative, type Report } from '../planner'
import { ALL_SLOTS, type Slot } from '../planner/types'
import { blockDays } from './DishScreen'
import { DishPicture } from './DishPicture'
import { ResetButton } from './ResetButton'
import { goalTone, num, proteinTone, money, signed, SLOT } from './labels'
import { dishHash } from './route'
import type { Catalog } from '../planner/types'
import type { SavedPlan } from './storage'
import { Num, Phrase } from './Num'

interface Props {
  plan: SavedPlan
  report: Report
  block: number
  slot: Slot
  catalog: Catalog
  busy: boolean
  onBack: (e: MouseEvent) => void
  onChoose: (recipeId: string) => void
  onResetWishes: (cookDay: number) => void
}

export function SwapScreen({ plan, report, block: index, slot, catalog, busy, onBack, onChoose, onResetWishes }: Props) {
  const { menu, settings } = plan
  const title = useRef<HTMLHeadingElement>(null)
  const options = useMemo(() => alternatives(menu, index, slot, settings, catalog), [menu, index, slot, settings, catalog])
  const { block, day } = report.blocks[index]!
  const now = day.dishes[ALL_SLOTS.indexOf(slot)]!.recipe
  const { total } = report.shopping
  const usedIn = (id: string) => {
    const same = ALL_SLOTS.find((s) => s !== slot && menu[index]![s] === id)
    if (same) return t('Уже есть в эти дни: {slot}', { slot: SLOT[same].toLowerCase() })
    return menu.some((row) => ALL_SLOTS.some((s) => row[s] === id)) ? t('Уже есть в меню') : null
  }
  const wished = options.filter((o) => o.wished)
  const rest = options.filter((o) => !o.wished)
  const list = (items: Alternative[], wishes = false) => (
    <ul className={wishes ? 'options wishes' : 'options'}>
      {items.map(({ recipe, kcal, protein, costChange, wished: match }) => {
        const used = usedIn(recipe.id)
        const over = settings.budget === null ? 0 : total + costChange - settings.budget
        return (
          <li key={recipe.id} className={match ? 'wish-hit' : undefined}>
            <span className="thumb"><DishPicture recipe={recipe} /></span>
            <div>
              {match && <p className="wishtag"><Sparkles aria-hidden="true" />{t('По вашим пожеланиям')}</p>}
              <h2>{t(recipe.name)}</h2>
              <p className="time">{t('{n} мин', { n: recipe.minutes })}</p>
              {used && <p className="used">{used}</p>}
              {over > 0 && <p className="warn"><Phrase ru={'Выше бюджета на {sum}'} nodes={{ sum: <Num text={money(over)} /> }} /></p>}
            </div>
            <button type="button" disabled={busy} aria-label={t('Выбрать: {name}', { name: t(recipe.name) })} onClick={() => onChoose(recipe.id)}><Check className="bi" aria-hidden="true" />{t('Выбрать')}</button>
            <p className="facts">
              <span className={goalTone(day.kcal, kcal, settings.kcal)}><Phrase ru={'{n} ккал'} nodes={{ n: <Num text={num(kcal)} /> }} /> <b><Num text={signed(kcal - day.kcal)} /></b></span>
              <span className={proteinTone(day.protein, protein, settings.protein)}><Phrase ru={'белок {n} г'} nodes={{ n: <Num text={num(protein)} /> }} /> <b><Num text={signed(protein - day.protein)} /></b></span>
              <span className={costChange < 0 ? 'up' : costChange > 0 ? 'down' : ''}>{settings.weeks === 1 ? t('чек за неделю') : t('чек за 4 недели')} <b><Num text={signed(Math.ceil(total + costChange) - Math.ceil(total))} /> ₽</b></span>
            </p>
          </li>
        )
      })}
    </ul>
  )
  return (
    <>
      <div className="top"><BackLink href={dishHash(index, slot)} onClick={onBack}>{t('Назад к рецепту')}</BackLink></div>
      <header>
        <h1 ref={title} tabIndex={-1}>{t('Чем заменить')}</h1>
        <p className="sub">{t('Сейчас: {name}. {slot}, {days}.', { name: t(now.name), slot: SLOT[slot], days: blockDays(plan.start, block) })}</p>
        <p className="sub">
          {block.days > 1 && t('Блюдо сменится на все эти дни. ')}
          {t('Сначала те, с которыми день ближе к норме: {kcal} ккал и {protein} г белка.', { kcal: num(settings.kcal), protein: num(settings.protein) })}
        </p>
      </header>
      {options.length === 0 && <section><p>{t('Других блюд под ваши ограничения нет. Ослабьте их в настройках и соберите меню заново.')}</p></section>}
      <ResetButton row="options-head" shown={wished.length > 0} label={t('Сбросить пожелания')} disabled={busy} onReset={() => {
        title.current?.focus({ preventScroll: true })
        onResetWishes(block.cookDay)
      }} />
      {wished.length > 0 && list(wished, true)}
      {wished.length > 0 && rest.length > 0 && <p className="options-rest">{t('Остальные блюда')}</p>}
      {rest.length > 0 && list(rest)}
    </>
  )
}
