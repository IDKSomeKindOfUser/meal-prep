// Runs after theme.js and before the first paint, so a chosen design does not flash. The lists repeat src/app/look.ts and cards.ts.
(() => {
  const root = document.documentElement.dataset
  const saved = (key) => { try { return localStorage.getItem(key) } catch { return null } }
  const pick = (key, known, first) => { const value = saved(key); root[key] = value !== null && known.test(value) ? value : first }
  pick('look', /^(market|new)$/, 'new')
  pick('buttons', /^(old|k[1-5])$/, 'k1')
  pick('chips', /^(old|ch[1-4])$/, 'ch2')
  pick('scheme', /^(market|c([1-9]|10))$/, 'c3')
  pick('cards', /^(side|top|photo|time|pocket|box|juice)$/, 'side')
  const ground = {
    c1: ['#f2f3f5', '#19191b'], c2: ['#eaf2fc', '#0d192a'], c3: ['#edf3eb', '#0d1d19'], c4: ['#faf0e7', '#1b1512'], c5: ['#f0efff', '#141128'],
    c6: ['#ffe7ed', '#280d1e'], c7: ['#e9f4d0', '#101f15'], c8: ['#ffdc70', '#27190f'], c9: ['#d3f5f4', '#06232d'], c10: ['#f7e3da', '#240d19'],
  }[root.scheme]
  if (!ground) return
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.content = ground[(root.theme ? root.theme === 'dark' : meta.media.includes('dark')) ? 1 : 0]
  }
})()
