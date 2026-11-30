/* دولاب الحكواتي — Levant booth wheel game
   Built on Omar's sham-wheel engine ideas (fair landing, no-repeat bags, round guards, staff panel). */
'use strict';
const $ = s => document.querySelector(s);
const stage = $('#stage');
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const IMG = n => `img/${n}.webp`;
const store = {
  get(k, d) { try { const v = localStorage.getItem('dwl.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dwl.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------------- layout: fixed canvas scaled to fit ---------------- */
function layout() {
  const vw = innerWidth, vh = innerHeight;
  const r = vh / vw, cls = r > 1.7 ? 'M' : r > 1.1 ? 'P' : 'L';
  stage.className = cls;
  const W = cls === 'L' ? 1600 : 1000, H = cls === 'M' ? 2000 : cls === 'P' ? 1500 : 1000;
  const s = Math.min(vw / W, vh / H);
  stage.style.transform = `translate(${(vw - W * s) / 2}px,${(vh - H * s) / 2}px) scale(${s})`;
}
stage.addEventListener('scroll', () => { stage.scrollLeft = 0; stage.scrollTop = 0; });
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 200)); layout();

/* ---------------- settings, stock ---------------- */
const NOTES = {
  lb: { v: 10, ar: '١٠ ليرة لبنانية', en: '10 Lebanese Lira', per: 12 },
  sy: { v: 5, ar: '٥ ليرة سورية', en: '5 Syrian Lira', per: 9 },
  ps: { v: 25, ar: '٢٥ جنيه فلسطيني', en: '25 Palestine Pound', per: 6 },
  jo: { v: 50, ar: '٥٠ دينار أردني', en: '50 Jordanian Dinar', per: 3 }
};
const CTRY = { 'سوريا': 'sy', 'لبنان': 'lb', 'فلسطين': 'ps', 'الأردن': 'jo' };
const CTRY_EN = { sy: 'Syria', lb: 'Lebanon', ps: 'Palestine', jo: 'Jordan' };
const DEFAULT_SHEETS = 3;
const S = Object.assign({ sound: true, bonusBox: false, hard: false, sheets: DEFAULT_SHEETS }, store.get('settings', {}));
let stock = store.get('stock', null);
function resetStock(sheets) { stock = {}; for (const k in NOTES) stock[k] = NOTES[k].per * sheets; store.set('stock', stock); }
if (!stock) resetStock(S.sheets);
const saveS = () => store.set('settings', S);
let awardLog = store.get('awards', []);

function drawNote(perfect) {
  const keys = Object.keys(NOTES).filter(k => stock[k] > 0);
  if (!keys.length) return null;
  const w = keys.map(k => stock[k] * (perfect && (k === 'ps' || k === 'jo') ? 2 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
  for (; i < keys.length - 1; i++) { r -= w[i]; if (r < 0) break; }
  const k = keys[i]; stock[k]--; store.set('stock', stock);
  awardLog.push({ k, t: Date.now() }); awardLog = awardLog.slice(-40); store.set('awards', awardLog);
  return k;
}

/* ---------------- audio (Web Audio, no files) ---------------- */
let AC = null;
function actx() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
function pluck(f, t0 = 0, dur = 1.2, vol = .35) {
  if (!S.sound || !AC) return;
  const sr = AC.sampleRate, len = Math.floor(sr * dur), buf = AC.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / f)); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
  for (let i = N; i < len; i++) d[i] = (d[i - N] + d[i - N + 1]) * .497;
  const src = AC.createBufferSource(), g = AC.createGain(), lp = AC.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2600; src.buffer = buf; g.gain.value = vol;
  src.connect(lp).connect(g).connect(AC.destination); src.start(AC.currentTime + t0);
}
function thump(t0 = 0, f = 90, vol = .7) {
  if (!S.sound || !AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + t0;
  o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + .12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .35);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .4);
}
function tick() {
  if (!S.sound || !AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = 'triangle'; o.frequency.value = 1400; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .04);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .05);
}
const HIJAZ = [293.7, 311.1, 370, 392, 440, 466.2, 523.3, 587.3];
const sfx = {
  win() { [0, 2, 3, 4, 7].forEach((n, i) => pluck(HIJAZ[n], i * .09, 1.4, .3)); thump(0, 80, .5); thump(.18, 120, .35); },
  soft() { pluck(HIJAZ[4] / 2, 0, .9, .22); pluck(HIJAZ[3] / 2, .14, .9, .2); },
  stamp() { thump(0, 70, .9); },
  box() { [0, 1, 2, 3, 4, 5, 6, 7].forEach((n, i) => pluck(HIJAZ[n] * 2, i * .06, 1, .18)); },
  big() { [0, 2, 4, 7, 4, 7].forEach((n, i) => pluck(HIJAZ[n] * (i > 3 ? 2 : 1), i * .1, 1.6, .3)); [0, .25, .5, .62, .75].forEach(t => thump(t, 85, .45)); }
};

/* ---------------- content ---------------- */
let C = null, demo = false;
const DEMO = {
  title: 'دولاب الحكواتي', spinsPerPlayer: 3,
  dialect: [{ q: 'دغري', answer: 'على طول', en: 'Straight ahead', country: 'سوريا', pic: 'w_daghri' }, { q: 'لِز', answer: 'زحّ شوي', en: 'Scoot over', country: 'فلسطين', pic: 'w_liz' }, { q: 'كحتة', answer: 'بخيل', en: 'Stingy', country: 'الأردن', pic: 'w_ka7teh' }],
  dialectHard: [], proverbs: [{ q: 'الجار قبل …', answer: 'الدار', decoys: ['الفطور', 'السيارة'], pic: 'p_jar' }]
};
const warnings = [];
function validate(c) {
  const ok = x => x && typeof x.q === 'string' && x.q.trim() && typeof x.answer === 'string' && x.answer.trim();
  ['dialect', 'dialectHard', 'proverbs'].forEach(k => {
    c[k] = (Array.isArray(c[k]) ? c[k] : []).filter((x, i) => { if (!ok(x)) { warnings.push(`${k} #${i + 1}: missing q/answer`); return false; } return true; });
  });
  c.proverbs = c.proverbs.filter((x, i) => { if (!Array.isArray(x.decoys) || x.decoys.length < 2) { warnings.push(`proverbs #${i + 1}: needs 2 decoys`); return false; } return true; });
  if (c.dialect.length < 3 || !c.proverbs.length) throw new Error('too little content');
  c.spinsPerPlayer = Math.max(1, Math.min(5, +c.spinsPerPlayer || 3));
  return c;
}

/* ---------------- no-repeat bags ---------------- */
const fp = arr => arr.map(x => x.q).join('|');
function bag(name, items) {
  const key = 'bag.' + name, f = fp(items);
  let b = store.get(key, null);
  if (!b || b.f !== f || !Array.isArray(b.left)) b = { f, left: [], last: null };
  if (!b.left.length) { let idx = shuffle(items.map((_, i) => i)); if (idx.length > 1 && idx[0] === b.last) idx.push(idx.shift()); b.left = idx; }
  const i = b.left.shift(); b.last = i; store.set(key, b); return items[i];
}
const dialectPool = () => S.hard ? C.dialect.concat(C.dialectHard) : C.dialect;

/* ---------------- wheel ---------------- */
const SLICES = ['L', 'M', 'S', 'L', 'M', 'S', 'L', 'M'];
const SL = {
  L: { ar: 'لهجة', en: 'Dialect', tint: 'rgba(176,48,46,.66)' },
  M: { ar: 'مَثَل', en: 'Proverb', tint: 'rgba(31,78,140,.66)' },
  S: { ar: 'صندوق الدنيا', en: 'Peep-box', tint: 'rgba(217,164,58,.5)' }
};
const NS = 'http://www.w3.org/2000/svg';
function el(t, a, p) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
const P = (r, deg) => { const t = deg * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };
function buildWheel() {
  const svg = $('#wheel'); svg.innerHTML = '';
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id: 'inl', patternUnits: 'userSpaceOnUse', width: 340, height: 340, x: -170, y: -170 }, defs);
  el('image', { href: IMG('inlay'), width: 340, height: 340 }, pat);
  const gr = el('linearGradient', { id: 'brass', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  [['0', '#f7dc8f'], ['.35', '#c9922f'], ['.6', '#f2cf74'], ['1', '#8a5f17']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, gr));
  const rg = el('radialGradient', { id: 'stud' }, defs);
  el('stop', { offset: '0', 'stop-color': '#fff1bf' }, rg); el('stop', { offset: '1', 'stop-color': '#9a6a1c' }, rg);
  el('circle', { r: 492, fill: '#2a1c12' }, svg);
  const rot = el('g', { id: 'rot' }, svg);
  const spin = el('g', { id: 'spin' }, rot);
  SLICES.forEach((s, i) => {
    const a = i * 45, [x1, y1] = P(440, a - 22.5), [x2, y2] = P(440, a + 22.5);
    const d = `M0 0L${x1} ${y1}A440 440 0 0 1 ${x2} ${y2}Z`;
    el('path', { d, fill: 'url(#inl)' }, spin);
    el('path', { d, fill: SL[s].tint, class: 'tint', 'data-i': i }, spin);
    const g = el('g', { transform: `rotate(${a})` }, spin);
    if (s === 'S') {
      el('image', { href: IMG('box_closed'), x: -50, y: -415, width: 100, height: 150 }, g);
      const t = el('text', { class: 'slice-label', x: 0, y: -222, 'text-anchor': 'middle', style: 'font-size:30px' }, g); t.textContent = 'صندوق';
      const u = el('text', { class: 'slice-label', x: 0, y: -188, 'text-anchor': 'middle', style: 'font-size:30px' }, g); u.textContent = 'الدنيا';
    } else {
      const t = el('text', { class: 'slice-label', x: 0, y: -300, 'text-anchor': 'middle' }, g); t.textContent = SL[s].ar;
      const u = el('text', { class: 'slice-sub', x: 0, y: -262, 'text-anchor': 'middle' }, g); u.textContent = SL[s].en;
      // little ornament
      el('path', { d: 'M0 -390l14 14-14 14-14-14z', fill: '#f2cf74', stroke: '#1e1712', 'stroke-width': 4 }, g);
    }
  });
  SLICES.forEach((s, i) => { const [x, y] = P(440, i * 45 + 22.5); el('line', { x1: 0, y1: 0, x2: x, y2: y, stroke: 'url(#brass)', 'stroke-width': 7 }, spin); });
  el('circle', { r: 462, fill: 'none', stroke: 'url(#brass)', 'stroke-width': 46 }, rot);
  el('circle', { r: 440, fill: 'none', stroke: '#1e1712', 'stroke-width': 4 }, rot);
  el('circle', { r: 485, fill: 'none', stroke: '#1e1712', 'stroke-width': 5 }, rot);
  for (let i = 0; i < 32; i++) { const [x, y] = P(462, i * 11.25); el('circle', { cx: x, cy: y, r: 9, fill: 'url(#stud)', stroke: '#5a3c10', 'stroke-width': 2 }, rot); }
  el('image', { href: IMG('brass_hub'), x: -115, y: -115, width: 230, height: 230 }, rot);
}
let R = 0; // current rotation (deg, clockwise)
function setRot(r) { $('#spin').setAttribute('transform', `rotate(${r})`); }
function sliceAtTop(r) { const a = ((-r % 360) + 360) % 360; return Math.round(a / 45) % 8; }

/* ---------------- game state ---------------- */
const G = { phase: 'boot', round: 0, spins: 0, stamps: [], firstTries: 0, boxes: 0, forced: null, tries: 0, lastTouch: Date.now() };
const host = (img, ar, en) => {
  $('#host-img').src = IMG(img);
  const b = $('#host-bubble');
  if (ar) { b.hidden = false; b.innerHTML = `<b>${ar}</b><i>${en || ''}</i>`; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } else b.hidden = true;
};
function renderSlots() {
  const n = C ? C.spinsPerPlayer : 3, s = $('#slots'); s.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'slot';
    if (G.stamps[i]) { d.classList.add('got'); d.innerHTML = `<img src="${IMG('stamp_' + G.stamps[i])}" alt="">`; } else d.textContent = AR(i + 1);
    s.appendChild(d);
  }
}
function spinBtn() {
  const b = $('#btn-spin'), n = C ? C.spinsPerPlayer : 3;
  const left = G.phase === 'attract' ? n : n - G.spins;
  b.innerHTML = `<b>لفّ!</b><small>${G.phase === 'attract' ? `${AR(n)} لفّات · <span class="ltr">Spin ×${n}</span>` : `باقي ${AR(left)} · <span class="ltr">${left} left</span>`}</small>`;
  b.disabled = !(G.phase === 'attract' || G.phase === 'ready');
  b.classList.toggle('glow', !b.disabled);
  $('#wheel-wrap').classList.toggle('idle', G.phase === 'attract');
}
const ATTRACT = [['hak_beckon', 'تعا لفّ!', 'Come spin!'], ['hak_bell', 'يا هلا بالضيوف!', 'Welcome, friends!'], ['hak_present', 'لهجات وأمثال وجوايز!', 'Dialects, proverbs & prizes!'], ['hak_aha', 'كل لفّة رحلة!', 'Every spin is a trip!']];
let attractI = 0, attractT = null;
function toAttract() {
  G.phase = 'attract'; G.round++; G.spins = 0; G.stamps = []; G.firstTries = 0; G.boxes = 0;
  closePanel(); $('#end').hidden = true; $('#end').innerHTML = '';
  renderSlots(); spinBtn();
  clearInterval(attractT); attractI = 0; host(...ATTRACT[0]);
  attractT = setInterval(() => { if (G.phase !== 'attract') return; attractI = (attractI + 1) % ATTRACT.length; host(...ATTRACT[attractI]); }, 5000);
}

/* ---------------- spin ---------------- */
function spin() {
  if (!(G.phase === 'attract' || G.phase === 'ready')) return;
  actx();
  if (G.phase === 'attract') { G.spins = 0; G.stamps = []; G.firstTries = 0; G.boxes = 0; renderSlots(); }
  G.phase = 'spinning'; spinBtn(); host('hak_spin', 'يلّا يا دولاب!', 'Here we go!');
  // choose outcome: forced → else random slice; at most one peep-box per player
  let idx;
  if (G.forced) { const c = SLICES.map((s, i) => s === G.forced ? i : -1).filter(i => i >= 0); idx = c[rnd(c.length)]; G.forced = null; }
  else { do idx = rnd(8); while (SLICES[idx] === 'S' && G.boxes >= 1); }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = -(idx * 45) + (Math.random() * 24 - 12);
  const from = R, delta = ((target - from) % 360 + 360) % 360 + 360 * (reduce ? 1 : 5);
  const to = from + delta, dur = reduce ? 900 : 4400, t0 = performance.now(), round = G.round;
  let lastSlice = sliceAtTop(from);
  (function f(now) {
    if (round !== G.round) return;
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
    R = from + delta * e; setRot(R);
    const sNow = sliceAtTop(R + 22.5);
    if (sNow !== lastSlice) { lastSlice = sNow; tick(); const pt = $('#pointer'); pt.classList.remove('kick'); void pt.offsetWidth; pt.classList.add('kick'); }
    if (p < 1) requestAnimationFrame(f); else landed(idx, round);
  })(t0);
}
function landed(idx, round) {
  R = R % 360; setRot(R);
  const tint = document.querySelector(`.tint[data-i="${idx}"]`); tint.classList.add('slice-hl');
  setTimeout(() => tint.classList.remove('slice-hl'), 2100);
  const s = SLICES[idx];
  host('hak_aha', s === 'L' ? 'لهجة!' : s === 'M' ? 'مَثَل!' : 'صندوق الدنيا!', SL[s].en + '!');
  setTimeout(() => { if (round !== G.round) return; G.spins++; s === 'L' ? askDialect() : s === 'M' ? askProverb() : openBox(); }, 1100);
}

/* ---------------- panel helpers ---------------- */
function openPanel(html) { $('#veil').hidden = false; const p = $('#panel'); p.hidden = false; p.innerHTML = html; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; return p; }
function closePanel() { $('#veil').hidden = true; $('#panel').hidden = true; $('#panel').innerHTML = ''; clearTimeout(G.waitT); }
function fb(html) { const f = $('#panel .fb'); if (f) f.innerHTML = html; }
function waitTimer(img) { clearTimeout(G.waitT); const round = G.round; G.waitT = setTimeout(() => { if (round !== G.round || G.phase !== 'question') return; const t = $('#q-teta img'); if (t) t.src = IMG('teta_wait'); fb(`<p class="fb-msg">خذ وقتك يا حبيبي 😊<i>Take your time</i></p>`); }, 20000); }

/* ---------------- dialect ---------------- */
function askDialect() {
  G.phase = 'question'; G.tries = 0;
  const pool = dialectPool(), item = bag(S.hard ? 'dh' : 'd', pool);
  const others = shuffle(pool.filter(x => x.answer !== item.answer));
  const pref = others.filter(x => x.country !== item.country).concat(others.filter(x => x.country === item.country));
  const opts = shuffle([item, pref[0], pref[1]]);
  const textOnly = !item.pic || opts.some(o => !o.pic);
  const p = openPanel(`
    <div class="q-top"><div class="q-teta" id="q-teta"><img src="${IMG('teta_tell')}" alt=""></div>
      <div class="q-say"><div class="q-word"><b>${item.q}</b>${item.country ? `<span class="chip">${item.country}</span>` : ''}</div>
      <p class="q-ask">شو يعني؟<i>What does it mean? Tap a card</i></p></div></div>
    <div class="choices">${opts.map((o, i) => `<button class="choice${textOnly ? ' textonly' : ''}" data-i="${i}" type="button">${textOnly ? '' : `<img src="${IMG(o.pic)}" alt="">`}<span class="ct"><b>${o.answer}</b><i>${o.en || ''}</i></span></button>`).join('')}</div>
    <div class="fb"></div>`);
  const round = G.round;
  p.querySelectorAll('.choice').forEach(btn => btn.onclick = () => {
    if (round !== G.round || G.phase !== 'question') return;
    const o = opts[+btn.dataset.i];
    if (o === item) return correct(btn, `صح! «${item.q}» يعني ${item.answer}`, `Right! It means “${item.en}”`, CTRY[item.country]);
    miss(btn, p.querySelector(`.choice[data-i="${opts.indexOf(item)}"]`), '.choice');
  });
  waitTimer();
}

/* ---------------- proverb ---------------- */
function askProverb() {
  G.phase = 'question'; G.tries = 0;
  const item = bag('p', C.proverbs);
  const opts = shuffle([item.answer, item.decoys[0], item.decoys[1]]);
  const [head] = item.q.split('…');
  const p = openPanel(`
    <div class="pv-wrap">${item.pic ? `<div class="pv-pic"><img src="${IMG(item.pic)}" alt=""></div>` : ''}
      <div class="pv-text"><p class="pv-label">كمّل المثل<i>Finish the proverb</i></p>
      <p class="pv-q">${head.trim()} <span class="blank" id="blank">؟</span></p></div></div>
    <div class="tiles">${opts.map((o, i) => `<button class="tile" data-i="${i}" type="button">${o}</button>`).join('')}</div>
    <div class="fb"></div>`);
  const round = G.round;
  p.querySelectorAll('.tile').forEach(btn => btn.onclick = () => {
    if (round !== G.round || G.phase !== 'question') return;
    if (opts[+btn.dataset.i] === item.answer) { $('#blank').textContent = item.answer; $('#blank').style.borderBottomColor = 'transparent'; return correct(btn, 'برافو! هيك بيقولوا الشوام', 'Bravo! That\'s how the saying goes', null); }
    miss(btn, p.querySelector(`.tile[data-i="${opts.indexOf(item.answer)}"]`), '.tile');
  });
  waitTimer();
}

/* ---------------- shared answer logic ---------------- */
function miss(btn, right, sel) {
  G.tries++; btn.classList.add('no'); sfx.soft(); waitTimer();
  const t = $('#q-teta img'); if (t) t.src = IMG('teta_encourage');
  if (G.tries === 1) { fb(`<p class="fb-msg">قرّبت! جرّب كمان مرّة<i>So close! Try once more</i></p>`); host('hak_listen'); }
  else {
    document.querySelectorAll('#panel ' + sel).forEach(b => { if (b !== right) b.classList.add('no'); });
    right.classList.add('hint'); fb(`<p class="fb-msg">هي هي! اضغط عليها 👆<i>It's this one, tap it!</i></p>`);
  }
}
function correct(btn, ar, en, ctry) {
  G.phase = 'feedback'; clearTimeout(G.waitT);
  btn.classList.remove('hint'); btn.classList.add('yes');
  if (G.tries === 0) G.firstTries++;
  const t = $('#q-teta img'); if (t) t.src = IMG('x_teta_ulu');
  sfx.win(); confetti(36); host('hak_clap', 'عفارم!', 'Bravo!');
  const stamp = ctry || nextCountry();
  const last = G.spins >= C.spinsPerPlayer;
  fb(`<p class="fb-msg">${ar}<i>${en}</i></p><button class="btn-next" type="button">${last ? 'شوف جايزتك' : 'كمّل'}<i>${last ? 'See your prize' : 'Continue'}</i></button>`);
  const round = G.round, go = () => { if (round !== G.round || G.phase !== 'feedback') return; finishRound(stamp); };
  $('#panel .btn-next').onclick = go; G.autoT = setTimeout(go, 9000);
}
function nextCountry() { const all = ['sy', 'lb', 'ps', 'jo'], free = all.filter(c => !G.stamps.includes(c)); return (free.length ? free : all)[rnd((free.length ? free : all).length)]; }
function finishRound(stamp) {
  clearTimeout(G.autoT); closePanel();
  G.stamps.push(stamp); renderSlots(); sfx.stamp();
  if (G.spins >= C.spinsPerPlayer) { G.phase = 'end-wait'; spinBtn(); setTimeout(showEnd, 900); }
  else { G.phase = 'ready'; spinBtn(); host('hak_beckon', 'لفّ كمان!', 'Spin again!'); }
}

/* ---------------- peep-box ---------------- */
function openBox() {
  G.phase = 'feedback'; G.boxes++;
  const giveNote = S.bonusBox ? drawNote(false) : null;
  const stamp = nextCountry();
  const gift = giveNote ? IMG('note_' + giveNote) : IMG('stamp_' + stamp);
  const p = openPanel(`<div class="box-scene"><p class="box-title">صندوق الدنيا!<i>The peep-box!</i></p>
    <div class="box-stage"><img class="box" id="bx" src="${IMG('box_closed')}" alt=""><img class="box-gift${giveNote ? ' note' : ''}" id="gift" src="${gift}" alt=""></div></div><div class="fb"></div>`);
  const round = G.round;
  setTimeout(() => { if (round !== G.round) return; $('#bx').src = IMG('box_half'); sfx.box(); }, 700);
  setTimeout(() => { if (round !== G.round) return; $('#bx').src = IMG('box_open'); $('#gift').classList.add('out'); confetti(46); sfx.win(); host('hak_cheer', 'يا محلاه!', 'Lucky you!');
    fb(giveNote ? `<p class="fb-msg">جايزة ببلاش! ${NOTES[giveNote].ar}<i>A free prize: ${NOTES[giveNote].en}. Collect it from the team!</i></p><button class="btn-next" type="button">كمّل<i>Continue</i></button>`
      : `<p class="fb-msg">حظّك حلو! طابع ${['سوريا','لبنان','فلسطين','الأردن'][['sy','lb','ps','jo'].indexOf(stamp)]} ببلاش<i>Lucky! A free ${CTRY_EN[stamp]} stamp</i></p><button class="btn-next" type="button">كمّل<i>Continue</i></button>`);
    const go = () => { if (round !== G.round || G.phase !== 'feedback') return; finishRound(stamp); };
    $('#panel .btn-next').onclick = go; G.autoT = setTimeout(go, 9000);
  }, 1500);
}

/* ---------------- end ---------------- */
function showEnd() {
  G.phase = 'end'; spinBtn();
  const perfect = G.firstTries >= C.spinsPerPlayer - G.boxes;
  const k = drawNote(perfect);
  const e = $('#end'); e.hidden = false;
  e.innerHTML = `<img class="curtain" src="${IMG('valance')}" alt="">
    <div class="end-char a"><img src="${IMG('hak_cheer')}" alt=""></div><div class="end-char b"><img src="${IMG('x_teta_ulu')}" alt=""></div>
    <div class="end-card paper-card"><div class="end-in">
      <p class="end-h">${k ? 'مبروك يا بطل!' : 'إنت بطل!'}<i>${k ? 'Congratulations, champ!' : 'You\'re a champ!'}</i></p>
      ${k ? `<img class="end-note" src="${IMG('note_' + k)}" alt=""><p class="end-val">ربحت ${NOTES[k].ar}<i>You won ${NOTES[k].en}</i></p><p class="end-tip">خود مصاريك من الشباب بالجناح 💵<i>Collect your booth money from the team</i></p>`
        : `<p class="end-val" style="margin-top:60px">خلصت مصاري الدنيا لليوم 🙈<i>The booth money ran out today, thanks for playing!</i></p><p class="end-tip">اسأل الشباب عن مفاجأة 😉<i>Ask the team for a surprise</i></p>`}
      <button class="btn-next" id="btn-again" type="button">لاعب جديد<i>Next player</i></button></div></div>`;
  sfx.big(); confetti(90); setTimeout(() => confetti(60), 900);
  const round = G.round; $('#btn-again').onclick = () => { if (round === G.round) toAttract(); };
  G.endT = Date.now();
}

/* ---------------- confetti ---------------- */
function confetti(n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fx = $('#fx'), W = stage.offsetWidth, H = stage.offsetHeight;
  for (let i = 0; i < n; i++) {
    const im = document.createElement('img'); im.className = 'cf'; im.src = IMG('cf' + rnd(33));
    const sz = 34 + rnd(40); im.style.width = sz + 'px'; im.style.left = rnd(W) + 'px'; fx.appendChild(im);
    const dx = (Math.random() - .5) * 300, rot = (Math.random() - .5) * 900, dur = 2400 + rnd(1800), delay = rnd(500);
    const a = im.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${dx}px,${H + 160}px) rotate(${rot}deg)` }], { duration: dur, delay, easing: 'cubic-bezier(.3,.2,.6,1)' });
    a.onfinish = () => im.remove();
  }
}

/* ---------------- input & idle ---------------- */
$('#btn-spin').onclick = spin; $('#wheel-hit').onclick = spin;
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { G.lastTouch = Date.now(); }, true));
setInterval(() => {
  const idle = Date.now() - G.lastTouch;
  if (G.phase === 'end' && idle > 25000) toAttract();
  else if (['ready', 'question', 'feedback'].includes(G.phase) && idle > 75000) toAttract();
}, 1000);
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
let lastTap = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTap < 320) e.preventDefault(); lastTap = n; }, { passive: false });

/* ---------------- staff panel ---------------- */
function staffOpen() {
  const b = $('#st-body'), sum = Object.keys(NOTES).map(k => stock[k]).reduce((a, c) => a + c, 0);
  b.innerHTML = `
  <div class="st-row"><label><input type="checkbox" id="st-sound" ${S.sound ? 'checked' : ''}> الصوت · Sound</label></div>
  <div class="st-row"><label><input type="checkbox" id="st-bonus" ${S.bonusBox ? 'checked' : ''}> صندوق الدنيا بيعطي مصاري كمان · Peep-box gives an extra note</label></div>
  <div class="st-row"><label><input type="checkbox" id="st-hard" ${S.hard ? 'checked' : ''}> كلمات صعبة (نص بدون صور) · Hard words deck</label></div>
  <h3 style="margin:14px 0 4px;font:700 20px Readex">مصاري الدنيا · Money stock (${AR(sum)})</h3>
  ${Object.keys(NOTES).map(k => `<div class="st-note"><span>${NOTES[k].ar} · ${NOTES[k].en}</span><button data-k="${k}" data-d="-1">−</button><b class="${stock[k] < 10 ? 'st-warn' : ''}">${stock[k]}</b><button data-k="${k}" data-d="1">+</button></div>`).join('')}
  <div class="st-row">إعادة الرصيد إلى <select id="st-sheets">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === S.sheets ? 'selected' : ''}>${n}</option>`).join('')}</select> ورقة · sheets <button id="st-restock" type="button">طبّق · Apply</button></div>
  <p class="st-small">كل ورقة: ١٢ لبنانية، ٩ سورية، ٦ فلسطينية، ٣ أردنية. Split the 6 printed sheets between the two games (default 3 here).</p>
  <div class="st-row">آخر الجوايز · Last awards: ${awardLog.slice(-6).reverse().map(a => `<button data-undo="${a.t}" title="رجّع">${NOTES[a.k].v}${a.k.toUpperCase()} ↩</button>`).join('') || '—'}</div>
  <div class="st-row">اللفّة الجاية · Next spin: <select id="st-force"><option value="">عشوائي · Random</option><option value="L">لهجة</option><option value="M">مَثَل</option><option value="S">صندوق الدنيا</option></select>
    <button id="st-bags" type="button">تصفير عدم التكرار · Reset no-repeat</button></div>
  <div class="st-row"><button id="st-reset" type="button">رجوع للبداية · Reset to start screen</button></div>
  ${warnings.length || demo ? `<div class="st-row st-warn">${demo ? 'DEMO content (data/content.json failed). ' : ''}${warnings.join('<br>')}</div>` : ''}`;
  $('#st-sound').onchange = e => { S.sound = e.target.checked; saveS(); };
  $('#st-bonus').onchange = e => { S.bonusBox = e.target.checked; saveS(); };
  $('#st-hard').onchange = e => { S.hard = e.target.checked; saveS(); };
  b.querySelectorAll('.st-note button').forEach(x => x.onclick = () => { const k = x.dataset.k; stock[k] = Math.max(0, stock[k] + +x.dataset.d); store.set('stock', stock); staffOpen(); });
  $('#st-restock').onclick = () => { S.sheets = +$('#st-sheets').value; saveS(); resetStock(S.sheets); staffOpen(); };
  b.querySelectorAll('[data-undo]').forEach(x => x.onclick = () => { const i = awardLog.findIndex(a => a.t === +x.dataset.undo); if (i >= 0) { stock[awardLog[i].k]++; awardLog.splice(i, 1); store.set('stock', stock); store.set('awards', awardLog); } staffOpen(); });
  $('#st-force').onchange = e => { G.forced = e.target.value || null; };
  $('#st-bags').onclick = () => { ['d', 'dh', 'p'].forEach(k => { try { localStorage.removeItem('dwl.bag.' + k); } catch (e) {} }); staffOpen(); };
  $('#st-reset').onclick = () => { $('#staff').hidden = true; toAttract(); };
  $('#staff').hidden = false;
}
$('#st-close').onclick = () => { $('#staff').hidden = true; };
let lp = null; const hot = $('#staff-hot');
hot.addEventListener('pointerdown', () => { lp = setTimeout(staffOpen, 3000); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => hot.addEventListener(ev, () => clearTimeout(lp)));
addEventListener('keydown', e => { if (e.key === 'F2') { e.preventDefault(); staffOpen(); } if (e.key === ' ' || e.key === 'Enter') { if (G.phase === 'attract' || G.phase === 'ready') spin(); } });

/* ---------------- boot ---------------- */
const PRELOAD = ['hak_spin', 'hak_present', 'hak_bell', 'hak_aha', 'hak_listen', 'hak_clap', 'hak_cheer', 'hak_beckon', 'teta_tell', 'teta_encourage', 'teta_wait', 'x_teta_ulu', 'box_closed', 'box_half', 'box_open', 'valance', 'stamp_sy', 'stamp_lb', 'stamp_ps', 'stamp_jo', 'note_lb', 'note_sy', 'note_ps', 'note_jo', 'inlay', 'brass_hub'];
function preload(list) { return Promise.all(list.map(n => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = IMG(n); }))); }
(async function boot() {
  try { const r = await fetch('data/content.json?v=' + Date.now(), { cache: 'no-store' }); C = validate(await r.json()); }
  catch (e) { C = validate(JSON.parse(JSON.stringify(DEMO))); demo = true; $('#demo').hidden = false; }
  buildWheel(); setRot(0);
  const pics = C.dialect.map(x => x.pic).concat(C.proverbs.map(x => x.pic)).filter(Boolean);
  await Promise.race([Promise.all([preload(PRELOAD.concat(pics)), document.fonts ? document.fonts.ready : 0]), new Promise(r => setTimeout(r, 6000))]);
  toAttract();
})();
