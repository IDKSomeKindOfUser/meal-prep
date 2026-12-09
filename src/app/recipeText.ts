/** The pasted text survives a reload of the page: a model that breaks takes the page down with it. */
const RECIPE_TEXT = 'recipe-text'
export const WISH_TEXT = 'wish-text'

export function loadText(key = RECIPE_TEXT): string {
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
export function saveText(text: string, key = RECIPE_TEXT) {
  try {
    sessionStorage.setItem(key, text)
  } catch {
    // The text then lives only while the screen is open.
  }
}
export function clearText(key = RECIPE_TEXT) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Storage is blocked, so there is no text either.
  }
}
