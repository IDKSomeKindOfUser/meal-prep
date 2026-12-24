import { t } from './i18n'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Cloud } from './cloud'
import { Field } from './fields'
import { ArrowLeft, Check, KeyRound, LogIn, LogOut, Plus, Send } from 'lucide-react'

const STATUS: Record<Cloud['status'], string> = {
  idle: '', syncing: t('Сохраняем в облако…'), synced: t('Всё сохранено в облаке.'),
  'too-big': t('Часть данных слишком большая для облака, поэтому осталась только в этом браузере. Остальное сохранено в облаке.'),
  error: t('Облако не отвечает. Правки сохранены в этом браузере и отправятся позже.'),
  'other-account': t('В этом браузере лежат данные другого аккаунта, поэтому они не отправляются. Выйдите и войдите под прежней почтой.'),
}

type Mode = 'in' | 'up' | 'code' | 'forgot' | 'reset'
const COOLDOWN = 30

export function AccountForm({ cloud, unsent }: { cloud: Cloud; unsent: boolean }) {
  const [mode, setMode] = useState<Mode>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const shownMode = useRef(mode)

  async function run(action: () => Promise<string | null>) {
    setBusy(true)
    setError(null)
    const problem = await action()
    setError(problem)
    setBusy(false)
    return problem === null
  }

  function go(next: Mode) {
    setError(null)
    setMode(next)
  }

  useEffect(() => {
    if (shownMode.current === mode) return
    shownMode.current = mode
    formRef.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [mode])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((s) => (s > 0 ? s - 1 : 0)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  if (cloud.email === undefined) return <p>{t('Проверяем вход…')}</p>
  if (cloud.email !== null) {
    const status = unsent && cloud.status === 'synced' ? STATUS.syncing : STATUS[cloud.status]
    return (
      <>
        <p>{t('Вы вошли как {email}.', { email: cloud.email })}</p>
        <p role="status" className={cloud.status === 'other-account' || cloud.status === 'error' || cloud.status === 'too-big' ? 'warn' : 'hint'}>{status}</p>
        {cloud.status === 'error' && <button type="button" className="textbtn" onClick={cloud.syncNow}><Send className="bi" aria-hidden="true" />{t('Отправить сейчас')}</button>}
        <button type="button" className="textbtn" disabled={busy} onClick={() => run(cloud.signOut)}><LogOut className="bi" aria-hidden="true" />{t('Выйти')}</button>
        <p className="hint">{t('После выхода данные останутся в этом браузере.')}</p>
        {error && <p className="warn" role="alert">{error}</p>}
      </>
    )
  }

  const trimmedEmail = email.trim()
  const trimmedCode = code.trim()

  function focus(selector: string) {
    formRef.current?.querySelector<HTMLInputElement>(selector)?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (mode === 'in') {
      if (!trimmedEmail || !password) {
        setError(t('Введите почту и пароль.'))
        focus(trimmedEmail ? '[type=password]' : '[type=email]')
        return
      }
      if (await run(() => cloud.signIn(trimmedEmail, password))) setPassword('')
      return
    }
    if (mode === 'up') {
      if (!trimmedEmail || !password) {
        setError(t('Введите почту и пароль.'))
        focus(trimmedEmail ? '[type=password]' : '[type=email]')
        return
      }
      if (await run(() => cloud.signUp(trimmedEmail, password))) {
        setPassword('')
        setCode('')
        setCooldown(COOLDOWN)
        go('code')
      }
      return
    }
    if (mode === 'code') {
      if (!/^\d{8}$/.test(trimmedCode)) {
        setError(t('Введите 8 цифр из письма.'))
        focus('[inputmode=numeric]')
        return
      }
      await run(() => cloud.verifyCode(trimmedEmail, trimmedCode))
      return
    }
    if (mode === 'forgot') {
      if (!trimmedEmail) {
        setError(t('Введите почту.'))
        focus('[type=email]')
        return
      }
      if (await run(() => cloud.sendReset(trimmedEmail))) {
        setCode('')
        go('reset')
      }
      return
    }
    if (!/^\d{8}$/.test(trimmedCode) || !password) {
      setError(t('Введите код из письма и новый пароль.'))
      focus(!/^\d{8}$/.test(trimmedCode) ? '[inputmode=numeric]' : '[type=password]')
      return
    }
    if (await run(() => cloud.resetPassword(trimmedEmail, trimmedCode, password))) setPassword('')
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit}>
      {mode === 'in' && <>
        <p>{t('Войдите, чтобы меню и рецепты были на всех ваших устройствах. Без входа всё хранится только в этом браузере.')}</p>
        <Field label={t('Почта')} type="email" name="email" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t('Пароль')} type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button type="submit" className="textbtn" disabled={busy}><LogIn className="bi" aria-hidden="true" />{busy ? t('Входим…') : t('Войти')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('up')}><Plus className="bi" aria-hidden="true" />{t('Создать аккаунт')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('forgot')}><KeyRound className="bi" aria-hidden="true" />{t('Забыли пароль?')}</button>
      </>}
      {mode === 'up' && <>
        <Field label={t('Почта')} type="email" name="email" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t('Пароль')} type="password" name="password" autoComplete="new-password" hint={t('Пароль должен быть не короче 8 символов.')} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button type="submit" className="textbtn" disabled={busy}><Plus className="bi" aria-hidden="true" />{t('Создать аккаунт')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('in')}><LogIn className="bi" aria-hidden="true" />{t('Уже есть аккаунт')}</button>
      </>}
      {mode === 'code' && <>
        <p>{t('Мы отправили код на {email}. Введите 8 цифр из письма.', { email: trimmedEmail })}</p>
        <Field label={t('Код из письма')} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button type="submit" className="textbtn" disabled={busy}><Check className="bi" aria-hidden="true" />{t('Подтвердить')}</button>
        <button type="button" className="textbtn" disabled={busy || cooldown > 0} onClick={async () => {
          if (await run(() => cloud.resendCode(trimmedEmail))) setCooldown(COOLDOWN)
        }}><Send className="bi" aria-hidden="true" />{cooldown > 0 ? t('Отправить код ещё раз через {n} с', { n: cooldown }) : t('Отправить код ещё раз')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('in')}><ArrowLeft className="bi" aria-hidden="true" />{t('Назад')}</button>
      </>}
      {mode === 'forgot' && <>
        <p>{t('Укажите почту аккаунта, и мы отправим код для смены пароля.')}</p>
        <Field label={t('Почта')} type="email" name="email" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button type="submit" className="textbtn" disabled={busy}><Send className="bi" aria-hidden="true" />{t('Отправить код')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('in')}><ArrowLeft className="bi" aria-hidden="true" />{t('Назад')}</button>
      </>}
      {mode === 'reset' && <>
        <Field label={t('Код из письма')} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
        <Field label={t('Новый пароль')} type="password" name="password" autoComplete="new-password" hint={t('Пароль должен быть не короче 8 символов.')} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="warn" role="alert">{error}</p>}
        <button type="submit" className="textbtn" disabled={busy}><KeyRound className="bi" aria-hidden="true" />{t('Сменить пароль')}</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => go('forgot')}><ArrowLeft className="bi" aria-hidden="true" />{t('Назад')}</button>
      </>}
    </form>
  )
}
