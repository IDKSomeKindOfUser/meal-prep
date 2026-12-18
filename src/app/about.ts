/** Products that are not worth naming in a dish description. */
const SKIP = new Set(['water'])

/** Name without notes in brackets and grades like «C1» or «5%». */
const plain = (name: string) => name.replace(/\s*\([^)]*\)/g, '').replace(/\s+\S*\d\S*/g, '').trim()

/**
 * A short description of a dish: its main products by weight, as in «Яйца, куриное филе, перец».
 * Recipes have no written description, and the composition says more than the title does.
 */
export function dishAbout(recipe: { ingredients: { id: string; grams: number }[] }, name: (id: string) => string, max = 4): string {
  const words = recipe.ingredients
    .filter((i) => !SKIP.has(i.id))
    .toSorted((a, b) => b.grams - a.grams)
    .slice(0, max)
    .map((i) => plain(name(i.id)).toLocaleLowerCase())
    .filter((w, i, all) => w && all.indexOf(w) === i)
  const text = words.join(', ')
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}
