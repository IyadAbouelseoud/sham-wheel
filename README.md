# دولاب الحكواتي · The Storyteller's Wheel

Levant booth wheel game for AOU Cultural Day (1 Dec 2026). Fork of Omar's sham-wheel (spin engine, fair landing, no-repeat bags, staff panel) with a new booth-styled experience.

- 3 spins per visitor. Slices: لهجة (tap the picture that matches Teta's word), مَثَل (finish the proverb), صندوق الدنيا (free stamp).
- Nobody fails: a miss says «قرّبت!», a second miss highlights the right answer. Everyone ends with a booth-money note.
- Edit words and proverbs in `data/content.json` (`dialect`, `dialectHard`, `proverbs`).
- **Staff panel:** long-press the top-left corner 3 s (or F2): sound, peep-box bonus notes, hard words deck, money stock per note (default 3 of the 6 sheets), undo last awards, force next slice, reset.
- Serve the folder (GitHub Pages or `python3 -m http.server`). Works on iPad (landscape + portrait) and laptops.
