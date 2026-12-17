import { describe, expect, it } from 'vitest'
import { circleEnd } from './transition'

describe('Смена темы кругом от кнопки (В8)', () => {
  it('круг дорастает до самого дальнего угла экрана', () => {
    expect(circleEnd(0, 0, 300, 400)).toBe(500)
    expect(circleEnd(300, 400, 300, 400)).toBe(500)
    expect(circleEnd(100, 100, 300, 400)).toBe(Math.hypot(200, 300))
  })
})
