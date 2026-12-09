/** The pasted text survives a reload of the page: a model that breaks takes the page down with it. */
const KEY = 'recipe-text'

export function loadText(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
export function saveText(text: string) {
  try {
    sessionStorage.setItem(KEY, text)
  } catch {
    // The text then lives only while the screen is open.
  }
}
export function clearText() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is no text either.
  }
}
