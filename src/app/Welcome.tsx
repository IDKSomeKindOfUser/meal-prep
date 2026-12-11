import { recipes } from '../data'
import { SHOWN_SLOTS } from '../planner/types'
import { DishPicture } from './DishPicture'
import { SLOT } from './labels'

const EXAMPLE = {
  breakfast: recipes.find((r) => r.type === 'breakfast')!,
  lunch: recipes.filter((r) => r.type === 'main')[0]!,
  dinner: recipes.filter((r) => r.type === 'main')[1]!,
  snack: recipes.find((r) => r.type === 'snack')!,
}

/** The example is an ordinary day, without a second snack. */
const isBase = (slot: string): slot is keyof typeof EXAMPLE => slot in EXAMPLE

export function Welcome() {
  return (
    <>
      <header>
        <h1 tabIndex={-1}>Что есть на этой неделе</h1>
        <p className="sub">Укажите норму, ограничения и бюджет. Меню соберётся из блюд, которые можно приготовить заранее.</p>
        <a className="go" href="#settings">Заполнить настройки</a>
        <p className="sub">Пример дня:</p>
      </header>
      <ul className="meals" aria-label="Пример дня">
        {SHOWN_SLOTS.filter(isBase).map((slot) => (
          <li key={slot} className={`dish${slot === 'lunch' ? ' big' : ''}`} data-slot={slot}>
            <div>
              <h2>{EXAMPLE[slot].name}</h2>
              <p>{SLOT[slot]}</p>
            </div>
            <DishPicture recipe={EXAMPLE[slot]} />
          </li>
        ))}
      </ul>
    </>
  )
}
