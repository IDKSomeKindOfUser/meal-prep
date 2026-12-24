import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Check, RotateCcw, Sparkles, X } from 'lucide-react'
import { t } from './i18n'
import { useModal } from './modal'
import type { Ingredient } from '../data/types'
import { isWish } from '../planner/prefer'
import type { Report } from '../planner'
import type { Catalog, Slot } from '../planner/types'
import { DishPicture } from './DishPicture'
import { Checks, Choice, Disclose, options, ProductChecks } from './fields'
import { dayMonth, weekday, weekdayShort } from './dates'
import { KIND, MEAT, num, signed, signedMoney, SLOT } from './labels'
import { answersFrom, refuse, SIMPLE_MINUTES, want, type Answers } from './questions'
import { clearText, WISH_TEXT } from './recipeText'
import type { SavedPlan } from './storage'
import { keep, NOTHING, wishParts } from './wishParts'
import type { Reply } from './assistant'
import type { Extra, Swap, Wish } from './wishes'
const WishField = lazy(() => import('./WishField'))

const EFFORT: Record<Answers['effort'], string> = { keep: t('Как сейчас'), simple: t('Попроще, до {n} минут', { n: SIMPLE_MINUTES }), any: t('Можно сложнее') }
const DAIRY: Record<Answers['dairy'], string> = { keep: t('Как сейчас'), none: t('Без молочного') }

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
  /** Products refused here, on top of those in the settings. */
  const [refused, setRefused] = useState<string[]>([])
  const used = new Set(catalog.recipes.flatMap((r) => r.ingredients.map((i) => i.id)))
  const choosable = products.filter((p) => p.buyBy !== 'free' && used.has(p.id) && !plan.settings.excluded.includes(p.id))
  const [unread, setUnread] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [resets, setResets] = useState(0)

  function understood(reply: Reply | null) {
    const next = reply?.wish ?? null
    const found = reply?.swap ?? null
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
    setRefused([])
    setNudge(false)
    setWish(null)
    setSwap(null)
    // The field comes back without its reply.
    setResets((n) => n + 1)
  }
  const now = swap && report.blocks[swap.block]!
  const set = <K extends keyof Answers>(key: K) => (value: Answers[K]) => setAnswers((a) => ({ ...a, [key]: value }))
  const canReset = Boolean(wish || refused.length > 0 || !isEmpty(answers))
  // Kept in the page while fading out: Firefox hides `hidden` at once and the fade disappears.
  const [resetShown, setResetShown] = useState(canReset)
  useEffect(() => {
    if (canReset) { setResetShown(true); return }
    const id = setTimeout(() => setResetShown(false), 500)
    return () => clearTimeout(id)
  }, [canReset])

  return (
    <dialog ref={ref} className="product" aria-labelledby="rebuild-title" onClose={close}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself, but outside its box.
        const r = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (e.target === e.currentTarget && outside) e.currentTarget.close()
      }}>
      <div className="grab" aria-hidden="true" />
      <form noValidate onSubmit={(e) => {
        e.preventDefault()
        if (swap) return
        if (unread) {
          setNudge(true)
          document.getElementById('wish-read')?.focus()
          return
        }
        const extra = wish ? keep(wish, parts, off) : NOTHING
        onBuild(answers, { ...extra, excluded: [...new Set([...extra.excluded, ...refused])] })
        clearText(WISH_TEXT)
        ref.current?.close()
      }}>
        <h2 id="rebuild-title">{t('Каким будет новое меню?')}</h2>
        {cookDay && !swap && <p className="hint">{t('Поменяются блюда только готовки {day}, {date}. Остальные готовки останутся как есть.', { day: weekdayShort(cookDay), date: dayMonth(cookDay) })}</p>}
        <Suspense fallback={null}><WishField key={resets} context={{ plan, report, catalog, products, today, cookDay }} onReply={understood} onUnread={setUnread} nudge={nudge} /></Suspense>
        {swap && now ? (
          <div className="group">
            <h3>{SLOT[swap.slot]}, {weekday(swap.date)}, {dayMonth(swap.date)}</h3>
            {parts.some((p) => p.key !== 'budget') && <p className="hint">{t('Учтено только для этой замены: {list}.', { list: parts.filter((p) => p.key !== 'budget').map((p) => p.label.toLowerCase()).join(', ') })}</p>}
            <ul className="options">
              {swap.options.map(({ recipe, kcal, protein, costChange }) => (
                <li key={recipe.id}>
                  <span className="thumb"><DishPicture recipe={recipe} /></span>
                  <div>
                    <h4>{t(recipe.name)}</h4>
                    <p className="time">{t('{n} мин', { n: recipe.minutes })}</p>
                  </div>
                  <button type="button" aria-label={t('Выбрать: {name}', { name: t(recipe.name) })} onClick={() => {
                    onSwap(swap.block, swap.slot, recipe.id)
                    clearText(WISH_TEXT)
                    ref.current?.close()
                  }}><Check className="bi" aria-hidden="true" />{t('Выбрать')}</button>
                  <p className="facts">
                    <span>{num(kcal)} {t('ккал')} <b>{signed(kcal - now.day.kcal)}</b></span>
                    <span>{t('белок {n} г', { n: num(protein) })} <b>{signed(protein - now.day.protein)}</b></span>
                    <span>{t('чек')} <b>{signedMoney(costChange)}</b></span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : <>
        <div className="reveal" data-open={parts.length > 0 || undefined}><div>
        {parts.length > 0 && <Checks legend={t('Ещё понял')} options={parts.map((p) => [p.key, p.label] as const)} value={on.map((p) => p.key)}
          onChange={(keys) => setOff(parts.map((p) => p.key).filter((k) => !keys.includes(k)))}
          hint={t('Лишнее снимите. Отмеченное останется в настройках, вернуть можно там же.')} />}
        </div></div>
        <p className="hint">{t('Отмеченное попадётся чаще, остальное тоже может быть. Ничего не отмечать — оставить как есть.')}</p>
        {(budget || on.some((p) => p.key === 'budget')) && <p className="hint">{t('Бюджет задан, поэтому дешёвые блюда важнее пожеланий: отмеченное может и не попасться.')}</p>}
        {(plan.settings.diet ?? 'any') === 'any' && <Checks legend={t('Что из мяса и рыбы хочется')} options={options(MEAT)} value={answers.meats} onChange={set('meats')} />}
        <Checks legend={t('Какие блюда хочется')} options={options(KIND)} value={answers.kinds} onChange={(kinds) => setAnswers((a) => want(a, kinds))} />
        <Checks legend={t('Не хочу блюда')} options={options(KIND)} value={answers.avoid ?? []} onChange={(avoid) => setAnswers((a) => refuse(a, avoid))}
          hint={t('Попадутся, только если больше ничего не подойдёт.')} />
        <Disclose id="refuse-list" title={refused.length > 0 ? t('Не хочу продукты: {n}', { n: refused.length }) : t('Не хочу продукты')}>
          <p className="hint">{t('В новых блюдах их не будет. Запрет останется в настройках, снять его можно там же.')}</p>
          <ProductChecks products={choosable} value={refused} onChange={setRefused} />
        </Disclose>
        <Choice name="effort" legend={t('Сложность блюд')} options={options(EFFORT)} value={answers.effort} onChange={(effort) => {
          setAnswers((a) => ({ ...a, effort }))
          setOff((keys) => [...keys, 'minutes'])
        }} />
        {milk === 'banned' ? <p className="hint">{t('Молочное: уже исключено в настройках.')}</p>
          : milk === 'impossible' ? <p className="hint">{t('Молочное: без него пока не собрать, во всех завтраках есть молоко.')}</p>
          : <Choice name="dairy" legend={t('Молочное')} options={options(DAIRY)} value={answers.dairy} onChange={set('dairy')}
              hint={t('«Без молочного» добавит молоко в аллергены. Вернуть можно в настройках.')} />}
        </>}
        <div className="actions">
          {!swap && <button type="submit" className="go"><Sparkles className="bi" aria-hidden="true" />{t('Собрать меню')}</button>}
          <button type="button" className="textbtn" onClick={() => ref.current?.close()}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>
          {/* Stays in the page while hidden, so it can fade in and out. Hidden, it cannot be focused or pressed. */}
          <button type="button" className="textbtn reset" hidden={!resetShown} data-leaving={!canReset || undefined} aria-hidden={!canReset || undefined} tabIndex={canReset ? undefined : -1}
            onClick={(e) => { (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus(); reset() }}><RotateCcw className="bi" aria-hidden="true" />{t('Сбросить')}</button>
        </div>
      </form>
    </dialog>
  )
}
