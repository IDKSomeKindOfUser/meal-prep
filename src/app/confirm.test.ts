import { afterEach, describe, expect, it, vi } from 'vitest'
import { answer, askConfirm, current, subscribe } from './confirm'

const question = { text: 'Удалить рецепт?', yes: 'Удалить', danger: true }

describe('Своё окно вместо confirm()', () => {
  afterEach(() => { if (current()) answer(false) })

  it('пока не ответили, вопрос открыт, потом закрыт', async () => {
    const reply = askConfirm(question)
    expect(current()).toMatchObject(question)
    answer(true)
    expect(current()).toBeNull()
    await expect(reply).resolves.toBe(true)
  })

  it('отказ возвращает false', async () => {
    const reply = askConfirm(question)
    answer(false)
    await expect(reply).resolves.toBe(false)
  })

  it('новый вопрос поверх старого: старый получает отказ', async () => {
    const first = askConfirm(question)
    const second = askConfirm({ text: 'Вернуть все цены?', yes: 'Вернуть' })
    await expect(first).resolves.toBe(false)
    expect(current()?.text).toBe('Вернуть все цены?')
    answer(true)
    await expect(second).resolves.toBe(true)
  })

  it('ответ без вопроса ничего не ломает', () => {
    expect(() => answer(true)).not.toThrow()
    expect(current()).toBeNull()
  })

  it('экран узнаёт об открытии и закрытии, после отписки нет', () => {
    const seen = vi.fn()
    const off = subscribe(seen)
    void askConfirm(question)
    answer(false)
    expect(seen).toHaveBeenCalledTimes(2)
    off()
    void askConfirm(question)
    expect(seen).toHaveBeenCalledTimes(2)
  })
})
