import type { Ingredient, Recipe } from '../data/types'
import { barriers } from './banned'
import { violations } from '../planner/constraints'
import { storable } from '../planner/schedule'
import type { Report } from '../planner/report'
import { isWish, kindsOf, meatsOf } from '../planner/prefer'
import { ALL_SLOTS, type Catalog, type Slot } from '../planner/types'
import { addDays, dayMonth, dayOfPlan, daysBetween, weekday } from './dates'
import { find, plain } from './fromText'
import { asSaid, inRussian, lang, t } from './i18n'
import { KIND, MEAT, num, money, SLOT } from './labels'
import { readPhrase, type Reading } from './phrase'
import { dishIn, type NamedDish } from './similar'
import type { SavedPlan } from './storage'
import { wishParts } from './wishParts'
import { banFor, dayName, likeFor, MEALS, NEAR, NO_DISH, readWish, SWAP, swapOptions, wishSettings, type Answer, type Swap, type Wish } from './wishes'

export type PhraseKind = 'swap' | 'wish' | 'absent' | 'question' | 'advice' | 'ban' | 'offtopic' | 'unclear'

/** A phrase sorted by rules: what is said in it, not yet what to answer. */
export interface Heard {
  kind: PhraseKind
  /** The phrase with the usual misspellings put right. */
  phrase: string
  reading: Reading
  wish: Wish | null
  dish: NamedDish | null
  /** The rules left something out that the model may understand. */
  askModel: boolean
  /** A cheap menu is asked for; without a sum nothing can be done about it. */
  cheap?: boolean
  /** Why it is unclear, when that is known. */
  problem?: string
}

/** What to show: a few sentences and, if there is something to choose, the dishes or the wish. */
export interface Reply { text: string; wish: Wish | null; swap: Swap | null }

export interface Context { plan: SavedPlan; report: Report; catalog: Catalog; products: Ingredient[]; today: string; cookDay?: string }

const NOTHING_ASKED: Wish = {
  like: { meats: [], kinds: [] }, allergens: [], excluded: [], tools: [], mild: false, noLactose: false, budget: null, minutes: null, swap: null, unknown: [],
}

const TYPOS: [RegExp, string][] = [
  [/ё/g, 'е'], [/(?<![а-я])не дорог/g, 'недорог'], [/(?<![а-я])алл?ерг/g, 'аллерг'], [/(?<![а-я])хач(у|ется)/g, 'хоч$1'], [/(?<![а-я])скока/g, 'сколько'], [/(?<![а-я])(чо|че|шо)(?![а-я])/g, 'что'], [/(?<![а-я])седня|(?<![а-я])сегодне/g, 'сегодня'],
]
const GREETING = /^(привет\S*|здравствуй\S*|здорово|хай|добр(ый|ое|ой) (день|вечер|утро)|доброе утро|спасибо( большое)?|благодарю|пока|до свидания)( |$)/
const OFFTOPIC = /погод|анекдот|шутк|пошути|новост|курс (доллар|евро|валют)|как (у тебя )?дела|кто ты|как тебя зовут|что ты (умеешь|можешь)|сколько (тебе лет|времени)( |$)|который час|стих|песн/
const ADVICE = /посовет|порекоменд|предложи|не знаю|чем (бы |мне |нам )*(перекус|позавтрак|пообед|поужин)|(^| )(что|чего|чтоб)( бы| мне| нам| нибудь| такого| еще)* (съесть|поесть|покушать|приготовить|сготовить|быстр\S*|побыстрее|попроще|прост\S*|легк\S*|полегче|вкусн\S*|повкуснее)/
const QUESTION = /^(что(?! ?(бы|нибудь))|сколько|когда|как(ой|ая|ое|ие)|где|почему|зачем|есть ли|во сколько|хватит ли)( |$)/
const WILL_BE = /(^| )(есть|будет|будут)( |$)/
const LEAD = /^((а|ну|и|скажи|подскажи|покажи|расскажи|напомни|пожалуйста) )+/
const RECIPE = /рецепт (?!поменьше|попроще)|как (его |это )?(при|с)?готовить/
const CHEAP = /(?<![а-я])(недорог|дешев|подешев|эконом|бюджетн)/
const PRICE = t('Для цены назовите сумму, например: «уложиться в 4000».')
const CONFIRM = t('Если всё верно, нажмите «Собрать меню».')
const CHOOSE = t('Выберите, чем:')
/** What the user said or the app left out, for the reader. */
const shown = (word: string) => { const own = t(word); return own !== word ? own : asSaid(word) }
/** An English reader gets no word that stayed Russian: the phrase translation has no word for it. */
const readable = (word: string) => lang !== 'en' || !/[А-Яа-яЁё]/.test(word)
const FAST = /быстр|прощ|прост(ое|ого|ой)/

const MEAL_NAMES = Object.keys(MEALS).filter((m) => m !== '')

function kindByWish(wish: Wish): PhraseKind {
  if (wish.swap) return 'swap'
  const limits = wish.allergens.length + wish.excluded.length + wish.tools.length > 0 || wish.mild || wish.noLactose
  return limits && !isWish(wish.like) && wish.budget === null && wish.minutes === null ? 'ban' : 'wish'
}

/** What an English phrase may call by name, with the words to look for. The user's own names have no translation. */
const namesOf = (products: Ingredient[], recipes: readonly Recipe[]) => [...recipes, ...products].map(({ name }): [string, string] => {
  const english = t(name)
  return english === name ? [name, name] : [english.split(/ (?:with|in|on|from|and) |,| ?\+/)[0]!, name.split(/ (?:с|со|из|в|на|и) |,| ?\+/)[0]!]
})

/** Sorts a phrase by rules, at once and without the model. */
export function hear(asked: string, products: Ingredient[], recipes: readonly Recipe[]): Heard {
  const text = inRussian(asked, namesOf(products, recipes))
  let phrase = TYPOS.reduce((s, [from, to]) => s.replace(from, to), text.toLowerCase()).trim()
  const greeting = GREETING.exec(plain(phrase))
  if (greeting) phrase = phrase.replace(new RegExp(`^[^а-яa-z0-9]*${greeting[0].trim().replaceAll(' ', '\\s+')}[^а-яa-z0-9]*`), '')
  const said = plain(phrase)
  const isFood = (w: string) => likeFor(w) !== undefined || banFor(w) !== undefined || find(w, products).id !== ''
  const dish = dishIn(phrase, recipes, isFood)
  let reading = readPhrase(phrase, products)
  const is = (kind: PhraseKind, over: Partial<Heard> = {}): Heard => ({ kind, phrase, reading, wish: null, dish: null, askModel: false, ...over })

  if (said === '') return is(greeting ? 'offtopic' : 'unclear')
  if (OFFTOPIC.test(said)) return is('offtopic')
  const isSwap = SWAP.test(said)
  const bare = said.replace(LEAD, '')
  const about = !isSwap && !dish?.absent
  if (!isSwap && RECIPE.test(`${said} `)) return is('question')
  if (about && ADVICE.test(bare)) return is('advice')
  if (about && (QUESTION.test(bare) || (text.includes('?') && (WILL_BE.test(bare) || bare.split(' ').every((w) => reading.left.every((l) => !l.includes(w))) && reading.answer.without.length === 0 && reading.answer.meal !== '')))) return is('question')

  if (isSwap && reading.left.filter((l) => MEAL_NAMES.includes(l)).length > 1)
    return is('unclear', { problem: t('Понял, что заменить надо не одно блюдо. За раз я меняю одно: с какого начать?') })

  if (dish) {
    reading = readPhrase(dish.rest, products)
    let wish = NOTHING_ASKED
    // «Хочу пиццу» without the pizza is nothing at all.
    try { wish = readWish(reading.answer, dish.rest, products) } catch { /* only the dish was asked for */ }
    const slot = MEALS[reading.answer.meal]
    wish = { ...wish, unknown: [...new Set([...wish.unknown, ...reading.left])], swap: slot ? { day: reading.answer.day, slot } : null }
    return is(dish.absent ? 'absent' : 'swap', { wish, dish })
  }
  const { answer } = reading
  const left = reading.left.map((l) => l.split(' ').filter((w) => !CHEAP.test(w)).join(' ')).filter((l) => l !== '')
  const cheap = CHEAP.test(phrase)
  reading = { ...reading, left }
  try {
    const wish = readWish(answer, phrase, products)
    return is(kindByWish(wish), { wish: { ...wish, unknown: [...new Set([...wish.unknown, ...left])] }, askModel: left.length > 0, cheap })
  } catch (e) {
    const price = cheap && { problem: left.length > 0 ? `${t('Не понял: {what}.', { what: quoted(left.map(shown).filter(readable)) })} ${PRICE}` : PRICE }
    return is('unclear', { askModel: left.length > 0, cheap, ...price, ...(isSwap && { problem: NO_DISH }), ...(e instanceof Error && e.message === NO_DISH && { problem: NO_DISH }) })
  }
}

/** The same phrase with what the model has read in it. */
export function heardByModel(heard: Heard, value: unknown, products: Ingredient[]): Heard {
  try {
    const { like, without } = value as Answer
    const russian = (list: string[]) => list.map((s) => inRussian(s))
    const wish = readWish({ ...value as Answer, like: russian(like), without: russian(without) }, heard.phrase, products)
    // No ban is ever lost: what the rules found stays.
    const ours = heard.wish
    const both = <T>(a: T[], b: T[] | undefined) => [...new Set([...a, ...(b ?? [])])]
    const safe = { ...wish, unknown: wish.unknown.filter((u) => !CHEAP.test(u)), allergens: both(wish.allergens, ours?.allergens), excluded: both(wish.excluded, ours?.excluded), tools: both(wish.tools, ours?.tools),
      mild: wish.mild || !!ours?.mild, noLactose: wish.noLactose || !!ours?.noLactose }
    return { ...heard, wish: safe, kind: kindByWish(safe), problem: undefined }
  } catch {
    return heard
  }
}

const quote = (name: string) => t('«{name}»', { name })
const quoted = (names: string[]) => {
  const all = names.map(quote)
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}${t(' и ')}${all.at(-1)}`
}
const dishName = (name: string) => t(name)
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Answers a phrase. Dishes, numbers and days come from the menu and the catalog only. Throws with a text for the user when the swap cannot be made. */
export function answer(heard: Heard, context: Context): Reply {
  const reply = withBans(heard, context)
  const { wish, swap, text } = reply
  // A budget does not narrow the choice of one dish.
  const missed = wish ? [...wish.unknown, ...(swap && (wish.budget !== null || heard.cheap) ? ['бюджет'] : [])].map(shown).filter(readable) : []
  if (missed.length === 0) return reply
  const note = ` ${t('Не учёл: {list}.', { list: missed.join(', ') })}`
  const tail = [CONFIRM, CHOOSE].find((x) => text.endsWith(` ${x}`))
  return { ...reply, text: tail ? `${text.slice(0, -tail.length - 1)}${note} ${tail}` : text + note }
}

const UNFIT = t('Это блюдо сюда не подходит: мешают ваши ограничения или приём пищи.')
const NO_SUCH = t('Такого, как вы просите, нет.')
/** Tells first what the settings forbid of the things asked for. The limits stay. */
function withBans(heard: Heard, context: Context): Reply {
  const reply = byKind(heard, context)
  if (heard.kind === 'question' || heard.kind === 'offtopic') return reply
  const wish = reply.wish ?? heard.wish ?? NOTHING_ASKED
  const { notes, blocked } = barriers(heard, wish, reply.swap, context)
  if (notes.length === 0) return reply
  const said = notes.join(' ')
  if (heard.kind === 'unclear') return { ...reply, text: said }
  if (reply.swap) return { ...reply, wish: { ...wish, unknown: wish.unknown.filter((w) => !blocked.includes(w)) }, text: `${said} ${reply.text.replace(`${UNFIT} `, '').replace(`${NO_SUCH} `, '')}` }
  const rest: Wish = {
    ...wish, unknown: wish.unknown.filter((w) => !blocked.includes(w)),
    like: { ...wish.like, meats: wish.like.meats.filter((m) => !blocked.includes(m)), kinds: wish.like.kinds.filter((k) => !blocked.includes(k)) },
  }
  const limits = rest.allergens.length + rest.excluded.length + rest.tools.length > 0 || rest.mild || rest.noLactose
  if (!limits && !isWish(rest.like) && rest.budget === null && rest.minutes === null && rest.unknown.length === 0 && !heard.cheap) return { text: said, wish: null, swap: null }
  const other = byKind({ ...heard, wish: rest }, context)
  return { ...other, text: `${said} ${other.text}` }
}

function byKind(heard: Heard, context: Context): Reply {
  const say = (text: string): Reply => ({ text, wish: null, swap: null })
  switch (heard.kind) {
    case 'offtopic': return say(t('Я помогаю с меню. Спросите, например: «что завтра на ужин?» Или попросите: «побольше рыбы, уложиться в 4000».'))
    case 'unclear': return say(heard.problem ?? `${heard.reading.left.length > 0 ? t('Не понял: {what}.', { what: quoted(heard.reading.left.map(shown).filter(readable)) }) : t('Не понял вас.')} ${t('Заменить блюдо, изменить всё меню или рассказать о нём? Напишите, например: «замени ужин в среду на рыбу».')}`)
    case 'question': return say(answerQuestion(heard, context))
    case 'advice': return advise(heard, context)
    case 'absent': return offerSimilar({ ...heard, wish: heard.wish! }, context)
    case 'swap': return heard.dish ? offerNamed({ ...heard, wish: heard.wish! }, context) : offerSwap(heard.wish!, context)
    case 'ban':
    case 'wish': return confirm(heard.wish!, heard.kind, !!heard.cheap, context)
  }
}

const dishesOf = (swap: Swap) => quoted(swap.options.map((o) => dishName(o.recipe.name)))
function find3(wish: Wish, { plan, catalog, today, cookDay }: Context, ids?: string[]): Swap {
  return swapOptions(plan, wish, catalog, today, cookDay, ids)
}
/** The meals a dish is for, the likeliest first; only dishes within the limits count when there are any. */
function slotsFor(ids: string[], wish: Wish, { plan, catalog }: Context): Slot[] {
  const limits = wishSettings(plan.settings, wish)
  const recipes = ids.map((id) => catalog.recipes.find((r) => r.id === id)!)
  const allowed = recipes.filter((r) => violations(r, limits, catalog.ingredient).length === 0)
  return [...new Set((allowed.length > 0 ? allowed : recipes).map(({ type }) => (type === 'main' ? 'dinner' : type)))]
}
/** Looks for a place for the dish: where it was asked for, and if no day or meal was named, where it fits. */
function aimed({ ids }: NamedDish, { wish, reading }: { wish: Wish; reading: Reading }, context: Context): { wish: Wish; swap: Swap } {
  const day = reading.answer.day
  const slots = wish.swap ? [wish.swap.slot] : slotsFor(ids, wish, context)
  const { plan, report, cookDay } = context
  const cookDays = day !== '' || cookDay ? [cookDay] : [undefined, ...report.blocks.map(({ block }) => addDays(plan.start, block.cookDay))]
  const tries = slots.flatMap((slot) => {
    const to = { ...wish, swap: { day, slot } }
    return cookDays.map((cook) => ({ wish: to, swap: find3(to, { ...context, cookDay: cook }, ids) }))
  })
  return tries.find(({ swap }) => swap.matched) ?? tries[0]!
}
/** Why a dish that breaks no limit cannot stand there; '' when it is something else. */
function spoils(dish: NamedDish, { wish, swap }: { wish: Wish; swap: Swap }, { plan, report, catalog }: Context): string {
  const { block } = report.blocks[swap.block]!
  const limits = wishSettings(plan.settings, wish)
  const type = swap.slot === 'breakfast' || swap.slot === 'snack' ? swap.slot : 'main'
  const names = dish.ids.map((id) => catalog.recipes.find((r) => r.id === id)!)
    .filter((r) => r.type === type && violations(r, limits, catalog.ingredient).length === 0 && !storable(r, block)).map((r) => r.name)
  if (names.length === 0) return ''
  return t('{dish} не подойдёт: готовите сразу на {days} дня, столько не хранится.', { dish: quoted(names.slice(0, 2).map(dishName)), days: block.days })
}

function offerSimilar(heard: Heard & { wish: Wish }, context: Context): Reply {
  const dish = heard.dish!
  const { wish, swap } = aimed(dish, heard, context)
  const none = t('{dish} в рецептах нет.', { dish: t(dish.absent!) })
  const why = spoils(dish, { wish, swap }, context)
  const others = t('Подойдут другие: {dishes}.', { dishes: dishesOf(swap) })
  const text = swap.options.length === 0 ? `${none} ${t('Похожего с вашими ограничениями тоже не нашлось.')}`
    : swap.matched ? `${none} ${t('Похожее: {dishes}.', { dishes: dishesOf(swap) })} ${instead(swap, context)}`
    : `${none} ${why ? t('Похожее, {why}', { why: lower(why) }) : t('Похожего для этого приёма пищи тоже не нашлось.')} ${others} ${instead(swap, context)}`
  return { text, wish, swap }
}

function offerNamed(heard: Heard & { wish: Wish }, context: Context): Reply {
  const dish = heard.dish!
  const { wish, swap } = aimed(dish, heard, context)
  if (swap.matched) return { text: `${change(swap, context)} ${CHOOSE}`, wish, swap }
  const now = current(swap, context)
  if (dish.ids.includes(now.id)) return { text: `${t('{dish} уже стоит в меню.', { dish: quote(dishName(now.name)) })}${swap.options.length > 0 ? ` ${t('Если хочется другого: {dishes}.', { dishes: dishesOf(swap) })} ${instead(swap, context)}` : ''}`, wish, swap }
  if (swap.options.length === 0) return { text: NOTHING_FITS, wish, swap }
  return { text: `${spoils(dish, { wish, swap }, context) || UNFIT} ${t('Подойдут другие: {dishes}.', { dishes: dishesOf(swap) })} ${instead(swap, context)}`, wish, swap }
}

const NOTHING_FITS = t('Подходящих блюд нет. Попробуйте смягчить пожелание.')
function offerSwap(wish: Wish, context: Context): Reply {
  const swap = find3(wish, context)
  if (swap.options.length === 0) return { text: NOTHING_FITS, wish, swap }
  return { text: `${swap.matched ? '' : `${NO_SUCH} `}${change(swap, context)} ${swap.matched ? CHOOSE : t('Вот другие подходящие блюда:')}`, wish, swap }
}

const SECOND_SNACK = ALL_SLOTS.indexOf('snack2')
/** «Перекус» in a question means both of them. */
const mealOf = (slot: Slot): Slot => (slot === 'snack2' ? 'snack' : slot)
const current = (swap: Swap, { report }: Context) => report.blocks[swap.block]!.day.dishes[ALL_SLOTS.indexOf(swap.slot)]!.recipe
/** The days a swap changes. */
function period(swap: Swap, { plan, report }: Context): string {
  const { block } = report.blocks[swap.block]!
  const first = addDays(plan.start, block.firstDay)
  if (block.days === 1) return lang === 'en' ? `on ${dayMonth(first)}` : dayMonth(first)
  return t('с {a} по {b}', { a: dayMonth(first), b: dayMonth(addDays(first, block.days - 1)) })
}
const change = (swap: Swap, context: Context) =>
  t('Заменю {slot} {period}, сейчас там {dish}.', { slot: SLOT[swap.slot].toLowerCase(), period: period(swap, context), dish: quote(dishName(current(swap, context).name)) })
const instead = (swap: Swap, context: Context) => t('Выбранное встанет вместо {dish} {period}.', { dish: quote(dishName(current(swap, context).name)), period: period(swap, context) })

function advise({ phrase, reading }: Heard, context: Context): Reply {
  const slot: Slot = MEALS[reading.answer.meal] ?? (/перекус/.test(phrase) ? 'snack' : /завтрак/.test(phrase) ? 'breakfast' : /обед/.test(phrase) ? 'lunch' : 'dinner')
  const fast = FAST.test(phrase)
  let wish = NOTHING_ASKED
  try { wish = readWish({ ...reading.answer, meal: '', day: '' }, phrase, context.products) } catch { /* nothing but a question for advice */ }
  wish = { ...wish, minutes: wish.minutes ?? (fast ? 30 : null), unknown: [], swap: { day: reading.answer.day, slot } }
  const swap = find3(wish, context)
  const on = SLOT[slot].toLowerCase()
  if (swap.options.length === 0) return { text: t('На {slot} ничего такого не нашлось. Попробуйте смягчить пожелание.', { slot: on }), wish, swap }
  const why = !swap.matched ? t('Такого, как вы просите, нет, но эти блюда близки к вашей норме калорий и белка.')
    : wish.minutes !== null ? t('Готовить не дольше {n} минут.', { n: Math.max(...swap.options.map((o) => o.recipe.minutes)) })
    : isWish(wish.like) ? t('Выбрал по вашему пожеланию, потом по норме калорий и белка.') : t('С ними день ближе всего к вашей норме калорий и белка.')
  return { text: t('На {slot} советую: {dishes}. {why} {instead}', { slot: on, dishes: dishesOf(swap), why, instead: instead(swap, context) }), wish, swap }
}

function confirm(wish: Wish, kind: 'ban' | 'wish', cheap: boolean, { plan, report, catalog, cookDay }: Context): Reply {
  const { like, unknown } = wish
  const more = [...like.meats.map((m) => MEAT[m]), ...like.kinds.map((k) => KIND[k])].map(lower)
  // The products of an allergy are clear from the allergy itself.
  const banned = wish.excluded.filter((id) => !catalog.ingredient(id).allergens.contains.some((a) => wish.allergens.includes(a)))
  const parts = [
    ...(more.length > 0 ? [t('чаще: {list}', { list: more.join(', ') })] : []),
    ...(like.avoid?.length ? [t('реже: {list}', { list: like.avoid.map((k) => lower(KIND[k])).join(', ') })] : []),
    ...wishParts({ ...wish, excluded: [] }, catalog.ingredient).map((p) => lower(p.label)),
    ...(banned.length > 0 ? [t('исключить: {list}', { list: banned.map((id) => t(catalog.ingredient(id).name)).join(', ') })] : []),
  ]
  const price = cheap && wish.budget === null ? ` ${PRICE}` : ''
  if (parts.length === 0 && price !== '') return { text: `${unknown.length > 0 ? t('Не понял: {what}.', { what: quoted(unknown.map(shown).filter(readable)) }) : ''}${price}`.trim(), wish: null, swap: null }
  if (parts.length === 0) return { text: `${t('Не понял: {what}.', { what: quoted(unknown.map(shown).filter(readable)) })} ${t('Скажите иначе, например: «больше рыбы, уложиться в 4000».')}`, wish: null, swap: null }
  const now = upper(parts.join('; '))
  // Only what the phrase adds: the menu already keeps to the limits of the settings.
  const limits = wishSettings(plan.settings, wish)
  const rebuilt = report.blocks.filter(({ block }) => !cookDay || addDays(plan.start, block.cookDay) === cookDay)
  const names = new Set(rebuilt.flatMap(({ day }) => day.dishes).filter(({ recipe }) => violations(recipe, limits, catalog.ingredient).length > 0).map(({ recipe }) => dishName(recipe.name)))
  const hit = [...names]
  const listed = quoted(hit.slice(0, 3))
  const gone = hit.length === 0 ? (kind === 'ban' ? ` ${cookDay ? t('В этой готовке таких блюд нет.') : t('Сейчас в меню таких блюд нет.')}` : '')
    : ` ${t('Из меню {what}.', { what: hit.length > 3 ? t('уйдёт блюд: {n}, среди них {list}', { n: hit.length, list: listed }) : t(hit.length === 1 ? 'уйдёт {list}' : 'уйдут {list}', { list: listed }) })}`
  return { text: `${t('Понял так. {now}.', { now })}${gone}${price} ${CONFIRM}`, wish, swap: null }
}

const NUTRIENTS: [RegExp, 'kcal' | 'protein' | 'fat' | 'carbs', string][] = [
  [/калор|ккал/, 'kcal', t('ккал')], [/белк|белок/, 'protein', t('г белка')], [/жир/, 'fat', t('г жиров')], [/углев/, 'carbs', t('г углеводов')],
]
const NO_ANSWER = t('На такой вопрос я не отвечу. Могу сказать, что в меню на любой день, сколько там калорий и белка, сколько стоят продукты и когда готовить.')

function answerQuestion({ phrase, reading }: Heard, { plan, report, today, products }: Context): string {
  const said = plain(phrase), { day: name, meal, like } = reading.answer
  const { start } = plan
  const length = report.days.length
  const place = dayOfPlan(start, length, today)
  const titleLow = (d: number) => {
    const iso = addDays(start, d), near = NEAR[daysBetween(today, iso)]
    return near && place.state !== 'ended' ? `${t(near)}, ${dayMonth(iso)}` : `${weekday(iso)}, ${dayMonth(iso)}`
  }
  const title = (d: number) => upper(titleLow(d))
  if (RECIPE.test(`${said} `)) return t('Рецепты блюд из меню открываются на экране «Сегодня»: нажмите на блюдо.')
  if (/стоит|стоим|сто(ят|ить)|цен[аы]|чек|денег|рубл|потрач|дорог|бюджет|обойд/.test(said)) {
    if (meal !== '') return t('Отдельно блюда не считаю. Продукты на всё меню стоят около {sum}.', { sum: money(report.shopping.total) })
    const { budget } = plan.settings
    return `${t('Продукты на всё меню стоят около {sum}.', { sum: money(report.shopping.total) })}${budget === null ? '' : report.shortage > 0 ? t(' Это на {sum} больше бюджета.', { sum: money(report.shortage) }) : t(' Бюджет {sum}, укладываемся.', { sum: money(budget) })}`
  }
  if (place.state === 'ended') return t('Это меню уже закончилось. Соберите новое, и я расскажу, что в нём.')
  if (/когда.*(готов|варить)|следующ\S* готовк|(^| )готовк/.test(said)) {
    const from = place.state === 'before' ? 0 : place.day
    const next = report.cookings.find((c) => c.day >= from)
    return next ? t('Готовить: {day}. {dishes}.', { day: titleLow(next.day), dishes: upper(quoted(next.dishes.map((d) => dishName(d.recipe.name)))) }) : t('Готовить в этом меню больше не надо.')
  }
  const days = Array.from({ length }, (_, d) => d)
  const from = place.state === 'before' ? 0 : place.day
  const near = NEAR.indexOf(name)
  const day = near >= 0 ? days.find((d) => addDays(start, d) === addDays(today, near))
    : name === '' ? from
    : days.find((d) => d >= from && dayName(addDays(start, d)) === name) ?? days.find((d) => dayName(addDays(start, d)) === name)
  if (day === undefined) return t('В меню нет такого дня: {name}. Оно идёт с {a} по {b}.', { name: t(name), a: dayMonth(start), b: dayMonth(addDays(start, length - 1)) })
  const slot = MEALS[meal]
  const { dishes, ...total } = report.days[day]!
  const asked = NUTRIENTS.filter(([p]) => p.test(said))
  if (asked.length > 0) {
    const of = slot ? dishes[ALL_SLOTS.indexOf(slot)]! : total
    return `${title(day)}${slot ? `, ${SLOT[slot].toLowerCase()}` : ''}: ${asked.map(([, key, unit]) => `${num(of[key])} ${unit}`).join(', ')}.`
  }
  const food = like.find((f) => likeFor(f) || find(f, products).id !== '')
  if (food) {
    const want = likeFor(food), { id } = find(food, products)
    const fits = (r: Recipe) => want ? ('meat' in want ? meatsOf(r).includes(want.meat) : kindsOf(r).includes(want.kind)) : r.ingredients.some((i) => i.id === id)
    const week = /недел/.test(said) ? Math.floor(from / 7) : null
    const inside = days.filter((d) => (name !== '' ? d === day : d >= from && (week === null || Math.floor(d / 7) === week)))
    const found = [...new Map(inside.flatMap((d) => report.days[d]!.dishes.map(({ recipe }, i) => ({ d, s: mealOf(ALL_SLOTS[i]!), recipe })))
      .filter(({ s, recipe }) => (!slot || s === slot) && fits(recipe)).map((x) => [x.recipe.id, x] as const)).keys()]
    const first = found.map((rid) => {
      const d = inside.find((x) => report.days[x]!.dishes.some((y) => y.recipe.id === rid))!
      const at = report.days[d]!.dishes.findIndex((y) => y.recipe.id === rid)
      return `${titleLow(d)}, ${SLOT[ALL_SLOTS[at]!].toLowerCase()}: ${quote(dishName(report.days[d]!.dishes[at]!.recipe.name))}`
    })
    if (first.length === 0) return t('Нет, такого в меню не нашёл. Чтобы добавить, напишите «побольше» и что хочется.')
    return first.length > 3 ? t('Да. {list}. Всего таких блюд: {n}.', { list: upper(first.slice(0, 3).join('; ')), n: first.length }) : t('Да. {list}.', { list: upper(first.join('; ')) })
  }
  if (slot) {
    const { recipe, kcal, protein } = dishes[ALL_SLOTS.indexOf(slot)]!
    return `${t('{title}, {slot}: {dish}. Порция: {kcal} ккал и {protein} г белка, готовится около {min} минут.', { title: title(day), slot: SLOT[slot].toLowerCase(), dish: quote(dishName(recipe.name)), kcal: num(kcal), protein: num(protein), min: recipe.minutes })}${slot === 'snack' && dishes[SECOND_SNACK] ? ` ${SLOT.snack2}: ${quote(dishName(dishes[SECOND_SNACK].recipe.name))}.` : ''}`
  }
  if (name === '' && !/меню|ем(?![а-я])|едим|есть|готов|сегодня/.test(said)) return NO_ANSWER
  return `${title(day)}. ${dishes.map(({ recipe }, i) => `${SLOT[ALL_SLOTS[i]!]}: ${quote(dishName(recipe.name))}`).join('. ')}.`
}
