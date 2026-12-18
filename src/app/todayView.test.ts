import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { currentTodayView, saveTodayView } from './todayView'

beforeEach(() => {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

test('по умолчанию «Тарелки»', () => {
  expect(currentTodayView()).toBe('plates')
})

test('выбор сохраняется на устройстве', () => {
  saveTodayView('spotlight')
  expect(currentTodayView()).toBe('spotlight')
  saveTodayView('plates')
  expect(currentTodayView()).toBe('plates')
})

test('незнакомое значение даёт вид по умолчанию', () => {
  localStorage.setItem('todayView', 'grid')
  expect(currentTodayView()).toBe('plates')
})
