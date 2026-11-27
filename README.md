# لِف العجلة — بوث بلاد الشام

Spin-the-wheel quiz for the Levant booth (Syria · Lebanon · Palestine · Jordan) at AOU Cultural Day, 1 Dec 2026.
Full spec: [`docs/SPEC.md`](docs/SPEC.md).

## Files
- `index.html`, `style.css`, `game.js` — the game (plain HTML/CSS/JS, no build step)
- `data/content.json` — **all questions**: edit this file only to change words / proverbs
- `img/` — scene artwork (SVG) from the approved design
- `fonts/` — Aref Ruqaa + IBM Plex Sans Arabic (SIL Open Font License)

## Editing questions (`data/content.json`)
- Dialect item: `{ "q": "الكلمة", "answer": "المعنى", "country": "سوريا" }`
- Proverb item: `{ "q": "🧱🧱 👂", "answer": "نص المثل", "meaning": "", "country": "" }`
  - Emojis are read right-to-left: **the first emoji you type shows on the right.** A space makes a small gap between groups.
- `country` and `meaning` are optional (empty = hidden).
- Adding a third section = add one more object to `sections` (with `label` for the wheel, `seconds`, `color`, `kind`: `word` or `emoji`, `scene`: `arch` or `tent`).

## Run
Must be served (not opened as a file):

    python3 -m http.server 8000     →  http://localhost:8000

Or GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.

## At the booth
- Staff panel: long-press the top-left corner for 3 s (or **F2** on a laptop): sound on/off, questions left in the cycle, reset the no-repeat cycle, force the next section, content warnings.
- Host buttons: ✅ صح / ❌ غلط / تخطّي السؤال. Time running out counts as wrong.
- The answer screen goes back to the wheel after 30 s with no touch.
