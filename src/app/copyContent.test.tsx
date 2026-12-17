import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CopyContent } from './parts'

// Б3: обе подписи лежат в кнопке для анимации, но читается только текущая.
describe('CopyContent: «Скопировать» меняется на «Скопировано» (Б3)', () => {
  it('до копирования читается «Скопировать список», «Скопировано» скрыто от чтения', () => {
    const html = renderToStaticMarkup(<CopyContent copied={false} />)
    expect(html).toMatch(/<span class="copy-old">Скопировать список<\/span>/)
    expect(html).toMatch(/<span class="copy-new" aria-hidden="true">Скопировано<\/span>/)
  })

  it('после копирования наоборот', () => {
    const html = renderToStaticMarkup(<CopyContent copied />)
    expect(html).toMatch(/<span class="copy-old" aria-hidden="true">Скопировать список<\/span>/)
    expect(html).toMatch(/<span class="copy-new">Скопировано<\/span>/)
  })

  it('оба значка в разметке и скрыты от чтения', () => {
    const html = renderToStaticMarkup(<CopyContent copied={false} />)
    expect(html).toContain('copy-icons')
    expect(html).toContain('lucide-copy')
    expect(html).toContain('lucide-check')
    expect(html.match(/<svg[^>]*aria-hidden="true"/g)?.length).toBe(2)
  })
})
