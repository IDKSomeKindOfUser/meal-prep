import { LANG_NAMES, LANGS, lang, saveLang, t } from './i18n'
import { ArrowLeft, ArrowRight, ChevronRight, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ModelSettings } from '../ai/ModelSettings'
import { ingredients, recipes } from '../data'
import { ALLERGENS } from '../data/types'
import type { Missing } from '../planner'
import { TOOLS, type Settings } from '../planner/types'
import { AccountForm } from './AccountForm'
import { cloudReady, type Cloud } from './cloud'
import { CURRENCIES, setCurrency, SIGN, useCurrency } from './currency'
import { applyCards, CARDS, currentCards, type Cards } from './cards'
import { addDays, dayMonth, isIsoDate, weekday } from './dates'
import { Checks, Choice, Disclose, Field, options, ProductChecks } from './fields'
import { norm, PEOPLE, readForm, STEPS, stepErrors, type Errors, type Form, type Step } from './form'
import { ACTIVITY, ALLERGEN, BUTTON_LOOK, CARD_LOOK, CHIP_LOOK, DIET, COOK, GOAL, LACTOSE, SCHEME, missingLines, money, num } from './labels'
import type { Own } from './own'
import { applyLook, currentLook, LOOKS, switchLook, type Look } from './look'
import { applyTheme, currentTheme, syncThemeColor, type Theme } from './theme'
import { currentTodayView, saveTodayView, type TodayView } from './todayView'
import { fade, swap, themeCircle, transition } from './transition'
import { Num, Phrase } from './Num'

interface Props {
  form: Form
  own: Own
  onForm: (form: Form) => void
  /** Suggested first day. */
  start: string
  /** The form differs from the settings of the current menu. */
  changed: boolean
  busy: boolean
  missing: Missing[]
  onBuild: (settings: Settings, start: string) => void
  cloud: Cloud
  /** Some edits have not reached the cloud. */
  unsent: boolean
  /** No menu yet: the questions go one step at a time. */
  wizard: boolean
  /** First day of the current menu, absent without one. */
  menuStart?: string
  /** Moves the current menu by `days` without rebuilding it. */
  onShift: (days: number) => void
}

const builtIn = recipes.flatMap((r) => r.ingredients.map((i) => i.id))

const Group = ({ title, count, children }: { title: string; count?: ReactNode; children: ReactNode }) => (
  <section className="group"><h2 tabIndex={-1}>{count && <><span className="count">{count}</span>{' '}</>}{title}</h2>{children}</section>
)

export function SettingsScreen({ form, own, onForm, start: suggested, changed, busy, missing, onBuild, cloud, unsent, wizard, menuStart, onShift }: Props) {
  const [start, setStart] = useState(suggested)
  const [submitted, setSubmitted] = useState(false)
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const [todayView, setTodayView] = useState<TodayView>(currentTodayView)
  const [look, setLook] = useState<Look>(currentLook)
  const [cards, setCards] = useState<Cards>(currentCards)
  const [langStuck, setLangStuck] = useState(false)
  const { currency, rates } = useCurrency()
  const [tab, setTab] = useState<'form' | 'site'>('form')
  const [step, setStep] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const missingRef = useRef<HTMLDivElement>(null)
  const stepped = useRef(false)

  useEffect(() => { if (missing.length > 0) missingRef.current?.focus() }, [missing])
  // A new step starts at its heading; the first one keeps the page heading in focus.
  useEffect(() => { if (stepped.current) formRef.current?.querySelector<HTMLElement>('h2')?.focus() }, [step])

  const used = new Set([...builtIn, ...own.recipes.flatMap((r) => r.ingredients.map((i) => i.id))])
  const products = [...ingredients.values(), ...own.products].filter((i) => i.buyBy !== 'free' && used.has(i.id))
  const read = readForm(form)
  const current: Step = STEPS[step]!
  const last = !wizard || step === STEPS.length - 1
  const shows = (s: Step) => !wizard || s === current
  const allErrors: Errors = read.ok ? {} : read.errors
  const errors: Errors = submitted ? (wizard ? stepErrors(allErrors, current) : allErrors) : {}
  const startError = submitted && shows('cook') && !isIsoDate(start) ? t('Укажите дату первого дня.') : undefined
  const count = (s: Step) => wizard ? <Phrase ru={'Шаг {n} из {all}'} nodes={{ n: <span className="step-n">{STEPS.indexOf(s) + 1}</span>, all: String(STEPS.length) }} /> : undefined
  const focusInvalid = () => requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus())
  const bad = (s: Step) => Object.keys(stepErrors(allErrors, s)).length > 0 || (s === 'cook' && !isIsoDate(start))
  const go = (to: number) => { stepped.current = true; setSubmitted(false); transition(() => setStep(to)) }
  const goal = norm(form)
  /** The new look spreads from the option chosen before, like a change of the theme. */
  const wear = (next: Look, group: string) => fade(() => { setLook(next); applyLook(next); syncThemeColor() }, group === 'buttons' || group === 'chips-look' ? 150 : 250)
  const set = <K extends keyof Form>(key: K) => (value: Form[K]) => onForm({ ...form, [key]: value })
  const typed = (key: 'age' | 'height' | 'weight' | 'kcal' | 'protein' | 'budget') => ({
    value: form[key], error: errors[key], inputMode: (key === 'age' ? 'numeric' : 'decimal') as 'numeric' | 'decimal',
    onChange: (e: { target: { value: string } }) => set(key)(e.target.value),
  })

  return (
    <>
      <header>
        <h1 tabIndex={-1}>{t('Настройки')}</h1>
        <div className="tabs two" role="group" aria-label={t('Раздел')}>
          <button type="button" aria-pressed={tab === 'form'} onClick={() => swap(() => setTab('form'))}>{t('Анкета')}</button>
          <button type="button" aria-pressed={tab === 'site'} onClick={() => swap(() => setTab('site'))}>{t('Рецепты и сайт')}</button>
        </div>
      </header>
      {tab === 'form' ? <form ref={formRef} className="settings" noValidate onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        const broken = STEPS.findIndex(bad)
        if (!last && !bad(current)) go(step + 1)
        else if (last && broken === -1 && read.ok) onBuild(read.settings, start)
        // An earlier step was broken after leaving it: go back there.
        else if (wizard && broken < step) { go(broken); setSubmitted(true); requestAnimationFrame(focusInvalid) }
        // The messages appear after the next render.
        else focusInvalid()
      }}>
        {shows('norm') && <Group title={t('Норма')} count={count('norm')}>
          <Choice name="normBy" legend={t('Откуда взять калории')} value={form.normBy} onChange={set('normBy')}
            options={[['profile', t('Посчитать по анкете')], ['manual', t('Ввести самому')]]} />
          {form.normBy === 'profile' ? (
            <>
              <Choice name="sex" legend={t('Пол')} value={form.sex} onChange={set('sex')} error={errors.sex}
                options={[['female', t('Женский')], ['male', t('Мужской')]]} />
              <div className="fields three">
                <Field label={t('Возраст')} unit={t('лет')} {...typed('age')} />
                <Field label={t('Рост')} unit={t('см')} {...typed('height')} />
                <Field label={t('Вес')} unit={t('кг')} {...typed('weight')} />
              </div>
              <div className="field">
                <label htmlFor="activity">{t('Активность')}</label>
                <select id="activity" value={form.activity} onChange={(e) => set('activity')(e.target.value as Form['activity'])}>
                  {options(ACTIVITY).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </div>
              <Choice name="goal" legend={t('Цель')} value={form.goal} onChange={set('goal')} options={options(GOAL)} />
            </>
          ) : (
            <div className="fields">
              <Field label={t('Калории')} unit={t('ккал в день')} {...typed('kcal')} />
              <Field label={t('Белок')} unit={t('г в день')} {...typed('protein')} />
            </div>
          )}
          <p className="result" aria-live="polite">
            {goal ? <><b><Phrase ru={'{n} ккал'} nodes={{ n: <Num text={num(goal.kcal)} /> }} /></b> {t('и')} <b><Phrase ru={'{n} г белка'} nodes={{ n: <Num text={num(goal.protein)} /> }} /></b> {t('в день')}</> : t('Заполните поля, и здесь появится норма.')}
          </p>
          {form.normBy === 'profile' && <p className="hint">{t('С 60 лет и при малой подвижности меню чаще предлагает лёгкие блюда.')}</p>}
          <p className="hint">{t('Расчёт справочный и не заменяет совет врача.')}</p>
        </Group>}

        {shows('limits') && <Group title={t('Что нельзя')} count={count('limits')}>
          <Choice name="diet" legend={t('Питание')} value={form.diet} onChange={set('diet')} options={options(DIET)}
            hint={form.diet === 'any' ? undefined : form.diet === 'vegan' ? t('Без мяса, рыбы, молочного, яиц и мёда.') : t('Без мяса, рыбы и морепродуктов.')} />
          <Checks legend={t('Аллергены')} clearable value={form.allergens} onChange={set('allergens')}
            options={ALLERGENS.map((a) => [a, ALLERGEN[a]] as const)}
            hint={t('Убираем и блюда, где аллерген только возможен. Составы взяты обычные, поэтому этикетку на пачке всё равно проверяйте.')} />
          <Choice name="lactose" legend={t('Лактоза')} value={form.lactose} onChange={set('lactose')} options={options(LACTOSE)}
            hint={t('Это про непереносимость лактозы. Аллергия на молоко отмечается выше.')} />
          <Choice name="spicy" legend={t('Острое')} value={form.spicy ? 'yes' : 'no'} onChange={(v) => set('spicy')(v === 'yes')}
            options={[['yes', t('Можно')], ['no', t('Нельзя')]]} />
          <Disclose id="exclude-list" title={<>{t('Не хочу эти продукты')}{form.excluded.length > 0 && <>: <Num pop text={String(form.excluded.length)} /></>}</>}>
            <ProductChecks products={products} value={form.excluded} onChange={set('excluded')} />
          </Disclose>
        </Group>}

        {shows('cook') && <Group title={t('Готовка')} count={count('cook')}>
          <Choice name="weeks" legend={t('На сколько')} value={form.weeks} onChange={set('weeks')} options={[[1, t('Неделя')], [4, t('4 недели')]]} />
          <Field label={t('Первый день')} type="date" value={start} error={startError} hint={!startError && isIsoDate(start) ? `${weekday(start)}, ${dayMonth(start)}` : undefined} onChange={(e) => setStart(e.target.value)} />
          {menuStart && <div className="shift">
            <p>{t('Текущее меню идёт с {date}. Не успели доесть — сдвиньте его, блюда останутся прежними.', { date: dayMonth(menuStart) })}</p>
            <button type="button" className="textbtn" onClick={() => { onShift(-1); setStart(addDays(menuStart, -1)) }}><ArrowLeft className="bi" aria-hidden="true" />{t('На день раньше')}</button>
            <button type="button" className="textbtn" onClick={() => { onShift(1); setStart(addDays(menuStart, 1)) }}><ArrowRight className="bi" aria-hidden="true" />{t('На день позже')}</button>
          </div>}
          <Choice name="people" legend={t('На сколько человек')} value={form.people} onChange={set('people')}
            options={PEOPLE.map((n) => [n, String(n)] as const)} hint={t('Порции у всех одинаковые, по вашей норме. Покупки и бюджет на всех.')} />
          <Choice name="cookTimes" legend={t('Готовить в неделю')} value={form.cookTimes} onChange={set('cookTimes')}
            options={([1, 2, 3, 7] as const).map((n) => [n, COOK[n]] as const)} />
          <Checks legend={t('Техника')} value={form.tools} onChange={set('tools')}
            options={TOOLS.map((tool) => [tool, t(tool).charAt(0).toUpperCase() + t(tool).slice(1)] as const)} />
          <Choice name="maxMinutes" legend={t('Время на одно блюдо')} value={form.maxMinutes || 'any'}
            onChange={(v) => set('maxMinutes')(v === 'any' ? '' : v)}
            options={[['any', t('Любое')], ['30', t('до 30 минут')], ['45', t('до 45')], ['60', t('до 60')]]}
            hint={t('Пожелание: если выбора мало, блюдо может готовиться дольше.')} />
        </Group>}

        {shows('money') && <Group title={t('Деньги')} count={count('money')}>
          <Field label={t('Бюджет на весь срок')} unit="₽" {...typed('budget')}
            hint={`${currency !== 'RUB' && rates && read.ok && read.settings.budget !== null ? `${t('Это {sum}.', { sum: money(read.settings.budget) })} ` : ''}${t('Считаем целыми пачками и с нуля, без учёта запасов дома. Пустое поле: без предела.')}`} />
        </Group>}

        <div className="build">
          {missing.length > 0 && (
            <div className="missing" ref={missingRef} tabIndex={-1} role="alert">
              <b>{t('Меню не собралось: подходящих блюд нет.')}</b>
              <ul>{missingLines(missing).map((line) => <li key={line}>{line}</li>)}</ul>
            </div>
          )}
          {submitted && Object.keys(errors).length + (startError ? 1 : 0) > 0 && <p className="warn" role="alert">{t('Исправьте отмеченные поля.')}</p>}
          {changed && <p className="hint enter">{t('Настройки изменены, меню пока прежнее.')}</p>}
          <div className="actions">
            {wizard && step > 0 && <button type="button" className="back" onClick={() => go(step - 1)}><ArrowLeft aria-hidden="true" />{t('Назад')}</button>}
            <button type="submit" className="go" disabled={busy}>{!last ? <ArrowRight className="bi" aria-hidden="true" /> : <Sparkles className="bi" aria-hidden="true" />}{!last ? t('Дальше') : busy ? t('Собираем…') : t('Собрать меню')}</button>
          </div>
        </div>
      </form> : <div className="settings">
        <Group title={t('Свои рецепты')}>
          <p>{own.recipes.length > 0 ? t('Добавлено: {n}.', { n: own.recipes.length }) : t('Добавьте свои блюда, и они попадут в подбор.')}</p>
          <a className="back" href="#recipes"><ArrowRight className="bi" aria-hidden="true" />{t('Открыть свои рецепты')}<ChevronRight aria-hidden="true" /></a>
        </Group>
        {cloudReady && <Group title={t('Облако')}><AccountForm cloud={cloud} unsent={unsent} /></Group>}
        <Group title={t('Нейросеть')}><ModelSettings /></Group>
        <Group title={t('Оформление')}>
          <Choice name="look" legend={t('Дизайн')} value={look.look} onChange={(next) => wear(switchLook(next), 'look')}
            options={[['new', t('Новый')], ['market', t('Прежний')]]} hint={t('У каждого дизайна свои кнопки, чипы и цвета. Сменить их можно ниже, выбор сохранится.')} />
          <Choice name="buttons" legend={t('Кнопки')} value={look.buttons} onChange={(next) => wear({ ...look, buttons: next }, 'buttons')}
            options={LOOKS.buttons.map((v) => [v, BUTTON_LOOK[v]] as const)} />
          <Choice name="chips-look" legend={t('Чипы')} value={look.chips} onChange={(next) => wear({ ...look, chips: next }, 'chips-look')}
            options={LOOKS.chips.map((v) => [v, CHIP_LOOK[v]] as const)} />
          {look.look === 'new' && <Choice name="cards" legend={t('Карточки блюд')} value={cards} onChange={(next) => { setCards(next); applyCards(next) }}
            options={CARDS.map((v) => [v, CARD_LOOK[v]] as const)} />}
          <Choice name="scheme" legend={t('Цвета')} value={look.scheme} onChange={(next) => wear({ ...look, scheme: next }, 'scheme')}
            options={LOOKS.scheme.map((v) => [v, <><i className="swatch" data-scheme={v} aria-hidden="true"><i /><i /><i /></i>{SCHEME[v]}</>] as const)} />
        </Group>
        <Group title={t('Вид')}>
          <Choice name="theme" legend={t('Тема')} value={theme} onChange={(next) => themeCircle(() => { setTheme(next); applyTheme(next); syncThemeColor() }, document.querySelector('input[name="theme"]:checked')?.closest('.chip'))}
            options={[['system', t('Как в системе')], ['light', t('Светлая')], ['dark', t('Тёмная')]]} />
          <Choice name="today-view" legend={t('Блюда на экране «Сегодня»')} value={todayView} onChange={(next) => { setTodayView(next); saveTodayView(next) }}
            options={[['plates', t('Тарелки')], ['spotlight', t('Главное блюдо')]]} />
          <Choice name="lang" legend={t('Язык')} value={lang} options={LANGS.map((l) => [l, LANG_NAMES[l]] as const)}
            onChange={(next) => {
              if (!saveLang(next)) { setLangStuck(true); return }
              /* The page fades out first, so the reload is not a flash. */
              if (matchMedia('(prefers-reduced-motion: reduce)').matches) location.reload()
              else { document.documentElement.dataset.leaving = ''; setTimeout(() => location.reload(), 160) }
            }}
            error={langStuck ? t('Браузер не даёт сохранять данные, поэтому язык остался прежним.') : undefined} />
          <Choice name="currency" legend={t('Валюта')} value={currency} onChange={(next) => swap(() => setCurrency(next))}
            options={CURRENCIES.map((c) => [c, SIGN[c]] as const)}
            hint={currency === 'RUB' ? undefined
              : rates ? t('По курсу ЦБ на {date}. Бюджет и свои цены вводятся в рублях.', { date: dayMonth(rates.date) })
                : t('Курс пока не загрузился, поэтому суммы в рублях. Он появится, когда будет сеть.')} />
          <p className="hint">{t('Фото блюд:')} <a href="#credits">{t('источники')}</a></p>
        </Group>
      </div>}
    </>
  )
}
