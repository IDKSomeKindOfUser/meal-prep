/** English words for reading a recipe out of a text. The Russian ones are in fromText.ts. */

/** Like `NAMES`: the first match wins. `null`: not in the catalog, though it sounds like a product that is. */
export const NAMES_EN: [string | null, RegExp][] = [
  ['ctomato', /\b(canned|tinned|crushed)\b.* tomato|\bcans? of\b.* tomato|\btomato(es)? in\b|\btomato(es)? can(ned|s)?\b/],
  ['vegmix', /\bfrozen mix\b|\b(mixed|frozen) vegetables\b|\bvegetable mix\b/],
  ['milk', /\blactose free milk\b/], ['coconut', /\bcoconut milk\b/], ['pbutter', /\bpeanut butter\b/], ['sesoil', /\bsesame oil\b/],
  ['soymince', /\bsoya? (mince|protein|chunks)\b|\btextured (soy|vegetable)|\btvp\b/], ['soy', /\bsoya? sauce\b|\bshoyu\b/],
  ['crisp', /\bcrisp ?breads?\b/], ['crumbs', /\bbread ?crumbs?\b|\bpanko\b/], ['bfat', /\bbeef\b.* fat\b|\bsuet\b|\btallow\b/],
  [null, /\b(vegan|gluten free|dairy free|egg free|plant based|substitute|replacer)\b/],
  [null, /\b(broth|stock|bouillon|soup|liver|gizzards?|hearts?|wings?|drumsticks?|quail|duck|smoked|sausages?|bacon|ham|salami|jerky|roe|caviar)\b/],
  [null, /\b(almond|oat|soya?|rice|cashew|hazelnut|hemp|condensed|evaporated|powdered|dried|dry|goat s?|goats|chocolate) milk\b|\bmilk powder\b|\bcoconuts?\b/],
  [null, /\b(almond|corn|rice|buckwheat|rye|oat|chickpea|spelt|whole ?wheat|wholemeal|whole ?grain|tapioca|potato|gram|nut|lentil) flour\b|\bcorn ?(meal|flakes|syrup|tortillas?|oil|chips|bread|dogs?)\b/],
  [null, /\b(egg|rice|glass|soba|udon|buckwheat|zucchini|courgette|shirataki|cellophane) (noodles?|pasta|vermicelli|spaghetti)\b|\b(soba|udon|vermicelli)\b|\brice (paper|cakes?|crackers?|wine|pudding)\b|\bpasta sauce\b/],
  [null, /\b(cream|goats?|goat s|ricotta|blue|processed) cheese\b|\b(cream|creme|butter|ghee|margarine|custard|jam|jelly|preserves|mayo|mayonnaise|mustard|juice|sauerkraut|kimchi|cauliflower|brussels?|seaweed|leeks?|ginger|tahini|pesto|balsamic|wine)\b/],
  [null, /\b(fish|oyster|hoisin|hot|worcestershire|teriyaki|tomato|pepper|chill?i|bbq|apple) sauce\b|\bfish\b(?! \(|.*salmon)/],
  [null, /\b(pickled|pickles?)\b|\bsun dried\b|\bdried (mushrooms?|tomato|tomatoes|apples?|bananas?|\w*berries|parsley|dill|cilantro|coriander|herbs?|onions?|garlic)\b/],
  [null, /\b(garlic|onion) (powder|salt|granules)\b|\bpeanuts?\b|\bpine nuts?\b|\b(almond|cashew|hazelnut|walnut|nut) (butter|oil|extract)\b|\bsesame\b|\bchestnuts?\b/],
  [null, /\b(black|white|ground|cayenne|chill?i|hot|crushed|cracked|lemon|sichuan|szechuan|jalape\w*( o)?) peppers?\b|\bpepper (flakes|corns?)\b|\bchill?i(s|es)?\b|\bpeppercorns?\b/],
  [null, /\b(soya?|coffee|vanilla|cocoa) beans?\b|\bbean (sprouts?|paste)\b|\b(split|sugar snap|black eyed) peas\b|\bsweet potato(es)?\b|\bwhite chocolate\b|\bchocolate spread\b/],
  ['cottage', /\bcottage cheese\b/], ['cheese', /\bcheese\b/], ['yogurt', /\byogh?urt\b/], ['kefir', /\bkefir\b/], ['cowmilk', /\bmilk\b(?! chocolate)/],
  ['tpaste', /\btomato (paste|puree|concentrate)\b/], ['ketchup', /\bketchup\b/], ['tomato', /\btomato(es)?\b/], ['gochu', /\bgochujang\b/], ['tofu', /\btofu\b/], ['hummus', /\bhou?mm?[ou]us?s\b|\bhummus\b/],
  ['vinegar', /\bvinegar\b/], ['oil', /(?<!\bin )\boil\b/], ['starch', /\bcorn ?flour\b|\bcorn ?starch\b|\bstarch\b/],
  ['tortilla', /\btortillas?\b/], ['lavash', /\blavash\b/], ['bread', /\b(bread|toast|baguette)\b/], ['flour', /\bflour\b/], ['semolina', /\bsemolina\b/],
  ['noodle', /\bnoodles?\b|\bspaghetti\b/], ['pasta', /\b(pasta|macaroni|penne|fusilli|rigatoni|farfalle)\b/], ['rice', /\brice\b/], ['buckw', /\bbuckwheat\b/], ['bulgur', /\bbulg[ua]r\b/], ['couscous', /\bcouscous\b/], ['millet', /\bmillet\b/], ['oats', /\boats?\b|\boatmeal\b/],
  ['gbeans', /\b(green|string|french) beans?\b/], ['chickpea', /\bchickpeas?\b|\bgarbanzos?\b/], ['beans', /\bbeans?\b/], ['lentr', /\bred lentils?\b/], ['lentg', /\blentils?\b/], ['peas', /\bpeas\b/], ['corn', /\bcorn\b|\bsweetcorn\b/],
  ['egg', /\beggs?\b/], ['turkey', /\bturkey\b/], ['thigh', /\bthighs?\b/], ['chicken', /\bchicken\b/], ['bmince', /\b(ground|minced) beef\b|\bbeef (for )?mince\b/], ['beef', /\bbeef\b/], ['pork', /\bpork\b/],
  ['salmsalt', /\bsalted (salmon|trout)\b|\blox\b/], ['pink', /\bpink salmon\b|\bchum\b/], ['salmon', /\bsalmon\b|\btrout\b/], ['shrimp', /\bshrimps?\b|\bprawns?\b/],
  ['peking', /\b(chinese|napa) cabbage\b/], ['cabbage', /\bcabbage\b/], ['iceberg', /\biceberg\b/], ['broccoli', /\bbroccoli\b/], ['spinach', /\bspinach\b/], ['daikon', /\bdaikon\b|\bmooli\b/],
  ['greens', /\b(spring|green) onions?\b|\bscallions?\b|\bchives\b|\bparsley\b|\bdill\b|\bcilantro\b|\bfresh coriander\b|\bcoriander leaves\b|\bherbs\b/], ['onion', /\bonions?\b/], ['garlic', /\bgarlic\b/], ['carrot', /\bcarrots?\b/], ['potato', /\bpotato(es)?\b/],
  ['pepper', /\b(bell|sweet) peppers?\b|\bpeppers?\b|\bcapsicums?\b/], ['cucumber', /\bcucumbers?\b/], ['zucchini', /\bzucchinis?\b|\bcourgettes?\b/], ['mush', /\bmushrooms?\b|\bchampignons?\b/],
  ['lemon', /\blemons?\b/], ['banana', /\bbananas?\b/], ['apple', /\bapples?\b/], ['mandarin', /\bmandarins?\b|\btangerines?\b|\bclementines?\b/], ['berries', /\b\w*berr(y|ies)\b|\bcherr(y|ies)\b/], ['dates', /\bdates?\b/],
  ['honey', /\bhoney\b/], ['sugar', /\bsugar\b/], ['nuts', /\bnuts?\b|\b(walnut|almond|hazelnut|cashew)s?\b/], ['choc', /\bchocolate\b/], ['water', /(?<!\bin )\bwater\b/],
]

/** Words that do not change the product. */
export const HARMLESS_EN = /^(fillets?|breasts?|boneless|skinless|large|medium|small|big|fresh|freshly|chopped|diced|sliced|minced|peeled|grated|shredded|cooked|boiled|raw|ripe|firm|hard|plain|all|purpose|long|grain|wheat|durum|vegetable|sunflower|greek|rolled|lean|loin|tenderloin|shoulder|frozen|canned|tinned|cans?|drained|rinsed|thin|thinly|finely|roughly|cloves?|heads?|bunch|handful|kidney|yellow|the|and|for|with|their|own|red bell)$/

export const SALT_EN = /^((sea|kosher|table|fine|coarse) )*salt( (and|to) .*)?$/
/** Spices that a recipe often measures in spoons: they are no products of the catalog. */
export const DRY_EN = /^((ground|dried|freshly|fresh|smoked|sweet|hot|crushed|cracked|whole|red|bay) )*((black|white|cayenne) pepper|peppercorns?|curry( powder)?|garam masala|cumin|turmeric|paprika|oregano|thyme|rosemary|basil|cinnamon|nutmeg|cloves|cardamom|allspice|ground coriander|coriander seeds?|cayenne|chill?i (powder|flakes)|pepper flakes|(garlic|onion) powder|italian seasoning|sesame seeds?|baking (powder|soda)|leaf|leaves)$/

/** `[grams or null, unit of the Russian rules]` of what the English task allows. */
export const UNITS_EN = {
  g: 'г', kg: 'кг', ml: 'мл', l: 'л', pcs: 'шт', tbsp: 'ст.л.', tsp: 'ч.л.', cup: 'стакан', clove: 'зубчик', pack: 'упаковка', oz: 'г', lb: 'г', 'to taste': 'по вкусу',
} as const
export const GRAMS_EN: Record<string, number> = { oz: 28.35, lb: 453.6 }

export const SYSTEM_EN = `You list the products of a recipe. Answer with JSON only: {"name", "portions", "rows", "spices", "cooking"}.
name: the name of the dish. portions: the number of servings, 0 if not given.
rows: all products, those in the cooking steps too, each one once: {"name": product, "amount": number, "unit": unit}. name: together with what makes it different (chicken breast, tomato paste). unit: ${Object.keys(UNITS_EN).join(', ')}. No amount given: amount 0, unit "to taste".
spices: salt, pepper and dry spices, names only.
cooking: the first five words of the cooking steps, word for word.
Example. Text: "Omelette for two. 4 eggs, half a cup of milk, 2 tbsp flour, cheese, salt and paprika. Whisk the eggs with the milk, add grated cheese and fry."
Answer: {"name":"Omelette","portions":2,"rows":[{"name":"eggs","amount":4,"unit":"pcs"},{"name":"milk","amount":0.5,"unit":"cup"},{"name":"flour","amount":2,"unit":"tbsp"},{"name":"cheese","amount":0,"unit":"to taste"}],"spices":["salt","paprika"],"cooking":"Whisk the eggs with the"}`
