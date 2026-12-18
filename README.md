<p align="center">
  <img src="docs/prepka-en.webp" alt="Prepka: menu, shopping list and cooking plan" width="100%">
</p>

<h1 align="center">Prepka</h1>

<p align="center">
  Meal planning for batch cooking. Plan one week or four,<br>
  see what the groceries will cost and know what to cook, in what order, and what to freeze.
</p>

<p align="center">
  <a href="https://meal-prep-orpin-one.vercel.app"><b>Open the app</b></a>
  &nbsp;·&nbsp;
  <a href="README.ru.md">Русский</a>
</p>

<p align="center"><img src="docs/divider.svg" width="320" alt=""></p>

<p align="center">
  <img src="docs/screens-en.webp" alt="Three phone screens: today's meals, the shopping list, and the cooking plan" width="100%">
</p>

<p align="center"><img src="docs/divider.svg" width="320" alt=""></p>

## Why it exists

I made it for myself. I cook twice a week and do most of the planning on my phone, either in the kitchen or already standing in the shop. The app works in Russian and in English, recipe steps included. Prices are in rubles, collected in Kaliningrad shops and at the market. If you'd rather see dollars or euros, the site converts them at the Bank of Russia rate (the last saved one if it can't reach the bank).

## What it does

- It builds a menu for 1 to 6 people. You say how often you cook (1 to 7 times a week), set a calorie and protein target (or let the site estimate it from your height, weight and age) and a budget. Vegetarian and vegan menus work too.
- It picks from 300 recipes, each with a photo, and scales the portions to fit.
- Allergens, excluded products and missing kitchen equipment are hard limits. That includes traces and things like lactose. A dish that would spoil before the next cooking day is skipped, unless it can be frozen.
- Groceries are counted the way shops sell them. If a recipe needs 100 g of rice you still buy the whole pack, and the leftovers and what you already have at home are taken into account while the menu is being searched. You can correct a pack weight in the prices screen.
- The budget is a soft limit. If the money isn't enough, you get the cheapest menu it found and the amount you're short. It is the cheapest found, not a proven minimum: the search allows up to 5% extra cost to keep the menu varied.

Once the menu exists:

- Swap a dish by swiping. You see how the calories, the protein and the cost of the whole menu change, and the swap applies to every cooking day the dish is in.
- Rebuild a single cooking day, bring back the previous menu, or shift the dates.
- Before a full rebuild, say what's left in the fridge so it isn't bought again.
- Follow a cooking day in order: what to start first, what to do while something bakes, which appliances run in parallel, how to split the food into containers and which portions to freeze. Timers start right from the recipe steps.
- Shopping is split by store section, with progress, and the remaining items can be copied in one tap.
- Add your own products and recipes. They take part in the search like the built-in ones.
- If a dish isn't in the menu, the app says why: an allergen, no equipment, or it won't keep until the cooking day.
- Aim for the target. From 3500 kcal a day the menu adds a second snack. Light dishes get a mark, and from age 60 (when the target comes from the form) or with low activity the menu leans towards them.
- Dark theme, installable on a phone, works offline.

You can try it with a sample plan before signing up. An account is only needed to sync between devices. The calorie numbers come from reference tables, so treat them as estimates. Prices are partly estimated too, and food labels are worth checking on your own for allergies.

## The assistant

A language model reads text in two places: you can paste a recipe as plain text and get the form filled in, and you can describe what you want in the menu in your own words ("more fish, keep it under 4000"). It also answers questions about the menu you already have, like "what's for dinner tomorrow", "how much does it cost" or "when do I cook". Common phrases are parsed by plain rules without any model. Both work in English as well as Russian.

The assistant never lifts an allergen or an exclusion on its own and applies nothing without your confirmation.

There are two ways to run the model, and the app picks the one you have:

- On your device. Qwen3.5-2B runs in the browser through [WebLLM](https://github.com/mlc-ai/web-llm) on WebGPU. It works offline. It is a one-time download of about 1 GB, only after you agree in the settings or in the recipe form. It needs roughly 2 GB of video memory and unloads itself after 60 seconds of idling.
- Through Kilo. Without the on-device model, the text goes to [Kilo Gateway](https://kilo.ai), a free outside service (`nvidia/nemotron-3.5-super-vl:free`). No account or key is needed and the call is made straight from the browser. The free tier has a rate limit, and the form says next to the field that the text leaves your device, so don't type personal details there. A slow or busy service gives a plain message and the text stays in the field.

The on-device model is tried first. If it fails or returns broken JSON, the text can still fall back to Kilo, so don't treat it as a hard privacy guarantee.

![The recipe form filled from pasted text, then a menu wish turned into chips](docs/ai-en.gif)

- Nothing is applied silently. The recipe lands in the normal form and the wish becomes chips you can switch off. You check it, then save or build.
- Without WebGPU and without Kilo the model fields stay visible but can't be used. The assistant still handles what the rules can parse.

I compared both on 15 recipes and 20 wishes with `npm run eval:ai -- --model <id>`, or `--model fixture` to score the saved answers without any network. The Qwen reply time is a separate run.

| Model | Recipes right | Wishes right | Median reply (recipe) |
|---|---|---|---|
| Qwen3.5-2B, on device | 10 of 15 | 19 of 20 | 1 to 5 s, first load 18 s |
| `nvidia/nemotron-3.5-super-vl:free`, Kilo | 14 of 15 | 20 of 20 | 2.2 s |

Kilo is more accurate, so it is the main path. The on-device model stays as the private and offline one.

## How it's built

React, TypeScript and Vite, with Supabase for sign-in and sync (only when sync is turned on) and Vercel for hosting.

The planner runs in the browser, in a Web Worker. It filters out recipes that don't fit, then searches for a cheap and varied menu with simulated annealing. Building a menu uses neither AI nor a server; the model only reads your wishes beforehand.

- `src/planner/` has the search, the portions and the shopping list
- `src/data/` has recipes, products and prices
- `src/app/` has the screens, local storage and sync
- `supabase/schema.sql` has the table and the access rules
- `scripts/` has helpers for photos, icons and the offline build

The tests check the data as well as the code. If a recipe's calories don't match its ingredients, the test run fails. The rules the app must never break are written down in `RULES.md` in Russian: allergens, calories matching the ingredients (R08), a warning when the menu misses the target (R09) and so on, 17 in all. Each one has its own test, and a git hook won't let a commit through while any of them fails.

## Run it locally

```sh
git clone https://github.com/IDKSomeKindOfUser/meal-prep.git
cd meal-prep
npm install
npm run dev
```

`npm test` runs the tests, `npm run rules` makes sure no old rule in `RULES.md` was quietly rewritten, and `npm run build` makes a production build.

## Sync (optional)

Without sync everything stays in your browser. To turn it on, create a Supabase project, run `supabase/schema.sql` in its SQL editor, and put the URL and the publishable key into `.env.local`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_KEY=
```

Don't use the secret key here, because Vite puts these values into the public bundle.

Each user sees only their own rows, and data from one account is never sent under another. If the same thing was edited on two devices, the newer edit wins.

## License

The code is under the [MIT license](LICENSE). The food photos in `public/photos/`, including the ones in the screenshot, belong to their owners and [are not part of it](public/photos/NOTICE.md). Almost all of them come from cooking sites and Pinterest, nine from Wikimedia Commons, and the sources are listed on the `#credits` page of the app.
