# Catnap Coffee

A practice website for an invented cat café. Open [index.html](index.html).

![Home page](preview.png)

- **Menu:** 12 everyday items and four seasonal drinks that change with the date. Tap one for the recipe.
- **Store:** six goods, a basket, vouchers for members and a delivery form.
- **About us:** the café's story, six cat profiles and a membership card.

Nothing is sent or charged. The basket and the membership stay in the visitor's browser. To try a member account, sign in with `sam@example.com`.

## Files

| Path | What it is |
|---|---|
| `index.html` | The finished site, made by the build |
| `source/page.html` | Layout, styles and behaviour |
| `source/build.py`, `seasons.py`, `cats.py` | Drawings, menu, goods and cat profiles |
| `tests/` | Browser checks |

Rebuild with `python3 source/build.py`. It needs only Python.

Run the checks with Node.js:

```
npm install playwright
npx playwright install chromium
node tests/run.js
```

They run in Chromium at phone, tablet and desktop sizes. The site has not been checked in Safari.

## Credits

Made with the help of AI tools. The café photo is AI-made. Fonts are Bellefair and Be Vietnam Pro, under the SIL Open Font License in `fonts-licence/`.
