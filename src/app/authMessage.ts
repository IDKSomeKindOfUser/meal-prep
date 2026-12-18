import { t } from './i18n'

export type AuthStep = 'signUp' | 'verify' | 'reset'
export interface AuthError { code?: string; status?: number; message?: string }

/** The cloud did not answer or answered with a server error. */
export const NO_CONNECTION = t('Облако не отвечает. Проверьте сеть и попробуйте ещё раз.')

/** Returns what to tell the person, or null when there was no error. */
export function authMessage(step: AuthStep, error: AuthError | null): string | null {
  if (!error) return null
  if (error.code === 'weak_password') return t('Пароль слишком простой. Нужно не меньше 8 символов.')
  if (error.code === 'email_address_invalid') return t('Почта введена неверно. Проверьте адрес.')
  if (error.code === 'signup_disabled') return t('Регистрация закрыта владельцем сайта.')
  if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit' || error.status === 429) {
    return t('Писем и попыток слишком много. Подождите несколько минут и попробуйте ещё раз.')
  }
  if (error.code === 'otp_expired' || error.code === 'otp_invalid' || error.code === 'invalid_otp') {
    return t('Код не подошёл или уже истёк. Запросите новый код и попробуйте ещё раз.')
  }
  // The cloud answered, so the network is fine. Never show the server text itself.
  if (error.status && error.status < 500) {
    if (step === 'signUp') return t('Создать аккаунт не получилось. Если ошибка повторяется, напишите владельцу сайта.')
    if (step === 'verify') return t('Код не подошёл. Проверьте цифры из письма или запросите новый код.')
    return t('Сменить пароль не получилось. Если ошибка повторяется, напишите владельцу сайта.')
  }
  return NO_CONNECTION
}
