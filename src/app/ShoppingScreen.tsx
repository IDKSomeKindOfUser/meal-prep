import { Pencil } from 'lucide-react'
import { AllBought, Burst, Struck, burst } from './Drawn'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Report } from '../planner'
import type { ShoppingItem } from '../planner/shopping'
import type { Catalog } from '../planner/types'
import { addDays, dayMonth } from './dates'
import { LOCALE, t } from './i18n'
import { aisleColor, count, num, money, vegPieces } from './labels'
import { CopyContent, WeekTabs } from './parts'
import { celebrate } from './confetti'
import { curve, useMorph } from './morph'
import { still } from './Toast'
import type { SavedPlan } from './storage'
import { Num } from './Num'
import { EmptyArt } from './EmptyArt'
import { budgetLine, ORDER, checkKey, receipt } from './receipt'

export { ORDER, checkKey }

interface Props {
  plan: SavedPlan
  report: Report
  catalog: Catalog
  week: number
  onWeek: (week: number) => void
  onCheck: (key: string, bought: boolean) => void
}

/** Liquids are bought by volume: grams per millilitre. */
const DENSITY: Record<string, number> = { milk: 1.03, kefir: 1.03, oil: 0.92, sesoil: 0.92, soy: 1.15, vinegar: 1 }

const trim = (n: number) => num(Math.round(n * 10) / 10)
const weight = (g: number) => (g >= 1000 ? `${trim(g / 1000)} ${t('кг')}` : `${num(g)} ${t('г')}`)
const volume = (ml: number) => (ml >= 1000 ? `${trim(ml / 1000)} ${t('л')}` : `${num(ml)} ${t('мл')}`)

/** What to buy, short: "2 кг", "20 шт.", "1 л". */
export function buyAmount({ id, unit, units, grams }: ShoppingItem, pieceGrams: number | null = null): string {
  if (id === 'garlic') return count(units, 'головка', 'головки', 'головок')
  if (unit === 'piece') return `${num(units)} ${t('шт.')}`
  if (unit === 'pack' && pieceGrams) return `${num(Math.round(grams / pieceGrams))} ${t('шт.')}`
  const density = DENSITY[id]
  return density ? volume(Math.round(grams / density / 10) * 10) : weight(grams)
}

/** Second line: packs and the amount the recipes need, shown only when it adds something. */
function detail(item: ShoppingItem): string {
  const parts: string[] = []
  const pieces = vegPieces(item.id, item.grams)
  if (pieces) parts.push(pieces)
  if (item.unit === 'pack') parts.push(count(item.units, 'пачка', 'пачки', 'пачек'))
  const need = Math.round(item.need)
  if (Math.abs(item.grams - need) / Math.max(need, 1) > 0.05) parts.push(`${t('по рецептам нужно {n} г', { n: num(need) })}${item.grams < need ? t(', остальное есть дома') : ''}`)
  return parts.join(', ')
}

export function Row({ item, catalog, checked, week, onCheck }: {
  item: ShoppingItem; catalog: Catalog; checked: boolean; week: number; onCheck: Props['onCheck']
}) {
  const product = catalog.ingredient(item.id)
  const amount = buyAmount(item, product.pieceGrams)
  const more = detail(item)
  return (
    <li>
      <label>
        <input type="checkbox" checked={checked} onChange={(e) => {
          if (e.target.checked) burst(e.target.nextElementSibling)
          onCheck(checkKey(week, item.id), e.target.checked)
        }} />
        <Burst />
        <span className="what">
          <span className="name"><Struck text={t(product.name)} /></span>
          <span className="hint">{more}</span>
        </span>
        <span className="qty">{amount}</span>
        <b>{money(item.cost)}</b>
      </label>
    </li>
  )
}

function Group({ title, cost, items, week, checked, catalog, onCheck }: {
  catalog: Catalog; title: string; cost: number; items: ShoppingItem[]; week: number; checked: Set<string>; onCheck: Props['onCheck']
}) {
  if (items.length === 0) return null
  const byName = (a: ShoppingItem, b: ShoppingItem) =>
    t(catalog.ingredient(a.id).name).localeCompare(t(catalog.ingredient(b.id).name), LOCALE)
  const isDone = (i: ShoppingItem) => checked.has(checkKey(week, i.id))
  // Купленное остаётся на месте и просто зачёркивается: меньше лишних нажатий.
  const cats = [...new Set(items.map((i) => catalog.ingredient(i.id).category))]
    .sort((a, b) => (ORDER.indexOf(a) + 100) % 100 - (ORDER.indexOf(b) + 100) % 100)
  const row = (i: ShoppingItem) => <Row key={i.id} item={i} catalog={catalog} checked={isDone(i)} week={week} onCheck={onCheck} />
  return (
    <section>
      <div className="sum"><h2>{title}</h2><b><Num text={money(cost)} /></b></div>
      {cats.map((cat) => (
        <div key={cat}>
          <h3 className="aisle" style={{ '--cat': aisleColor(cat) } as CSSProperties}>{t(cat)}</h3>
          <ul className="buy">{items.filter((i) => catalog.ingredient(i.id).category === cat).sort(byName).map(row)}</ul>
        </div>
      ))}
    </section>
  )
}

/** A weekly receipt: totals by aisle, then the whole-term budget. */
function Receipt({ items, checked, week, weeks, budget, termTotal, catalog }: {
  items: readonly ShoppingItem[]; checked: ReadonlySet<string>; week: number; weeks: number; budget: number | null; termTotal: number; catalog: Catalog
}) {
  const { rows, total, bought, left } = receipt(items, checked, week, (id) => catalog.ingredient(id).category)
  const line = budgetLine(termTotal, budget)
  return (
    <section className="receipt-sec" aria-labelledby="receipt-title">
      <div className="receipt">
        <h2 id="receipt-title">{t('Чек за неделю')}</h2>
        <ul className="receipt-rows">
          {rows.map((row) => (
            <li key={row.category} className="receipt-row">
              <span className="receipt-name">{t(row.category)}</span>
              <span className="receipt-leader" aria-hidden="true" />
              <b><Num text={money(row.cost)} /></b>
            </li>
          ))}
        </ul>
        <ul className="receipt-rows receipt-totals">
          <li className="receipt-row receipt-grand">
            <span className="receipt-name">{t('Итого')}</span>
            <b><Num text={money(total)} /></b>
          </li>
          <li className="receipt-row">
            <span className="receipt-name">{t('Куплено')}</span>
            <b><Num text={money(bought)} /></b>
          </li>
          <li className="receipt-row">
            <span className="receipt-name">{t('Осталось купить')}</span>
            <b><Num text={money(left)} /></b>
          </li>
        </ul>
        {line && budget !== null && (
          <div className="receipt-budget">
            <ul className="receipt-rows">
              {weeks !== 1 && (
                <li className="receipt-row">
                  <span className="receipt-name">{t('За 4 недели')}</span>
                  <b><Num text={money(termTotal)} /></b>
                </li>
              )}
              <li className="receipt-row">
                <span className="receipt-name">{t(weeks === 1 ? 'Бюджет' : 'Бюджет на весь срок')}</span>
                <b><Num text={money(budget)} /></b>
              </li>
            </ul>
            <p className={line.short ? 'receipt-diff short' : 'receipt-diff'}>
              <span>{t(line.short ? 'Не хватает' : 'В запасе')}</span>{' '}
              <b><Num text={`${line.short ? '−' : '+'}${money(line.amount)}`} /></b>
            </p>
          </div>
        )}
      </div>
    </section>
  )
}

/** Plain text of what is still to buy, for a messenger or notes. */
export function listText(items: ShoppingItem[], catalog: Catalog): string {
  return items
    .map((i) => `${t(catalog.ingredient(i.id).name)}: ${buyAmount(i, catalog.ingredient(i.id).pieceGrams)}`)
    .join('\n')
}

/** The basket beside the title, only in the new look. */
const ShopArt = () => (
  <svg className="shop-art nl" viewBox="0 0 150 112" aria-hidden="true" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    <g transform="rotate(7 80 50)">
      <path fill="var(--breakfast)" d="M50 72 22 24C10 2 35-4 44 14l28 47z" /><path d="m31 18-7 8m16 3-8 9m15 3-8 8" />
      <path fill="var(--lunch)" d="M81 86C59 63 58 26 74 25c15-1 21 5 7 61Z" />
      <path fill="var(--dinner)" d="M73 26 57 11q-2-5 5-5l11 10L78 3q6-3 7 4l-3 10 14-7q7 1 2 7L82 28z" />
      <path fill="var(--snack)" d="M90 64q-4-31 13-27 21-10 25 6 9 34-38 21Z" /><path d="m108 37 5-12" />
      <path fill="var(--pick)" d="M19 48h113l-10 48-86 10z" /><path d="m22 60 105-2m-78 14 2 14m18-15 1 14m19-15v13m18-14-1 12" />
    </g>
  </svg>
)

export function ShoppingScreen({ plan, report, catalog, week, onWeek, onCheck }: Props) {
  const list = report.shopping.weeks[week]!
  const checked = new Set(plan.checked ?? [])
  const all = [...list.market, ...list.store]
  const nothing = all.length === 0
  const done = all.filter((i) => checked.has(checkKey(week, i.id))).length
  const first = addDays(plan.start, week * 7)
  const [copied, setCopied] = useState<boolean | null>(false)
  const copyButton = useRef<HTMLButtonElement>(null)
  useMorph(copyButton, copied)
  const check: Props['onCheck'] = (key, bought) => {
    if (bought && done + 1 === all.length) celebrate('shopping')
    onCheck(key, bought)
  }
  const copy = () => {
    const rest = all.filter((i) => !checked.has(checkKey(week, i.id)))
    navigator.clipboard?.writeText(listText(rest, catalog)).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }, () => setCopied(null))
  }
  return (
    <>
      <header>
        <ShopArt />
        <h1 tabIndex={-1}>{t('Покупки')}</h1>
        <p className="sub">{dayMonth(first)} – {dayMonth(addDays(first, 6))}</p>
        <WeekTabs weeks={plan.settings.weeks} week={week} onChange={onWeek} />
        <div className="sum total">
          <span>{t('Итого за неделю')}</span><b><Num text={money(list.marketCost + list.storeCost)} /></b>
        </div>
        <p className="hint" role="status">{t('Куплено {done} из {all}', { done, all: all.length })}</p>
        {!nothing && <div className="segments nl" aria-hidden="true">{all.map((i, n) => <i key={i.id} className={n < done ? 'full' : undefined} />)}</div>}
        <div className="actions-row">
          {!nothing && (
            <>
              <button ref={copyButton} type="button" className={`link copy-btn${copied === true ? ' is-copied' : ''}`} onClick={copy}><CopyContent copied={copied === true} /></button>
              <span className={copied === null ? 'warn' : 'sr-only'} role="status">{copied === null ? t('Не удалось скопировать') : copied ? t('Список скопирован') : ''}</span>
            </>
          )}
          <a className="tonal" href="#prices"><Pencil aria-hidden="true" />{t('Править цены')}</a>
        </div>
      </header>
      {nothing ? (
        <div className="empty shop-empty">
          <EmptyArt name="bag" />
          <b>{t('Покупать ничего не нужно')}</b>
          <p>{t('Всё для этой недели уже есть дома.')}</p>
        </div>
      ) : (
        <>
          <Bought n={all.length} show={done === all.length} />
          <Group title={t('Рынок')} cost={list.marketCost} items={list.market} week={week} checked={checked} catalog={catalog} onCheck={check} />
          <Group title={t('Магазин')} cost={list.storeCost} items={list.store} week={week} checked={checked} catalog={catalog} onCheck={check} />
          <Receipt items={all} checked={checked} week={week} weeks={plan.settings.weeks} budget={plan.settings.budget} termTotal={report.shopping.total} catalog={catalog} />
        </>
      )}
      <p className="hint shop-note">{t('Соль и специи считаются имеющимися дома. Остаток пачки идёт в следующую неделю.')}</p>
    </>
  )
}

/** "All bought" stays while everything is ticked. When a tick is taken off, the card fades and folds away instead of vanishing. */
export function Bought({ n, show }: { n: number; show: boolean }) {
  const [kept, setKept] = useState(show ? n : 0)
  if (show && n !== kept) setKept(n)
  const leaving = !show && kept > 0
  const el = useRef<HTMLDivElement>(null)

  // Appearing mirrors leaving: the space opens first, then the card fades in. Not on the first render of a screen that is already done.
  const shown = kept > 0
  const first = useRef(shown)
  useEffect(() => {
    if (!shown) { first.current = false; return }
    if (first.current) return
    const node = el.current
    if (!node || still()) return
    const css = getComputedStyle(node)
    const full = { blockSize: `${node.offsetHeight}px`, paddingBlock: `${css.paddingBlockStart} ${css.paddingBlockEnd}`, marginBlockEnd: css.marginBlockEnd }
    node.style.overflow = 'hidden'
    const run = node.animate(
      [
        { offset: 0, opacity: 0, scale: 0.96, blockSize: '0px', paddingBlock: '0px', marginBlockEnd: '0px', easing: 'ease-in-out' },
        { offset: 0.5, opacity: 0, scale: 0.96, ...full, easing: curve('--ease') },
        { offset: 1, opacity: 1, scale: 1, ...full },
      ],
      { duration: 520 },
    )
    const clear = () => { node.style.overflow = '' }
    run.finished.then(clear, clear)
    return () => run.cancel()
  }, [shown])

  useEffect(() => {
    if (!leaving) return
    const node = el.current
    if (!node || still()) { setKept(0); return }
    const css = getComputedStyle(node)
    node.style.overflow = 'hidden'
    // First the card fades in place, then the empty space folds; at once with a sharp ease it looked like a jump.
    const full = { blockSize: `${node.offsetHeight}px`, paddingBlock: `${css.paddingBlockStart} ${css.paddingBlockEnd}`, marginBlockEnd: css.marginBlockEnd }
    const run = node.animate(
      [
        { offset: 0, opacity: 1, scale: 1, ...full, easing: 'ease-in-out' },
        { offset: 0.5, opacity: 0, scale: 0.96, ...full, easing: curve('--ease') },
        { offset: 1, opacity: 0, scale: 0.96, blockSize: '0px', paddingBlock: '0px', marginBlockEnd: '0px' },
      ],
      { duration: 520, fill: 'forwards' },
    )
    // Ticked again mid-exit: the run is cancelled and the card stays.
    run.finished.then(() => setKept(0), () => {})
    return () => { run.cancel(); node.style.overflow = '' }
  }, [leaving])

  return kept > 0 ? <AllBought ref={el} n={kept} /> : null
}
