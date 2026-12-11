/**
 * Guards RULES.md: new rules are added freely, old ones are not rewritten.
 * node scripts/rules.mjs [--staged] [base commit, HEAD by default]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RULES = 'RULES.md'
const TESTS = 'src/rules.test.ts'
const root = fileURLToPath(new URL('..', import.meta.url))

const args = process.argv.slice(2)
const staged = args.includes('--staged')
const given = args.find((a) => !a.startsWith('--'))

function git(...command) {
  try {
    return execFileSync('git', command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 })
  } catch {
    return null
  }
}

/** Lines with no trailing spaces, so that CRLF makes no difference. */
const linesOf = (text) => text.split('\n').map((line) => line.trimEnd())

function current(file) {
  if (staged) return git('show', `:${file}`)
  try {
    return readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  } catch {
    return null
  }
}

function findBase() {
  const exists = (ref) => git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`) !== null
  if (!given) return exists('HEAD') ? 'HEAD' : null
  return [given, 'HEAD^'].find(exists) ?? null
}

/** Splits into the part before the first mark and the parts by their number. */
function split(text, mark) {
  const head = []
  const parts = []
  for (const line of linesOf(text)) {
    const id = mark.exec(line)?.[1]
    if (id) parts.push({ id, lines: [line] })
    else (parts.at(-1)?.lines ?? head).push(line)
  }
  return { head, parts }
}

const parseRules = (text) => split(text, /^### (R\d+)\. \S/).parts.map(({ id, lines }) => ({ id, lines: lines.filter(Boolean) }))
const parseTests = (text) => {
  const { head, parts } = split(text, /^\/\/ (R\d+)$/)
  return {
    head: head.filter((line) => line && !line.startsWith('import ')),
    blocks: parts.map(({ id, lines }) => ({ id, code: lines.join('\n').trim() })),
  }
}

const note = (word) => new RegExp(`^${word} \\d{4}-\\d{2}-\\d{2}: \\S`)
const CANCELLED = note('Отменено')
const CHANGED = note('Изменено')
const count = (rule, pattern) => rule.lines.filter((line) => pattern.test(line)).length

/** Whether all the lines are still there, in the same order. Returns the first one that is not. */
function firstLost(lines, now) {
  let at = 0
  for (const line of lines) {
    const found = now.indexOf(line, at)
    if (found < 0) return line
    at = found + 1
  }
  return null
}

const errors = []
const now = { rules: current(RULES), tests: current(TESTS) }
const base = findBase()
const was = { rules: base && git('show', `${base}:${RULES}`), tests: base && git('show', `${base}:${TESTS}`) }

if (now.rules === null && now.tests === null && was.rules === null && was.tests === null) {
  // A commit made before the rules themselves.
  console.log('Правил пока нет.')
  process.exit(0)
}
for (const [file, text] of [[RULES, now.rules], [TESTS, now.tests]]) if (text === null) errors.push(`Нет файла ${file}.`)

if (errors.length === 0) {
  const rules = parseRules(now.rules)
  const { head, blocks } = parseTests(now.tests)
  const ruleOf = new Map(rules.map((rule) => [rule.id, rule]))
  const blockOf = new Map(blocks.map((block) => [block.id, block]))

  if (rules.length === 0) errors.push(`В ${RULES} нет ни одного правила.`)
  rules.forEach(({ id }, i) => {
    const expected = `R${String(i + 1).padStart(2, '0')}`
    if (id !== expected) errors.push(`${id}: по порядку здесь должен быть номер ${expected}. Номера идут подряд и не повторяются.`)
  })
  if (blockOf.size !== blocks.length) errors.push(`В ${TESTS} один и тот же номер встречается дважды.`)
  for (const rule of rules) {
    const block = blockOf.get(rule.id)
    if (count(rule, CANCELLED) > 0) continue
    if (!block) errors.push(`${rule.id}: у правила нет теста.`)
    else if (!block.code.includes(`describe('${rule.id} `) || !/\bit(\.each)?\(/.test(block.code)) errors.push(`${rule.id}: в тесте нет describe('${rule.id} …') или проверки it(…).`)
  }
  for (const { id } of blocks) if (!ruleOf.has(id)) errors.push(`${id}: тест есть, а правила в ${RULES} нет.`)
  for (const [, word] of now.tests.matchAll(/\.(skip|skipIf|runIf|only|todo|fails)\b/g)) errors.push(`В ${TESTS} нельзя .${word}: тест правила должен выполняться всегда.`)

  if (was.rules !== null) for (const old of parseRules(was.rules)) {
    const rule = ruleOf.get(old.id)
    if (!rule) {
      errors.push(`${old.id}: правило удалено. Верните его и допишите «Отменено ДАТА: причина».`)
      continue
    }
    const kept = old.lines.every((line, i) => rule.lines[i] === line)
    const added = rule.lines.slice(old.lines.length)
    if (!kept) errors.push(`${old.id}: старый текст изменён. Верните его, а новое запишите отдельным правилом.`)
    else if (!added.every((line) => CANCELLED.test(line) || CHANGED.test(line))) errors.push(`${old.id}: под старым правилом можно дописать только «Отменено ДАТА: причина» или «Изменено ДАТА: причина».`)
  }

  if (was.tests !== null) {
    const old = parseTests(was.tests)
    const oldRules = new Map(parseRules(was.rules ?? '').map((rule) => [rule.id, rule]))
    for (const { id, code } of old.blocks) {
      const rule = ruleOf.get(id)
      const block = blockOf.get(id)
      if (!rule || count(rule, CANCELLED) > 0) continue
      // A missing test is reported above.
      if (!block || block.code === code) continue
      const before = oldRules.get(id)
      if (count(rule, CHANGED) <= (before ? count(before, CHANGED) : 0)) errors.push(`${id}: тест изменён. Верните его или допишите под правилом «Изменено ДАТА: причина».`)
    }
    const lost = firstLost(old.head, head)
    if (lost !== null) errors.push(`В начале ${TESTS} пропала или изменена общая строка: ${lost.trim()}`)
  }
}

if (errors.length > 0) {
  console.error(`Правила нарушены:\n${errors.map((e) => `- ${e}`).join('\n')}\n\nКак менять правила, написано в ${RULES}.`)
  process.exit(1)
}
console.log('Правила на месте.')
