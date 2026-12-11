/** English phrases are put into Russian words, and those are read as any other phrase. The words need no cases: only their stems are looked at. */

/** «en, en = ru». Foods, so that «nut allergy» and «nut-free» can be told from «my allergy». The first English form is the one shown to the user. */
const FOODS = `
nuts, tree nuts = орехи
walnuts = грецкие орехи
almonds = миндальные орехи
hazelnuts = лесные орехи
cashews, cashew nuts = орехи кешью
pistachios, pecans, macadamia nuts, brazil nuts, pine nuts = орехи
almond milk = миндальное молоко
peanuts = арахис
peanut butter = арахисовая паста
fish = рыба
red fish, salmon = лосось
pink salmon, chum = горбуша
trout = форель
lightly salted salmon, smoked salmon, salted salmon = слабосоленый лосось
shrimp, prawns = креветки
seafood, shellfish, crustaceans, crabs, lobsters, crayfish = морепродукты
milk, cow's milk, cow milk, cows milk = молоко
lactose-free milk, lactose free milk = безлактозное молоко
dairy, dairy products, milk products = молочное
lactose = лактоза
gluten = глютен
wheat = пшеница
eggs, egg whites, egg yolks = яйца
soy, soya, soybeans = соя
soy sauce, soya sauce = соевый соус
soy milk, soya milk = соевое молоко
soy mince, soya mince = соевый фарш
tofu = тофу
sesame, sesame seeds = кунжут
sesame oil = кунжутное масло
mustard = горчица
meat = мясо
chicken = курица
chicken breasts, chicken fillet, chicken breast fillet = куриная грудка
chicken thighs = куриное бедро
turkey, turkey mince, ground turkey = индейка
poultry = курица и индейка
beef = говядина
beef mince, minced beef, ground beef = говяжий фарш
beef kidney fat, beef fat = говяжий жир
pork, pork tenderloin = свинина
lamb, mutton = баранина
duck = утка
rice, long-grain rice = рис
rice noodles = рисовая лапша
rice cakes, crispbread = хлебцы
rice vinegar, vinegar = уксус
apple vinegar, apple cider vinegar = яблочный уксус
buckwheat = гречка
bulgur = булгур
couscous = кускус
millet = пшено
semolina = манка
oats, rolled oats, oatmeal = овсянка
porridge = каша
pasta, durum wheat pasta, macaroni = макароны
spaghetti = спагетти
noodles, wheat noodles = лапша
flour, wheat flour = мука
bread, white bread, toast = хлеб
breadcrumbs = панировочные сухари
lavash, wraps, flatbread = лаваш
tortilla, wheat tortilla = тортилья
potatoes = картошка
mashed potatoes, mash = пюре
onions = лук
green onions, spring onions, herbs, fresh herbs, cilantro, coriander, parsley, dill = зелень
carrots = морковь
peppers, bell peppers = перец
black pepper = черный перец
tomatoes = помидоры
tomatoes in their own juice, canned tomatoes = томаты в собственном соку
tomato paste = томатная паста
cucumbers = огурцы
zucchini, courgettes = кабачок
broccoli = брокколи
cauliflower = цветная капуста
cabbage = капуста
chinese cabbage, napa cabbage = пекинская капуста
spinach = шпинат
daikon, daikon radish, radishes = редька
garlic = чеснок
mushrooms = грибы
iceberg lettuce, lettuce = айсберг
peas, green peas = горошек
corn, sweetcorn = кукуруза
corn starch, cornstarch, starch = крахмал
beans, kidney beans, red beans = фасоль
green beans = стручковая фасоль
chickpeas = нут
hummus = хумус
lentils, green lentils, brown lentils = чечевица
red lentils = красная чечевица
legumes, pulses = бобовые
vegetables, veggies, veg = овощи
vegetable mix, mixed vegetables = овощная смесь
fruit = фрукты
lemons = лимон
bananas = бананы
apples = яблоки
mandarins, tangerines = мандарины
berries = ягоды
strawberries = клубника
raspberries = малина
blueberries = голубика
cherries = вишня
dates = финики
coconut = кокос
coconut milk = кокосовое молоко
cottage cheese, curd = творог
cream cheese = сливочный сыр
cheese = сыр
yogurt, yoghurt = йогурт
kefir = кефир
sour cream = сметана
cream = сливки
butter = сливочное масло
oil, vegetable oil = масло
mayonnaise, mayo = майонез
honey = мед
sugar = сахар
ketchup = кетчуп
gochujang = кочхуджан
chocolate, dark chocolate = шоколад
sweets, sweet, something sweet = сладкое
desserts = десерт
water = вода
sausages = сосиски
soup = суп
pilaf, plov = плов
shakshuka = шакшука
omelette, omelet = омлет
scrambled eggs, fried eggs = яичница
syrniki = сырники
cutlets = котлеты
meatballs = фрикадельки
salad = салат
casserole, bakes = запеканка
baked goods, baking = выпечка
curry = карри
shawarma = шаурма
shashlik, kebabs = шашлык
lagman = лагман
kharcho = харчо
ukha = уха
shchi = щи
tacos = тако
pancakes = оладьи
pudding = пудинг
smoothies = смузи
sandwiches = сэндвич
nuggets = наггетсы
quesadillas = кесадилья
enchiladas = энчиладас
goulash = гуляш
pizza = пицца
sushi = суши
sashimi = сашими
burgers, hamburgers = бургер
cheeseburgers = чизбургер
hot dogs = хот дог
dumplings = пельмени
manti = манты
khinkali = хинкали
borscht, borsch, borshch = борщ
solyanka = солянка
okroshka = окрошка
ramen = рамен
pho = фо бо
tom yum = том ям
lasagna, lasagne = лазанья
risotto = ризотто
paella = паэлья
steak = стейк
stroganoff, beef stroganoff = бефстроганов
cabbage rolls = голубцы
fries, french fries = картошка фри
caesar, caesar salad = цезарь
olivier, olivier salad = оливье
falafel = фалафель
khachapuri = хачапури
pies = пирог
samsa = самса
cakes = торт
pastry = пирожное
cheesecake = чизкейк
tiramisu = тирамису
ice cream = мороженое
spicy, spicy food, spicy dishes, hot food = острое
oven = духовка
air fryer = аэрогриль
stove, hob, cooker = плита
`

/** The rest, with no forms made up: «en, en = ru». Nothing after the sign: the word is left out. */
const WORDS = `
allergic to, allergy to, allergies to = аллергия на
allergic, allergy, allergies, allergen, allergens, anaphylaxis, anaphylactic = аллергия
intolerant to, intolerant of, intolerance to, intolerance of, sensitive to, sensitivity to, can't tolerate, don't tolerate = непереносимость на
intolerant, intolerance, intolerances, sensitivity = непереносимость
coeliac, celiac, coeliac disease, celiac disease = целиакия
because of, due to, because = ,
no, without, hate, avoid, avoiding, tired of, sick of, fed up with, bored of, bored with, free of, skip, no more, have no, has no, we have no, never, dislike = без
remove, exclude, leave out = исключи
except, except for, apart from = кроме
don't want, not want, don't need = не хочу
don't like, not like, don't love, can't stand = не люблю
don't eat, not eat, never eat = не ем
can't, can't eat, can't have, must not, must not eat, should not eat, should not have = нельзя
don't have, out of, run out of, ran out of = нет
not, don't = не
nothing = ничего
not spicy, non spicy, not too spicy, not very spicy, less spicy, nothing spicy, mild = не острое
broken, broke, not working, don't work, not work, out of order = сломалась
swap, replace, switch, substitute, change = замени
instead of = вместо
instead =
with = с
for, at = на
on, in = в
or = или
and, as well as, plus = и
but, so, then, although = но
want, wants, would like, i'd like, we'd like, fancy, craving, feel like = хочу
like, love, prefer, enjoy = люблю
eat, eats, eating = ем
give me, give us, let's have = давай
add = добавь
make, do = сделай
more, lots of, a lot of, plenty of, extra = больше
less, fewer, less of, not much, not so much = меньше
more often = чаще
less often = поменьше
no more than, not more than, up to, under, within, at most, maximum, max, below = до
less than, fewer than = меньше
cheaper than = дешевле
budget, budget of, spend, spend up to = бюджет
spend no more than, spend less than, spend under = бюджет до
cheap, cheaper, inexpensive, budget friendly = недорого
quick, quickly, fast, easy, simple, faster, quicker, simpler, easier = быстро
quick and easy, fast and easy, quick and simple = быстро
no time to cook, no time = некогда
something, anything = что-нибудь
suggest, recommend, what should i cook, what should we cook, what should i eat, what should i make, what can i cook, what can i make, what can i eat, what could i cook, what to cook, what to eat, what to make, any ideas, any idea, any suggestions, ideas = посоветуй
don't know what to cook, don't know what to eat, don't know what to make, don't know = не знаю
what, what's, what is, which = что
what's for, what is for = что на
how many, how much = сколько
how to cook, how to make, how do i cook, how do i make = как готовить
how = как
why = почему
where, where's = где
when, when's = когда
cost, costs, price = стоит
cook, cooking, prepare = готовить
next = следующий
is there, are there, is there any, are there any, do we have, do i have = есть ли
recipe for, recipe = рецепт
kcal, calories, calorie, cal = ккал
protein, proteins = белок
fat, fats = жиры
carbs, carbohydrates = углеводы
roubles, rouble, rubles, ruble, rub = рублей
money = деньги
minutes, minute, mins, min = минут
half an hour, half hour, a half hour = полчаса
an hour and a half, one and a half hours, hour and a half, 1.5 hours = полтора часа
an hour, one hour, hour, hours = час
thousand = тысяч
a thousand, one thousand = тысяча
two thousand = две тысячи
three thousand = три тысячи
four thousand = четыре тысячи
five thousand = пять тысяч
six thousand = шесть тысяч
seven thousand = семь тысяч
eight thousand = восемь тысяч
nine thousand = девять тысяч
ten thousand = десять тысяч
times = раз
week, weekly, weeks, every day, daily = неделя
day, days = день
menu = меню
food, dish, dishes, meal, meals = блюда
breakfast = завтрак
breakfasts = завтраки
lunch = обед
lunches = обеды
dinner, supper = ужин
dinners, suppers = ужины
snack = перекус
snacks = перекусы
tonight = сегодня ужин
today = сегодня
tomorrow = завтра
day after tomorrow, the day after tomorrow = послезавтра
monday, mondays, mon = понедельник
tuesday, tuesdays, tue, tues = вторник
wednesday, wednesdays, wed = среда
thursday, thursdays, thu, thurs = четверг
friday, fridays, fri = пятница
saturday, saturdays, sat = суббота
sunday, sundays = воскресенье
vegetarian, veggie = вегетарианское
son = сын
daughter = дочь
child, kid, kids, children = дети
husband = муж
wife = жена
hello, hi, hey = привет
good morning = доброе утро
good evening = добрый вечер
good afternoon, good day = добрый день
thanks, thank you, thanks a lot, thank you very much = спасибо
bye, goodbye = пока
weather = погода
joke, jokes = анекдот
news = новости
poem = стих
song = песня
exchange rate = курс валют
how are you, how's it going = как дела
who are you = кто ты
what's your name, what is your name = как тебя зовут
what can you do = что ты умеешь
what time is it = который час
how old are you = сколько тебе лет
all = все
only = только
also = тоже
very, really = очень
a, an, the, i, i'm, im, i've, i'll, i'd, we, we're, we've, you, he, she, it, it's, they, is, are, am, be, been, was, were, does, did, will, would, can, could, should, have, has, had, having, got, get, please, pls, some, any, both, my, our, your, his, her, their, of, that, this, these, those, there, to, me, us, just, too, about, much, than, severe, serious, bad, strong, severely, highly, canned, frozen =
`

const parse = (list: string): [string[], string][] => list.trim().split('\n').map((line) => {
  const [en, ru] = line.split('=') as [string, string]
  return [en.split(',').map((w) => w.trim()), ru.trim()]
})
/** The other number of a word: «egg» for «eggs» and the other way round. */
function otherNumber(word: string): string {
  if (/ies$/.test(word)) return word.replace(/ies$/, 'y')
  if (/(ch|sh|x|[^aeiou]o)es$/.test(word)) return word.replace(/es$/, '')
  if (/s$/.test(word)) return word.slice(0, -1)
  if (/[^aeiou]y$/.test(word)) return word.replace(/y$/, 'ies')
  return word + (/(ch|sh|x|[^aeiou]o)$/.test(word) ? 'es' : 's')
}

/** Around a food, till all the words are in place. */
const OPEN = '‹', CLOSE = '›'
const WORD_OF = new Map<string, string>(), ENGLISH_OF = new Map<string, string>()
for (const [list, food] of [[WORDS, false], [FOODS, true]] as const) {
  for (const [forms, ru] of parse(list)) {
    if (food && !ENGLISH_OF.has(ru)) ENGLISH_OF.set(ru, forms[0]!)
    for (const en of forms) if (!WORD_OF.has(en)) WORD_OF.set(en, food ? OPEN + ru + CLOSE : ru)
  }
}
// Only now, so that no form takes the place of a word of its own. «Hot» is no «hots».
for (const [forms, ru] of parse(FOODS)) for (const en of forms) if (!WORD_OF.has(otherNumber(en))) WORD_OF.set(otherNumber(en), OPEN + ru + CLOSE)

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const byLength = (a: string, b: string) => b.length - a.length
const inEnglish = (words: Iterable<string>) =>
  new RegExp(`(?<![a-zа-я0-9])(${[...words].sort(byLength).map((w) => escape(w).replace(/[ -]/g, '[ -]+')).join('|')})(?:'s)?(?![a-zа-я0-9']|-free)`, 'g')
const ALL = inEnglish(WORD_OF.keys())
/** «Gluten-free» is told apart from «gluten» later. */
const BEFORE_FREE = new RegExp(ALL.source.replace('|-free)', ')'), 'g')
const RUSSIAN = new RegExp(`(?<![а-я])(${[...ENGLISH_OF.keys()].sort(byLength).join('|')})(?![а-я])`, 'g')

const FOOD = `${OPEN}[^${CLOSE}]*${CLOSE}`
const ITEM = `(?:(?:[a-z]+ )*${FOOD}|[a-z]+)`
const ALLERGY = /al+er?g|intoleran|coeliac|celiac|anaphyla|sensitiv/
/** What is said of a food before the allergy is named: «no pork, nut allergy». */
const ABOUT_FOOD = /(?<![а-я])(без|не|нет|хочу|люблю|больше|меньше|добавь|исключи|нельзя|кроме|ем|давай|сделай|на|с)$/

/** `names`: dishes and products by their English names, with the Russian word to look for. */
export function toRussian(text: string, names: [string, string][] = []): string {
  if (!/[a-z]/i.test(text)) return text
  let said = text.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d+(?:\.\d+)?) ?k(?![a-z])/g, (_, n: string) => String(Math.round(Number(n) * 1000)))
    .replace(/(\d)-(?=[a-z])/g, '$1 ')
    .replace(/(?<=[a-z]) ?(?:\/|&) ?(?=[a-z])/g, ' and ')
    .replace(/\bal+er?g(ic|y|ies|ys)\b/g, (_, end: string) => `allerg${end === 'ic' ? 'ic' : 'y'}`).replace(/\b(allergic to) ?: ?([^.!?]*)/g, (_, to: string, foods: string) => `${to} ${foods.replaceAll(';', ',')}`)
    .replace(/\b(?:can ?not|can'?t)\b/g, "can't").replace(/\b(?:(?:do|does|did) not|(?:do|does|did)n'?t)\b/g, "don't")
    .replace(/\b(?:is|are|was|wo|would|should|must|could|has|have)n'?t\b/g, 'not')
    // What the dish is replaced with stands after «на».
    .replace(/\b(swap|replace|change|switch|substitute)\b([^.,!?;]*)/g, (_, verb: string, rest: string) =>
      verb + (/\b(for|to)\b/.test(rest) ? rest.replace(/\bto\b/, 'for') : rest.replace(/\b(with|by)\b/, 'for')))
  const own = new Map(ALLERGY.test(said) ? [] : names.map(([en, ru]): [string, string] => [en.toLowerCase().trim(), ru.toLowerCase()]).filter(([en]) => /[a-z]/.test(en) && !WORD_OF.has(en)))
  const word = (all: string, en: string) => own.get(en) ?? WORD_OF.get(en.replace(/[ -]+/g, ' ')) ?? WORD_OF.get(en) ?? all
  // «Gluten-free» first, or the food would be gone from its place.
  said = said.replace(/([a-z]+(?:[ -][a-z]+)?)-free(?![a-z])/g, (all, food: string) => {
    if (WORD_OF.has(`${food}-free milk`) && new RegExp(`${escape(all)} milk`).test(said)) return all
    // «Dairy-free and gluten-free»: the «and» is no part of the food.
    const cut = WORD_OF.has(food) || own.has(food) ? 0 : food.indexOf(' ') + 1
    return `${food.slice(0, cut)}без ${food.slice(cut).replace(BEFORE_FREE, word)}`
  })
  said = said.replace(own.size > 0 ? inEnglish([...WORD_OF.keys(), ...own.keys()]) : ALL, word)
  said = said.replace(/\s+/g, ' ').replace(/ (?=[.,!?;:])/g, '').trim()
    .replace(new RegExp(`(${FOOD}) free(?![a-z])`, 'g'), 'без $1')
    // «Nut and egg allergy» is «аллергия на орехи и яйца».
    .replace(new RegExp(`(${ITEM}(?:(?:, (?:и |или )?| и | или )${ITEM})*) (аллергия|непереносимость)(?! на(?![а-я]))`, 'g'), (_, foods: string, what: string, at: number, whole: string) => {
      const comma = ABOUT_FOOD.test(whole.slice(0, at).trim()) ? foods.lastIndexOf(', ') + 2 : 0
      return comma === 1 || comma === 0 ? `${what} на ${foods}` : `${foods.slice(0, comma)}${what} на ${foods.slice(comma)}`
    })
  return said.replaceAll(OPEN, '').replaceAll(CLOSE, '').replace(/^[ ,]+/, '').replace(/\s+/g, ' ').trim()
}

/** Words of a phrase that was put into Russian, to be shown to the user. */
export const toEnglish = (text: string): string => text.replace(RUSSIAN, (ru) => ENGLISH_OF.get(ru)!)
