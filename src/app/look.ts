/** Parts of the look, each set on <html> as `data-<part>` and chosen on its own. The first value of a part is the earlier look. */
export const LOOKS = {
  look: ['market', 'new'],
  buttons: ['old', 'k1', 'k2', 'k3', 'k4', 'k5'],
  chips: ['old', 'ch1', 'ch2', 'ch3', 'ch4'],
  scheme: ['market', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'],
} as const
export type LookPart = keyof typeof LOOKS
export type Look = { [P in LookPart]: (typeof LOOKS)[P][number] }

export const LOOK_PARTS = Object.keys(LOOKS) as LookPart[]
/** What a design brings along when it is chosen. `new` is also what a first visit gets; `public/look.js` repeats it. */
export const LOOK_SETS: Record<Look['look'], Look> = {
  market: { look: 'market', buttons: 'old', chips: 'old', scheme: 'market' },
  new: { look: 'new', buttons: 'k1', chips: 'ch2', scheme: 'c3' },
}

/** Page colors of the schemes, light and dark, for the browser bar. `public/look.js` repeats them. */
export const SCHEME_GROUND: Record<Look['scheme'], readonly [light: string, dark: string]> = {
  market: ['#f7f2ec', '#15110f'],
  c1: ['#f2f3f5', '#19191b'], c2: ['#eaf2fc', '#0d192a'], c3: ['#edf3eb', '#0d1d19'], c4: ['#faf0e7', '#1b1512'], c5: ['#f0efff', '#141128'],
  c6: ['#ffe7ed', '#280d1e'], c7: ['#e9f4d0', '#101f15'], c8: ['#ffdc70', '#27190f'], c9: ['#d3f5f4', '#06232d'], c10: ['#f7e3da', '#240d19'],
}

/** Reads the page. A missing or unknown part counts as the earlier look: that is what the styles show then. */
export function currentLook(): Look {
  const set = document.documentElement.dataset
  return Object.fromEntries(LOOK_PARTS.map((part) => [part, (LOOKS[part] as readonly string[]).includes(set[part] ?? '') ? set[part] : LOOKS[part][0]])) as Look
}

export function applyLook(look: Look) {
  for (const part of LOOK_PARTS) {
    document.documentElement.dataset[part] = look[part]
    try {
      localStorage.setItem(part, look[part])
    } catch { /* The look still applies until the page is closed. */ }
  }
}

/** What to wear in the design `next`: the parts last worn there, or its own set the first time. Remembers the current parts for the way back. */
export function switchLook(next: Look['look']): Look {
  const now = currentLook()
  if (now.look === next) return now
  try {
    localStorage.setItem(`look:${now.look}`, JSON.stringify(now))
    const saved = JSON.parse(localStorage.getItem(`look:${next}`) ?? 'null') as Partial<Look> | null
    if (saved) return Object.fromEntries(LOOK_PARTS.map((part) => [part, part !== 'look' && (LOOKS[part] as readonly unknown[]).includes(saved[part]) ? saved[part] : LOOK_SETS[next][part]])) as Look
  } catch { /* Without the storage the design comes with its own set. */ }
  return LOOK_SETS[next]
}
