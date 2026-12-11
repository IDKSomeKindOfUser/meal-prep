import { useSyncExternalStore } from 'react'

export const CURRENCIES = ['RUB', 'USD', 'EUR'] as const
export type Currency = (typeof CURRENCIES)[number]
export const SIGN: Record<Currency, string> = { RUB: '₽', USD: '$', EUR: '€' }

/** Roubles for one dollar and one euro, and the day of the rate. */
interface Rates { USD: number; EUR: number; date: string; /** When they were received. */ at: number }
interface CurrencyState { currency: Currency; rates: Rates | null }

/** The rates of the Bank of Russia. The address is also in `vercel.json`. */
const SOURCE = 'https://www.cbr-xml-daily.ru/daily_json.js'
/** The rate changes once a day. */
const FRESH = 12 * 3600_000

const isRate = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0

function load(): CurrencyState {
  try {
    const currency = CURRENCIES.find((c) => c === localStorage.getItem('currency')) ?? 'RUB'
    const r = JSON.parse(localStorage.getItem('rates') ?? 'null') as Rates | null
    return { currency, rates: r && isRate(r.USD) && isRate(r.EUR) && isRate(r.at) && typeof r.date === 'string' ? r : null }
  } catch {
    return { currency: 'RUB', rates: null }
  }
}
let state = load()
const listeners = new Set<() => void>()

function update(next: Partial<CurrencyState>) {
  state = { ...state, ...next }
  try {
    localStorage.setItem('currency', state.currency)
    if (state.rates) localStorage.setItem('rates', JSON.stringify(state.rates))
  } catch { /* The choice still applies until the page is closed. */ }
  for (const listener of listeners) listener()
}

export const currencyState = () => state
export const setCurrency = (currency: Currency) => update({ currency })

/** Redraws the component when the currency or its rate changes. */
export const useCurrency = () => useSyncExternalStore((listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}, currencyState)

/** Gets today's rate when it is needed. Without a network the last one stays. */
export async function refreshRates(now = Date.now()): Promise<void> {
  if (state.currency === 'RUB' || (state.rates && now - state.rates.at < FRESH)) return
  try {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(10_000), referrerPolicy: 'no-referrer' })
    if (!response.ok) return
    const { Date: date, Valute } = await response.json() as { Date: string; Valute: Record<string, { Value: number; Nominal: number }> }
    const rate = (c: string) => {
      const { Value, Nominal } = Valute[c]!
      return isRate(Value) && isRate(Nominal) ? Value / Nominal : 0
    }
    const rates = { USD: rate('USD'), EUR: rate('EUR'), date: date.slice(0, 10), at: now }
    if (isRate(rates.USD) && isRate(rates.EUR)) update({ rates })
  } catch { /* The next visit tries again. */ }
}

/** A sum in roubles as it is shown. Roubles until the rate is known. */
export function shown(roubles: number): { amount: number; currency: Currency } {
  const { currency, rates } = state
  return currency === 'RUB' || !rates ? { amount: roubles, currency: 'RUB' } : { amount: roubles / rates[currency], currency }
}

/** «До 50 долларов» in roubles, the only money the menu counts in. */
export function inRoubles(text: string): string {
  const { rates } = state
  if (!rates) return text
  const sum = '\\d{1,3}(?:[ \\u00a0,]\\d{3})+|\\d+(?:[.,]\\d+)?'
  const convert = (amount: string, unit: string) => {
    const rate = /^(\$|долл|бакс|dollar|buck|usd)/i.test(unit) ? rates.USD : rates.EUR
    return `${Math.round(Number(amount.replace(/[\s,](?=\d{3}(?!\d))/g, '').replace(',', '.')) * rate)} рублей`
  }
  return text
    .replace(new RegExp(`([$€])\\s?(${sum})`, 'g'), (_, unit: string, amount: string) => convert(amount, unit))
    .replace(new RegExp(`(${sum})\\s?(\\$|€|долл[а-я]*|бакс[а-я]*|евро|dollars?|bucks?|usd|euros?|eur)(?![а-яa-z])`, 'gi'), (_, amount: string, unit: string) => convert(amount, unit))
}
