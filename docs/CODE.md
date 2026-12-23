# Guide to the code

[All documents](README.md)

The pages are plain HTML, CSS and JavaScript modules, with no framework. One tool, esbuild, joins the modules into one script for each page. The server uses only what comes with Node.js.

## The shop: `src/shop/`

```
index.html          puts the page together from the parts below
pages/              Home, Menu, Store, About us
partials/           navigation, footer, logo
windows/            basket, account, and the window for a dish, product or cat
styles/             one file for each part; main.css lists them in order
scripts/
  main.js           starts everything: begin reading here
  content.js        what the shop sells, and the delivery price
  season.js         which season's drinks show today
  pictures.js       the owner's photo if there is one, else a drawing
  validation.js     messages beside the form fields
  stepper.js        the − 1 + control
  other-tabs.js     keeps two open tabs the same
  pages/            shelves, page texts, moving between pages, the background patterns
  windows/          opening and closing, the Back button, dish, product, cat profile
  basket/           basket.js and vouchers.js hold the rules; the other two draw them
  members/          the member card, signing in and joining
```

## The phone app: `src/app/`

```
rules.json          levels, promotions, cat tasks, waiting times: change these without code
index.html          the empty frame, and the drawings
app-worker.js       keeps a copy, so that the app opens without a connection
styles/             one file for each screen
scripts/
  main.js           starts everything: begin reading here
  navigation.js     addresses such as #/cats/miso, and sheets such as #/order!item/latte
  html.js           writes markup and makes every value safe
  clock.js          the time, and "Try it as at 2:20 pm"
  cats.js           who sits where, and the tasks
  art.js            drawings and icons
  rules/            levels, vouchers, prices, opening hours: only calculations, no screen
  data/             the member, the basket, orders and photos, kept on the phone
  screens/          one file for each screen
```

Each screen is a function that returns its markup. When something changes, `render()` draws the screen again and keeps the focus and the scroll position. A button names its action with `data-do="place-order"`, and the action has the same name in the screen's `actions`.

The menu, prices, cats and opening hours come from the same content as the website, so the owner changes them once.

**Practice only:** orders are not sent, and their steps follow the clock. A real café needs orders, vouchers and the barista's code on the server, because a phone can be changed by its owner.

## The admin page: `src/admin/`

```
index.html, partials/   login page, editor, preview, "Sign in again"
styles/
scripts/
  main.js               starts the login page, then the lists
  list.js               tabs, search, order of items
  busy.js, notice.js    "Saving…", and messages with Undo
  session/              signing in and out, and calls to the server
  content/              reading, saving, pictures, and the fields of each form
  form/                 builds a form from those fields, and checks it
  editors/              the window for one item, the page texts, the preview
```

## The server: `server/`

| File               | What it does                                                   |
| ------------------ | -------------------------------------------------------------- |
| `index.js`         | Starts the server and answers errors                           |
| `config.js`        | Reads the settings                                             |
| `api.js`           | Everything under `/api/`, listed in one table                  |
| `auth.js`          | The owner's sign-in, sessions and the limit on guessing        |
| `validate.js`      | The rules for what may be saved                                |
| `content-store.js` | Reads and writes the content, and recovers from a damaged file |
| `uploads.js`       | Saves pictures                                                 |
| `pages.js`         | Sends the pages with the content inside, and their files       |
| `http.js`          | Reading requests, sending answers, security headers            |

| Request               | Who           | What it does                                                                        |
| --------------------- | ------------- | ----------------------------------------------------------------------------------- |
| `GET /`, `GET /admin` | Anyone        | The pages. The admin page shows only the login until the owner signs in.            |
| `GET /api/content`    | Anyone        | The content as JSON, hidden items included. They are in the source of the page too. |
| `GET /api/me`         | Anyone        | Says whether this browser is signed in                                              |
| `POST /api/login`     | Our own pages | `{ "email", "password" }`. Five tries a minute.                                     |
| `POST /api/logout`    | Our own pages | Ends the session                                                                    |
| `PUT /api/content`    | Owner         | Checks and saves everything. An out-of-date copy is refused.                        |
| `POST /api/images`    | Owner         | Saves one JPG, PNG or WebP picture, up to 4 MB                                      |

## Common changes

| To change                                                           | Edit                                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Colours and basic text sizes                                        | `src/shop/styles/base.css`                                                                                    |
| The first menu, prices, cats and texts                              | `src/content.json`. Once the server has run, use the admin page instead: its saved copy is in `server/data/`. |
| A drawing                                                           | The file in `src/drawings/`. Dishes, products and cats use the name in their `art` field.                     |
| The labels beside a drink                                           | `src/drawings/labels.json`                                                                                    |
| Vouchers                                                            | `src/shop/scripts/basket/vouchers.js`                                                                         |
| The most of one product in a basket, all sizes and colours together | `MAX_EACH` in `src/shop/scripts/basket/basket.js`                                                             |
| The test accounts                                                   | `src/test-accounts.json`                                                                                      |

**A new drawing:** save `src/drawings/menu/espresso.svg` with `viewBox="0 0 200 236"`. After the next build, the admin page offers it under Picture.

**A new field for a dish,** such as calories:

1. Add it to `fields` and `blank` in `src/admin/scripts/content/kinds.js`. The form draws itself.
2. Add its rule to `checkDish` in `server/validate.js`. A field without a rule is not saved. Dishes that
   were saved before have no value yet, so give the rule one, such as `dish.calories ?? 0`. Without it, the
   server cannot read its own older file.
3. Give the dishes in `src/content.json` a value.
4. Show it in `src/shop/scripts/windows/dish.js`.

## Before a real shop uses it

- Orders are not sent anywhere. The last step is `placeOrder` in `src/shop/scripts/basket/delivery-form.js`.
- Members are a demo: an email alone opens a card, and the cards stay in the visitor's browser.
- There is one owner account, and signing in again is needed after a restart.

The [architecture review](ARCHITECTURE.md) and the [deployment options](DEPLOYMENT.md) say what to do about each.
