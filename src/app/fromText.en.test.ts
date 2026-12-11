import { describe, expect, it } from 'vitest'
import { ingredients } from '../data'
import { DATA } from './enData'
import { draftFromText, find, recipeTask, RECIPE_TASK, RECIPE_TASK_EN } from './fromText'

const products = [...ingredients.values()]
const draft = (rows: unknown[], more = {}, text = '') => draftFromText({ name: 'Dinner', portions: 2, rows, spices: [], cooking: '', ...more }, text, products)
const idOf = (name: string) => find(name, products).id

const TEXT = `Spicy chicken noodles, serves 4.
1 lb chicken breast, 8 oz spaghetti, 2 tbsp soy sauce, 3 cloves of garlic, 1 red bell pepper, 2 eggs,
1 tsp curry powder, 1 tsp black pepper, sesame seeds, salt.

Fry the chicken with the garlic for 10 minutes.
Bake in the oven with the noodles.`
const ANSWER = {
  name: 'Spicy chicken noodles', portions: 4, cooking: 'Fry the chicken with the',
  rows: [
    { name: 'chicken breast', amount: 1, unit: 'lb' }, { name: 'spaghetti', amount: 8, unit: 'oz' }, { name: 'soy sauce', amount: 2, unit: 'tbsp' },
    { name: 'garlic', amount: 3, unit: 'clove' }, { name: 'red bell pepper', amount: 1, unit: 'pcs' }, { name: 'eggs', amount: 2, unit: 'pcs' },
    { name: 'black pepper', amount: 1, unit: 'tsp' }, { name: 'curry powder', amount: 1, unit: 'tsp' },
    { name: 'parsley', amount: 0, unit: 'to taste' },
  ],
  spices: ['salt', 'black pepper', 'sesame seeds', 'cumin'],
}

describe('a recipe out of an English text', () => {
  it('finds products, weight, allergens, hot food and tools', () => {
    const d = draftFromText(ANSWER, TEXT, products)
    expect(d.rows.map((r) => [r.id, r.amount])).toEqual([['chicken', '454'], ['noodle', '227'], ['soy', '30'], ['garlic', '3'], ['pepper', '150'], ['egg', '2']])
    expect(d.rows[0]).toMatchObject({ source: 'chicken breast, 1 lb' })
    expect(d.rows[0]).not.toHaveProperty('doubt')
    expect(d.spices.split(', ').sort()).toEqual(['black pepper', 'curry powder', 'sesame seeds'])
    expect(d.spiceAllergens).toEqual(['sesame', 'mustard'])
    expect(d.spicy).toBe(true)
    expect([...d.tools].sort()).toEqual(['духовка', 'плита'])
    expect(d.portions).toBe('4')
    expect(d.steps).toBe('Fry the chicken with the garlic for 10 minutes.\nBake in the oven with the noodles.')
  })

  it('knows every product of the catalog by its English name', () => {
    expect(products.filter((p) => idOf(DATA[p.name]!) !== p.id).map((p) => [p.id, idOf(DATA[p.name]!)])).toEqual([])
  })

  it('leaves the product empty when the catalog has only one that sounds alike', () => {
    for (const name of ['almond milk', 'soy milk', 'oat milk', 'rice flour', 'almond flour', 'butter', 'cream cheese', 'sour cream', 'egg noodles', 'rice noodles', 'chicken stock', 'chicken liver',
      'fish sauce', 'peanuts', 'peanut oil', 'pine nuts', 'almond butter', 'nutmeg', 'coconut', 'coconut oil', 'eggplant', 'watermelon', 'sweet potato', 'cauliflower rice', 'black pepper', 'chili pepper',
      'sun-dried tomatoes', 'corn tortilla', 'tomato sauce', 'pineapple', 'bean sprouts', 'smoked salmon', 'garlic powder', 'mayonnaise', 'gluten-free pasta', 'vegan cheese', 'sesame seeds', 'sardines in oil'])
      expect([name, idOf(name)]).toEqual([name, ''])
  })

  it('tells near products apart', () => {
    const ids = { 'peanut butter': 'pbutter', 'sesame oil': 'sesoil', 'olive oil': 'oil', 'coconut milk': 'coconut', 'lactose-free milk': 'milk', milk: 'cowmilk', 'rice vinegar': 'vinegar', 'apple cider vinegar': 'vinegar',
      'ground beef': 'bmince', 'chicken thighs': 'thigh', 'turkey thigh': 'turkey', 'napa cabbage': 'peking', 'spring onions': 'greens', 'cherry tomatoes': 'tomato', 'tomato paste': 'tpaste', 'canned tomatoes': 'ctomato',
      'green beans': 'gbeans', chickpeas: 'chickpea', 'bread crumbs': 'crumbs', 'all-purpose flour': 'flour', 'flour tortillas': 'tortilla', prawns: 'shrimp', courgette: 'zucchini', walnuts: 'nuts', 'cottage cheese': 'cottage' }
    expect(Object.fromEntries(Object.keys(ids).map((name) => [name, idOf(name)]))).toEqual(ids)
    expect(find('cheddar cheese', products)).toEqual({ id: 'cheese', sure: false })
  })

  it('marks allergens of spices and hot food, but not words that look like them', () => {
    const d = (spice: string) => draft([{ name: 'rice', amount: 100, unit: 'g' }], { spices: [spice] })
    for (const [name, list] of Object.entries({ 'garam masala': ['mustard'], mayonnaise: ['mustard', 'eggs'], pistachios: ['nuts'], tahini: ['sesame'], 'sour cream': ['milk'], 'Worcestershire sauce': ['fish'], 'crushed peanuts': ['peanuts'],
      nutmeg: [], 'coconut flakes': [], 'coconut cream': [], paprika: [] })) expect([name, d(name).spiceAllergens]).toEqual([name, list])
    expect(d('cayenne').spicy).toBe(true)
    expect(d('chilli flakes').spicy).toBe(true)
    expect(d('paprika').spicy).toBe(false)
    expect(draft([{ name: 'rice', amount: 100, unit: 'g' }], {}, 'Not spicy rice').spicy).toBe(false)
  })

  it('marks a product the text does not mention and keeps the oven out of an air fryer', () => {
    const d = draft([{ name: 'rice', amount: 1, unit: 'cup' }, { name: 'shrimp', amount: 100, unit: 'g' }], {}, 'A cup of rice. Air fry it.')
    expect(d.rows.map((r) => /В тексте/.test(r.doubt ?? ''))).toEqual([false, true])
    expect(d.tools).toEqual(['аэрогриль'])
  })

  it('asks the model in the language of the text', () => {
    expect(recipeTask(TEXT)).toBe(RECIPE_TASK_EN)
    expect(recipeTask('Рис 100 г, соус Tabasco')).toBe(RECIPE_TASK)
    expect(RECIPE_TASK_EN.system + JSON.stringify(RECIPE_TASK_EN.schema)).not.toMatch(/[а-яё]/i)
  })
})
