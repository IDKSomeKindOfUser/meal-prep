import { describe, expect, it } from 'vitest'
import { tiltAt, TILT_MAX } from './tilt'

describe('Наклон карточки за курсором (В7)', () => {
  it('в центре карточка ровная', () => {
    expect(tiltAt(0.5, 0.5)).toEqual({ rx: 0, ry: 0 })
  })
  it('у края наклон не больше предела, край уходит от курсора', () => {
    expect(tiltAt(1, 0)).toEqual({ rx: TILT_MAX, ry: TILT_MAX })
    expect(tiltAt(0, 1)).toEqual({ rx: -TILT_MAX, ry: -TILT_MAX })
  })
  it('курсор за краем не раскачивает сильнее', () => {
    expect(tiltAt(3, -2)).toEqual(tiltAt(1, 0))
  })
})
