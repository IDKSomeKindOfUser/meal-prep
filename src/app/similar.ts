import type { Recipe } from '../data/types'
import { plain } from './fromText'

/** Dishes people ask for that the catalog does not have: `of` goes into «… в рецептах нет», `ids` are the closest dishes, the closest first. */
export const ABSENT: { of: string; pattern: RegExp; ids: string[] }[] = [
  { of: 'Пиццы', pattern: /(^| )пиц+[аыуе]?\S*/, ids: ['m-c-lavashbake', 'm-enchil', 'm-taco', 'b-adjarski', 'b-quesadilla', 's-n-lavashegg'] },
  { of: 'Суши', pattern: /(^| )(суши|сашими)/, ids: ['m-f-salmonrice', 'm-sh-garlicrice', 'm-sh-friedrice', 's-n-salmcrisp', 'b-f-sandwich'] },
  { of: 'Бургера', pattern: /(^| )(чиз|гам)?бургер\S*/, ids: ['m-kotlety', 'm-tk-kotlety', 'm-s-nuggets', 'm-tk-tacos', 'b-sand', 's-banbread'] },
  { of: 'Хот-дога', pattern: /(^| )хот ?дог\S*/, ids: ['m-shawarma', 'm-t-shawarma', 'b-tk-sausage', 's-n-lavashegg'] },
  { of: 'Пельменей', pattern: /(^| )пельм\S*/, ids: ['m-soup-tkball', 'm-tk-meatballs', 'm-s-meatballs', 'b-vareniki'] },
  { of: 'Мантов и хинкали', pattern: /(^| )(мант(ы|ов|ам)|хинкал\S*)/, ids: ['m-lagman', 'm-kuurdak', 'm-soup-tkball', 'b-vareniki'] },
  { of: 'Борща', pattern: /(^| )борщ\S*/, ids: ['m-soup-shchi', 'm-kharcho', 'm-soup-bean'] },
  { of: 'Солянки', pattern: /(^| )солянк\S*/, ids: ['m-kharcho', 'm-soup-shchi', 'm-soup-bean'] },
  { of: 'Окрошки', pattern: /(^| )окрошк\S*/, ids: ['m-soup-shchi', 'm-l-salad', 's-n-chicksalad'] },
  { of: 'Рамена', pattern: /(^| )(рамен\S*|фо бо)/, ids: ['m-soup-noodle', 'm-lomein', 'm-q-noodle'] },
  { of: 'Том-яма', pattern: /(^| )том ?ям\S*/, ids: ['m-soup-ukha', 'm-sh-sweet', 'm-q-shrimpnoodle'] },
  { of: 'Лазаньи', pattern: /(^| )лазань\S*/, ids: ['m-bolo', 'm-l-bolo', 'm-enchil'] },
  { of: 'Ризотто', pattern: /(^| )ризот\S*/, ids: ['m-c-ricebake', 'm-s-chrice', 'm-sh-garlicrice'] },
  { of: 'Паэльи', pattern: /(^| )паэль\S*/, ids: ['m-sh-garlicrice', 'm-sh-friedrice', 'm-t-plov'] },
  { of: 'Стейка', pattern: /(^| )стейк\S*/, ids: ['m-p-tender', 'm-korean', 'm-b-broccoli'] },
  { of: 'Бефстроганова', pattern: /(^| )бефстрог\S*/, ids: ['m-goulash', 'm-s-beefpot', 'm-tk-mash'] },
  { of: 'Голубцов', pattern: /(^| )голубц\S*/, ids: ['m-p-cabbage', 'm-tk-meatballs', 'm-s-kupech'] },
  { of: 'Картошки фри', pattern: /(^| )(картош\S* |картофел\S* )?фри( |$)/, ids: ['m-s-nuggets', 'm-s-sweetpot', 'm-taco'] },
  { of: 'Цезаря', pattern: /(^| )(салат\S* )?цезар\S*/, ids: ['m-l-salad', 'm-shawarma', 's-n-chicksalad'] },
  { of: 'Оливье', pattern: /(^| )(салат\S* )?(оливье|винегрет\S*)/, ids: ['m-l-salad', 'b-hash', 's-n-chicksalad'] },
  { of: 'Фалафеля', pattern: /(^| )фалафел\S*/, ids: ['m-kofta', 'm-c-chickpea', 'b-hummus', 's-hummus', 's-chickpea'] },
  { of: 'Хачапури', pattern: /(^| )хачапур\S*/, ids: ['b-adjarski', 'b-quesadilla', 'm-c-lavashbake', 's-n-lavashegg'] },
  { of: 'Пирожков', pattern: /(^| )(пирож(ок|к\S*)|пирог\S*|чебурек\S*|самс\S*|беляш\S*)/, ids: ['m-c-lavashbake', 'm-enchil', 'b-adjarski', 'b-quesadilla', 's-lavashroll'] },
  { of: 'Торта', pattern: /(^| )(торт(?!ил)\S*|пирожн\S*|чизкейк\S*|тирамису)/, ids: ['s-m-chocmousse', 's-oatcookie', 's-m-ricepud', 'b-zap', 'b-cot-pancake'] },
  { of: 'Мороженого', pattern: /(^| )морожен\S*/, ids: ['s-m-chocmousse', 's-n-berrykefir', 's-smoothie', 'b-parfait'] },
  { of: 'Баранины', pattern: /(^| )(баран\S*|ягнят\S*)/, ids: ['m-kofta', 'm-kuurdak', 'm-lagman'] },
  { of: 'Утки', pattern: /(^| )утк\S*/, ids: ['m-t-honey', 'm-sweet', 'm-c-teriyaki'] },
]

export interface NamedDish {
  /** The dish in «… в рецептах нет»; `null` when the catalog has it. */
  absent: string | null
  ids: string[]
  /** The phrase without the dish. */
  rest: string
}

/** After these words a dish is not wanted. */
const UNWANTED = /(^| )(не|без|кроме|нет|надоел\S*|хватит|поменьше|меньше|аллерг\S*( на)?)( \S+)?$/
/** About many days, not about one dish. */
const MANY = /(^| )(по)?(больше|меньше|чаще)( |$)|недел|кажд|всегда/
/** Words of recipe names that are no dish: how it is made and where from. */
const NO_DISH = /^(без|для|как|по|детск\S*|садик\S*|минут\S*|ноч[ьи]\S*|морозил\S*|готовк\S*|овощ\S*|соус\S*|завтрак\S*|обед\S*|ужин\S*|перекус\S*|дома\S*|сковород\S*|аэрогрил\S*|духовк\S*|противн\S*|вод[аеыу]|ход\S*)$/
const ADJECTIVE = /(ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ых|их|ую|юю|ом)$/

/** The dish the phrase asks for by name, in the catalog or not. `isFood`: words the wishes already understand. */
export function dishIn(phrase: string, recipes: readonly Recipe[], isFood: (word: string) => boolean = () => false): NamedDish | null {
  const text = plain(phrase)
  const wanted = (at: number) => !UNWANTED.test(text.slice(0, at).trim())
  for (const { of, pattern, ids } of ABSENT) {
    const found = pattern.exec(text)
    if (!found || !wanted(found.index)) continue
    const own = recipes.filter((r) => pattern.test(plain(r.name))).map((r) => r.id)
    const rest = phrase.toLowerCase().replace(/ё/g, 'е').replace(new RegExp(pattern.source.replace('(^| )', '(?<![а-я])').replaceAll(' ', '[ -]'), ''), '')
    return own.length > 0 ? { absent: null, ids: own, rest } : { absent: of, ids, rest }
  }
  if (MANY.test(text)) return null
  for (const word of text.split(' ')) {
    if (word.length < 4 || NO_DISH.test(word) || ADJECTIVE.test(word) || isFood(word) || !wanted(text.indexOf(word))) continue
    const stem = word.slice(0, Math.max(4, word.length - 2))
    // Only what a dish is called by, the first words of the name: «Плов с курицей» is no dish «курица».
    const ids = recipes.filter((r) => plain(r.name.split(/ с | со | из | в | на |,|\+/)[0]!).split(' ').some((w) => w.startsWith(stem) && !ADJECTIVE.test(w))).map((r) => r.id)
    if (ids.length > 0) return { absent: null, ids, rest: phrase.toLowerCase().replace(/ё/g, 'е').replace(word, '') }
  }
  return null
}
