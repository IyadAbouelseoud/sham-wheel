# SPEC — "لِف العجلة" · بوث بلاد الشام (Cultural Day, AOU · 1 Dec 2026)

A spin-the-wheel quiz game for the Levant booth (سوريا · لبنان · فلسطين · الأردن). Each player spins the wheel, gets **one** question from the section it lands on, answers out loud, and the **host** judges it. Runs on iPad (Safari) and a laptop (Chrome). Booth has internet (no offline mode needed). No prizes, no login, no score history.

UI language: **Arabic (RTL)**. This spec is in English; player-facing strings are given in Arabic.

Name: **"لِف العجلة"** (set in content.json `title`).

---

## 1. Tech stack

- Plain **HTML + CSS + vanilla JS**, no framework, no build step. Hosted on GitHub Pages in its own repo (`tahhan-omar/sham-wheel`, name is a placeholder), separate from `wein-alghard`.
- One-page app: `index.html`, `style.css`, `game.js`.
- All questions live in `data/content.json` — Omar edits it without touching code.
- The wheel is drawn as **SVG** generated from the content (so it is sharp on any screen and its segments follow the sections automatically).
- **Only two sounds:** a celebration sound for a correct answer and a different sound for a wrong answer / time out. Generated with the Web Audio API (no audio files). No spin ticks, no timer ticks.
- Font: Tajawal (body) + a display font for titles, bundled locally in `fonts/`.

```
/index.html
/style.css
/game.js
/data/content.json
/fonts/...
/README.md
```

---

## 2. Player flow

```
[Wheel screen] --spin--> [Section reveal 1.5s] --> [Question + timer] --host ✅/❌ or time out--> [Answer reveal] --"لاعب جديد"--> [Wheel screen]
```

1. **Wheel screen (start / attract):** title, a big wheel, a pointer at the top, and a big button **"لِف!"**. Tapping the wheel itself also spins it. Light idle motion (the wheel slowly rocks / glows) so it attracts people.
2. **Spin:** ~4 s, fast start, ease-out stop (silent). The result is decided **before** the animation (random section, weighted equally between sections), and the wheel is rotated to land in the middle-ish of a segment of that section (random offset inside the segment, never on a border). Button disabled while spinning.
3. **Section reveal (~1.5 s):** the landed segment pulses, then a big card with the section icon + title: "🗣️ تحدي اللهجات" or "😀 خمّن المثل".
4. **Question screen:**
   - Dialect: label "شو يعني؟" + the word in very large type.
   - Proverb: label "خمّن المثل" + the emojis in very large type.
   - Optional `country` tag (e.g. "سوريا") shown small, if filled in.
   - Timer: **30 s for a dialect word, 60 s for a proverb** (per-section value in content.json). Shown as a ring/bar + seconds. Last 10 s: turns red (no sound).
   - Host buttons: **✅ صح** and **❌ غلط**, smaller, in a bottom corner (they are for the host, not the player). Plus a tiny **"تخطّي"** link that swaps in another question from the same section without counting (for a bad/unclear item).
5. **Answer reveal:**
   - Pressing ✅ → verdict "صح!" + confetti (stars, stitches, olive leaves) + correct sound.
   - Pressing ❌ or the timer running out → the same answer screen with **no verdict text and no confetti**; only the wrong sound tells it apart. (No separate wrong / timeout designs.)
   - In all cases the correct answer is shown big: dialect → the meaning; proverb → the proverb text, plus its `meaning` line if filled in.
   - Pressing ✅/❌ early stops the timer and reveals immediately.
   - Big button **"لاعب جديد"** → back to the wheel.
6. **Idle reset:** on the answer screen, if nobody touches for **30 s**, go back to the wheel. The question screen never auto-resets (the timer handles it).

---

## 3. Wheel rules

- Segments come from the sections in content.json that have **at least one item**. Sections are repeated alternately to fill the wheel: with 2 sections → **8 segments** (4 each, alternating); with 3 sections → 9 segments (3 each). General rule: `segments = ceil(8 / N) * N`.
- Each section has its own color + icon + short title shown in its segments.
- Adding a third section later = adding one object to `sections` in content.json. No code change.

## 4. No-repeat rule

- Each section keeps a shuffled "bag" of its items. A question is drawn from the bag; when the bag is empty, it is reshuffled (and the first new item must differ from the last one shown).
- Bags are saved in `localStorage` (wrapped in try/catch) so a page reload at the booth doesn't restart the cycle. Staff panel can reset them.
- Skipped items go back into the bag.

---

## 5. Data format — `data/content.json`

```json
{
  "title": "لِف العجلة",
  "sections": [
    {
      "id": "dialect",
      "title": "تحدي اللهجات",
      "icon": "🗣️",
      "color": "#E4572E",
      "prompt": "شو يعني؟",
      "seconds": 30,
      "items": [
        { "q": "الكلمة", "answer": "معناها", "country": "سوريا" }
      ]
    },
    {
      "id": "proverb",
      "title": "خمّن المثل",
      "icon": "😀",
      "color": "#2E86AB",
      "prompt": "خمّن المثل",
      "seconds": 60,
      "items": [
        { "q": "🐪🚶‍♂️", "answer": "نص المثل", "meaning": "معناه (اختياري)", "country": "" }
      ]
    }
  ]
}
```

- `q` and `answer` are required; `country` and `meaning` are optional (empty = hidden).
- Items with an empty `q` or `answer` are ignored.

## 6. Robustness

- If content.json fails to load or has no valid items at all, the game runs with a small built-in demo set and shows a red "DEMO" badge on the wheel screen.
- Content is validated on load; problems are listed in the staff panel (e.g. "dialect item 7: missing answer").

## 7. Staff panel

Long-press the top-left corner for 3 s (or **F2** on a laptop):
- sound on/off
- number of items per section + how many left in each bag
- reset the no-repeat bags
- force the next spin to a specific section (for testing)
- content validation warnings

## 8. Device behavior

- Works in **landscape and portrait** (wheel scales to the shorter side) — it will run on an iPad, which may be held either way.
- Prevent double-tap zoom, text selection, long-press menus, pull-to-refresh on iPad.
- Very large type for the word/emojis — readable from ~2 m by people in the queue.
- Respects `prefers-reduced-motion` (shorter spin, no confetti).

## 9. Out of scope

- Scoring across players, leaderboards, prizes.
- The third section's content/design (only the data slot exists).
- Editing content from inside the game.

## 10. Order of work

1. Content template (`data/content.json`) → Omar starts filling it in.
2. Design — **approved: version 1 ("الليوان الشامي")** on the design canvas: dialect screens = walnut + brass + Damascene inlay wheel + ablaq arch; proverb screens = Bedouin tent with shemagh band, tatreez side panels with cypress, keffiyeh-framed centre panel, olive branches. Fonts: Aref Ruqaa (display) + IBM Plex Sans Arabic (UI), bundled locally.
3. Build, then test on iPad + laptop.

---

## 11. Robustness rules (after Codex review)

**One transition per question.** Each round is a small state machine: `wheel → spinning → section → question → answer → wheel`. The first accepted action on a question (✅ / ❌ / تخطّي / timeout) locks it; everything after is ignored. A host press counts only if it happens before the deadline; at or after the deadline, the timeout wins. Each round has an id; timers, animation callbacks and sounds from an old round are ignored. Tapping the wheel and the "لِف!" button go through one `spin()` guard. "لاعب جديد" and the idle reset go through one guard too. Any touch on the answer screen restarts its 30 s idle timer.

**Timer.** The deadline is stored as a timestamp when the question first appears, and the display is recomputed from the clock. No special handling for screen lock / background — normal browser behavior.

**Skip.** The replacement question gets the full section time; the skipped one records nothing. Skipped items are deferred: they go back only after the unseen items of the current cycle are used. "تخطّي" is disabled when the section has no other item available (e.g. a section with 1 item). A section with one item may repeat between players.

**Bags.** At the start of a new cycle, the last shown item is excluded from the first draw if there is an alternative. Saved per section with a fingerprint of that section's valid content; if the content changed or the saved data is broken, that bag is rebuilt. If storage is unavailable, bags live in memory and the staff panel says so.

**Wheel geometry.** Valid sections are spread alternately over equal segments: 0 sections → DEMO (no wheel math); 1 → 8 segments; 2 → 8 (45°, 4 each); 3 → 9 (40°, 3 each). Pick a section with equal odds, then one of its segments with equal odds, then a landing angle inside the middle half of that segment, using the same angle reference as the SVG and the top pointer. The landed segment is highlighted (also with reduced motion).

**Validation.** `q` and `answer` must be non-empty after trimming. Section ids must be unique; `seconds` must be a positive integer (otherwise the section falls back to its default: 30 for dialect, 60 for proverb, 30 for others); invalid color → a default palette color. Empty optional fields are hidden; duplicates and wrong types are warnings shown in the staff panel with their position in the file. The question/answer screens use `title`, `prompt`, `q`, `answer`, `meaning` the same way for every section, so a third section works without code.

**Audio.** The AudioContext is created/resumed on the first real spin tap (no spin sound). It is retried on later taps after a lock or unmute. Results always show immediately even if sound fails; late sounds from an old round never play.

**Orientation.** Rotating only re-lays out the screen; round state, chosen segment, question and deadline are kept. Host buttons must stay reachable in both orientations with Safari's bars visible. Baseline is a normal Safari tab.

**Text.** Question and answer wrap fully and never push "لاعب جديد" / host buttons off screen (font scales down for long text). Emoji-only questions are shown in reading order: **the first emoji in the file appears on the right** (RTL). Emoji sequences are never split when wrapping. Mixed Arabic/Latin text is isolated (`dir="auto"` / `<bdi>`).

**Staff panel.** Long-press is cancelled if the finger moves or lifts early. Resetting bags and forcing a section are available only on the wheel screen; a forced section is used once by the next spin and then cleared.

**Network.** The booth has internet. All content and fonts are loaded and validated before "لِف!" is enabled. No service worker / offline caching.
