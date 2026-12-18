/** How the «Сегодня» screen lays out the dishes; chosen in the settings and kept on this device. */
export type TodayView = 'plates' | 'spotlight'

const KEY = 'todayView'

export function currentTodayView(): TodayView {
  try {
    return localStorage.getItem(KEY) === 'spotlight' ? 'spotlight' : 'plates'
  } catch {
    return 'plates'
  }
}

export function saveTodayView(view: TodayView) {
  try {
    localStorage.setItem(KEY, view)
  } catch { /* The view still applies until the page is closed. */ }
}
