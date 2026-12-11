import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** What the site of the rates answers with. */
const answer = (usd: unknown = 80, eur: unknown = 900, nominal = 10) => ({
  Date: '2026-12-11T11:30:00+03:00',
  Valute: { USD: { Nominal: 1, Value: usd }, EUR: { Nominal: nominal, Value: eur } },
})
const reply = (body: unknown) => vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(body) }))

/** The app opened again: what it remembers is only in the storage. */
async function open() {
  vi.resetModules()
  return { ...(await import('./currency')), ...(await import('./labels')) }
}

beforeEach(() => {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

describe('the currency', () => {
  it('is roubles at first and asks the network for nothing', async () => {
    const fetch = reply(answer())
    vi.stubGlobal('fetch', fetch)
    const app = await open()
    await app.refreshRates()
    expect(app.money(6125.2)).toMatch(/^6\s126\s₽$/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('is remembered, and the last rate works without a network', async () => {
    vi.stubGlobal('fetch', reply(answer()))
    const first = await open()
    first.setCurrency('USD')
    await first.refreshRates()
    expect(first.money(4000)).toMatch(/^50,00\s\$$/)

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    const later = await open()
    await later.refreshRates(Date.now() + 10 * 24 * 3600_000)
    expect(later.currencyState()).toMatchObject({ currency: 'USD', rates: { USD: 80, EUR: 90, date: '2026-12-11' } })
    expect(later.money(4000)).toMatch(/^50,00\s\$$/)
    later.setCurrency('EUR')
    expect(later.money(36000)).toMatch(/^400\s€$/)
  })

  it('does not ask for the rate again on the same day', async () => {
    const fetch = reply(answer())
    vi.stubGlobal('fetch', fetch)
    const app = await open()
    app.setCurrency('USD')
    await app.refreshRates()
    await app.refreshRates()
    expect(fetch).toHaveBeenCalledTimes(1)
    await app.refreshRates(Date.now() + 13 * 3600_000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('shows roubles while the rate is unknown', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    const app = await open()
    app.setCurrency('EUR')
    await app.refreshRates()
    expect(app.money(4000)).toMatch(/^4\s000\s₽$/)
  })

  it.each([['nothing', null], ['no rates', {}], ['zero', answer(0)], ['text', answer('80')], ['a broken nominal', answer(80, 90, 0)]])('ignores %s instead of rates', async (_, body) => {
    vi.stubGlobal('fetch', reply(body))
    const app = await open()
    app.setCurrency('USD')
    await app.refreshRates()
    expect(app.currencyState().rates).toBeNull()
  })

  it('survives rubbish in the storage', async () => {
    localStorage.setItem('currency', 'GBP')
    localStorage.setItem('rates', '{"USD":"x"}')
    expect((await open()).currencyState()).toEqual({ currency: 'RUB', rates: null })
  })

  it('shows the change of a sum with its sign', async () => {
    vi.stubGlobal('fetch', reply(answer()))
    const app = await open()
    expect(app.signedMoney(-120.4)).toMatch(/^−120\s₽$/)
    expect(app.signedMoney(0.2)).toMatch(/^0\s₽$/)
    app.setCurrency('USD')
    await app.refreshRates()
    expect(app.signedMoney(120)).toMatch(/^\+1,50\s\$$/)
    expect(app.signedMoney(0.2)).toMatch(/^0\s\$$/)
  })

  it('reads sums in a wish', async () => {
    vi.stubGlobal('fetch', reply(answer()))
    const app = await open()
    expect(app.inRoubles('до 50 долларов')).toBe('до 50 долларов')
    app.setCurrency('USD')
    await app.refreshRates()
    expect(app.inRoubles('больше рыбы, до 50 долларов')).toBe('больше рыбы, до 4000 рублей')
    expect(app.inRoubles('бюджет $50, без лука')).toBe('бюджет 4000 рублей, без лука')
    expect(app.inRoubles('1 000 евро на месяц')).toBe('90000 рублей на месяц')
    expect(app.inRoubles('12,5 €')).toBe('1125 рублей')
    expect(app.inRoubles('до 4000 и 2 яйца')).toBe('до 4000 и 2 яйца')
  })

  // 43д-4: the same sums said in English.
  it('reads English sums in a wish', async () => {
    vi.stubGlobal('fetch', reply(answer()))
    const app = await open()
    app.setCurrency('USD')
    await app.refreshRates()
    expect(app.inRoubles('up to 50 dollars')).toBe('up to 4000 рублей')
    expect(app.inRoubles('about 50 bucks, no onions')).toBe('about 4000 рублей, no onions')
    expect(app.inRoubles('1,000 euros a month')).toBe('90000 рублей a month')
    expect(app.inRoubles('50 USD')).toBe('4000 рублей')
    expect(app.inRoubles('2 eggs and 4000')).toBe('2 eggs and 4000')
  })
})
