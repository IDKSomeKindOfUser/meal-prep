import { describe, expect, it } from 'vitest'
import tokens from './tokens.css?raw'
import app from './app.css?raw'

type Rgb = [number, number, number]

function block(selector: string): Record<string, string> {
  const start = tokens.indexOf(`${selector} {`)
  const body = tokens.slice(start, tokens.indexOf('}', start))
  return Object.fromEntries([...body.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!]))
}

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as Rgb
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

function toOklab(color: Rgb): Rgb {
  const [r, g, b] = color.map(linear) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => gamma(Math.min(1, Math.max(0, c)))) as Rgb
}

/** color-mix(in oklab, a share, b) for opaque colors. */
function mix(a: string, b: string, share: number): Rgb {
  const [x, y] = [toOklab(rgb(a)), toOklab(rgb(b))]
  return fromOklab(x.map((v, i) => v * share + y[i]! * (1 - share)) as Rgb)
}

function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [a, b].map((c) => {
    const [r, g, bl] = c.map(linear) as Rgb
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }) as [number, number]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const light = block(':root')
const dark = block(":root[data-theme='dark']")

it('палитра 50.6', () => {
  expect(light).toMatchObject({ surface: '#fffcf8', accent: '#a43412', selected: '#0f5b3a', blob: '6%', grain: '0.015' })
  expect(dark).toMatchObject({ surface: '#2c2521', selected: '#89d7aa', blob: '6%', grain: '0.015' })
})

describe.each([['светлая', light], ['тёмная', dark]])('%s тема', (_, c) => {
  it.each(['ground', 'surface'])('знак «лучше» и «хуже» на %s не ниже 4,5:1', (on) => {
    expect(contrast(rgb(c.selected!), rgb(c[on]!))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(rgb(c.danger!), rgb(c[on]!))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['soft', 'track'])('подпись кнопки на %s не ниже 4,5:1', (on) => {
    expect(contrast(rgb(c.ink!), rgb(c[on]!))).toBeGreaterThanOrEqual(4.5)
  })

  it('кнопка на карточке отличается от карточки', () => {
    expect(contrast(rgb(c.soft!), rgb(c.surface!))).toBeGreaterThanOrEqual(1.14)
  })

  it('выбранный чип читается и при наведении', () => {
    const share = Number(app.match(/\.chip:hover :checked \+ span \{ background: color-mix\(in oklab, var\(--accent\) (\d+)%/)?.[1]) / 100
    expect(contrast(rgb(c.accent!), mix(c.accent!, c.surface!, share))).toBeGreaterThanOrEqual(4.5)
  })
})

it.each(['.find input', '.price-find'])('у поля поиска %s рамка цвета control', (selector) => {
  const at = app.indexOf(`\n${selector} {`)
  expect(app.slice(at, app.indexOf('}', at))).toContain('border: 1px solid var(--control)')
})
