import { t } from './i18n'
import type { Task } from '../ai/ai'
import type { Allergen, Ingredient } from '../data/types'
import { TOOLS } from '../planner/types'
import { DRY_EN, GRAMS_EN, HARMLESS_EN, NAMES_EN, SALT_EN, SYSTEM_EN, UNITS_EN } from './enRecipe'
import { amountUnit, EMPTY_RECIPE, OWN_CATEGORY, type RecipeDraft } from './own'

const UNITS = ['г', 'кг', 'мл', 'л', 'шт', 'ст.л.', 'ч.л.', 'стакан', 'зубчик', 'упаковка', 'по вкусу'] as const
type Unit = (typeof UNITS)[number]

export const object = (properties: object) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const text = { type: 'string' }

const schemaOf = (units: readonly string[]) => object({
  name: text,
  portions: { type: 'integer' },
  rows: { type: 'array', items: object({ name: text, amount: { type: 'number' }, unit: { enum: units } }) },
  spices: { type: 'array', items: text },
  cooking: text,
})

/** The model only copies out names and amounts. Which products they are is decided here. */
export const RECIPE_TASK: Task = {
  id: 'recipe',
  system: `Ты выписываешь продукты из рецепта. Ответ: только JSON {"name", "portions", "rows", "spices", "cooking"}.
name: название блюда. portions: число порций, 0 если не указано.
rows: все продукты, в том числе из описания готовки, каждый один раз: {"name": продукт, "amount": число, "unit": единица}. name: в именительном падеже, вместе с важным уточнением (куриная грудка, томатная паста). unit: ${UNITS.join(', ')}. Количество не указано: amount 0, unit "по вкусу".
spices: соль, перец и сухие специи, только названия.
cooking: первые пять слов описания готовки, дословно.
Пример. Текст: "Омлет на двоих. Яйца 4 штуки, полстакана молока, 2 ложки муки, сыр, соль и паприка. Взбейте яйца с молоком, посыпьте тёртым сыром и жарьте."
Ответ: {"name":"Омлет","portions":2,"rows":[{"name":"яйца","amount":4,"unit":"шт"},{"name":"молоко","amount":0.5,"unit":"стакан"},{"name":"мука","amount":2,"unit":"ст.л."},{"name":"сыр","amount":0,"unit":"по вкусу"}],"spices":["соль","паприка"],"cooking":"Взбейте яйца с молоком, посыпьте"}`,
  schema: schemaOf(UNITS),
  maxTokens: 1200,
}
/** The same in English: a text in one language and orders in another confuse a small model. */
export const RECIPE_TASK_EN: Task = { id: 'recipe-en', system: SYSTEM_EN, schema: schemaOf(Object.keys(UNITS_EN)), maxTokens: 1200 }
export const recipeTask = (text: string): Task => /[a-z]/i.test(text) && !/[а-яё]/i.test(text) ? RECIPE_TASK_EN : RECIPE_TASK

interface Answer { name: string; portions: number; rows: { name: string; amount: number; unit: Unit; /** The amount as the text has it. */ said: string }[]; spices: string[]; cooking: string }

function check(value: unknown): Answer {
  const a = value as Answer | null
  const ok = typeof a?.name === 'string' && typeof a.portions === 'number' && typeof a.cooking === 'string'
    && Array.isArray(a.spices) && a.spices.every((s) => typeof s === 'string')
    && Array.isArray(a.rows) && a.rows.length > 0
    && a.rows.every((r) => typeof r?.name === 'string' && Number.isFinite(r.amount) && r.amount >= 0 && (UNITS.includes(r.unit) || Object.hasOwn(UNITS_EN, r.unit)))
  if (!ok) throw new Error('The answer has a wrong shape')
  return {
    ...a,
    rows: a.rows.map(({ name, amount, unit }) => Object.hasOwn(UNITS_EN, unit)
      ? { name, amount: amount * (GRAMS_EN[unit] ?? 1), unit: UNITS_EN[unit as unknown as keyof typeof UNITS_EN], said: `${amount} ${unit}` }
      : { name, amount, unit, said: `${String(amount).replace('.', ',')} ${unit}` }),
  }
}

export const plain = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim()

/** The first match wins, so near products stand before the plain ones. `null`: not in the catalog, though it sounds like a product that is. */
const NAMES: [string | null, RegExp][] = [
  ['ctomato', /(томат|помидор)\S* (в|с) .*(сок|банк)|собственн\S* сок|консервированн\S* (томат|помидор)|(томат|помидор)\S* консервированн/],
  [null, /маслин|маслят|грудинк|нутелл|сахарозам|батончик/],
  [null, /кукурузн\S* хлоп|хлоп\S* кукурузн|бульон|печен[ьи]|сердечк|желуд|крыл|голен|перепел|копчен|колбас|сосис/],
  [null, /миндальн\S* (молок|мук)|рисов\S* (молок|мук|лапш|бумаг)|(овсян|соев|растительн|сгущ|сух)\S* молок|молок\S* (сгущ|сух|овсян|соев|миндал|растит|рисов)/],
  [null, /(кукурузн|гречнев|ржан|нутов|овсян|льнян|цельнозерн)\S* мук|мук\S* (кукурузн|гречнев|ржан|нутов|овсян|льнян|цельнозерн|миндал|рисов)/],
  [null, /(яичн|гречнев|стеклянн|безглютен)\S* (лапш|макарон|паст)|(лапш|макарон|паст)\S* (яичн|гречнев|рисов|безглютен|удон|соба)|удон|соба|фунчоз/],
  [null, /сливочн\S* (масл|сыр)|(масл|сыр)\S* (сливочн|творожн|плавлен)|(творожн|плавлен|козий)\S* сыр|цветн\S* капуст|брюссел|морск\S* капуст/],
  [null, /сушен|вялен|маринован|квашен|солен\S* огур|лук\S* порей|порей|арахис(?!ов\S* паст)|кедров|кокосов\S* (стружк|масл|мук)|пер(ец|ц)\S* (черн|чили|молот|остр|душист|бел)|(черн|остр|душист|бел|молот)\S* пер(ец|ц)|чили|(^| )сок|джем|варень|сметан|сливк|майонез|горчиц|рыбн|устричн|бальзамич|винн\S* уксус|имбир/],
  ['coconut', /кокосов\S* молок|молок\S* кокосов/], ['milk', /безлактозн\S* молок|молок\S* безлактозн/], ['cowmilk', /молок/],
  ['tpaste', /томатн\S* паст|паст\S* томатн/], ['pbutter', /арахисов\S* паст|паст\S* арахисов/], ['gochu', /кочуд|кочхуд|кочудян/],
  ['tomato', /помидор|томат|черри/],
  ['tofu', /тофу/], ['soymince', /соев\S* (фарш|мяс|текстур)|(фарш|мяс|текстур)\S* соев/],
  ['sesoil', /кунжутн\S* масл|масл\S* кунжутн/], ['oil', /масл/], ['soy', /соев\S* соус|соус\S* соев/],
  ['gbeans', /стручков|спаржев\S* фасол/], ['beans', /фасол/], ['chickpea', /(^| )нут/], ['lentr', /красн\S* чечев|чечев\S* красн/], ['lentg', /чечев/],
  ['starch', /крахмал/], ['corn', /кукуруз/], ['vegmix', /овощн\S* смес|смес\S* (овощ|заморож)/], ['peas', /горош/],
  ['turkey', /индейк|индюш/], ['thigh', /(курин|куриц)\S* бедр|бедр\S* (курин|куриц)|бедр/], ['bmince', /говяж\S* фарш|фарш\S* (говяж|из говяд)/], ['bfat', /говяж\S* жир|курдю/],
  ['chicken', /(курин|куриц)\S* (груд|фил)|(груд|фил)\S* (курин|куриц)|куриц|груд/], ['beef', /говяд/], ['pork', /свин/],
  ['salmsalt', /(слабосол|малосол|солен)\S* (семг|форел|лосос)|(семг|форел|лосос)\S* (слабосол|малосол|солен)/], ['salmon', /семг|форел|лосос|красн\S* рыб/], ['pink', /горбуш|(^| )кет[аыу]( |$)/], ['shrimp', /кревет/],
  ['peking', /пекинск/], ['iceberg', /айсберг/], ['cabbage', /капуст/], ['broccoli', /брокколи/], ['spinach', /шпинат/], ['daikon', /дайкон|редьк/],
  ['greens', /зелен\S* лук|лук\S* (зелен|перо)|зелень|кинз|петруш|укроп/], ['onion', /(^| )лук( |$|а( |$)|овиц)/], ['carrot', /морков/], ['potato', /картоф|картош/],
  ['pepper', /болгарск|сладк\S* пер(ец|ц)|(^| )пер(ец|ц)/], ['cucumber', /(^| )огур/], ['zucchini', /кабач|цукини|цуккини/], ['garlic', /чеснок|чесноч/], ['mush', /шампиньон|гриб/],
  ['lemon', /лимон/], ['banana', /банан/], ['apple', /яблок|яблоч\S* (?!уксус)/], ['mandarin', /мандарин/], ['berries', /ягод|клубник|малин|черник|голубик|смородин|вишн/], ['dates', /финик/],
  ['vinegar', /уксус/], ['egg', /яйц|яиц/], ['cottage', /творог/], ['kefir', /кефир/], ['yogurt', /йогурт/], ['cheese', /сыр( |$)|сыр[а-я]( |$)/],
  ['noodle', /лапш|спагетти/], ['pasta', /макарон|паст[аы]( |$)|пенне|фузилли|рожк/], ['rice', /(^| )рис/], ['buckw', /греч/], ['bulgur', /булгур/], ['couscous', /кускус/], ['millet', /пшен(?!и)/], ['semolina', /манк|манн/],
  ['oats', /овсян|геркулес/], ['crumbs', /сухар/], ['flour', /мук[аиу]( |$)/], ['crisp', /хлебц/], ['bread', /хлеб|батон|тост/], ['lavash', /лаваш/], ['tortilla', /тортиль/],
  ['honey', /(^| )мед(а|ом)?( |$)/], ['sugar', /сахар/], ['ketchup', /кетчуп/], ['nuts', /орех|миндал|фундук|кешью/], ['choc', /шоколад/], ['hummus', /хумус/], ['water', /(^| )вод[аыу]( |$)|кипят/],
]

/** Words that do not change the product. */
const HARMLESS = /^(фил\S*|грудк\S*|крупн\S*|свеж\S*|средн\S*|больш\S*|маленьк\S*|небольш\S*|мелк\S*|репчат\S*|белокочан\S*|болгарск\S*|сладк\S*|растительн\S*|подсолнечн\S*|куриц\S*|курин\S*|столов\S*|пшеничн\S*|длиннозерн\S*|замороженн\S*|очищенн\S*|отварн\S*|спел\S*|тверд\S*|тонк\S*|греческ\S*|хлопь\S*|лопатк\S*|вырезк\S*|белый|белого|собственн\S*|соку|банк\S*|кож\S*|кост\S*|без|или|для|из|во|на|в|с|и)$/

export function find(name: string, products: Ingredient[]): { id: string; sure: boolean } {
  const wanted = plain(name)
  const own = products.find((p) => p.category === OWN_CATEGORY || p.id.startsWith('own-') ? plain(p.name) === wanted : false)
  if (own) return { id: own.id, sure: true }
  const [id, pattern] = (/[а-я]/.test(wanted) ? NAMES : NAMES_EN).find(([, p]) => p.test(wanted)) ?? [null]
  if (!id || !pattern || !products.some((p) => p.id === id)) return { id: '', sure: false }
  const match = pattern.exec(wanted)!
  const from = match.index, to = from + match[0].trimEnd().length
  // The words the match does not touch.
  const extra = [...wanted.matchAll(/\S+/g)].filter((w) => w.index + w[0].length <= from || w.index >= to).map((w) => w[0]).filter((w) => w.length > 2 && !/^\d/.test(w))
  return { id, sure: extra.every((w) => HARMLESS.test(w) || HARMLESS_EN.test(w)) }
}

/** Grams of one piece, about. Products that the catalog counts in pieces have their own weight. */
const PIECE: Record<string, number> = {
  onion: 100, carrot: 80, potato: 120, tomato: 120, cucumber: 100, pepper: 150, zucchini: 300, broccoli: 400, cabbage: 1500, peking: 600, mush: 20,
  chicken: 250, thigh: 120, salmon: 200, ctomato: 400, beans: 400, chickpea: 400, corn: 340, coconut: 400, lavash: 100, tortilla: 60, dates: 8, crisp: 10, bread: 30, garlic: 50,
}
/** Grams in a millilitre. */
const DENSITY: Record<string, number> = { flour: 0.6, oats: 0.4, oil: 0.92, sesoil: 0.92, sugar: 0.85, rice: 0.85, buckw: 0.85, bulgur: 0.8, couscous: 0.75, millet: 0.85, lentr: 0.85, lentg: 0.85, semolina: 0.75, starch: 0.65, crumbs: 0.5, honey: 1.4, nuts: 0.55, berries: 0.6, greens: 0.25, cheese: 0.4, spinach: 0.15 }
const SPOON: Partial<Record<Unit, number>> = { 'ст.л.': 15, 'ч.л.': 5, стакан: 250 }

/** Products that a recipe may well give in millilitres. */
const LIQUID = new Set(['water', 'milk', 'cowmilk', 'kefir', 'yogurt', 'soy', 'vinegar', 'coconut', 'ketchup', 'ctomato'])

/** `null` when there is no telling. */
function weigh(id: string, amount: number, unit: Unit): { grams: number; sure: boolean } | null {
  if (!(amount > 0) || unit === 'по вкусу' || unit === 'упаковка') return null
  if (unit === 'г' || unit === 'кг') return { grams: amount * (unit === 'кг' ? 1000 : 1), sure: true }
  if (!id) return null
  if (unit === 'мл' || unit === 'л') return { grams: amount * (unit === 'л' ? 1000 : 1) * (DENSITY[id] ?? 1), sure: LIQUID.has(id) }
  const spoon = SPOON[unit]
  if (spoon) return { grams: amount * spoon * (DENSITY[id] ?? 1), sure: false }
  return id in PIECE && unit === 'шт' ? { grams: amount * PIECE[id]!, sure: false } : null
}

const SPICE_ALLERGENS: [Allergen, RegExp][] = [
  ['sesame', /кунжут|сезам|sesame|tahini/], ['mustard', /горчиц|карри|масал|хмели|уцхо|майонез|mustard|curry|masala|mayo/], ['peanuts', /арахис|peanut/],
  ['nuts', /орех|миндал|фундук|кешью|фисташ|\bnuts?\b|walnut|almond|hazelnut|cashew|pistachio|pecan|pesto/], ['soy', /соев|соя|мисо|терияки|устричн|\bsoya?\b|\bmiso\b|teriyaki|oyster|hoisin|tamari|shoyu/],
  ['milk', /молок|молоч|слив[ко]|сливоч|сметан|(?<!coconut )\b(milk|cream)\b|(?<!(nut|peanut|almond|cashew) )\bbutter\b|\bghee\b|parmesan|\bcheese\b|pesto/], ['eggs', /яйц|яичн|майонез|\beggs?\b|mayo/],
  ['fish', /рыб|вустер|анчоус|\bfish\b|worcester|anchov/], ['crustaceans', /кревет|shrimp|prawn|crab|lobster/], ['gluten', /глютен|пшени|мук[аи]|сухар|терияки|gluten|wheat|\bflour\b|crumbs|panko|teriyaki|\bsoya? sauce|hoisin/],
]
const SPICY = /чили|халапен|кайен|коч[ху]у?[дж]|аджик|табаско|шрирач|остр\S* (перец|перц|паприк|соус)|\bchill?i(s|es)?\b|jalape|cayenne|habanero|gochu|tabasco|sriracha|harissa|sambal|pepper flakes|\bhot (peppers?|paprika|sauce)|(?<!\b(not|non|less|no) (too |very )?)\bspicy\b/
const TOOL_WORDS: Record<(typeof TOOLS)[number], RegExp> = {
  плита: /жар[иья]|обжар|поджар|вари|варить|туш|кипят|сковород|кастрюл|(?<!air )\b(fry|frying)\b|\bsaut|\bboil|\bsimmer|\bstew\b|\bsear\b|skillet|saucepan|\bstove/, аэрогриль: /аэрогрил|\bair ?fry/, духовка: /духов|\boven\b|\bbake\b|\broast(ing)?\b/,
}

/** Throws when the answer is of no use. Everything the user has to look at carries a `doubt`. */
export function draftFromText(value: unknown, source: string, products: Ingredient[]): RecipeDraft {
  const answer = check(value)
  const said = plain(source)
  const mentioned = (name: string) => said === '' || plain(name).split(' ').some((w) => w.length > 2 && said.includes(w.slice(0, Math.max(3, w.length - 3))))
  const make = (name: string, amount: number, unit: Unit, as: string, key: number): RecipeDraft['rows'][number] => {
    const { id, sure } = find(name, products)
    const product = products.find((p) => p.id === id)
    const scale = product ? amountUnit(product) : { label: t('г'), grams: 1 }
    const pieces = product?.pieceGrams && (unit === 'зубчик' || (unit === 'шт' && id !== 'garlic'))
    const weight = pieces && amount > 0 ? { grams: amount * product.pieceGrams!, sure: true } : weigh(id, amount, unit)
    const doubts = [
      !product && t('Такого продукта в списке нет. Выберите похожий, добавьте свой или уберите строку.'),
      product && !mentioned(name) && t('В тексте этого продукта не видно.'),
      product && !sure && t('Проверьте, тот ли это продукт.'),
      !weight ? t('Укажите количество.') : !weight.sure && t('Вес примерный.'),
    ].filter((d) => d !== false && d !== undefined)
    const found = weight ? weight.grams / scale.grams : null
    return {
      key, id, amount: found === null ? '' : String(scale.label === t('г') ? Math.max(1, Math.round(found)) : Number(found.toFixed(2))),
      source: `${name.trim()}${unit === 'по вкусу' || !(amount > 0) ? '' : `, ${as}`}`,
      ...(doubts.length > 0 && { doubt: doubts.join(' ') }),
    }
  }
  // The model is fond of adding pepper and herbs that are not there.
  const madeUp = (name: string) => said !== '' && !plain(name).split(' ').some((w) => w.length > 2 && ` ${said}`.includes(` ${w.slice(0, w.length < 5 ? 3 : Math.max(4, w.length - 3))}`))
  const bare = (r: Answer['rows'][number]) => !(r.amount > 0) || r.unit === 'по вкусу'
  const given = new Set(answer.rows.filter((r) => !bare(r)).map((r) => find(r.name, products).id))
  const bell = /(болгарск|сладк)\S* пер|\b(bell|sweet) pepper/.test(said) && !given.has('pepper')
  const ground = (name: string) => said !== '' && !bell && /^((свеж|молот|черн|душист)\S* )*перец$|^((fresh|freshly|ground|cracked) )*pepper$/.test(plain(name))
  const isSalt = (name: string) => /^соль/.test(plain(name)) || SALT_EN.test(plain(name))
  const leaf = (name: string) => /^лавров/.test(plain(name)) || DRY_EN.test(plain(name))
  const peppered = [...answer.rows.filter(bare).map((r) => r.name), ...answer.spices].some(ground) && /(^| )(пер(ец|ц)|pepper)/.test(said.replace(/(болгарск|сладк)\S* пер\S*/g, ''))
  const spices = [...answer.spices.map((s) => s.trim()).filter((s) => s && !isSalt(s) && !madeUp(s) && !ground(s)), ...peppered ? [/(^| )пер(ец|ц)/.test(said) ? 'перец' : 'pepper'] : [],
    ...answer.rows.map((r) => r.name.trim()).filter(leaf)].filter((s, i, list) => list.findIndex((t) => plain(t) === plain(s)) === i)
  // A product among the spices would take its allergens along unseen.
  const real = spices.filter((s) => s !== 'перец' && s !== 'pepper' && find(s, products).id !== '')
  const listed = new Set(answer.rows.map((r) => find(r.name, products).id))
  const rows = [
    ...answer.rows.filter((r, i) => !isSalt(r.name) && !leaf(r.name) && !spices.some((s) => plain(s) === plain(r.name) && !real.includes(s)) && (!bare(r) || (!madeUp(r.name) && !ground(r.name) && !given.has(find(r.name, products).id || 'none')
      && !answer.rows.slice(0, i).some((before) => plain(before.name) === plain(r.name))))),
    ...real.filter((s) => !listed.has(find(s, products).id)).map((name) => ({ name, amount: 0, unit: 'по вкусу' as const, said: '' })),
  ].map((r, i) => make(r.name, r.amount, r.unit, r.said, i + 1))
  const dry = spices.filter((s) => !real.includes(s)).join(', ')
  const start = answer.cooking.trim() ? source.toLowerCase().indexOf(answer.cooking.trim().toLowerCase()) : -1
  return {
    ...EMPTY_RECIPE,
    name: answer.name.trim(),
    portions: Number.isInteger(answer.portions) && answer.portions > 0 ? String(answer.portions) : '',
    rows,
    spices: dry,
    spicy: SPICY.test(said) || SPICY.test(plain(dry)) || rows.some((r) => r.id === 'gochu'),
    spiceAllergens: SPICE_ALLERGENS.filter(([, p]) => p.test(plain(dry))).map(([a]) => a),
    tools: TOOLS.filter((t) => TOOL_WORDS[t].test(said)),
    steps: source.slice(Math.max(0, start)).split('\n').map((s) => s.trim()).filter(Boolean).join('\n'),
  }
}
