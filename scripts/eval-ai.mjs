// Scores fixture answers and free Kilo models on Prepka's recipe and wish fixtures.
// Usage: node scripts/eval-ai.mjs --model <id|fixture> [--limit N] [--set recipes|wishes]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const KILO_URL = 'https://ai-gateway.kilo.ai/api/v1/chat/completions'
const OUT_DIR = join(process.cwd(), '.data', 'eval-ai')
const GAP_MS = 2000
const TIMEOUT_MS = 60_000
const SETS = ['recipes', 'wishes']

function usage(message) {
  if (message) console.error(message)
  console.error('Usage: node scripts/eval-ai.mjs --model <id|fixture> [--limit N] [--set recipes|wishes]')
  process.exit(1)
}

function parseArgs(argv) {
  const option = (name) => {
    const index = argv.indexOf(`--${name}`)
    return index === -1 ? undefined : argv[index + 1]
  }
  const model = option('model')
  if (model === undefined || model === '') usage('Missing --model')
  const limitRaw = option('limit')
  let limit = Number.POSITIVE_INFINITY
  if (limitRaw !== undefined) {
    limit = Number(limitRaw)
    if (!Number.isInteger(limit) || limit <= 0) usage('--limit must be a positive integer')
  }
  const set = option('set')
  if (set !== undefined && !SETS.includes(set)) usage('--set must be recipes or wishes')
  return { model, limit, sets: set === undefined ? SETS : [set] }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function ask(model, task, text) {
  const started = Date.now()
  try {
    const response = await fetch(KILO_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        reasoning: { enabled: false },
        max_tokens: task.maxTokens,
        messages: [{ role: 'system', content: task.system }, { role: 'user', content: text }],
        response_format: { type: 'json_schema', json_schema: { name: task.id, strict: true, schema: task.schema } },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const raw = await response.text()
    if (!response.ok) {
      const retryAfter = response.headers.get('retry-after')
      return {
        reply: '',
        ms: Date.now() - started,
        status: response.status,
        error: `HTTP ${response.status}${retryAfter ? ` Retry-After=${retryAfter}` : ''} ${raw.slice(0, 300)}`,
      }
    }
    let body
    try {
      body = JSON.parse(raw)
    } catch (error) {
      return { reply: '', ms: Date.now() - started, status: response.status, error: `Invalid response JSON: ${error?.message ?? error}` }
    }
    const choice = body?.choices?.[0]
    const content = choice?.message?.content
    const reply = typeof content === 'string' ? content : ''
    if (choice?.finish_reason === 'length') {
      return { reply, ms: Date.now() - started, status: response.status, error: 'length' }
    }
    if (!reply.trim()) {
      return { reply, ms: Date.now() - started, status: response.status, error: 'empty' }
    }
    return { reply, ms: Date.now() - started, status: response.status, error: null }
  } catch (error) {
    const message = error?.name === 'TimeoutError'
      ? `timeout after ${TIMEOUT_MS} ms`
      : String(error?.message ?? error)
    return { reply: '', ms: Date.now() - started, status: 0, error: message }
  }
}

function stageOf(cached) {
  if (cached.error === 'empty' || cached.error === 'length') return 'empty'
  if (cached.error) return 'error'
  return 'parse'
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function matchesValue(actual, expected) {
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length
      && expected.every((value, index) => matchesValue(actual[index], value))
  }
  if (isObject(expected)) {
    return isObject(actual)
      && Object.entries(expected).every(([key, value]) => Object.hasOwn(actual, key) && matchesValue(actual[key], value))
  }
  return actual === expected
}

function diffFields(actual, expected, prefix = '') {
  if (isObject(expected)) {
    if (!isObject(actual)) return [prefix || 'result']
    const fields = []
    for (const [key, value] of Object.entries(expected)) {
      const path = prefix ? `${prefix}.${key}` : key
      if (!Object.hasOwn(actual, key)) {
        fields.push(path)
      } else if (isObject(value) && isObject(actual[key])) {
        fields.push(...diffFields(actual[key], value, path))
      } else if (!matchesValue(actual[key], value)) {
        fields.push(path)
      }
    }
    return fields
  }
  return matchesValue(actual, expected) ? [] : [prefix || 'result']
}

function wishShapeOk(value, DAYS, MEALS) {
  const strings = (x) => Array.isArray(x) && x.every((item) => typeof item === 'string')
  if (!isObject(value)) return false
  return strings(value.like) && strings(value.without)
    && Number.isFinite(value.budget) && Number.isFinite(value.minutes)
    && typeof value.day === 'string' && DAYS.includes(value.day)
    && typeof value.meal === 'string' && Object.hasOwn(MEALS, value.meal)
}

function evaluateRecipe(item, value, products, ingredients, ms) {
  let draft
  try {
    draft = draftFromText(value, item.text, products)
  } catch (error) {
    return { outcome: 'bad-json', ms, fields: [], detail: String(error?.message ?? error) }
  }
  const expectedRows = item.rows
  let matched = 0
  const missing = []
  for (const [id, amount] of expectedRows) {
    const hit = draft.rows.some((row) => row.id === id
      && (amount === null ? row.amount === '' : Math.abs(Number(row.amount) - amount) <= amount * 0.06))
    if (hit) matched += 1
    else missing.push([id, amount])
  }
  const catalogOk = draft.rows.every((row) => row.id === '' || ingredients.has(row.id))
  const fields = []
  if (matched !== expectedRows.length) fields.push('rows')
  if (!catalogOk) fields.push('catalog')
  const ok = fields.length === 0
  const missingText = missing.map(([id, amount]) => amount === null ? `${id} any` : `${id} ${amount}g`).join(', ')
  const detail = ok ? '' : `${matched}/${expectedRows.length} rows matched${missingText ? `; missing: ${missingText}` : ''}${catalogOk ? '' : '; product outside catalog'}`
  return {
    outcome: ok ? 'ok' : 'wrong',
    ms,
    fields,
    detail: detail || `rows ${matched}/${expectedRows.length}`,
    rowsMatched: matched,
    rowsTotal: expectedRows.length,
    missing,
    gotRows: draft.rows.map((row) => [row.id, row.amount]),
  }
}

function evaluateWish(item, value, products, DAYS, MEALS, ms) {
  if (!wishShapeOk(value, DAYS, MEALS)) {
    return { outcome: 'bad-json', ms, fields: [], detail: 'The answer has a wrong shape' }
  }
  let actual = null
  try {
    actual = readWish(value, item.text, products)
  } catch {
    // A valid answer the phrase rejects means "ask again", as in wishes.test.ts.
    actual = null
  }
  let ok
  let fields
  if (item.expect === null) {
    ok = actual === null
    fields = ok ? [] : ['result']
  } else if (actual === null) {
    ok = false
    fields = ['result']
  } else {
    fields = diffFields(actual, item.expect)
    ok = fields.length === 0
  }
  return {
    outcome: ok ? 'ok' : 'wrong',
    ms,
    fields,
    detail: ok ? '' : `expected ${JSON.stringify(item.expect)}; got ${JSON.stringify(actual)}`,
  }
}

const percent = (part, total) => total === 0 ? 0 : Math.round((part / total) * 1000) / 10

function summarize(results, setName) {
  const count = (outcome) => results.filter((result) => result.outcome === outcome).length
  const times = results.map((result) => result.ms ?? 0).sort((a, b) => a - b)
  const items = results.length
  const summary = {
    items,
    ok: count('ok'),
    wrong: count('wrong'),
    'bad-json': count('bad-json'),
    empty: count('empty'),
    error: count('error'),
    accuracy: percent(count('ok'), items),
    medianMs: times.length ? times[Math.floor(times.length / 2)] : 0,
    maxMs: times.length ? times[times.length - 1] : 0,
  }
  if (setName === 'recipes') {
    const rowsMatched = results.reduce((sum, result) => sum + (result.rowsMatched ?? 0), 0)
    const rowsTotal = results.reduce((sum, result) => sum + (result.rowsTotal ?? 0), 0)
    summary.rowAccuracy = percent(rowsMatched, rowsTotal)
    summary.rowsMatched = rowsMatched
    summary.rowsTotal = rowsTotal
  }
  return summary
}

function summaryLine(model, setName, summary) {
  const rows = setName === 'recipes'
    ? `, row accuracy ${summary.rowAccuracy.toFixed(1)}% (${summary.rowsMatched}/${summary.rowsTotal})`
    : ''
  return `${model} [${setName}] items ${summary.items}, ok ${summary.ok}, wrong ${summary.wrong}, bad-json ${summary['bad-json']}, empty ${summary.empty}, error ${summary.error}, accuracy ${summary.accuracy.toFixed(1)}%${rows}, median ${summary.medianMs} ms, max ${summary.maxMs} ms`
}

function wrongSection(setName, results, cases) {
  const wrong = results.filter((result) => result.outcome === 'wrong')
  const lines = [`${setName}: ${wrong.length} wrong`]
  for (const result of wrong) {
    const item = cases[result.index]
    const text = item.text.replace(/\s+/g, ' ').trim()
    lines.push(`#${result.index + 1} ${text}`)
    lines.push(`  fields: ${result.fields.length ? result.fields.join(', ') : '(none)'}`)
    if (result.gotRows) lines.push(`  ${result.detail}; got rows: ${JSON.stringify(result.gotRows)}`)
    else if (result.detail) lines.push(`  ${result.detail}`)
  }
  return lines.join('\n')
}

const fixtures = {
  recipes: JSON.parse(readFileSync(join(process.cwd(), 'src', 'ai', 'fixtures', 'recipes.json'), 'utf8')),
  wishes: JSON.parse(readFileSync(join(process.cwd(), 'src', 'ai', 'fixtures', 'wishes.json'), 'utf8')),
}

const { model, limit, sets } = parseArgs(process.argv.slice(2))
const isFixture = model === 'fixture'
const modelDir = join(OUT_DIR, model.replace(/[/:]/g, '_'))
mkdirSync(modelDir, { recursive: true })

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let requestsMade = 0
let lastRequestAt = 0
let draftFromText
let recipeTask
let readWish
let WISH_TASK
let DAYS
let MEALS
let readJson
let ingredients
let products
const summaries = {}
const wrongSections = []

try {
  ;({ draftFromText, recipeTask } = await vite.ssrLoadModule('/src/app/fromText.ts'))
  ;({ readWish, WISH_TASK, DAYS, MEALS } = await vite.ssrLoadModule('/src/app/wishes.ts'))
  ;({ ingredients } = await vite.ssrLoadModule('/src/data/index.ts'))
  ;({ readJson } = await vite.ssrLoadModule('/src/ai/ai.ts'))
  products = [...ingredients.values()]

  for (const setName of sets) {
    const cases = fixtures[setName]
    const total = Math.min(cases.length, limit)
    const results = []
    let rateLimited = false

    for (let pos = 0; pos < total; pos += 1) {
      const index = pos
      const item = cases[index]
      let result
      if (isFixture) {
        result = setName === 'recipes'
          ? evaluateRecipe(item, item.answer, products, ingredients, 0)
          : evaluateWish(item, item.answer, products, DAYS, MEALS, 0)
      } else {
        const file = join(modelDir, `${setName}-${index}.json`)
        let cached
        if (existsSync(file)) {
          cached = JSON.parse(readFileSync(file, 'utf8'))
        } else {
          const wait = lastRequestAt === 0 ? 0 : Math.max(0, GAP_MS - (Date.now() - lastRequestAt))
          if (wait > 0) await sleep(wait)
          const task = setName === 'recipes' ? recipeTask(item.text) : WISH_TASK
          cached = await ask(model, task, item.text)
          requestsMade += 1
          lastRequestAt = Date.now()
          if (cached.status === 429) {
            rateLimited = true
            const left = total - pos
            console.log(`HTTP 429: stopped ${setName}, ${left} item(s) left: ${cached.error}`)
            break
          }
          writeFileSync(file, JSON.stringify(cached, null, 2))
        }
        const itemMs = cached.ms ?? 0
        const stage = stageOf(cached)
        if (stage === 'empty') {
          result = { outcome: 'empty', ms: itemMs, fields: [], detail: cached.error === 'length' ? 'finish_reason length' : 'empty content' }
        } else if (stage === 'error') {
          result = { outcome: 'error', ms: itemMs, fields: [], detail: cached.error ?? `HTTP ${cached.status}` }
        } else {
          let value
          try {
            value = readJson(cached.reply)
          } catch (error) {
            result = { outcome: 'bad-json', ms: itemMs, fields: [], detail: String(error?.message ?? error) }
          }
          if (result === undefined) {
            result = setName === 'recipes'
              ? evaluateRecipe(item, value, products, ingredients, itemMs)
              : evaluateWish(item, value, products, DAYS, MEALS, itemMs)
          }
        }
      }
      results.push({ index, ...result })
      const label = result.outcome === 'ok'
        ? 'ok'
        : `${result.outcome}${result.fields?.length ? ` (${result.fields.join(', ')})` : ''}`
      console.log(`${setName} #${index + 1}/${cases.length} ${result.ms} ms ${label}`)
    }

    const summary = summarize(results, setName)
    summaries[setName] = summary
    console.log(summaryLine(model, setName, summary))
    wrongSections.push(wrongSection(setName, results, cases))
    if (rateLimited) break
  }

  writeFileSync(join(modelDir, 'summary.json'), JSON.stringify({ model, requestsMade, sets: summaries }, null, 2))
  writeFileSync(join(modelDir, 'wrong.txt'), `${wrongSections.join('\n\n')}\n`)
  console.log(`Requests made: ${requestsMade}`)
} finally {
  await vite.close()
}
