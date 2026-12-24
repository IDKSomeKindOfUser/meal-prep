import { describe, expect, it } from 'vitest'
import { turnDelays } from './transition'

describe('Возврат прошлого меню: карточки переворачиваются обратно', () => {
  it('идут с последней к первой, раздача нового меню идёт наоборот', () => {
    expect(turnDelays(['а', 'б', 'в'], ['г', 'д', 'е'])).toEqual([140, 70, 0])
  })
  it('блюдо, которое не изменилось, стоит на месте и не задерживает остальные', () => {
    expect(turnDelays(['а', 'б', 'в'], ['г', 'б', 'в'])).toEqual([0, null, null])
    expect(turnDelays(['а'], ['а'])).toEqual([null])
  })
  it('лишняя или пропавшая карточка не переворачивается: ей не с чем меняться', () => {
    expect(turnDelays(['а', 'б'], ['в'])).toEqual([0, null])
    expect(turnDelays(['а'], ['в', 'г'])).toEqual([0])
  })
})
