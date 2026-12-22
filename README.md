# Catnap Coffee

A practice website for an invented cat café. Open [index.html](index.html).

![Home page](preview.png)

- **Menu:** 12 everyday items and four seasonal drinks that change with the date. Tap one for the recipe.
- **Store:** six goods, a basket, vouchers for members and a delivery form.
- **About us:** the café's story, six cat profiles and a membership card.
- **Admin:** the owner changes dishes, prices, goods, cats, page texts and pictures, and previews the shop before saving.

This is a practice shop: no order is sent or charged. The basket and the membership stay in the visitor's browser. To try a member account, sign in with `sam@example.com`.

## Design documents

- [Architecture](docs/ARCHITECTURE.md): the parts, the screens and a review of the weak points
- [Database](docs/DATABASE.md): 23 tables, and the rules they enforce
- [Deployment options](docs/DEPLOYMENT.md): six free hosts compared, and the one recommended

## Run it

You need Node.js 18 or newer. There is nothing to install.

```
ADMIN_PASSWORD="choose-a-long-one" node server/server.js
```

In Windows PowerShell, use `$env:ADMIN_PASSWORD="choose-a-long-one"; node server/server.js`.

Open the shop at `http://localhost:3000` and the admin at `http://localhost:3000/admin`. Changes are kept in `server/data/`. Without a server, `index.html` still opens with the first content, and `admin.html` opens as a demo that saves only in your browser.

To put it on the internet, run it behind a host that provides HTTPS and set `HTTPS=1`. If that host sits in front as a proxy, as most do, also set `TRUST_PROXY=1`, so one stranger guessing passwords cannot lock you out. Leave it off otherwise. The other settings are `PORT`, `HOST` and `DATA_DIR`.

## How it fits together

![The system](docs/system.svg)

![The screens](docs/screens.svg)

![What is stored](docs/data.svg)

This is what runs today. The next step, a real database and a free place to run it, is designed but not built yet.

| Request | Who | What it does |
|---|---|---|
| `GET /` and `GET /admin` | anyone | The pages, with the saved content inside. The admin needs a sign-in to save. |
| `GET /api/content` | anyone | The content as JSON |
| `POST /api/login`, `POST /api/logout`, `GET /api/me` | owner | Sign in, sign out, check |
| `PUT /api/content` | owner | Check and save everything. An out-of-date copy is refused. |
| `POST /api/images` | owner | Save one JPG, PNG or WebP picture, up to 4 MB |

## Files

| Path | What it is |
|---|---|
| `index.html`, `admin.html` | The finished pages, made by the build |
| `server/server.js`, `check.js` | The server, and the rules for what may be saved |
| `source/page.html`, `admin.html` | Layout, styles and behaviour |
| `source/build.py`, `seasons.py`, `cats.py` | Drawings and the first content |
| `docs/` | The design documents, the diagrams and the script that draws them |
| `db/` | The database design (not used by the server yet), and the code that moves today's content into it |
| `tests/` | Checks for the server and both pages |

Rebuild with `python3 source/build.py`. It needs only Python.

Run the checks:

```
npm install playwright
npx playwright install chromium
node tests/run.js
```

They run in Chromium at phone, tablet and desktop sizes. The site has not been checked in Safari.

## Credits

Made with the help of AI tools. The café photo is AI-made. Fonts are Bellefair and Be Vietnam Pro, under the SIL Open Font License in `fonts-licence/`.
