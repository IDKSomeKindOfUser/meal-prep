import { describe, expect, it } from 'vitest'
import { authMessage } from './authMessage'

const NO_NET = 'Облако не отвечает. Проверьте сеть и попробуйте ещё раз.'

describe('authMessage: что сказать человеку при регистрации, коде и сбросе пароля', () => {
  it('нет ошибки — нечего говорить', () => {
    expect(authMessage('signUp', null)).toBeNull()
    expect(authMessage('verify', null)).toBeNull()
    expect(authMessage('reset', null)).toBeNull()
  })
  it('слабый пароль при регистрации называет минимум 8 символов', () => {
    expect(authMessage('signUp', { code: 'weak_password', status: 422 })).toMatch(/8/)
  })
  it('некорректная почта', () => {
    expect(authMessage('signUp', { code: 'email_address_invalid', status: 400 })).toMatch(/почт/i)
  })
  it('регистрация закрыта владельцем', () => {
    expect(authMessage('signUp', { code: 'signup_disabled', status: 422 })).toMatch(/закрыт/i)
  })
  it('лимит писем и лимит попыток: подождать', () => {
    for (const step of ['signUp', 'verify', 'reset'] as const) {
      expect(authMessage(step, { code: 'over_email_send_rate_limit', status: 429 })).toMatch(/подожд/i)
      expect(authMessage(step, { status: 429 })).toMatch(/подожд/i)
    }
  })
  it('неверный или просроченный код: попросить новый', () => {
    expect(authMessage('verify', { code: 'otp_expired', status: 403 })).toMatch(/код/i)
    expect(authMessage('verify', { code: 'otp_expired', status: 403 })).toMatch(/нов/i)
  })
  it('сбой сервера или сети — «облако не отвечает»', () => {
    for (const step of ['signUp', 'verify', 'reset'] as const) {
      expect(authMessage(step, { status: 500 })).toBe(NO_NET)
      expect(authMessage(step, { status: 0 })).toBe(NO_NET)
      expect(authMessage(step, {})).toBe(NO_NET)
    }
  })
  it('неизвестная ошибка клиента не раскрывает деталей сервера', () => {
    const text = authMessage('signUp', { code: 'something_new', status: 400, message: 'secret internal detail' })!
    expect(text).not.toContain('secret')
    expect(text.length).toBeGreaterThan(10)
  })
})
