<p align="center">
  <img src="docs/prepka-en.webp" alt="Prepka: menu, shopping list and cooking plan" width="100%">
</p>

<h1 align="center">Prepka</h1>

<p align="center">
  A meal planner that builds a menu for one week or four,<br>
  then a shopping list and a cooking plan to go with it.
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

I made it for myself. I cook twice a week and do most of the planning on my phone, either in the kitchen or already standing in the shop. The app works in Russian and in English, recipe steps included. I collected the prices in rubles in Kaliningrad shops and at the market. If you'd rather see dollars or euros, the site converts them at the Bank of Russia rate for the day.

## What it does

You enter your calorie target (or let the site estimate it), what you can't eat, how often you cook and how much you want to spend. Vegetarian and vegan menus work too. It picks from 300 recipes, each with a photo, and scales the portions to fit.

Allergens, excluded products and missing kitchen equipment are hard limits, and the planner never breaks them. It also won't plan a dish that would spoil before the next cooking day. Budget works differently: if the money isn't enough, you get the cheapest menu it found and the amount you're short.

Groceries are counted the way shops sell them. If a recipe needs 100 g of rice, you still buy the whole pack, and in a four week plan the rest goes into the following weeks.

Besides that, you can:

- swap a dish and see how the calories and the bill change
- tell it what's still in the fridge before a rebuild, so you don't buy it again
- follow a cooking day in order, with timers inside the recipe steps
- add your own recipes and correct the prices
- see which dishes are light and which are heavy (if you're over 60 or don't move much, the menu leans towards the light ones)
- switch to a dark theme
- install it on a phone and use it offline

You only need an account to sync between devices. The calorie numbers come from reference tables, so treat them as estimates.

## The AI part

Two things use a language model: you can paste a recipe as plain text and get the form filled in, and you can describe what you want in the menu in your own words ("more fish, keep it under 4000"). Both work in English as well as Russian.

There are two ways to run it, and the app picks the one you have:

- **On your device.** Qwen3.5-2B runs in the browser through [WebLLM](https://github.com/mlc-ai/web-llm) on WebGPU. Your text never leaves the phone or laptop and it works offline. It is a one-time download of about 1 GB, only after you agree in the settings or in the recipe form. It needs roughly 2 GB of video memory and unloads itself after 60 seconds of idling.
- **Through Kilo.** Without the on-device model, the text goes to [Kilo Gateway](https://kilo.ai), a free outside service (`nvidia/nemotron-3.5-super-vl:free`). No account or key is needed, the call is made straight from the browser, and the free tier allows 200 requests an hour per IP. The form says so next to the field, so don't type personal details there. A slow or busy service gives a plain message and the text stays in the field.

![The recipe form filled from pasted text, then a menu wish turned into chips](docs/ai-en.gif)

I compared both on 15 recipes and 20 wishes with `npm run eval:ai` (answers are cached, so a rerun needs no network):

| Model | Recipes right | Wishes right | Median reply (recipe) |
|---|---|---|---|
| Qwen3.5-2B, on device | 10 of 15 | 19 of 20 | 1 to 5 s, first load 18 s |
| `nvidia/nemotron-3.5-super-vl:free`, Kilo | 14 of 15 | 20 of 20 | 2.2 s |

Kilo is more accurate, so it is the main path. The on-device model stays as the private and offline one.

- Nothing is applied silently. The recipe lands in the normal form and the wish becomes chips you can switch off. You check it, then save or build.
- Without WebGPU and without Kilo both features stay hidden and everything else works the same.

## How it's built

React, TypeScript and Vite, with Supabase for sign-in and sync and Vercel for hosting.

The planner runs in the browser, in a Web Worker. It filters out recipes that don't fit, then searches for a cheap and varied menu with simulated annealing. Building a menu uses neither AI nor a server; the model only reads your wishes beforehand.

- `src/planner/` has the search, the portions and the shopping list
- `src/data/` has recipes, products and prices
- `src/app/` has the screens, local storage and sync
- `supabase/schema.sql` has the table and the access rules
- `scripts/` has helpers for photos, icons and the offline build

The tests check the data as well as the code. If a recipe's calories don't match its ingredients, the test run fails. The rules the app must never break, like allergens or how portions are rounded, are written down in `RULES.md` in Russian. Each one has its own test, and a git hook won't let a commit through while any of them fails.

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

If the same thing was edited on two devices, the newer edit wins.

## License

The code is under the [MIT license](LICENSE). The food photos in `public/photos/`, including the ones in the screenshot, belong to their owners and [are not part of it](public/photos/NOTICE.md).
