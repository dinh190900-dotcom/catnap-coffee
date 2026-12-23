# Catnap Coffee

An invented cat café: a website for visitors, a phone app for members, an admin page for the owner, and a small server.

![Home page](preview.png)

![The phone app: home, order, basket, following an order, a cat task, the card](app-preview.png)

- **Menu:** 12 everyday items and four seasonal drinks that change with the date. Choose one for the recipe.
- **Store:** six products, a basket, vouchers for members and a delivery form.
- **About us:** the café's story, six cat profiles and a membership card.
- **Phone app:** members order for the table, to take away or to the door. They earn vouchers with small cat tasks, and each member level has its own promotions.
- **Admin:** the owner signs in to change dishes, prices, products, cats, page texts and pictures, and previews the shop before saving.

This is a practice shop: no order is sent or charged. The basket and the membership stay in the visitor's browser.

## Try it

**Online:** [website](https://dinh190900-dotcom.github.io/catnap-coffee/) · [phone app](https://dinh190900-dotcom.github.io/catnap-coffee/app.html) · [admin page](https://dinh190900-dotcom.github.io/catnap-coffee/admin.html). Each visitor gets a demo of their own: changes stay in their browser.

**Without installing anything:** open `dist/index.html` for the shop, `dist/app.html` for the phone app and `dist/admin.html` for the admin page. In this demo, the admin page saves only in your browser.

**With the server:** you need [Node.js](https://nodejs.org) 18 or newer.

```
npm run demo
```

Open the shop at `http://localhost:3000`, the phone app at `http://localhost:3000/app` and the admin page at `http://localhost:3000/admin`. Changes are kept in `server/data/`.

### Test accounts

| Account | Where                                     | Email               | Password                                              |
| ------- | ----------------------------------------- | ------------------- | ----------------------------------------------------- |
| Member  | Shop, **Sign in**. App, **I have a card** | `sam@example.com`   | None. Members have no password in this practice shop. |
| Owner   | Admin page                                | `admin@example.com` | `sleepy-cats-2026`                                    |

All pages have a button that fills the account in.

These accounts are public, so they protect nothing. The server refuses the owner's test password when other computers can reach it, and `npm run demo` answers only to the computer that runs it, even through a tunnel.

## Run it for real

```
ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="choose-a-long-one" npm start
```

In Windows PowerShell, use `$env:ADMIN_EMAIL="you@example.com"; $env:ADMIN_PASSWORD="choose-a-long-one"; npm start`.

| Setting          | Meaning                                                                                                                  | If you leave it out                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `ADMIN_EMAIL`    | The owner's email                                                                                                        | `admin@example.com`                       |
| `ADMIN_PASSWORD` | The owner's password, 10 characters or more                                                                              | A new one is made and shown at each start |
| `PORT`, `HOST`   | Where the server listens                                                                                                 | `3000`, only on this computer             |
| `DATA_DIR`       | Where the content and pictures are kept                                                                                  | `server/data/`                            |
| `HTTPS=1`        | Set it when the site has HTTPS. The sign-in cookie then never travels without it, and browsers use only HTTPS for a year | Off                                       |
| `TRUST_PROXY=1`  | Set it only behind a host's proxy, so one stranger guessing passwords cannot lock you out                                | Off                                       |

## Change it

```
npm install                       tools for building and testing
npm run watch                     builds dist/ after every change in src/
npx playwright install chromium   once, for the tests
npm test                          all checks, in a real browser
npm run format                    tidies the code
```

| Folder             | What is in it                                                              |
| ------------------ | -------------------------------------------------------------------------- |
| `src/shop/`        | The shop: HTML, styles and scripts                                         |
| `src/app/`         | The phone app for members. `rules.json` holds levels, tasks and promotions |
| `src/admin/`       | The admin page                                                             |
| `src/shared/`      | Scripts that the pages share                                               |
| `src/drawings/`    | Every drawing, as an SVG file                                              |
| `src/content.json` | The first menu, products, cats and texts                                   |
| `build/`           | Turns `src/` into `dist/`                                                  |
| `dist/`            | The finished pages. Made by the build, so do not edit them                 |
| `server/`          | The server. It uses no packages                                            |
| `db/`              | The database design, not used by the server yet                            |
| `tests/`           | Checks for the shop, the app, the admin page, the server and the database  |
| `docs/`            | The guides below                                                           |

## Documents

- [Guide to the code](docs/CODE.md): where things are, and how to make common changes
- [Architecture](docs/ARCHITECTURE.md): the parts, the screens and a review of the weak points
- [Database](docs/DATABASE.md): 23 tables, and the rules they enforce
- [Deployment options](docs/DEPLOYMENT.md): six free hosts compared, and the one recommended
- [Test report](docs/test-report.xlsx): 373 test cases for functions, UI, performance, security and whole journeys, a user acceptance test, and the 45 bugs they found, all fixed

The checks run in Chromium at phone, tablet and desktop sizes. The site has not been checked in Safari or with a screen reader.

## Credits

Made with the help of AI tools. The café photo is AI-made. Fonts are Bellefair and Be Vietnam Pro, under the SIL Open Font License in `src/assets/fonts/licence/`.
