import { useEffect, useState, type CSSProperties } from 'react'
import { ChevronDown, Settings2 } from 'lucide-react'
import { t, LOCALE } from './i18n'
import { recipes } from '../data'
import { defaultCatalog } from '../planner'
import { SHOWN_SLOTS } from '../planner/types'
import { DishPicture } from './DishPicture'
import { DrawnLine, Words } from './Drawn'
import { buildMenu } from './buildMenu'
import { DEMO_SETTINGS, demoView, type DemoView } from './demo'
import { Thinking } from './Thinking'
import { DishField } from './parts'
import { dishAbout } from './about'
import { Steps } from './Steps'
import { Row, Bought, checkKey, ORDER } from './ShoppingScreen'
import { DayChart } from './DayChart'
import { Num, Phrase } from './Num'
import { aisleColor, money, num } from './labels'
import { toIso } from './dates'

const EXAMPLE = {
  breakfast: recipes.find((r) => r.type === 'breakfast')!,
  lunch: recipes.filter((r) => r.type === 'main')[0]!,
  dinner: recipes.filter((r) => r.type === 'main')[1]!,
  snack: recipes.find((r) => r.type === 'snack')!,
}

/** The example is an ordinary day, without a second snack. */
const isBase = (slot: string): slot is keyof typeof EXAMPLE => slot in EXAMPLE

export function Welcome() {
  const [view, setView] = useState<DemoView | null>(null)
  const [failed, setFailed] = useState(false)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [day, setDay] = useState(0)
  const [today] = useState(() => toIso(new Date()))

  useEffect(() => {
    let alive = true
    buildMenu({ settings: DEMO_SETTINGS, seed: 1, prices: {}, own: { products: [], recipes: [] } }).then((answer) => {
      if (!alive) return
      if (answer.ok) setView(demoView(answer.menu, defaultCatalog))
      else setFailed(true)
    }, () => {
      if (alive) setFailed(true)
    })
    return () => { alive = false }
  }, [])

  const toggle = (key: string, bought: boolean) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (bought) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const all = view?.shopping ?? []
  const done = all.filter((item) => checked.has(checkKey(0, item.id))).length
  const cats = [...new Set(all.map((item) => defaultCatalog.ingredient(item.id).category))]
    .sort((a, b) => (ORDER.indexOf(a) + 100) % 100 - (ORDER.indexOf(b) + 100) % 100)
  const byName = (a: (typeof all)[number], b: (typeof all)[number]) =>
    t(defaultCatalog.ingredient(a.id).name).localeCompare(t(defaultCatalog.ingredient(b.id).name), LOCALE)
  const protein = view ? view.dishes.reduce((sum, item) => sum + item.dish.protein, 0) : 0
  const waiting = failed
    ? <p className="demo-note">{t('Пример сейчас не собрался.')}</p>
    : <p className="demo-note"><Thinking text={t('Собираем пример меню…')} /></p>

  return (
    <>
      <header>
        <h1 tabIndex={-1}><Words text={t('Что есть на этой неделе')} /></h1>
        <DrawnLine />
        <p className="sub">{t('Укажите норму, ограничения и бюджет. Меню соберётся из блюд, которые можно приготовить заранее.')}</p>
        <a className="go" href="#settings"><Settings2 className="bi" aria-hidden="true" />{t('Заполнить настройки')}</a>
        <p className="sub">{t('Так будет выглядеть ваше меню. Откройте любую карточку:')}</p>
      </header>
      <div className="demo">
        <details name="demo" className="demo-card">
          <summary>
            <h2>{t('День меню')}</h2>
            <ChevronDown className="demo-chevron" aria-hidden="true" />
            <p>{t('Блюда на день: состав, калории и БЖУ')}</p>
            <span className="demo-pics" aria-hidden="true">
              {SHOWN_SLOTS.filter(isBase).map((slot) => <DishPicture key={slot} recipe={EXAMPLE[slot]} />)}
            </span>
          </summary>
          {view ? (
            <div className="demo-body">
              <ul className="meals" aria-label={t('Блюда дня')}>
                {view.dishes.map(({ slot, dish }) => (
                  <DishField key={slot} slot={slot} dish={dish} big={slot === 'lunch'}
                    about={dishAbout(dish.recipe, (id) => t(defaultCatalog.ingredient(id).name))} />
                ))}
              </ul>
              <p className="sub"><Phrase ru={'{kcal} ккал, белка {protein} г'} nodes={{ kcal: <Num text={num(view.kcal[0] ?? 0)} />, protein: <Num text={num(protein)} /> }} /></p>
            </div>
          ) : waiting}
        </details>
        <details name="demo" className="demo-card">
          <summary>
            <h2>{t('Готовка')}</h2>
            <ChevronDown className="demo-chevron" aria-hidden="true" />
            <p>{t('Один вечер у плиты, еда на несколько дней. Шаги отмечаются по ходу')}</p>
          </summary>
          {view ? (
            <div className="demo-body">
              <h3>{t(view.stepsOf)}</h3>
              <Steps steps={view.steps} />
            </div>
          ) : waiting}
        </details>
        <details name="demo" className="demo-card">
          <summary>
            <h2>{t('Покупки')}</h2>
            <ChevronDown className="demo-chevron" aria-hidden="true" />
            <p>{t('Список на неделю по отделам магазина. Купленное зачёркивается')}</p>
          </summary>
          {view ? (
            <div className="demo-body">
              <Bought n={all.length} show={all.length > 0 && done === all.length} />
              <section className="demo-shop">
                <div className="sum"><span>{t('Итого за неделю')}</span><b><Num text={money(all.reduce((sum, item) => sum + item.cost, 0))} /></b></div>
                {cats.map((cat) => (
                  <div key={cat}>
                    <h3 className="aisle" style={{ '--cat': aisleColor(cat) } as CSSProperties}>{t(cat)}</h3>
                    <ul className="buy">
                      {all.filter((item) => defaultCatalog.ingredient(item.id).category === cat).sort(byName).map((item) => (
                        <Row key={item.id} item={item} catalog={defaultCatalog} checked={checked.has(checkKey(0, item.id))} week={0} onCheck={toggle} />
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            </div>
          ) : waiting}
        </details>
        <details name="demo" className="demo-card">
          <summary>
            <h2>{t('Неделя')}</h2>
            <ChevronDown className="demo-chevron" aria-hidden="true" />
            <p>{t('Калории по дням рядом с вашей нормой')}</p>
          </summary>
          {view ? (
            <div className="demo-body">
              <DayChart start={today} days={view.kcal} firstDay={0} goal={view.goal} day={day} onDay={setDay} />
              <p className="sub"><Phrase ru={'{n} ккал'} nodes={{ n: <Num text={num(view.kcal[day] ?? 0)} /> }} /></p>
            </div>
          ) : waiting}
        </details>
      </div>
    </>
  )
}
