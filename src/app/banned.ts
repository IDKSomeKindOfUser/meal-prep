import type { Recipe } from '../data/types'
import { originOf, recipeAllergens } from '../data'
import { violations, type Limit } from '../planner/constraints'
import { kindsOf, meatsOf } from '../planner/prefer'
import type { Catalog, Settings } from '../planner/types'
import { find, plain } from './fromText'
import { t } from './i18n'
import type { Context, Heard } from './assistant'
import { ALLERGEN, DIET, KIND, MEAT } from './labels'
import { banFor, likeFor, type Swap, type Wish } from './wishes'

/** A limit in the way, with what exactly it forbids. */
interface Reason { limit: Limit; what: string }

/** Where the settings screen keeps each limit. */
const PLACE: Record<Limit, [section: string, item: string]> = {
  diet: [t('Что нельзя'), t('Питание')], allergens: [t('Что нельзя'), t('Аллергены')], lactose: [t('Что нельзя'), t('Лактоза')], spicy: [t('Что нельзя'), t('Острое')],
  excluded: [t('Что нельзя'), t('Не хочу эти продукты')], tools: [t('Готовка'), t('Техника')],
}

function note(asked: string, reasons: Reason[]): string {
  const many = reasons.length > 1
  const places = reasons.map(({ limit }) => t('в разделе «{section}», пункт «{item}»', { section: PLACE[limit][0], item: PLACE[limit][1] })).join(t(' и '))
  const allergy = reasons.some((r) => r.limit === 'allergens') ? t(' Если аллергия есть, запрет не снимайте.') : ''
  const head = `${asked.charAt(0).toUpperCase()}${asked.slice(1)}`
  const what = reasons.map((r) => r.what).join('; ')
  return (many ? t('{asked} не предложу: мешают запреты в настройках ({what}). Снять их можно {places}.', { asked: head, what, places })
    : t('{asked} не предложу: мешает запрет в настройках ({what}). Снять его можно {places}.', { asked: head, what, places })) + allergy
}

const dietName = ({ diet = 'any' }: Settings) => t('{diet} питание', { diet: DIET[diet].toLowerCase() })

/** What the settings have against a recipe. */
function against(recipe: Recipe, settings: Settings, { ingredient }: Catalog): Reason[] {
  const { contains, may } = recipeAllergens(recipe, ingredient)
  const what: Record<Limit, () => string> = {
    allergens: () => t('аллергия: {list}', { list: settings.allergens.filter((a) => contains.includes(a) || may.includes(a)).map((a) => ALLERGEN[a].toLowerCase()).join(', ') }),
    excluded: () => t('исключено: {list}', { list: settings.excluded.filter((id) => recipe.ingredients.some((i) => i.id === id)).map((id) => t(ingredient(id).name).toLowerCase()).join(', ') }),
    spicy: () => t('острое'), lactose: () => t('лактоза'), diet: () => dietName(settings),
    tools: () => t('не отмечено: {list}', { list: recipe.tools.filter((x) => x !== 'без готовки' && !settings.tools.includes(x)).map((x) => t(x)).join(', ') }),
  }
  return violations(recipe, settings, ingredient).map((limit) => ({ limit, what: what[limit]() }))
}

/** What forbids every one of the recipes; nothing when some are allowed or there are none. The least that has to be lifted. */
function againstAll(recipes: readonly Recipe[], settings: Settings, catalog: Catalog): Reason[] {
  const all = recipes.map((r) => against(r, settings, catalog))
  return all.reduce<Reason[] | null>((least, r) => (least === null || r.length < least.length ? r : least), null) ?? []
}

/** What the settings have against a thing named in the phrase, whatever the recipes are. */
function againstWord(word: string, { plan: { settings }, catalog, products }: Context): Reason[] {
  const ban = banFor(word)
  const ids = ban?.ids ?? (ban || likeFor(word) ? [] : [find(word, products).id].filter((id) => id !== ''))
  const allergens = ban?.allergen ? [ban.allergen] : ids.flatMap((id) => catalog.ingredient(id).allergens.contains)
  const allergic = settings.allergens.filter((a) => allergens.includes(a))
  const origins = ids.map((id) => originOf(catalog.ingredient(id)))
  const meat = origins.length > 0 && origins.every((o) => o === 'meat')
  const animal = origins.length > 0 && origins.every((o) => o !== 'plant')
  return [
    ...((settings.diet === 'vegan' && animal) || (settings.diet === 'vegetarian' && meat) ? [{ limit: 'diet' as const, what: dietName(settings) }] : []),
    ...(allergic.length > 0 ? [{ limit: 'allergens' as const, what: t('аллергия: {list}', { list: allergic.map((a) => ALLERGEN[a].toLowerCase()).join(', ') }) }] : []),
    ...(ids.length > 0 && ids.every((id) => settings.excluded.includes(id)) ? [{ limit: 'excluded' as const, what: t('исключено: {list}', { list: ids.map((id) => t(catalog.ingredient(id).name).toLowerCase()).join(', ') }) }] : []),
    ...(ban?.mild && !settings.spicy ? [{ limit: 'spicy' as const, what: t('острое') }] : []),
    ...((ban?.noLactose || /^лактоз/.test(word)) && settings.lactose !== 'yes' ? [{ limit: 'lactose' as const, what: t('лактоза') }] : []),
  ]
}

/** What is asked for but forbidden in the settings: a note about each thing, and the things themselves. */
export function barriers({ phrase, reading, dish }: Heard, wish: Wish, swap: Swap | null, context: Context): { notes: string[]; blocked: string[] } {
  const { plan: { settings }, catalog } = context
  const type = wish.swap && (wish.swap.slot === 'lunch' || wish.swap.slot === 'dinner' ? 'main' : wish.swap.slot)
  const among = catalog.recipes.filter((r) => !type || r.type === type)
  const found = new Map<string, { asked: string; reasons: Reason[] }>()
  const add = (key: string, asked: string, reasons: Reason[]) => { if (reasons.length > 0 && !found.has(key)) found.set(key, { asked, reasons }) }

  for (const word of [...reading.answer.like, ...wish.unknown]) {
    const like = likeFor(word)
    const key = !like ? word : 'meat' in like ? like.meat : like.kind
    add(key, !like ? word : 'meat' in like ? MEAT[like.meat] : KIND[like.kind], againstWord(word, context))
  }
  for (const meat of wish.like.meats) add(meat, MEAT[meat], againstAll(among.filter((r) => meatsOf(r).includes(meat)), settings, catalog))
  for (const kind of wish.like.kinds) add(kind, KIND[kind], againstAll(among.filter((r) => kindsOf(r).includes(kind)), settings, catalog))
  if (dish && !swap?.matched) {
    const named = dish.ids.map((id) => catalog.recipes.find((r) => r.id === id)!)
    if (named.length > 0) add('dish', named.length === 1 || !dish.absent ? t('«{name}»', { name: t(named[0]!.name) }) : t('Похожее'), againstAll(named, settings, catalog))
  }
  // «В духовке»: a tool that is asked for is not a food, so it is looked up in the phrase itself.
  for (const word of plain(phrase).split(' ')) {
    const tool = banFor(word)?.tool
    if (tool && !settings.tools.includes(tool) && !wish.tools.includes(tool) && !reading.answer.without.some((w) => banFor(w)?.tool === tool))
      add(tool, t('Блюда, для которых нужна {tool},', { tool: t(tool) }).replace('нужна аэрогриль', 'нужен аэрогриль'), [{ limit: 'tools', what: t('не отмечено: {list}', { list: t(tool) }) }])
  }
  return { notes: [...found.values()].map(({ asked, reasons }) => note(asked, reasons)), blocked: [...found.keys()] }
}
