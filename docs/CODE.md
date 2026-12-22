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
