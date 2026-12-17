import { describe, expect, it } from 'vitest'
import { stackTransforms } from './transition'

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })

describe('stackTransforms: карточки слетаются в стопку к центру списка', () => {
  it('сдвигает каждую карточку к центру, поворачивает веером и уменьшает', () => {
    const list = rect(0, 0, 100, 300)
    const cards = [rect(0, 0, 100, 100), rect(0, 100, 100, 100), rect(0, 200, 100, 100)]
    expect(stackTransforms(list, cards)).toEqual([
      'translate(0px, 100px) rotate(-6deg) scale(.9)',
      'translate(0px, 0px) rotate(-3.6deg) scale(.9)',
      'translate(0px, -100px) rotate(-1.2deg) scale(.9)',
    ])
  })
  it('пустой список даёт пустую стопку', () => {
    expect(stackTransforms(rect(0, 0, 10, 10), [])).toEqual([])
  })
})
