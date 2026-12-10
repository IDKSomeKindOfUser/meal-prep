import { lazy, Suspense, useRef, useState } from 'react'
import { useModal } from './modal'
import type { Ingredient } from '../data/types'
import { isWish, type Kind, type Meat } from '../planner/prefer'
import type { Report } from '../planner'
import { SLOTS, type Catalog, type Slot } from '../planner/types'
import { blockDays } from './DishScreen'
import { DishPicture } from './DishPicture'
import { Checks, Choice, options } from './fields'
import { dayMonth, weekday, weekdayShort } from './dates'
import { num, signed, SLOT } from './labels'
import { answersFrom, SIMPLE_MINUTES, type Answers } from './questions'
import { clearText, WISH_TEXT } from './recipeText'
import type { SavedPlan } from './storage'
import { keep, NOTHING, wishParts } from './wishParts'
import { swapOptions, type Extra, type Swap, type Wish } from './wishes'
const WishField = lazy(() => import('./WishField'))

const MEAT: Record<Meat, string> = {
  chicken: 'Курица', turkey: 'Индейка', beef: 'Говядина', pork: 'Свинина', fish: 'Рыба и креветки', none: 'Без мяса',
}
const KIND: Record<Kind, string> = {
  porridge: 'Каши', soup: 'Супы', pasta: 'Паста и лапша', rice: 'С рисом', buckwheat: 'С гречкой',
  potato: 'С картошкой', legumes: 'Чечевица и бобовые', wrap: 'Лаваш и тортильи', bake: 'Запеканки и выпечка', eggs: 'Яйца и омлеты', cottage: 'С творогом',
}
const EFFORT: Record<Answers['effort'], string> = { keep: 'Как сейчас', simple: `Попроще, до ${SIMPLE_MINUTES} минут`, any: 'Можно сложнее' }
const DAIRY: Record<Answers['dairy'], string> = { keep: 'Как сейчас', none: 'Без молочного' }

const likes = ({ like }: Wish) => isWish(like)

interface Props {
  /** `banned`: milk is already off in the settings; `impossible`: no breakfast would be left without it. */
  milk: 'ok' | 'banned' | 'impossible'
  /** A budget is set: the cheapest dishes may win over the wishes. */
  budget: boolean
  /** ISO date of the only cooking that changes; `undefined` when the whole menu does. */
  cookDay?: string
  /** Everything a phrase may name. */
  products: Ingredient[]
  plan: SavedPlan
  report: Report
  catalog: Catalog
  today: string
  /** `extra`: limits asked for in words. */
  onBuild: (answers: Answers, extra: Extra) => void
  onSwap: (block: number, slot: Slot, recipeId: string) => void
  onClose: () => void
}

const EMPTY = answersFrom(undefined)
const isEmpty = (a: Answers) => !isWish(a) && a.effort === 'keep' && a.dairy === 'keep'

/** Opens when mounted, every time with nothing chosen. Esc, «Отмена» and a click outside close it without building. */
export function RebuildDialog({ milk, budget, cookDay, products, plan, report, catalog, today, onBuild, onSwap, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [answers, setAnswers] = useState(EMPTY)
  const close = useModal(ref, onClose)
  /** What was understood from words: `swap` when it is about one dish. */
  const [wish, setWish] = useState<Wish | null>(null)
  const [swap, setSwap] = useState<Swap | null>(null)
  const [off, setOff] = useState<string[]>([])
  const parts = wish ? wishParts(wish, catalog.ingredient) : []
  const on = parts.filter((p) => !off.includes(p.key))
  // A budget does not narrow the choice of one dish.
  const unknown = wish ? [...wish.unknown, ...(swap && wish.budget !== null ? ['бюджет'] : [])] : []

  function understood(next: Wish | null) {
    const found = next?.swap ? swapOptions(plan, next, catalog, today, cookDay) : null
    // The wish before this one takes its choices with it.
    if (wish && !swap && likes(wish)) setAnswers((a) => ({ ...a, meats: [], kinds: [], avoid: [] }))
    setWish(next)
    setSwap(found)
    setOff([])
    // The phrase names the time exactly, so it wins over the answer below.
    if (next && !found) setAnswers((a) => ({
      ...a, ...(likes(next) && { meats: [...next.like.meats], kinds: [...next.like.kinds], avoid: [...(next.like.avoid ?? [])] }), ...(next.minutes !== null && { effort: 'keep' as const }),
    }))
  }
  function reset() {
    setAnswers(EMPTY)
    setWish(null)
    setSwap(null)
  }
  const now = swap && report.blocks[swap.block]!
  const set = <K extends keyof Answers>(key: K) => (value: Answers[K]) => setAnswers((a) => ({ ...a, [key]: value }))

  return (
    <dialog ref={ref} className="product" aria-labelledby="rebuild-title" onClose={close}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself, but outside its box.
        const r = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (e.target === e.currentTarget && outside) e.currentTarget.close()
      }}>
      <form noValidate onSubmit={(e) => {
        e.preventDefault()
        if (swap) return
        onBuild(answers, wish ? keep(wish, parts, off) : NOTHING)
        clearText(WISH_TEXT)
        ref.current?.close()
      }}>
        <h2 id="rebuild-title">Каким будет новое меню?</h2>
        {cookDay && !swap && <p className="hint">Поменяются блюда только готовки {weekdayShort(cookDay)}, {dayMonth(cookDay)}. Остальные готовки останутся как есть.</p>}
        <Suspense fallback={null}><WishField products={products} onWish={understood} /></Suspense>
        {swap && now ? (
          <div className="group">
            <h3>{SLOT[swap.slot]}, {weekday(swap.date)}, {dayMonth(swap.date)}</h3>
            <p>Сейчас: {now.day.dishes[SLOTS.indexOf(swap.slot)]!.recipe.name}.{now.block.days > 1 && ` Блюдо сменится на все эти дни: ${blockDays(plan.start, now.block)}.`}</p>
            {parts.some((p) => p.key !== 'budget') && <p className="hint">Учтено только для этой замены: {parts.filter((p) => p.key !== 'budget').map((p) => p.label.toLowerCase()).join(', ')}.</p>}
            {unknown.length > 0 && <p className="warn">Не учёл: {unknown.join(', ')}.</p>}
            {swap.options.length === 0 ? <p>Подходящих блюд нет. Попробуйте смягчить пожелание.</p>
              : !swap.matched && <p>Такого, как вы просите, нет. Вот другие подходящие блюда:</p>}
            <ul className="options">
              {swap.options.map(({ recipe, kcal, protein, costChange }) => (
                <li key={recipe.id}>
                  <span className="thumb"><DishPicture recipe={recipe} /></span>
                  <div>
                    <h4>{recipe.name}</h4>
                    <p className="facts">
                      <span>{num(kcal)} ккал <b>{signed(kcal - now.day.kcal)}</b></span>
                      <span>белок {num(protein)} г <b>{signed(protein - now.day.protein)}</b></span>
                      <span>чек <b>{signed(Math.round(costChange))} ₽</b></span>
                      <span>{recipe.minutes} мин</span>
                    </p>
                  </div>
                  <button type="button" aria-label={`Выбрать: ${recipe.name}`} onClick={() => {
                    onSwap(swap.block, swap.slot, recipe.id)
                    clearText(WISH_TEXT)
                    ref.current?.close()
                  }}>Выбрать</button>
                </li>
              ))}
            </ul>
          </div>
        ) : <>
        {parts.length > 0 && <Checks legend="Ещё понял" options={parts.map((p) => [p.key, p.label] as const)} value={on.map((p) => p.key)}
          onChange={(keys) => setOff(parts.map((p) => p.key).filter((k) => !keys.includes(k)))}
          hint="Лишнее снимите. Отмеченное останется в настройках, вернуть можно там же." />}
        {unknown.length > 0 && <p className="warn">Не учёл: {unknown.join(', ')}.</p>}
        {wish?.like.avoid && <Checks legend="Каких блюд не хочется" options={wish.like.avoid.map((k) => [k, KIND[k]] as const)} value={answers.avoid ?? []} onChange={set('avoid')}
          hint="Попадутся, только если больше ничего не подойдёт." />}
        <p className="hint">Отмеченное попадётся чаще, остальное тоже может быть. Ничего не отмечать — оставить как есть.</p>
        {(budget || on.some((p) => p.key === 'budget')) && <p className="hint">Бюджет задан, поэтому дешёвые блюда важнее пожеланий: отмеченное может и не попасться.</p>}
        <Checks legend="Что из мяса и рыбы хочется" options={options(MEAT)} value={answers.meats} onChange={set('meats')} />
        <Checks legend="Какие блюда хочется" options={options(KIND)} value={answers.kinds} onChange={set('kinds')} />
        <Choice name="effort" legend="Сложность блюд" options={options(EFFORT)} value={answers.effort} onChange={(effort) => {
          setAnswers((a) => ({ ...a, effort }))
          setOff((keys) => [...keys, 'minutes'])
        }} />
        {milk === 'banned' ? <p className="hint">Молочное: уже исключено в настройках.</p>
          : milk === 'impossible' ? <p className="hint">Молочное: без него пока не собрать, во всех завтраках есть молоко.</p>
          : <Choice name="dairy" legend="Молочное" options={options(DAIRY)} value={answers.dairy} onChange={set('dairy')}
              hint="«Без молочного» добавит молоко в аллергены. Вернуть можно в настройках." />}
        </>}
        <div className="actions">
          {!swap && <button type="submit" className="go">Собрать меню</button>}
          <button type="button" className="textbtn" onClick={() => ref.current?.close()}>Отмена</button>
          {(wish || !isEmpty(answers)) && <button type="button" className="textbtn" onClick={reset}>Сбросить</button>}
        </div>
      </form>
    </dialog>
  )
}
