import type { Ingredient } from '../data/types'
import { find } from './fromText'
import { type Answer, banFor, DAYS, dayWord, likeFor, MEALS } from './wishes'

/** What a phrase asks for, and the words of it that were not understood. */
export interface Reading { answer: Answer; left: string[] }

const SIMPLE = 30
/** «не больше», «уложись в»: goes before a number and leaves with it. */
const UP_TO = '(?:(?:не (?:больше|дольше|дороже|более)|меньше|менее|дешевле|максимум|уложи\\S*|бюджет\\S*|до|за|в|на)\\s+)*'
const THOUSANDS: Record<string, number> = { одн: 1, дв: 2, три: 3, четыр: 4, пят: 5, шест: 6, сем: 7, восем: 8, девят: 9, десят: 10 }
/** Not money. */
const UNIT = 'к?кал|ккал|грамм|гр?(?![а-я])|кг|мл|раз|дн|ден|чел|порц|шт|бел|дека|%'

/** After these words a food is not wanted. */
const NOT = /^(без|кроме|не|нет|ничего|никак\S*|нельзя|против|хватит|надоел\S*|приел\S*|сломал\S*|исключ\S*|убер\S*|убра\S*|поменьше|меньше|аллерг\S*|непереносим\S*)$/
/** These are also said after the food: «курица надоела». */
const NOT_AFTER = /^(нельзя|хватит|надоел\S*|приел\S*|сломал\S*|аллерг\S*)$/
const NOT_WANTED = /^(хо(чу|чется|тим|тел\S*)|надо|нужн\S*|любл\S*|любим|ем|едим|нрав\S*|могу)$/
/** After these words it is. */
const WANT = /^(хо(чу|чется|тим|тел\S*)|больше|побольше|чаще|почаще|давай\S*|добав\S*|лучше|любл\S*|любим|нрав\S*|можно|нужн\S*|надо|готовлю|готовим)$/
/** Said after the food: «каши поменьше, яиц побольше». */
const LESS = /^(поменьше|меньше)$/, MORE = /^(побольше|почаще|чаще)$/
/** «Курицей»: what the other dish is replaced with. */
const WITH = /(ой|ей|ом|ем|ами|ями)$/
/** The dish after these is the one to go. */
const SWAP = /^(замен\S*|помен\S*|смени\S*|вместо)$/
const FAST = /^((по)?быстр\S*|(по)?прощ\S*|прост(ое|ые|ого|ых|ой|ую)|некогда|лень|лениво)$/
const NEUTRAL = /^(ем|едим|и|или|на|в|во|с|со|из|за|по|у|к|до|для|от|о|я|ты|мы|он|она|меня|мне|мной|нам|нас|мой|моя|моего|моей|бы|б|же|ли|что|чтобы|чтоб|чего|чем|то|нибудь|как|какой|какую|это|эт(от|ой|у|их|ом)|пожалуйста|прошу|очень|еще|тоже|также|все|всё|только|просто|уже|так|там|тут|вот|ну|да|пусть|сделай\S*|приготов\S*|готов\S*|поставь|буд\S*|был\S*|меню|недел\S*|дня|день|дни|блюд\S*|ед(а|у|ы|ой)|друг(ое|ой|ую|ие)|нов(ое|ый|ую)|вкусн\S*|минут\S*|рубл\S*|руб|р|бюджет\S*|уложи\S*|максимум|самое|неделю|сегодня|муж\S*|жен[аыуе]|сын\S*|доч\S*|ребен\S*|дет(и|ей|ям)|плит\S*)$/
const ADJECTIVE = /(ый|ий|ой|ая|ое|ее|ые|ие|ого|его|ей|ых|их|ую|юю)$/

/** Reads a wish without a model: by the words the app knows. */
export function readPhrase(phrase: string, products: Ingredient[]): Reading {
  const answer: Answer = { like: [], without: [], budget: 0, minutes: 0, day: '', meal: '' }
  const left: string[] = []
  let text = phrase.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
  const take = (pattern: string, found: (...groups: (string | undefined)[]) => boolean | void) => {
    text = text.replace(new RegExp(`(?<![а-яa-z0-9])${pattern}(?![а-я])`, 'g'), (all, ...groups: (string | undefined)[]) => (found(all, ...groups) === false ? all : ' '))
  }
  const minutes = (n: number) => { answer.minutes = n }
  take(`${UP_TO}полтора часа`, () => minutes(90))
  take(`${UP_TO}полчас(?:а|ика?)?`, () => minutes(30))
  take(`${UP_TO}(?:\\d+ ?[-–] ?)?(\\d+) ?мин(?:ут\\S*|\\.)?`, (_, n) => minutes(Number(n)))
  take(`минут\\S* ${UP_TO}(\\d+)`, (_, n) => minutes(Number(n)))
  take(`${UP_TO}(\\d+) ?час(?:а|ов)?`, (_, n) => minutes(Number(n) * 60))
  take(`${UP_TO}час(?:а|ик|ика)?`, () => minutes(60))
  take(`${UP_TO}(\\d+)(?!\\d| ?(?:${UNIT}))( ?(?:тыс(?:яч\\S*|\\.)?|т\\.? ?р|к(?![а-я])))?( ?(?:руб\\S*|р\\.?(?![а-я])|₽))?`, (all, n, thousands, roubles) => {
    const sum = Number(n) * (thousands ? 1000 : 1)
    if (sum < 500 && !thousands && !roubles && !/дороже|дешевле|уложи|бюджет/.test(all!)) return false
    answer.budget = sum
  })
  take(`${UP_TO}(?:(одн|дв|три|четыр|пят|шест|сем|восем|девят|десят)[уеиьа]* )?тысяч\\S*(?: руб\\S*)?`, (_, n) => { answer.budget = (n ? THOUSANDS[n]! : 1) * 1000 })
  text = text.replace(/не против /g, ' ').replace(/ [-–—] /g, ' . ').replace(/(?<![а-я])(а|но|зато)(?![а-я])/g, '.')

  const tokens = text.match(/[а-яa-z0-9]+|[.,!?;:()]/g) ?? []
  const isControl = (t: string) => [NOT, WANT, SWAP, FAST, NEUTRAL].some((p) => p.test(t))
  const isFood = (name: string) => banFor(name) !== undefined || likeFor(name) !== undefined || find(name, products).id !== ''
  /** How many words from here on are one food; 0 when the word is no food. */
  function foodAt(i: number, unwanted: boolean): number {
    const span = (n: number) => tokens.slice(i, i + n).join(' ')
    for (let n = Math.min(5, tokens.length - i); n > 1; n--) if (products.some((p) => p.id.startsWith('own-') && find(span(n), [p]).id)) return n
    const [first, second] = [tokens[i]!, tokens[i + 1]]
    if (second && !isControl(first) && !isControl(second) && /^[а-я]/.test(second)) {
      const { id, sure } = find(span(2), products)
      const named = isFood(second) && (!isFood(first) || ADJECTIVE.test(first))
      if (id && sure && named || unwanted && named && ADJECTIVE.test(first)) return 2
    }
    return !isControl(first) && isFood(first) ? 1 : 0
  }

  let mode: 'like' | 'without' | 'skip' = 'like'
  /** The foods of this part of the phrase, up to a comma. */
  let here: string[] = []
  let notAfter = false, lastLeft = -2
  const meals = new Set<string>(), days = new Set<string>()
  const endPart = () => {
    // «Рыбу не хочу»: what was taken for a wish is the opposite.
    if (notAfter && here.length > 0) {
      answer.like = answer.like.filter((name) => !here.includes(name))
      answer.without.push(...here.filter((name) => !answer.without.includes(name)))
      mode = 'like'
    }
    here = []
    notAfter = false
  }
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i]!, before = tokens[i - 1] ?? '', after = tokens[i + 1] ?? ''
    if (/^[.,!?;:()]$/.test(word)) {
      endPart()
      if (word !== ',' || mode === 'skip') mode = 'like'
      continue
    }
    const day = DAYS.find((d) => d !== '' && dayWord(d).test(word))
    const meal = Object.keys(MEALS).find((m) => m !== '' && word.startsWith(m))
    const closes = here.length > 0 && /^$|^и$|[.,!?;:()]/.test(after)
    if (closes && LESS.test(word)) {
      notAfter = true
      endPart()
    } else if (closes && MORE.test(word)) {
      const more = here
      answer.without = answer.without.filter((name) => !more.includes(name))
      answer.like.push(...more.filter((name) => !banFor(name)?.tool))
      mode = 'like'
      endPart()
    } else if (NOT.test(word)) {
      if (word !== 'не' || !/^(только|забуд\S*|сложн\S*|долг\S*)$/.test(after)) mode = 'without'
      notAfter ||= NOT_AFTER.test(word) || (word === 'не' && NOT_WANTED.test(after))
      if (word === 'не' && /^(сложн|долг)/.test(after)) { answer.minutes ||= SIMPLE; i++ }
    } else if (WANT.test(word)) {
      // «не хочу» and «не хочу больше».
      if (before !== 'не' && tokens[i - 2] !== 'не') { mode = 'like'; notAfter = false }
    } else if (SWAP.test(word)) {
      const end = tokens.findIndex((t, k) => k > i && /^[.,!?;:()]$/.test(t))
      const rest = tokens.slice(i + 1, end < 0 ? undefined : end)
      // «Рыбу замени на курицу»: the dish to go stands before the word.
      if (word !== 'вместо' && here.length > 0 && !WITH.test(here[0]!) && rest.some((_, k) => foodAt(i + 1 + k, false) > 0)) {
        const gone = here
        answer.like = answer.like.filter((name) => !gone.includes(name))
        here = []
        mode = 'like'
      } else mode = 'skip'
    }
    else if (FAST.test(word)) { if (mode !== 'without') answer.minutes ||= SIMPLE }
    else if (day) days.add(day)
    else if (meal) { meals.add(meal); if (mode === 'skip') mode = 'like' }
    else if (NEUTRAL.test(word)) {
      if (word === 'на' && mode === 'skip') mode = 'like'
      if (/^со?$/.test(word) && /^$|[.,;]/.test(before)) mode = 'like'
      if (/^плит/.test(word) && mode === 'without') answer.without.push('плита')
    } else {
      const n = foodAt(i, mode === 'without')
      if (n > 0) {
        const name = tokens.slice(i, i + n).join(' ')
        if (mode === 'skip') mode = 'like'
        else {
          const tool = banFor(name)?.tool !== undefined
          if (mode === 'without') answer.without.push(name)
          else if (!tool) answer.like.push(name)
          here.push(name)
          notAfter = false
        }
        i += n - 1
      } else {
        if (lastLeft === i - 1) left[left.length - 1] += ` ${word}`
        else left.push(word)
        lastLeft = i
      }
    }
  }
  endPart()
  answer.like = [...new Set(answer.like)]
  answer.without = [...new Set(answer.without)]
  // Only one dish can be changed at a time.
  if (meals.size === 1) answer.meal = [...meals][0]!
  else left.push(...meals)
  if (days.size === 1) answer.day = [...days][0]!
  else left.push(...days)
  return { answer, left }
}
