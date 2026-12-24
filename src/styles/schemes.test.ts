import { describe, expect, it } from 'vitest'
import tokens from './tokens.css?raw'
import schemes from './schemes.css?raw'
import { LOOKS } from '../app/look'

type Colors = Record<string, string>
const read = (body: string): Colors => Object.fromEntries([...body.matchAll(/--([\w-]+): (#\w{6});/g)].map((m) => [m[1]!, m[2]!]))
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** Three blocks per scheme: light, dark by the system, dark by hand. */
const blocks = (scheme: string) => [...schemes.matchAll(new RegExp(`\\[data-scheme='${scheme}'\\] \\{([^}]+)\\}`, 'g'))].map((m) => read(m[1]!)).filter((c) => c.ground)
const base = Object.keys(read(tokens.slice(0, tokens.indexOf('}'))))

describe.each(LOOKS.scheme.filter((s) => s !== 'market'))('Схема %s', (scheme) => {
  const [light, system, dark] = blocks(scheme) as [Colors, Colors, Colors]
  it('задаёт каждый цвет приложения, тёмные наборы совпадают', () => {
    expect(Object.keys(light).filter((k) => base.includes(k)).sort()).toEqual([...base].sort())
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
    expect(system).toEqual(dark)
  })
  it.each([['светлая', light], ['тёмная', dark]] as const)('%s: текст читается', (_, c) => {
    const low: string[] = []
    const need = (text: string, on: string, ratio: number) => {
      const got = contrast(c[text]!, c[on]!)
      if (got < ratio) low.push(`${text} на ${on}: ${got.toFixed(2)}`)
    }
    for (const on of ['ground', 'surface', 'soft', 'track', 'risk']) for (const text of ['ink', 'muted', 'danger', 'accent']) need(text, on, 4.5)
    for (const on of ['ground', 'surface', 'soft']) need('selected', on, 4.5)
    for (const role of ['accent', 'selected', 'pick', 'done', 'danger', 'breakfast', 'lunch', 'dinner', 'snack']) need(`on-${role}`, role, 4.5)
    for (const on of ['surface', 'ground', 'soft']) for (const icon of ['kcal', 'protein', 'time', 'keep', 'cold', 'dairy']) need(`i-${icon}`, on, 3)
    for (const icon of ['kcal', 'protein', 'time', 'keep']) need('ink', `tint-${icon}`, 4.5)
    for (const on of ['surface', 'ground']) need('control', on, 3)
    expect(low).toEqual([])
  })
})
