// Runs before the first paint, so a chosen theme does not flash.
try {
  const theme = localStorage.getItem('theme')
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
    const color = theme === 'dark' ? '#15110f' : '#f7f2ec'
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = color
  }
} catch {}
