import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AccountForm } from './AccountForm'
import type { Cloud } from './cloud'

function fakeCloud(over: Partial<Cloud> = {}): Cloud {
  return {
    email: null,
    status: 'idle',
    signIn: vi.fn(async () => null),
    signUp: vi.fn(async () => null),
    verifyCode: vi.fn(async () => null),
    resendCode: vi.fn(async () => null),
    sendReset: vi.fn(async () => null),
    resetPassword: vi.fn(async () => null),
    signOut: vi.fn(async () => null),
    syncNow: vi.fn(),
    ...over,
  }
}

describe('AccountForm: вход, регистрация и сброс пароля', () => {
  it('без входа показывает вход и кнопки регистрации и сброса пароля', () => {
    const html = renderToStaticMarkup(<AccountForm cloud={fakeCloud()} unsent={false} />)
    expect(html).toContain('Создать аккаунт')
    expect(html).toContain('Забыли пароль?')
    expect(html).toContain('Войти')
  })
  it('вошедшему показывает кнопку выхода', () => {
    const html = renderToStaticMarkup(<AccountForm cloud={fakeCloud({ email: 'a@b.c' })} unsent={false} />)
    expect(html).toContain('Выйти')
  })
})
