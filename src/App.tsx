import { t } from './app/i18n'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type PointerEvent } from 'react'
import { BookOpen, CookingPot, ShoppingCart, SlidersHorizontal, Sun, type LucideProps } from 'lucide-react'
import { buildMenu } from './app/buildMenu'
import { addDays, dayOfPlan, toIso } from './app/dates'
import { blocks } from './planner/schedule'
import { readForm, type Form } from './app/form'
import { answersFrom, applyToForm, applyToSettings, canDropMilk } from './app/questions'
import { RebuildDialog } from './app/RebuildDialog'
import { ConfirmDialog } from './app/ConfirmDialog'
import { wishForm, wishSettings } from './app/wishes'
import { HomeDialog } from './app/HomeDialog'
import { leftovers } from './app/leftovers'
import { makeCatalog } from './app/catalog'
import { ingredients } from './data'
import { useCloud } from './app/cloud'
import { refreshRates, useCurrency } from './app/currency'
import { EMPTY_RECIPE, recipeDraft, unfitDishes, type OwnProduct } from './app/own'
// Rarely opened screens load on demand, so the first visit downloads less.
const PricesScreen = lazy(() => import('./app/PricesScreen').then((m) => ({ default: m.PricesScreen })))
import { BackLink } from './app/parts'
const CreditsScreen = lazy(() => import('./app/CreditsScreen').then((m) => ({ default: m.CreditsScreen })))
const CookScreen = lazy(() => import('./app/CookScreen').then((m) => ({ default: m.CookScreen })))
import { SLOT } from './app/labels'
import { watchUpdates } from './app/offline'
import { blockDays, DishScreen } from './app/DishScreen'
import { RecipeScreen, clearDraft } from './app/RecipeScreen'
const RecipesScreen = lazy(() => import('./app/RecipesScreen').then((m) => ({ default: m.RecipesScreen })))
import { CardScreen, DishesScreen } from './app/DishesScreen'
import type { DishFilter } from './app/dishes'
import { FilterSide } from './app/FilterPanel'
import { NO_FILTERS } from './app/dishFilters'
import { cardHash, cookHash, dishHash, navDirection, parseHash, swapHash, type MainScreen, type Route } from './app/route'
import { NavBadge, leftToBuy } from './app/NavBadge'
const SettingsScreen = lazy(() => import('./app/SettingsScreen').then((m) => ({ default: m.SettingsScreen })))
import { ShoppingScreen } from './app/ShoppingScreen'
import { cookedKey, loadState, saveState, type SavedPlan, type SavedState } from './app/storage'
import { pending, stamp } from './app/sync'
import { planKey, undoPlan } from './app/undo'
import { CookSide, SettingsSide, ShoppingSide, SwapSide, TodaySide } from './app/Side'
import { SwapScreen } from './app/SwapScreen'
import { Today } from './app/Today'
import { Toast } from './app/Toast'
import { Welcome } from './app/Welcome'
import { ResetButton } from './app/ResetButton'
import { cardPhoto, heroPhoto, transition, turnBack, whenShown } from './app/transition'
import { describeMenu, replaceDish, type Missing } from './planner'
import { ALL_SLOTS, type Settings, type Slot } from './planner/types'
/** Разделы в меню. «Готовка» ведёт на ближайшую готовку, отдельного экрана у неё нет. */
const NAV = ['today', 'cook', 'shopping', 'dishes', 'settings'] as const
function CookNavIcon(props: LucideProps) {
  return (
    <CookingPot {...props}>
      <path d="M4 10c1.8-1.6-1.8-2.4 0-4" />
      <path d="M20 10c-1.8-1.6 1.8-2.4 0-4" />
      <path d="M16 10q-1.6-1.2 0-3" />
    </CookingPot>
  )
}
function DishesNavIcon(props: LucideProps) {
  return (
    <BookOpen {...props}>
      <path d="M12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2" />
      <path d="M12 5A5 5 0 0 1 16 3.002L20.001 3A2 2 0 0 1 22 5V17A2 2 0 0 1 20.001 19H16A5 5 0 0 0 12 21" />
      <path d="M12 5A5 5 0 0 1 16 3.002L20.001 3A2 2 0 0 1 22 5V17A2 2 0 0 1 20.001 19H16A5 5 0 0 0 12 21" />
    </BookOpen>
  )
}
function SettingsNavIcon(props: LucideProps) {
  return (
    <SlidersHorizontal {...props}>
      <path d="M10 5h4M8 12h4M12 19h4" />
    </SlidersHorizontal>
  )
}
const NAV_ICONS: Record<(typeof NAV)[number], ComponentType<LucideProps>> = { today: Sun, cook: CookNavIcon, shopping: ShoppingCart, dishes: DishesNavIcon, settings: SettingsNavIcon }

const length = (plan: SavedPlan) => plan.settings.weeks * 7

function useToday(): string {
  const [today, setToday] = useState(() => toIso(new Date()))
  useEffect(() => {
    const update = () => setToday(toIso(new Date()))
    const timer = setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  }, [])
  return today
}

export function App() {
  const [state, setStored] = useState(loadState)
  /** An edit by the user. */
  const setState = useCallback((change: (s: SavedState) => SavedState) => setStored((s) => stamp(s, change(s), Date.now())), [])
  const cloud = useCloud(state, setStored)
  // Every sum on the screens is redrawn in the new currency.
  const { currency } = useCurrency()
  const [wanted, setWanted] = useState(() => parseHash(location.hash))
  /** `null`: follow the calendar. */
  const [chosenDay, setChosenDay] = useState<number | null>(null)
  const [shopWeek, setShopWeek] = useState(0)
  const [dishFilter, setDishFilter] = useState<DishFilter>('all')
  const [dishQuery, setDishQuery] = useState('')
  const [dishFilters, setDishFilters] = useState(NO_FILTERS)
  const [busy, setBusy] = useState(false)
  const [missing, setMissing] = useState<Missing[]>([])
  /** `previous` is the menu to bring back, `after` the menu it was replaced with. */
  const [message, setMessage] = useState<{ text: string; /** The previous menu is back: the toast keeps its width while the undo button leaves. */ returned?: boolean; previous: SavedPlan | null; keepChecked?: boolean; after?: string; form?: Form } | null>(null)
  const [asking, setAsking] = useState(false)
  /** A rebuild that waits for the user to confirm what is left at home. */
  const [home, setHome] = useState<{ left: Record<string, number>; settings: Settings; first: string; form?: Form } | null>(null)
  /** Loads the new version of the app. */
  const [update, setUpdate] = useState<(() => void) | null>(null)
  const [unsaved, setUnsaved] = useState(false)
  const current = useRef(wanted)
  /** Where the origin screen was scrolled to. */
  const left = useRef(0)
  /** Where the opened card stood in the window. */
  const leftTop = useRef<number | null>(null)
  const swapFromDish = useRef(false)
  const main = useRef<HTMLElement>(null)
  const nav = useRef<HTMLElement>(null)
  const today = useToday()
  const { form, plan } = state
  const catalog = useMemo(() => makeCatalog(state.prices, state.own), [state.prices, state.own])

  useEffect(() => {
    const refresh = () => void refreshRates()
    refresh()
    addEventListener('online', refresh)
    return () => removeEventListener('online', refresh)
  }, [currency])
  useEffect(() => watchUpdates((apply) => setUpdate(() => apply)), [])
  useEffect(() => setUnsaved(!saveState(state)), [state])
  useEffect(() => {
    // The browser would restore the position before the new screen is drawn.
    history.scrollRestoration = 'manual'
    const update = () => {
      const next = parseHash(location.hash)
      if (['today', 'dishes'].includes(current.current.screen)) {
        left.current = scrollY
        leftTop.current = document.querySelector(`main a[href="${location.hash}"]`)?.getBoundingClientRect().top ?? null
      }
      current.current = next
      const before = shown.current
      if (next.screen !== 'swap') swapFromDish.current = false
      // A card opens into its dish or recipe, and closes back.
      const hashOf = (r: Route) => r.screen === 'dish' ? dishHash(r.block, r.slot) : r.screen === 'card' ? cardHash(r.id) : null
      const to = hashOf(next)
      const from = hashOf(before)
      const photo = to ? { before: cardPhoto(to), after: heroPhoto }
        : from ? { before: heroPhoto(), after: () => cardPhoto(from) }
          : undefined
      transition(() => setWanted(next), photo, false, navDirection(before, next))
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])

  const unfit = useMemo(() => (plan ? unfitDishes(plan.menu, plan.settings, catalog) : []), [plan, catalog])
  const report = useMemo(() => plan && describeMenu(plan.menu, plan.settings, catalog), [plan, catalog])
  const inMenu = report === null || !('block' in wanted || 'day' in wanted)
    || ('block' in wanted ? report.blocks[wanted.block]?.day.dishes[ALL_SLOTS.indexOf(wanted.slot)] !== undefined : report.cookings.some((c) => c.day === wanted.day))
  const route = inMenu ? wanted : { screen: 'today' as const }
  const { screen } = route
  const shown = useRef(route)
  useEffect(() => {
    const before = shown.current
    if (JSON.stringify(before) === JSON.stringify(route)) return
    shown.current = route
    // Back from a dish: return to its place in the list.
    const back = 'block' in before && screen === 'today' ? dishHash(before.block, before.slot)
      : before.screen === 'card' && screen === 'dishes' ? cardHash(before.id) : null
    const link = back ? main.current?.querySelector<HTMLElement>(`a[href="${back}"]`) : null
    scrollTo(0, link ? left.current : 0)
    // Cards above that are not drawn yet have a guessed height: put the card exactly where it was.
    const top = leftTop.current
    if (link && top !== null) {
      const settle = () => {
        const off = link.getBoundingClientRect().top - top
        if (Math.abs(off) > 1) scrollTo(0, scrollY + off)
      }
      settle()
      // Firefox moves the page once more when the cards near the screen get their real height.
      requestAnimationFrame(settle)
    }
    const target = link ?? main.current?.querySelector<HTMLElement>('h1')
    target?.focus({ preventScroll: true })
  })
  const place = plan && dayOfPlan(plan.start, length(plan), today)
  const day = plan && place ? Math.min(chosenDay ?? place.day, length(plan) - 1) : 0
  // The cooking of the chosen day or the next one, the last one once all are past.
  const nextCook = report ? (report.cookings.find((c) => c.day >= day) ?? report.cookings.at(-1))?.day ?? 0 : 0
  const start = plan && place?.state !== 'ended' ? plan.start : today
  // «Собрать меню заново» на экране дня меняет только готовку, из которой еда этого дня.
  // С одной готовкой на всё меню пересобирается всё меню.
  const schedule = plan ? blocks(plan.settings.cookTimes, plan.settings.weeks) : []
  const ownCook = schedule.find((b) => day >= b.firstDay && day < b.firstDay + b.days)?.cookDay
  const rebuildCookDay = place?.state !== 'ended' && schedule.some((b) => b.cookDay !== ownCook) ? ownCook : undefined
  const read = readForm(form)
  const changed = plan !== null && read.ok && JSON.stringify(read.settings) !== JSON.stringify({ ...plan.settings, home: undefined })
  const shownPlan = useMemo(() => planKey(plan), [plan])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), message.previous ? 12000 : 6000)
    return () => clearTimeout(timer)
  }, [message])
  useEffect(() => {
    if (!message?.previous) return
    // The menu changed in another way, for example on another device: undo would erase that.
    // While a view transition is starting, the previous menu is still shown: that is no change yet.
    if (message.after === undefined) setMessage({ ...message, after: shownPlan })
    else if (message.after !== shownPlan && shownPlan !== planKey(message.previous)) setMessage({ ...message, previous: null })
  }, [message, shownPlan])

  /**
   * `form`: the settings form changed together with the menu, for example by the questions before a rebuild.
   * `onlyCookDay`: only the cooking of that day changes.
   */
  async function build(settings: Settings, first: string, form?: Form, onlyCookDay?: number) {
    const seed = Math.floor(Math.random() * 2 ** 31)
    setBusy(true)
    setMessage(null)
    setMissing([])
    try {
      const answer = await buildMenu({ settings, seed, prices: state.prices, own: state.own, previous: plan?.menu, onlyCookDay })
      if (answer.ok) {
        const next: SavedPlan = { settings, menu: answer.menu, seed, start: first, built: onlyCookDay === undefined ? today : plan?.built }
        transition(() => setState((s) => ({ ...s, form: form ?? s.form, plan: next })), undefined, false, 'deal')
        // The new menu is known now, so the check for later changes does not take the old one for it.
        setMessage({ text: onlyCookDay === undefined ? t('Меню собрано.') : t('Готовка собрана заново.'), previous: plan, after: planKey(next), ...(form && { form: state.form }) })
        setChosenDay(null)
        location.hash = 'today'
        // The message with undo is at the top, while the button is at the bottom.
        scrollTo(0, 0)
        main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
      } else {
        setMissing(answer.missing)
        location.hash = 'settings'
      }
    } catch {
      setMessage({ text: t('Меню не собралось из-за ошибки. Попробуйте ещё раз.'), previous: null })
    } finally {
      setBusy(false)
    }
  }

  /** Before the whole menu is rebuilt, shows what should be left at home. */
  function rebuild({ home: _, ...settings }: Settings, first: string, form?: Form) {
    const left = plan && report ? leftovers(plan, report, catalog, today) : {}
    if (Object.keys(left).length > 0) setHome({ left, settings, first, ...(form && { form }) })
    else void build(settings, first, form)
  }

  /** Puts another dish on the menu and stays on the screen. */
  function change(block: number, slot: Slot, recipeId: string) {
    if (!plan || busy) return
    // The latest plan: the cloud may have brought changes since this screen was drawn.
    setState((s) => s.plan ? { ...s, plan: { ...s.plan, edited: true, cooked: s.plan.cooked?.filter((k) => k !== cookedKey(block, slot)), menu: replaceDish(s.plan.menu, block, slot, recipeId, s.plan.settings, catalog) } } : s)
    setMessage({ text: t('Блюдо заменено, калории, белок и чек пересчитаны.'), previous: plan, keepChecked: true })
  }

  function replace(block: number, slot: Slot, recipeId: string) {
    if (!plan || busy) return
    change(block, slot, recipeId)
    // Keeps "back" on the dish leading to the screen it was opened from.
    if (swapFromDish.current) history.back()
    else location.replace(dishHash(block, slot))
  }

  function saveProduct(product: OwnProduct) {
    setState((s) => {
      const { products } = s.own
      const exists = products.some((p) => p.id === product.id)
      return { ...s, own: { ...s.own, products: exists ? products.map((p) => (p.id === product.id ? product : p)) : [...products, product] } }
    })
  }
  const edited = route.screen === 'recipe' ? state.own.recipes.find((r) => r.id === route.id) : undefined

  const card = route.screen === 'card' ? catalog.recipes.find((r) => r.id === route.id) : undefined
  const titles: Record<MainScreen | 'cook' | 'prices' | 'recipes' | 'recipe' | 'credits' | 'card', string> = {
    dishes: t('Рецепты'), card: card ? t(card.name) : t('Рецепты'), recipes: t('Свои рецепты'), recipe: edited?.name ?? t('Новый рецепт'), today: t('Сегодня'), cook: t('Готовка'), shopping: t('Покупки'), prices: t('Цены'), credits: t('Авторы фото'), settings: t('Настройки'),
  }
  const links = plan ? NAV : NAV.filter((s) => s === 'today' || s === 'dishes' || s === 'settings')
  useEffect(() => { document.title = `${route.screen === 'cook' ? t('Готовка') : 'block' in route && report ? `${route.screen === 'swap' ? `${t('Замена')}: ` : ''}${t(report.blocks[route.block]!.day.dishes[ALL_SLOTS.indexOf(route.slot)]!.recipe.name)}` : titles[screen as keyof typeof titles]} · Prepka` })

  const here = (s: (typeof NAV)[number]) => s === screen ? 'page' as const
    : ('block' in route && s === 'today') || ((screen === 'recipes' || screen === 'recipe' || screen === 'credits') && s === 'settings') || (screen === 'card' && s === 'dishes') ? 'true' as const : undefined
  const pickAt = links.findIndex((s) => here(s))
  const [firstPick] = useState(pickAt)
  // The mark moves only once the new screen is shown, or the screen change swallows its start.
  useEffect(() => {
    let live = true
    void whenShown().then(() => {
      if (!live || !nav.current) return
      nav.current.style.setProperty('--i', String(Math.max(0, pickAt)))
    })
    return () => { live = false }
  }, [pickAt])
  return (
    <>
      <button type="button" className="skip" onClick={() => main.current?.querySelector<HTMLElement>('h1')?.focus()}>{t('Перейти к содержимому')}</button>
      <a className="brand" href="#today" onClick={() => setChosenDay(null)} onPointerEnter={redrawWave}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <rect x="6" y="4" width="6" height="25" rx="3" />
          <path fillRule="evenodd" d="M17 3.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19zM17 8a5 5 0 1 1 0 10a5 5 0 1 1 0-10z" />
          <circle cx="17" cy="13" r="2.4" />
        </svg>
        <svg className="nl" viewBox="0 0 40 40" aria-hidden="true">
          <path fill="var(--accent)" d="M4 34 8 10Q9 3 17 3h7a13 13 0 0 1 0 26h-8l-1 5c-1 6-12 6-11 0Z" />
          <path fill="var(--on-accent)" d="M18 20q0-9 7-9c7 0 5 10-2 10Z" />
          <path d="M10 7 6 3M5 11 1 10" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <span className="brand-name">Prepka<svg className="brand-wave" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M2 5 Q 14 1.5, 26 5 T 50 5 T 74 5 T 98 5" />
        </svg></span>
      </a>
      {/* One mark for the chosen section; it moves to the new item instead of jumping. */}
      <nav ref={nav} aria-label={t('Разделы')} data-pick={pickAt >= 0 || undefined}
        style={{ '--i': Math.max(0, firstPick), '--n': links.length } as CSSProperties}>
        <span className="nav-pick" aria-hidden="true" />
        {links.map((s) => (
          <a key={s} href={s === 'cook' ? cookHash(nextCook) : `#${s}`} aria-current={here(s)}
            onClick={() => { if (s === 'today') setChosenDay(null) }}>
            {(() => { const Icon = NAV_ICONS[s]; return <Icon aria-hidden="true" /> })()}
            {titles[s]}
            {s === 'shopping' && plan && report && <NavBadge n={leftToBuy(report.shopping.weeks[Math.floor(day / 7)]!, plan.checked, Math.floor(day / 7))} />}
          </a>
        ))}
      </nav>
      <main ref={main} aria-busy={busy || undefined}>
        <div className="toasts" role="status">
          <Toast value={message}>{(message) => (
            <>
              <span className="msg">{message.text}</span>
              <span className="acts" data-wide={message.previous || message.returned ? '' : undefined}>
              <ResetButton shown={!!message.previous} label={t('Вернуть прошлое')} onReset={(e) => {
                  (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus({ preventScroll: true })
                  const { previous, keepChecked = false } = message
                  if (!previous) return
                  // Карточки дня или открытое блюдо переворачиваются обратно на прошлые.
                  turnBack(() => setState((s) => ({ ...s, form: message.form ?? s.form, plan: undoPlan(s.plan, previous, keepChecked) })))
                  // The page is frozen until the cards start to turn: the farewell of the button would be half over by then.
                  void whenShown().then(() => setMessage((m) => m?.previous === previous ? { text: t('Прошлое меню возвращено.'), previous: null, returned: true } : m))
                }} />
              <button type="button" className="quiet" onClick={() => setMessage(null)}>{t('Скрыть')}</button>
              </span>
            </>
          )}</Toast>
          <Toast value={update}>{(update) => <><span className="msg">{t('Есть новая версия планировщика.')}</span><span className="acts"><button type="button" onClick={update}>{t('Обновить')}</button></span></>}</Toast>
          <Toast value={unsaved}>{() => t('Браузер не даёт сохранять данные: после закрытия страницы меню пропадёт.')}</Toast>
        </div>
        {plan && report && unfit.length > 0 && (
          <div className="status">
            <div className="unfit">
              <p>{t('После правок эти блюда не подходят под ограничения меню. Замените их:')}</p>
              <ul>
                {unfit.map(({ block, slot, recipe }) => (
                  <li key={`${block}-${slot}`}>
                    <a href={swapHash(block, slot)}>{t(recipe.name)} ({SLOT[slot].toLowerCase()}, {blockDays(plan.start, report.blocks[block]!.block)})</a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="page">
          <div>
          {screen === 'settings' ? (
            <Suspense fallback={null}><SettingsScreen form={form} own={state.own} onForm={(f) => { setMissing([]); setState((s) => ({ ...s, form: f })) }} start={start} changed={changed}
              busy={busy} missing={missing} onBuild={rebuild} cloud={cloud} unsent={pending(state)} wizard={plan === null}
              menuStart={plan?.start} onShift={(days) => { setChosenDay(null); setState((s) => s.plan ? { ...s, plan: { ...s.plan, start: addDays(s.plan.start, days) } } : s) }} /></Suspense>
          ) : route.screen === 'prices' ? (
            <Suspense fallback={null}><PricesScreen overrides={state.prices} onChange={(prices) => setState((s) => ({ ...s, prices }))} /></Suspense>
          ) : route.screen === 'credits' ? (
            <Suspense fallback={null}><CreditsScreen /></Suspense>
          ) : route.screen === 'dishes' ? (
            <DishesScreen catalog={catalog} today={today} filter={dishFilter} onFilter={setDishFilter} query={dishQuery} onQuery={setDishQuery} filters={dishFilters} onFilters={setDishFilters} />
          ) : route.screen === 'card' ? (
            card ? <CardScreen key={card.id} recipe={card} catalog={catalog} isOwn={state.own.recipes.some((r) => r.id === card.id)} />
              : <><div className="top"><BackLink href="#dishes">{t('Назад к рецептам')}</BackLink></div><header><h1 tabIndex={-1}>{t('Рецепт не найден')}</h1><p className="sub">{t('Возможно, его удалили.')}</p></header></>
          ) : route.screen === 'recipes' ? (
            <Suspense fallback={null}><RecipesScreen own={state.own} busy={busy} onProduct={saveProduct}
              onDeleteProduct={(id) => setState((s) => ({
                ...s, own: { ...s.own, products: s.own.products.filter((p) => p.id !== id) },
                form: { ...s.form, excluded: s.form.excluded.filter((x) => x !== id) },
              }))} /></Suspense>
          ) : route.screen === 'recipe' ? (
            <RecipeScreen key={route.id} id={route.id} exists={edited !== undefined} own={state.own} catalog={catalog} busy={busy}
              saved={edited ? recipeDraft(edited, catalog.ingredient) : EMPTY_RECIPE}
              inMenu={plan !== null && plan.menu.some((row) => ALL_SLOTS.some((s) => row[s] === route.id))} onProduct={saveProduct}
              onSave={(recipe) => {
                const { recipes } = state.own
                setState((s) => ({ ...s, own: { ...s.own, recipes: edited ? recipes.map((r) => (r.id === recipe.id ? recipe : r)) : [...recipes, recipe] } }))
                clearDraft(route.id)
                setMessage({
                  text: edited ? t('Рецепт сохранён.') : t('Рецепт добавлен и участвует в следующей сборке меню. В готовое меню его ставит кнопка «Заменить блюдо».'),
                  previous: null,
                })
                location.hash = 'recipes'
              }}
              onDelete={() => {
                // The previous menu may contain this recipe, so it can no longer be restored.
                setMessage({ text: t('Рецепт удалён.'), previous: null })
                setState((s) => ({ ...s, own: { ...s.own, recipes: s.own.recipes.filter((r) => r.id !== route.id) } }))
                clearDraft(route.id)
                location.hash = 'recipes'
              }} />
          ) : !plan || !report ? (
            <Welcome />
          ) : route.screen === 'dish' ? (
            <DishScreen plan={plan} report={report} catalog={catalog} isOwn={(id) => state.own.recipes.some((r) => r.id === id)} block={route.block} slot={route.slot}
              onSwap={() => { swapFromDish.current = true }}
              onCooked={(key, cooked) => setState((s) => s.plan ? { ...s, plan: { ...s.plan, cooked: cooked ? [...new Set([...(s.plan.cooked ?? []), key])] : (s.plan.cooked ?? []).filter((k) => k !== key) } } : s)} />
          ) : route.screen === 'swap' ? (
            <SwapScreen plan={plan} report={report} catalog={catalog} block={route.block} slot={route.slot} busy={busy}
              onBack={(e) => { if (swapFromDish.current) { e.preventDefault(); history.back() } }}
              onChoose={(id) => replace(route.block, route.slot, id)}
              onResetWishes={(cookDay) => {
                // Пустые пожелания этой готовки перекрывают общие, подсветка пропадает только здесь.
                setState((s) => s.plan ? { ...s, plan: { ...s.plan, settings: applyToSettings(s.plan.settings, answersFrom(undefined), cookDay) } } : s)
                setMessage({ text: t('Пожелания сброшены, блюда идут по близости к норме.'), previous: null })
              }} />
          ) : route.screen === 'cook' ? (
            <Suspense fallback={null}><CookScreen plan={plan} report={report} day={route.day} /></Suspense>
          ) : screen === 'shopping' ? (
            <ShoppingScreen plan={plan} report={report} catalog={catalog} week={Math.min(shopWeek, plan.settings.weeks - 1)} onWeek={setShopWeek}
              onCheck={(key, bought) => setState((s) => s.plan && {
                ...s, plan: { ...s.plan, checked: bought ? [...new Set([...(s.plan.checked ?? []), key])] : (s.plan.checked ?? []).filter((k) => k !== key) },
              } || s)} />
          ) : (
            <Today plan={plan} report={report} today={today} day={day} onDay={setChosenDay} busy={busy} onShuffle={() => setAsking(true)} catalog={catalog} />
          )}
          {asking && plan && report && (
            <RebuildDialog products={[...ingredients.values(), ...state.own.products]} plan={plan} report={report} catalog={catalog} today={today} onSwap={change} budget={plan.settings.budget !== null}
              milk={plan.settings.allergens.includes('milk') ? 'banned' : canDropMilk(plan.settings, catalog) ? 'ok' : 'impossible'} onClose={() => setAsking(false)}
              cookDay={rebuildCookDay === undefined ? undefined : addDays(plan.start, rebuildCookDay)}
              onBuild={(answers, extra) => {
                const settings = wishSettings(applyToSettings(plan.settings, answers, rebuildCookDay), extra)
                const form = wishForm(applyToForm(state.form, answers, rebuildCookDay), extra)
                if (rebuildCookDay === undefined) rebuild(settings, start, form)
                else void build(settings, start, form, rebuildCookDay)
              }} />
          )}
          {home && !asking && (
            <HomeDialog left={home.left} catalog={catalog} own={state.own}
              onClose={() => {
                setHome(null)
                // The button that led here may be gone together with its dialog.
                if (document.activeElement === document.body) main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
              }}
              onBuild={(left) => void build({ ...home.settings, ...(Object.keys(left).length > 0 && { home: left }) }, home.first, home.form)} />
          )}
          </div>
          {route.screen === 'dishes' ? <FilterSide catalog={catalog} value={dishFilters} onChange={setDishFilters} />
            : screen === 'settings' ? <SettingsSide plan={plan} />
            : !plan || !report ? null
            : route.screen === 'swap' ? <SwapSide report={report} block={route.block} slot={route.slot} />
            : route.screen === 'cook' ? <CookSide plan={plan} report={report} catalog={catalog} day={route.day} />
            : route.screen === 'dish' ? null
            : screen === 'shopping' ? <ShoppingSide plan={plan} report={report} week={Math.min(shopWeek, plan.settings.weeks - 1)} catalog={catalog} />
            : screen === 'today' ? <TodaySide plan={plan} report={report} catalog={catalog} day={day} onDay={setChosenDay} />
            : null}
        </div>
      </main>
      <ConfirmDialog />
    </>
  )
}

/** The wave under the name is drawn on load; a mouse over the logo draws it again. */
function redrawWave(e: PointerEvent<HTMLAnchorElement>) {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const path = e.currentTarget.querySelector('.brand-wave path')
  if (!path || path.getAnimations().some((a) => a.playState === 'running')) return
  path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 520, easing: 'cubic-bezier(.65, 0, .35, 1)' })
}
