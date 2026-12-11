import type { Task } from '../ai/ai'
import type { Allergen, Ingredient } from '../data/types'
import { alternatives, type Alternative, type Menu } from '../planner'
import { kindsOf, meatsOf, type Kind, type Meat, type Prefer } from '../planner/prefer'
import { blocks } from '../planner/schedule'
import type { Catalog, Settings, Slot } from '../planner/types'
import { addDays, dayOfPlan } from './dates'
import { t } from './i18n'
import type { Form } from './form'
import { find, object, plain } from './fromText'

/** What a liked or an unwanted dish is, in the words of the user. */
const LIKES: [RegExp, { meat: Meat } | { kind: Kind }][] = [
  [/без мяс|вегетар/, { meat: 'none' }],
  [/кур(иц|ин|оч)/, { meat: 'chicken' }], [/индей|индюш/, { meat: 'turkey' }], [/говя/, { meat: 'beef' }], [/свин/, { meat: 'pork' }],
  [/рыб|лосос|семг|форел|горбуш|кревет|морепрод/, { meat: 'fish' }],
  [/(^| )каш|овсян|манк/, { kind: 'porridge' }], [/(^| )суп|борщ|лагман|харчо/, { kind: 'soup' }], [/(^| )паст|макаро|лапш|спагет/, { kind: 'pasta' }],
  [/(^| )рис/, { kind: 'rice' }], [/греч/, { kind: 'buckwheat' }], [/картоф|картош|пюре/, { kind: 'potato' }], [/бобов|чечев|фасол|(^| )нут/, { kind: 'legumes' }],
  [/лаваш|тортил|шаурм/, { kind: 'wrap' }], [/запекан|выпечк/, { kind: 'bake' }],
  [/яйц|яиц|яичн|омлет/, { kind: 'eggs' }], [/творо|сырник/, { kind: 'cottage' }],
  [/молочн|молочк|^лактоз/, { kind: 'dairy' }], [/овощ/, { kind: 'vegetables' }],
  [/фрукт|ягод(?!иц)|сладост|десерт|(^| )(слад(ко|кое|кого|еньк\S*)|послаще)$/, { kind: 'sweet' }], [/(^| )(по)?остр(?!ов)|пикантн/, { kind: 'spicy' }],
]
export const likeFor = (name: string) => LIKES.find(([pattern]) => pattern.test(plain(name)))?.[1]
/** Items in a list of the model: with nothing to stop it, it may repeat one word till the answer is cut off. */
const MAX_ITEMS = 8
/** As the user names them, whatever the language of the dates on the screen. */
const WEEK = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье']
export const dayName = (iso: string) => WEEK[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7]!
export const NEAR = ['сегодня', 'завтра', 'послезавтра']
export const DAYS = ['', ...NEAR, ...WEEK]
export const MEALS: Record<string, Slot | null> = { '': null, завтрак: 'breakfast', обед: 'lunch', ужин: 'dinner', перекус: 'snack' }

const list = (items: object) => ({ type: 'array', items, maxItems: MAX_ITEMS })
const text = { type: 'string' }

/** The model only sorts the words of the phrase. What they mean, and what is allowed, is decided here. */
export const WISH_TASK: Task = {
  id: 'wish',
  system: `Ты разбираешь пожелание к меню на неделю. Ответ: только JSON {"like", "without", "budget", "minutes", "day", "meal"}.
like: еда, которую хотят или которой надо побольше. Каждая отдельно, в именительном падеже. Не сказано: [].
without: чего быть не должно: продукты, техника, острое, аллергены. Каждое отдельно, в именительном падеже. Надоело, не хочу, сломалась: тоже сюда.
budget: сколько рублей можно потратить, 0 если не сказано.
minutes: сколько минут готовить самое большее. "Попроще", "побыстрее": 30. Не сказано: 0.
day и meal: день и приём пищи, только если их назвали, иначе "".
Пиши только то, что сказано во фразе.
Пример. "Хочу побольше супов и курицы, не дороже 5 тысяч, без свинины и без духовки"
{"like":["супы","курица"],"without":["свинина","духовка"],"budget":5000,"minutes":0,"day":"","meal":""}
Пример. "Поменяй обед в пятницу на что-нибудь с гречкой, у меня аллергия на орехи"
{"like":["гречка"],"without":["орехи"],"budget":0,"minutes":0,"day":"пятница","meal":"обед"}
Пример. "Хочу побольше макарон, не хочу супы"
{"like":["макароны"],"without":["супы"],"budget":0,"minutes":0,"day":"","meal":""}
Пример. "Как дела?"
{"like":[],"without":[],"budget":0,"minutes":0,"day":"","meal":""}`,
  schema: object({
    like: list(text),
    without: list(text),
    budget: { type: 'integer' },
    minutes: { type: 'integer' },
    day: { enum: DAYS },
    meal: { enum: Object.keys(MEALS) },
  }),
  maxTokens: 300,
}

/** Limits asked for in a phrase. They only add to the limits that are set: none can be lifted this way. */
export interface Bans {
  allergens: Allergen[]
  excluded: string[]
  /** Tools that must not be used. */
  tools: string[]
  mild: boolean
  noLactose: boolean
}
export interface Wish extends Bans {
  like: Prefer
  budget: number | null
  minutes: number | null
  /** `null`: the wish is about the whole menu. `day` is '' when only the meal was named. */
  swap: { day: string; slot: Slot } | null
  /** What the app cannot take into account, in the words of the user. */
  unknown: string[]
}

export const NOT_UNDERSTOOD = t('Не понял пожелание. Скажите иначе, например: «больше рыбы, уложиться в 4000» или «замени ужин в среду на рыбу».')
export const NO_DISH = t('Не понял, какое блюдо заменить. Назовите день и приём пищи, например: «замени ужин в среду на рыбу».')

type Ban = { allergen?: Allergen; ids?: string[]; meat?: Meat; tool?: string; mild?: true; noLactose?: true }
/** A listed allergen is banned as a whole when the phrase is about an allergy, otherwise only the products are. The first match wins. */
const BANS: [RegExp, Ban][] = [
  [/духовк/, { tool: 'духовка' }], [/аэрогрил/, { tool: 'аэрогриль' }], [/(^| )плит[аыу]/, { tool: 'плита' }],
  [/(^| )остр(ое|ого|ая|ые|ых|ой)( блюд\S*| ед\S*| пер(ец|ц)\S*)?$/, { mild: true }],
  [/шоколад/, { ids: ['choc'] }],
  [/лактоз/, { noLactose: true }], [/глютен|целиак|пшениц/, { allergen: 'gluten' }], [/молочн|молочк/, { allergen: 'milk' }],
  [/арахис/, { allergen: 'peanuts', ids: ['pbutter'] }], [/орех/, { allergen: 'nuts', ids: ['nuts'] }],
  [/кревет|морепродукт|ракообраз/, { allergen: 'crustaceans', ids: ['shrimp'] }],
  [/^рыб\S*$/, { allergen: 'fish', ids: ['salmon', 'pink', 'salmsalt'], meat: 'fish' }],
  [/^молок\S*$/, { allergen: 'milk', ids: ['milk', 'cowmilk'] }], [/яйц|яиц/, { allergen: 'eggs', ids: ['egg'] }],
  [/^со[яиюе]$|^соей$|соев/, { allergen: 'soy', ids: ['soy'] }], [/кунжут/, { allergen: 'sesame', ids: ['sesoil'] }], [/горчиц/, { allergen: 'mustard' }],
  [/^мяс\S*$/, { ids: ['chicken', 'thigh', 'turkey', 'beef', 'bmince', 'bfat', 'pork'] }],
  [/^кур(иц|ин)\S*$/, { ids: ['chicken', 'thigh'], meat: 'chicken' }], [/^говядин\S*$/, { ids: ['beef', 'bmince', 'bfat'], meat: 'beef' }],
  [/^свинин\S*$/, { ids: ['pork'], meat: 'pork' }], [/^индейк\S*$/, { ids: ['turkey'], meat: 'turkey' }],
]

export const banFor = (name: string) => BANS.find(([pattern]) => pattern.test(plain(name)))?.[1]

/** Other forms of a product: the first list goes with it always, the second only with an allergy. */
const FORMS: Record<string, [string[], string[]]> = {
  lentg: [['lentr'], []], beans: [['gbeans'], []], pasta: [['noodle'], []], tomato: [[], ['ctomato', 'tpaste', 'ketchup']],
  chickpea: [[], ['hummus']], corn: [[], ['vegmix', 'starch']], carrot: [[], ['vegmix']], cabbage: [['peking'], []], salmon: [['salmsalt'], []],
}

const ALLERGY = /аллерг|непереносим|целиак/
/** After these words the phrase is no longer about the allergy. */
const TURN = /(^| )(но|а|без|не|хо(чу|чется|тим)|(по)?больше|(по)?меньше|лучше|давай\S*|добав\S*|замени\S*|поменя\S*|пусть|поэтому|бюджет\S*)( |$).*/

/** What the allergy of the phrase is to, word for word. */
function allergicTo(phrase: string): string[] {
  const found: string[] = []
  let listing = false
  for (const part of phrase.toLowerCase().replace(/ё/g, 'е').split(/[.,;!?]/)) {
    const start = ALLERGY.exec(part)
    const tail = start ? plain(part.slice(start.index)).replace(/^\S+ ?/, '').replace(/^.*?(^| )на /, '') : plain(part)
    const rest = tail.replace(TURN, '').trim()
    const names = rest.split(/ (?:и|или) /).map((s) => s.replace(/^(на|и) /, '')).filter((s) => s.length > 2 && !/^(у )?(меня|нас|мужа|жены|сына|дочери|ребенка|детей)$/.test(s))
    if (start) listing = true
    // A list goes on after a comma; a longer piece is about something else.
    else if (names.some((s) => s.split(' ').length > 2)) listing = false
    if (listing) found.push(...names)
    listing &&= rest === tail
  }
  return found
}

export interface Answer { like: string[]; without: string[]; budget: number; minutes: number; day: string; meal: string }

function check(value: unknown): Answer {
  const a = value as Answer | null
  const strings = (x: unknown) => Array.isArray(x) && x.every((s) => typeof s === 'string')
  const ok = strings(a?.like) && strings(a!.without)
    && Number.isFinite(a!.budget) && Number.isFinite(a!.minutes) && DAYS.includes(a!.day) && Object.hasOwn(MEALS, a!.meal)
  if (!ok) throw new Error(NOT_UNDERSTOOD)
  return a!
}

/** The day in any case: «в среду», but not «в среднем» or «на завтрак». */
export const dayWord = (day: string) => new RegExp(`(^| )${NEAR.includes(day) ? `${day}(шн[а-я]+)?` : `${day.slice(0, -1)}[а-я]{0,2}`}( |$)`)

/** «Замени», «вместо»: the phrase is about one dish. */
export const SWAP = /(^| )(замен|помен(?!ьше)|смени|вместо)/
/** The wish is about many days. */
const MANY = /(^| )(по)?(больше|меньше|чаще)( |$)|недел|кажд|всегда|(завтрак|обед|перекус|ужин)(и|ы|ов|ам|ах)( |$)/

/** The limits of the settings screen. */
const fitMinutes = (n: number) => (n >= 60 ? 60 : n >= 45 ? 45 : 30)
const MIN_BUDGET = 500, MAX_BUDGET = 1_000_000

/** Reads the answer of the model. Throws with a text for the user when there is nothing to act on. */
export function readWish(value: unknown, phrase: string, products: Ingredient[]): Wish {
  const a = check(value)
  const said = plain(phrase)
  const allergy = ALLERGY.test(phrase.toLowerCase())
  const allergens = new Set<Allergen>(), excluded = new Set<string>(), tools = new Set<string>(), unknown: string[] = []
  const meats = new Set<Meat>(), kinds = new Set<Kind>(), avoid = new Set<Kind>()
  let mild = false, noLactose = false
  /** The model may misspell a word: «говейну» for «говядину». The word of the phrase it stands for, if the model's own is not there. */
  const respell = (name: string) => {
    const word = plain(name)
    if (word.length < 3 || said.includes(word.slice(0, 4))) return name
    return said.split(' ').find((s) => s.slice(0, 3) === word.slice(0, 3)) ?? name
  }
  for (const answer of a.like) {
    const word = likeFor(answer) ? answer : respell(answer)
    const like = likeFor(word)
    if (like && 'meat' in like) meats.add(like.meat)
    else if (like) kinds.add(like.kind)
    // «Острая лапша» is two wishes.
    if (like && /(^| )остр/.test(plain(word))) kinds.add('spicy')
    if (!like && word.trim() && !/быстр|прощ/.test(word) && said.includes(plain(word).slice(0, 4))) unknown.push(word.trim())
  }
  function apply(ban: Ban) {
    if (ban.allergen && (allergy || !ban.ids)) allergens.add(ban.allergen)
    for (const id of ban.ids ?? []) excluded.add(id)
    if (ban.tool) tools.add(ban.tool)
    if (ban.meat) meats.delete(ban.meat)
    mild ||= !!ban.mild
    noLactose ||= !!ban.noLactose
  }
  function exclude(name: string): boolean {
    const { id, sure } = find(name, products)
    if (!id) return false
    const [always, allergic] = FORMS[id] ?? [[], []]
    for (const one of [id, ...(sure ? always : []), ...(allergy ? allergic : [])]) excluded.add(one)
    return true
  }
  for (const answer of a.without) {
    const name = banFor(answer) || likeFor(answer) || find(answer, products).id ? answer : respell(answer)
    const ban = banFor(name)
    const kind = likeFor(name)
    if (ban) apply(ban)
    else if (exclude(name)) continue
    else if (!allergy && kind && 'kind' in kind) avoid.add(kind.kind)
    // The model makes words up; those are no wish of the user. With an allergy it is safer to tell.
    else if (name.trim() && (allergy || said.includes(plain(name).slice(0, 4)))) unknown.push(name.trim())
  }
  for (const kind of avoid) kinds.delete(kind)
  // The model may miss an allergy, so the phrase itself is read too.
  const allergic = allergicTo(phrase)
  const isAllergen = (b: Ban | undefined) => b !== undefined && (b.allergen !== undefined || b.noLactose === true)
  for (const name of allergic) {
    const ban = banFor(name) ?? name.split(' ').map(banFor).find(isAllergen)
    if (ban) apply(ban)
    else if (!exclude(name) && !unknown.some((u) => plain(u).slice(0, 4) === name.slice(0, 4))) unknown.push(name)
  }
  // «Орехи нельзя, аллергия»: it is not said to what.
  if (allergy && allergic.length === 0) for (const ban of said.split(' ').map(banFor)) if (ban && isAllergen(ban) && !(ban.meat && meats.has(ban.meat))) apply(ban)
  if (allergy && allergens.size + excluded.size === 0 && !noLactose && unknown.length === 0) unknown.push('аллергия')
  const budget = a.budget >= MIN_BUDGET && a.budget <= MAX_BUDGET ? Math.round(a.budget) : null
  if (a.budget > 0 && budget === null) unknown.push(`${a.budget} ₽`)
  const wish: Wish = {
    like: { meats: [...meats], kinds: [...kinds], ...(avoid.size > 0 && { avoid: [...avoid] }) },
    allergens: [...allergens], excluded: [...excluded], tools: [...tools], mild, noLactose,
    budget, minutes: a.minutes > 0 ? fitMinutes(a.minutes) : null, swap: null, unknown,
  }
  // The model calls everything a swap when asked, so the phrase itself tells: a dish is named by its day and meal.
  const slot = said.includes(a.meal) ? MEALS[a.meal] : null
  if (slot && a.day !== '' && dayWord(a.day).test(said)) return { ...wish, swap: { day: a.day, slot } }
  const empty = meats.size + kinds.size + avoid.size + allergens.size + excluded.size + tools.size + unknown.length === 0
    && !mild && !noLactose && budget === null && wish.minutes === null
  // «Ужин» with no day: of the cooking that is being changed, or the nearest one.
  if (slot && !empty && (SWAP.test(said) || (meats.size + kinds.size > 0 && !MANY.test(said)))) return { ...wish, swap: { day: '', slot } }
  if (SWAP.test(said)) throw new Error(NO_DISH)
  if (empty) throw new Error(NOT_UNDERSTOOD)
  return wish
}

/** Works on the plan's settings and on the settings form alike: both keep the limits under the same names. */
function ban<T extends Pick<Settings & Form, 'allergens' | 'excluded' | 'tools' | 'spicy' | 'lactose'>>(now: T, b: Bans): T {
  return {
    ...now,
    allergens: [...new Set([...now.allergens, ...b.allergens])],
    excluded: [...new Set([...now.excluded, ...b.excluded])],
    tools: now.tools.filter((t) => !b.tools.includes(t)),
    spicy: now.spicy && !b.mild,
    lactose: b.noLactose ? 'none' : now.lactose,
  }
}
export type Extra = Bans & Pick<Wish, 'budget' | 'minutes'>
export function wishSettings(settings: Settings, x: Extra): Settings {
  return { ...ban(settings, x), ...(x.budget !== null && { budget: x.budget }), ...(x.minutes !== null && { maxMinutes: x.minutes }) }
}
export function wishForm(form: Form, x: Extra): Form {
  return { ...ban(form, x), ...(x.budget !== null && { budget: String(x.budget) }), ...(x.minutes !== null && { maxMinutes: String(x.minutes) }) }
}

export interface Swap {
  block: number
  slot: Slot
  /** ISO date of the meal that was named. */
  date: string
  /** At most three. */
  options: Alternative[]
  /** Dishes of the kind asked for were found; otherwise the options are just near the goals. */
  matched: boolean
}

/** Dishes for a swap the phrase asks for. Every limit of the plan still holds. `cookDay`: ISO date of the only cooking that changes. `ids`: the dishes asked for by name, the best first. */
export function swapOptions(
  plan: { start: string; settings: Settings; menu: Menu }, wish: Wish, catalog: Catalog, today: string, cookDay?: string, ids?: string[],
): Swap {
  if (!wish.swap) throw new Error(NO_DISH)
  const { day: name, slot } = wish.swap
  const { settings, start } = plan
  const length = settings.weeks * 7
  const place = dayOfPlan(start, length, today)
  const near = NEAR.indexOf(name)
  const from = place.state === 'before' ? 0 : place.day
  const days = place.state === 'ended' ? [] : Array.from({ length: length - from }, (_, i) => from + i)
  const all = blocks(settings.cookTimes, settings.weeks)
  const blockOf = (d: number) => all.findIndex((b) => d >= b.firstDay && d < b.firstDay + b.days)
  const day = name === '' ? days.find((d) => addDays(start, all[blockOf(d)]!.cookDay) === cookDay) ?? days[0]
    : days.find((d) => near >= 0 ? addDays(start, d) === addDays(today, near) : dayName(addDays(start, d)) === name)
  if (day === undefined && name === '') throw new Error(t('Это меню уже закончилось, поменять в нём ничего нельзя.'))
  if (day === undefined) throw new Error(t('В меню нет такого дня: {name}. Прошедшие дни поменять нельзя.', { name: t(name) }))
  const block = blockOf(day)
  const strict: Settings = { ...ban(settings, wish), preferAt: { [all[block]!.cookDay]: wish.like } }
  const found = alternatives(plan.menu, block, slot, strict, catalog).filter((o) => wish.minutes === null || o.recipe.minutes <= wish.minutes)
  // «Макароны с картошкой»: a dish with both stands before a dish with one.
  const fit = ({ recipe }: Alternative) => meatsOf(recipe).filter((m) => wish.like.meats.includes(m)).length + kindsOf(recipe).filter((k) => wish.like.kinds.includes(k)).length
  const wished = ids ? found.filter((o) => ids.includes(o.recipe.id)).sort((a, b) => fit(b) - fit(a) || ids.indexOf(a.recipe.id) - ids.indexOf(b.recipe.id))
    : found.filter((o) => o.wished).sort((a, b) => fit(b) - fit(a))
  const asked = ids !== undefined || wish.like.meats.length + wish.like.kinds.length > 0
  return { block, slot, date: addDays(start, day), options: (wished.length > 0 ? wished : found).slice(0, 3), matched: !asked || wished.length > 0 }
}
