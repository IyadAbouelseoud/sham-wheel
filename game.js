/* لِف العجلة — Levant booth, AOU Cultural Day. Plain JS, no build step. See docs/SPEC.md. */
(() => {
  'use strict';

  const W = 1180, H = 820;
  const COL = { walnut: '#2B1B12', basalt: '#1D1813', stone: '#EDE2CB', brass: '#C9A24B', pomeg: '#952D26', pearl: '#F2EADA', ink: '#2B1B12' };
  const DEFAULT_COLORS = ['#952D26', '#F2EADA', '#2F5E4E', '#C9A24B'];
  const IDLE_MS = 30000, REVEAL_MS = 1500, SPIN_MS = 4200, SPIN_MS_REDUCED = 1200;
  const STORE_KEY = 'shamwheel.v1';
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (s) => document.querySelector(s);
  const el = {
    stage: $('#stage'), frame: $('#frame'), wheelScr: $('#scr-wheel'), play: $('#scr-play'),
    title: $('#title'), legend: $('#legend'), countries: $('#countries'),
    spin: $('#btn-spin'), wheelBtn: $('#wheel-btn'), wheelRot: $('#wheel-rot'), pointer: $('#pointer'),
    reveal: $('#reveal'), revealTile: $('#reveal-tile'), revealTitle: $('#reveal-title'), demo: $('#demo-badge'),
    secTile: document.querySelector('#scr-play .sec-tile'), secTitle: document.querySelector('#scr-play .sec-title'), secTime: document.querySelector('#scr-play .sec-time'),
    timer: $('#timer'), timerNum: $('#timer-num'), timerBar: document.querySelector('#timer .t-bar'),
    ok: $('#btn-ok'), no: $('#btn-no'), skip: $('#btn-skip'), next: $('#btn-next'), center: $('#center'),
    staffHot: $('#staff-hot'), staff: $('#staff'), stSound: $('#st-sound'), stCounts: $('#st-counts'), stForce: $('#st-force'), stReset: $('#st-reset'), stWarn: $('#st-warn'), stClose: $('#st-close'),
  };

  /* ---------------- geometry helpers ---------------- */
  const pt = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const f1 = (n) => Math.round(n * 10) / 10;
  function starPath(cx, cy, r, inner = 0.76) {
    const p = [];
    for (let k = 0; k < 16; k++) {
      const a = (k * 22.5 - 90) * Math.PI / 180, rr = k % 2 ? r * inner : r;
      p.push(`${f1(cx + rr * Math.cos(a))} ${f1(cy + rr * Math.sin(a))}`);
    }
    return 'M' + p.join(' L') + ' Z';
  }
  function luminance(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0;
    const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const onColor = (hex) => (luminance(hex) > 0.35 ? COL.pomeg : COL.pearl);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function tileSvg(color, size = 34) {
    const dark = luminance(color) <= 0.35;
    return `<svg viewBox="0 0 34 34" width="${size}" height="${size}" aria-hidden="true"><rect x="1.5" y="1.5" width="31" height="31" rx="3" fill="${color}" stroke="${COL.brass}" stroke-width="2"/><path d="${starPath(17, 17, 9)}" fill="${dark ? COL.brass : COL.pomeg}"/></svg>`;
  }
  const miniStar = (col) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${starPath(10, 10, 9)}" fill="${col}"/></svg>`;
  const pointerSvg = `<svg viewBox="0 0 56 74" width="56" height="74" aria-hidden="true"><path d="M28 72 C14 46 4 34 4 22 A24 24 0 0 1 52 22 C52 34 42 46 28 72 Z" fill="${COL.brass}" stroke="${COL.basalt}" stroke-width="3"/><path d="${starPath(28, 23, 11)}" fill="${COL.basalt}"/></svg>`;

  /* ---------------- content: load + validate ---------------- */
  const DEMO = { title: 'لِف العجلة', sections: [
    { id: 'dialect', title: 'تحدي اللهجات', label: 'لهجة', prompt: 'شو يعني؟', seconds: 30, color: '#952D26', kind: 'word', scene: 'arch', items: [{ q: 'هلّق', answer: 'الآن', country: 'سوريا ولبنان' }, { q: 'دغري', answer: 'مباشرة', country: 'سوريا' }] },
    { id: 'proverb', title: 'خمّن المثل', label: 'مَثَل', prompt: 'خمّن المثل', seconds: 60, color: '#F2EADA', kind: 'emoji', scene: 'tent', items: [{ q: '🧱🧱 👂', answer: 'الحيطان الها ادان' }] },
  ] };
  const DEFAULT_SECONDS = { dialect: 30, proverb: 60 };
  const str = (v) => (typeof v === 'string' ? v.trim() : '');

  function validate(raw) {
    const warn = [], sections = [];
    if (!raw || !Array.isArray(raw.sections)) return { ok: false, warn: ['content.json: لا يوجد "sections"'], sections, title: '' };
    const ids = new Set();
    raw.sections.forEach((s, si) => {
      const where = `القسم ${si + 1}`;
      if (!s || typeof s !== 'object') { warn.push(`${where}: ليس كائنًا`); return; }
      const id = str(s.id) || `section-${si + 1}`;
      if (ids.has(id)) { warn.push(`${where}: المعرّف "${id}" مكرر — تم تجاهله`); return; }
      const title = str(s.title); if (!title) { warn.push(`${where}: بلا عنوان — تم تجاهله`); return; }
      let seconds = s.seconds;
      if (!Number.isInteger(seconds) || seconds <= 0) { seconds = DEFAULT_SECONDS[id] || 30; if (s.seconds !== undefined) warn.push(`${where}: seconds غير صالح، استُخدم ${seconds}`); }
      let color = str(s.color);
      if (!/^#[0-9a-f]{6}$/i.test(color)) { color = DEFAULT_COLORS[sections.length % DEFAULT_COLORS.length]; if (s.color) warn.push(`${where}: لون غير صالح`); }
      const seen = new Set(), items = [];
      (Array.isArray(s.items) ? s.items : []).forEach((it, ii) => {
        const q = str(it && it.q), answer = str(it && it.answer);
        if (!q || !answer) { if (q || answer) warn.push(`${id} عنصر ${ii + 1}: ينقصه ${q ? 'answer' : 'q'}`); return; }
        if (seen.has(q)) warn.push(`${id} عنصر ${ii + 1}: "${q}" مكرر`);
        seen.add(q);
        ['country', 'meaning'].forEach((k) => { if (it[k] !== undefined && typeof it[k] !== 'string') warn.push(`${id} عنصر ${ii + 1}: ${k} ليس نصًا`); });
        items.push({ q, answer, country: str(it.country), meaning: str(it.meaning) });
      });
      if (!items.length) { warn.push(`${where} (${title}): لا توجد أسئلة صالحة — لن يظهر في العجلة`); return; }
      ids.add(id);
      sections.push({ id, title, label: str(s.label) || title, prompt: str(s.prompt) || title, seconds, color, kind: s.kind === 'emoji' ? 'emoji' : 'word', scene: s.scene === 'tent' ? 'tent' : 'arch', items });
    });
    return { ok: sections.length > 0, warn, sections, title: str(raw.title) };
  }

  /* ---------------- no-repeat bags ---------------- */
  const store = (() => {
    let mem = {}, persistent = true;
    try { const t = '__t'; localStorage.setItem(t, '1'); localStorage.removeItem(t); mem = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { persistent = false; mem = {}; }
    return {
      persistent,
      get: (k) => mem[k],
      set: (k, v) => { mem[k] = v; if (persistent) { try { localStorage.setItem(STORE_KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } } },
    };
  })();
  function fingerprint(sec) {
    const s = JSON.stringify(sec.items.map((i) => [i.q, i.answer]));
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function getBag(sec) {
    const fp = fingerprint(sec), n = sec.items.length;
    let b = store.get('bag:' + sec.id);
    const okIdx = (arr) => Array.isArray(arr) && arr.every((i) => Number.isInteger(i) && i >= 0 && i < n);
    if (!b || b.fp !== fp || !okIdx(b.order) || !okIdx(b.deferred) || !(b.last === null || (Number.isInteger(b.last) && b.last < n))) b = { fp, order: [], deferred: [], last: null };
    return b;
  }
  const saveBag = (sec, b) => store.set('bag:' + sec.id, b);
  function drawItem(sec) {
    const b = getBag(sec);
    if (!b.order.length) {
      if (b.deferred.length) { b.order = shuffle(b.deferred); b.deferred = []; }
      else {
        b.order = shuffle(sec.items.map((_, i) => i));
        if (b.order.length > 1 && b.order[b.order.length - 1] === b.last) { const t = b.order.pop(); b.order.unshift(t); }
      }
    }
    const idx = b.order.pop();
    b.last = idx; saveBag(sec, b);
    return idx;
  }
  function deferItem(sec, idx) { const b = getBag(sec); if (!b.deferred.includes(idx)) b.deferred.push(idx); saveBag(sec, b); }
  function bagLeft(sec) { const b = getBag(sec); return b.order.length + b.deferred.length; }
  function resetBags() { S.sections.forEach((sec) => saveBag(sec, { fp: fingerprint(sec), order: [], deferred: [], last: null })); }

  /* ---------------- sound (Web Audio, two sounds only) ---------------- */
  let actx = null;
  function ensureAudio() {
    try {
      if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
      if (actx && actx.state !== 'running') actx.resume().catch(() => {});
    } catch (e) { actx = null; }
  }
  function tone(freq, t0, dur, type, vol) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function playSound(kind) {
    if (!S.sound || !actx || actx.state !== 'running') return;
    try {
      const t = actx.currentTime + 0.02;
      if (kind === 'correct') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.1, 0.32, 'triangle', 0.28));
        [1318.5, 1568].forEach((f, i) => tone(f, t + 0.45 + i * 0.08, 0.5, 'sine', 0.12));
      } else {
        tone(392, t, 0.28, 'triangle', 0.26); tone(311.1, t + 0.24, 0.45, 'triangle', 0.26);
      }
    } catch (e) { /* sound is optional */ }
  }

  /* ---------------- wheel ---------------- */
  const S = {
    sections: [], segs: [], segAngle: 45, rotation: 0, phase: 'wheel', round: 0,
    sec: null, itemIdx: null, deadline: 0, timerRaf: 0, locked: false, correct: false,
    sound: true, force: '', idleT: 0, revealT: 0, spinRaf: 0, demo: false, warn: [],
  };

  function buildSegments() {
    const n = S.sections.length;
    const total = Math.ceil(8 / n) * n;
    S.segs = Array.from({ length: total }, (_, i) => i % n);
    S.segAngle = 360 / total;
  }

  function wheelSvg(size = 560) {
    const c = size / 2, Ro = c - 6, Rr = c - 40, R = Rr - 6, seg = S.segAngle, total = S.segs.length;
    const p = [`<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="العجلة: ${total} خانات">`];
    p.push(`<circle cx="${c}" cy="${c}" r="${Ro}" fill="#3A2417" stroke="${COL.brass}" stroke-width="3"/>`);
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a = i * 360 / n, h = 360 / n / 2;
      const [x1, y1] = pt(c, c, Ro - 8, a), [x2, y2] = pt(c, c, (Ro + Rr) / 2, a - h), [x3, y3] = pt(c, c, Rr + 6, a), [x4, y4] = pt(c, c, (Ro + Rr) / 2, a + h);
      p.push(`<path d="M${f1(x1)} ${f1(y1)} L${f1(x2)} ${f1(y2)} L${f1(x3)} ${f1(y3)} L${f1(x4)} ${f1(y4)} Z" fill="${COL.pearl}" opacity="${i % 2 ? 0.55 : 0.95}"/>`);
    }
    p.push(`<circle cx="${c}" cy="${c}" r="${Rr}" fill="${COL.basalt}" stroke="${COL.brass}" stroke-width="2.5"/>`);
    const arc = (a0, a1, r) => { const [x0, y0] = pt(c, c, r, a0), [x1, y1] = pt(c, c, r, a1); return `M${c} ${c} L${f1(x0)} ${f1(y0)} A${r} ${r} 0 0 1 ${f1(x1)} ${f1(y1)} Z`; };
    const fontSize = Math.round(size * (total > 8 ? 0.058 : 0.068));
    S.segs.forEach((si, i) => {
      const sec = S.sections[si], a0 = i * seg - seg / 2, a1 = i * seg + seg / 2, ink = onColor(sec.color), dark = luminance(sec.color) <= 0.35;
      p.push(`<path d="${arc(a0, a1, R)}" fill="${sec.color}"/>`);
      const ri = R - 14, [xa, ya] = pt(c, c, ri, a0 + 3), [xb, yb] = pt(c, c, ri, a1 - 3), [h0x, h0y] = pt(c, c, 70, a0 + 9), [h1x, h1y] = pt(c, c, 70, a1 - 9);
      p.push(`<path d="M${f1(h0x)} ${f1(h0y)} L${f1(xa)} ${f1(ya)} A${ri} ${ri} 0 0 1 ${f1(xb)} ${f1(yb)} L${f1(h1x)} ${f1(h1y)}" fill="none" stroke="${COL.brass}" stroke-width="1.6" opacity=".9"/>`);
      const [sx, sy] = pt(c, c, R * 0.83, i * seg);
      p.push(`<path d="${starPath(sx, sy, 9)}" fill="${dark ? COL.brass : COL.pomeg}"/>`);
      const [tx, ty] = pt(c, c, R * 0.6, i * seg);
      p.push(`<text x="${f1(tx)}" y="${f1(ty)}" transform="rotate(${f1(i * seg)} ${f1(tx)} ${f1(ty)})" fill="${ink}" font-family="Aref Ruqaa, serif" font-size="${fontSize}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${esc(sec.label)}</text>`);
    });
    S.segs.forEach((_, i) => { const [x0, y0] = pt(c, c, R, i * seg - seg / 2); p.push(`<line x1="${c}" y1="${c}" x2="${f1(x0)}" y2="${f1(y0)}" stroke="${COL.basalt}" stroke-width="3"/>`); });
    S.segs.forEach((_, i) => p.push(`<path class="seg-hl" data-seg="${i}" d="${arc(i * seg - seg / 2, i * seg + seg / 2, R)}" fill="none" stroke="#F2C14E" stroke-width="7" stroke-linejoin="round"/>`));
    p.push(`<circle cx="${c}" cy="${c}" r="62" fill="${COL.basalt}" stroke="${COL.brass}" stroke-width="3"/>`);
    p.push(`<path d="${starPath(c, c, 52)}" fill="${COL.brass}"/><path d="${starPath(c, c, 30)}" fill="${COL.basalt}"/><circle cx="${c}" cy="${c}" r="11" fill="${COL.pearl}"/>`);
    p.push('</svg>');
    return p.join('');
  }

  function buildWheelScreen() {
    el.title.textContent = S.title || 'لِف العجلة';
    el.legend.innerHTML = S.sections.map((s) => `<li>${tileSvg(s.color)}<span class="l-name">${esc(s.title)}</span><span class="l-time">${secondsLabel(s.seconds)}</span></li>`).join('');
    el.countries.innerHTML = ['سوريا', 'لبنان', 'فلسطين', 'الأردن'].map((c, i) => (i ? `<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true"><path d="${starPath(10, 10, 9)}" fill="${COL.brass}"/></svg>` : '') + `<span>${c}</span>`).join('');
    el.pointer.innerHTML = pointerSvg;
    el.wheelRot.innerHTML = wheelSvg(560);
    setRotation(S.rotation);
    el.demo.hidden = !S.demo;
    el.stForce.innerHTML = '<option value="">عشوائي</option>' + S.sections.map((s) => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
  }
  function secondsLabel(s) { if (s === 60) return 'دقيقة'; if (s % 60 === 0) return `${s / 60} دقائق`; return `${toArabicDigits(s)} ثانية`; }
  const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  function setRotation(deg) { el.wheelRot.style.transform = `translateZ(0) rotate(${deg}deg)`; }

  /* ---------------- screens ---------------- */
  function showScreen(name) {
    el.wheelScr.classList.toggle('is-active', name === 'wheel');
    el.play.classList.toggle('is-active', name === 'play');
  }

  function toWheel() {
    S.round++; clearTimers();
    S.phase = 'wheel'; S.locked = false;
    el.reveal.hidden = true;
    el.wheelRot.querySelectorAll('.seg-hl').forEach((p) => p.classList.remove('on'));
    showScreen('wheel');
    setSpinEnabled(true);
  }
  function setSpinEnabled(on) { el.spin.disabled = !on; el.wheelBtn.disabled = !on; }

  function clearTimers() {
    cancelAnimationFrame(S.timerRaf); cancelAnimationFrame(S.spinRaf);
    clearTimeout(S.idleT); clearTimeout(S.revealT);
  }

  /* ---------------- spin ---------------- */
  function spin() {
    if (S.phase !== 'wheel') return;
    ensureAudio();
    S.phase = 'spinning'; setSpinEnabled(false);
    const round = ++S.round;
    let si;
    const forced = S.force && S.sections.findIndex((s) => s.id === S.force);
    if (S.force && forced >= 0) { si = forced; S.force = ''; el.stForce.value = ''; }
    else si = Math.floor(Math.random() * S.sections.length);
    const choices = S.segs.map((v, i) => (v === si ? i : -1)).filter((i) => i >= 0);
    const segIdx = choices[Math.floor(Math.random() * choices.length)];
    const offset = (Math.random() - 0.5) * S.segAngle * 0.5;          // middle half of the segment
    const landAt = segIdx * S.segAngle + offset;                         // angle on the wheel that must reach the pointer
    const desired = ((360 - landAt) % 360 + 360) % 360;
    const start = S.rotation, base = ((start % 360) + 360) % 360;
    const turns = reduceMotion ? 1 : 5;
    const target = start + turns * 360 + ((desired - base + 360) % 360);
    const dur = reduceMotion ? SPIN_MS_REDUCED : SPIN_MS;
    const t0 = performance.now();
    const ease = (x) => 1 - Math.pow(1 - x, 4);
    const step = (now) => {
      if (round !== S.round) return;
      const x = Math.min(1, (now - t0) / dur);
      S.rotation = start + (target - start) * ease(x);
      setRotation(S.rotation);
      if (x < 1) S.spinRaf = requestAnimationFrame(step);
      else landed(round, si, segIdx);
    };
    S.spinRaf = requestAnimationFrame(step);
  }

  function landed(round, si, segIdx) {
    S.rotation = S.rotation % 360; setRotation(S.rotation);
    const hl = el.wheelRot.querySelector(`.seg-hl[data-seg="${segIdx}"]`); if (hl) hl.classList.add('on');
    const sec = S.sections[si];
    el.revealTile.innerHTML = tileSvg(sec.color, 64);
    el.revealTitle.textContent = sec.title;
    S.phase = 'reveal';
    S.revealT = setTimeout(() => { if (round !== S.round) return; el.reveal.hidden = false;
      S.revealT = setTimeout(() => { if (round === S.round) startQuestion(sec); }, REVEAL_MS);
    }, reduceMotion ? 150 : 700);
  }

  /* ---------------- question ---------------- */
  function startQuestion(sec, keepRound) {
    const round = keepRound ? S.round : ++S.round;
    clearTimers();
    S.sec = sec; S.itemIdx = drawItem(sec); S.locked = false; S.correct = false; S.phase = 'question';
    el.play.dataset.scene = sec.scene; el.play.dataset.phase = 'question'; el.play.dataset.correct = '0';
    el.secTile.innerHTML = tileSvg(sec.color); el.secTitle.textContent = sec.title; el.secTime.textContent = secondsLabel(sec.seconds);
    el.skip.disabled = sec.items.length < 2;
    renderCenter('question');
    showScreen('play');
    S.deadline = performance.now() + sec.seconds * 1000;
    tickTimer(round);
  }

  function tickTimer(round) {
    const C = 2 * Math.PI * 44;
    const loop = () => {
      if (round !== S.round || S.phase !== 'question') return;
      const left = Math.max(0, S.deadline - performance.now());
      const secs = Math.ceil(left / 1000);
      el.timerNum.textContent = String(secs);
      el.timerBar.style.strokeDasharray = `${f1(C * left / (S.sec.seconds * 1000))} ${f1(C)}`;
      el.timer.classList.toggle('low', secs <= 10);
      if (left <= 0) { finish(false, round, true); return; }
      S.timerRaf = requestAnimationFrame(loop);
    };
    loop();
  }

  function finish(correct, round, fromTimeout) {
    if (round !== S.round || S.phase !== 'question' || S.locked) return;
    // a host press only counts before the deadline; at/after it, the timeout wins
    if (!fromTimeout && performance.now() >= S.deadline) correct = false;
    S.locked = true; S.correct = correct; S.phase = 'answer';
    cancelAnimationFrame(S.timerRaf);
    el.play.dataset.phase = 'answer'; el.play.dataset.correct = correct ? '1' : '0';
    renderCenter('answer');
    playSound(correct ? 'correct' : 'wrong');
    armIdle();
  }

  function skipQuestion() {
    if (S.phase !== 'question' || S.locked || S.sec.items.length < 2) return;
    S.locked = true;
    deferItem(S.sec, S.itemIdx);
    startQuestion(S.sec);
  }

  function armIdle() {
    clearTimeout(S.idleT);
    const round = S.round;
    S.idleT = setTimeout(() => { if (round === S.round && S.phase === 'answer') toWheel(); }, IDLE_MS);
  }

  /* ---------------- centre panel ---------------- */
  const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('ar', { granularity: 'grapheme' }) : null;
  function emojiRow(q, size) {
    const parts = segmenter ? Array.from(segmenter.segment(q), (s) => s.segment) : Array.from(q);
    const html = parts.map((g) => (/^\s+$/.test(g) ? '<span class="gap"></span>' : `<span class="g">${esc(g)}</span>`)).join('');
    return `<p class="c-emoji" dir="rtl" style="font-size:${size}px">${html}</p>`;
  }
  const olives = '<div class="c-olives" aria-hidden="true"><img src="img/olive.svg" alt=""><img src="img/olive.svg" alt=""></div>';
  const rule = `<svg class="c-rule" width="140" height="18" viewBox="0 0 140 18" aria-hidden="true"><line x1="0" y1="9" x2="56" y2="9" stroke="${COL.pomeg}" stroke-width="2"/><path d="${starPath(70, 9, 8)}" fill="${COL.pomeg}"/><line x1="84" y1="9" x2="140" y2="9" stroke="${COL.pomeg}" stroke-width="2"/></svg>`;
  const country = (c, prefix = '') => (c ? `<p class="c-country">${miniStar(COL.pomeg)}<bdi>${esc(prefix + c)}</bdi>${miniStar(COL.pomeg)}</p>` : '');

  function renderCenter(phase) {
    const sec = S.sec, it = sec.items[S.itemIdx], tent = sec.scene === 'tent';
    let html = '';
    if (phase === 'question') {
      if (sec.kind === 'emoji') {
        html = `<p class="c-prompt">${esc(sec.prompt)}</p>${emojiRow(it.q, tent ? 66 : 84)}${olives}${country(it.country)}`;
      } else {
        html = `<p class="c-prompt">${esc(sec.prompt)}</p><p class="c-word" data-fit="${wordMax(it.q, tent)},48" data-ink="0.8"><bdi>${esc(it.q)}</bdi></p>${tent ? rule : ''}${country(it.country)}`;
      }
    } else if (sec.kind === 'emoji') {
      html = `<div style="opacity:.9">${emojiRow(it.q, tent ? 40 : 46)}</div>${olives}<p class="c-proverb" data-fit="${tent ? 44 : 50},28" data-wrap="1"><bdi>${esc(it.answer)}</bdi></p>`
        + (it.meaning ? `<p class="c-meaning">يعني: <bdi>${esc(it.meaning)}</bdi></p>` : '') + country(it.country);
    } else {
      html = `<p class="c-from" data-fit="54,30"><bdi>«${esc(it.q)}»</bdi> يعني</p>${rule}<p class="c-answer" data-fit="104,34" data-wrap="1"><bdi>${esc(it.answer)}</bdi></p>`
        + (it.meaning ? `<p class="c-meaning"><bdi>${esc(it.meaning)}</bdi></p>` : '') + country(it.country, 'بلهجة ');
    }
    el.center.innerHTML = html;
    el.center.querySelectorAll('.c-emoji').forEach(fitEmoji);
    fitAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (el.center.isConnected) fitAll(); });
  }

  // Ruqaa letters swing out past their box, so the big word gets a smaller start size and must
  // fit inside 80% of the panel width (data-ink); two-word entries start smaller still
  function wordMax(q, tent) {
    const twoParts = /\s/.test(q.trim());
    if (tent) return twoParts ? 110 : 140;
    return twoParts ? 130 : 170;
  }

  // width of the text itself (the inline <bdi>), not of its full-width line box
  const textWidth = (n) => Math.max(n.scrollWidth > n.clientWidth ? n.scrollWidth : 0, n.firstElementChild ? n.firstElementChild.offsetWidth : n.scrollWidth);

  // shrink text until it fits its box (single line first; wrapping allowed for answers)
  function fitAll() {
    const box = el.center, items = Array.from(box.querySelectorAll('[data-fit]'));
    items.forEach((n) => { const [max] = n.dataset.fit.split(',').map(Number); n.style.fontSize = max + 'px'; n.style.whiteSpace = n.dataset.wrap ? 'normal' : 'nowrap'; });
    const over = () => box.scrollHeight > box.clientHeight + 1 || items.some((n) => textWidth(n) > n.clientWidth * (parseFloat(n.dataset.ink) || 1) + 1);
    let guard = 60;
    while (over() && guard-- > 0) {
      let changed = false;
      items.forEach((n) => { const [max, min] = n.dataset.fit.split(',').map(Number); const cur = parseFloat(n.style.fontSize) || max; if (cur > min) { n.style.fontSize = Math.max(min, cur - 6) + 'px'; changed = true; } });
      if (!changed) { items.forEach((n) => { n.style.whiteSpace = 'normal'; }); break; }
    }
  }
  // emoji clues stay on one line: shrink until the whole row fits the panel width
  function fitEmoji(row) {
    const avail = el.center.clientWidth - 8;
    const need = () => Array.from(row.children).reduce((sum, c) => sum + c.offsetWidth, 0);
    let size = parseFloat(row.style.fontSize), guard = 40;
    while (need() > avail && size > 28 && guard-- > 0) { size -= 3; row.style.fontSize = size + 'px'; }
  }

  /* ---------------- staff panel ---------------- */
  function openStaff() {
    el.stSound.checked = S.sound;
    el.stCounts.innerHTML = S.sections.map((s) => `${esc(s.title)}: ${s.items.length} سؤال، باقي في الدورة ${bagLeft(s)}`).join('<br>')
      + (store.persistent ? '' : '<br>⚠️ التخزين غير متاح — عدم التكرار يعمل في الذاكرة فقط');
    el.stWarn.textContent = (S.demo ? 'وضع DEMO: ملف المحتوى غير صالح أو فارغ.\n' : '') + (S.warn.length ? S.warn.join('\n') : 'لا توجد تحذيرات في ملف المحتوى.');
    const onWheel = S.phase === 'wheel';
    el.stReset.disabled = !onWheel; el.stForce.disabled = !onWheel;
    el.staff.hidden = false;
  }
  function closeStaff() { el.staff.hidden = true; }
  (() => {
    let t = 0, x = 0, y = 0;
    const cancel = () => { clearTimeout(t); t = 0; };
    el.staffHot.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; cancel(); t = setTimeout(() => { t = 0; openStaff(); }, 3000); });
    el.staffHot.addEventListener('pointermove', (e) => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 12) cancel(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.staffHot.addEventListener(ev, cancel));
  })();
  document.addEventListener('keydown', (e) => { if (e.key === 'F2') { e.preventDefault(); el.staff.hidden ? openStaff() : closeStaff(); } });
  el.stClose.addEventListener('click', closeStaff);
  el.stSound.addEventListener('change', () => { S.sound = el.stSound.checked; store.set('sound', S.sound); if (S.sound) ensureAudio(); });
  el.stReset.addEventListener('click', () => { if (S.phase === 'wheel') { resetBags(); openStaff(); } });
  el.stForce.addEventListener('change', () => { if (S.phase === 'wheel') S.force = el.stForce.value; });

  /* ---------------- input wiring ---------------- */
  el.spin.addEventListener('click', spin);
  el.wheelBtn.addEventListener('click', spin);
  el.ok.addEventListener('click', () => { ensureAudio(); finish(true, S.round, false); });
  el.no.addEventListener('click', () => { ensureAudio(); finish(false, S.round, false); });
  el.skip.addEventListener('click', skipQuestion);
  el.next.addEventListener('click', () => { if (S.phase === 'answer') toWheel(); });
  el.play.addEventListener('pointerdown', () => { if (S.phase === 'answer') armIdle(); });

  // iPad: no pinch / double-tap zoom, no long-press menu
  ['gesturestart', 'gesturechange'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastTouch < 350) e.preventDefault(); lastTouch = now; }, { passive: false });

  /* ---------------- scale the 1180×820 stage to the screen ---------------- */
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    const sw = vw / s, sh = vh / s;                      // stage size in design pixels
    const left = Math.round((sw - W) / 2), top = Math.round(sh - H);   // centred; bottom-aligned so the threshold sits on the floor
    el.stage.style.width = sw + 'px'; el.stage.style.height = sh + 'px';
    el.stage.style.transform = `scale(${s})`;
    el.frame.style.left = left + 'px'; el.frame.style.top = top + 'px';
    el.stage.style.backgroundPosition = `${left}px ${top}px`;  // keep the lattice in step with the scene art
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 150));
  fit();

  /* ---------------- boot ---------------- */
  async function boot() {
    let raw = null;
    try { const r = await fetch('data/content.json', { cache: 'no-cache' }); raw = await r.json(); }
    catch (e) { S.warn.push('تعذّر تحميل data/content.json'); }
    let v = validate(raw);
    S.warn = S.warn.concat(v.warn);
    if (!v.ok) { S.demo = true; v = validate(DEMO); }
    S.sections = v.sections; S.title = v.title;
    const savedSound = store.get('sound'); if (typeof savedSound === 'boolean') S.sound = savedSound;
    buildSegments();
    try { if (document.fonts && document.fonts.load) await Promise.all([document.fonts.load('700 40px "Aref Ruqaa"'), document.fonts.load('700 20px "Plex Arabic"'), document.fonts.load('400 20px "Plex Arabic"')]); } catch (e) { /* fall back */ }
    await Promise.all(['img/scene-arch.svg', 'img/scene-tent.svg', 'img/bg-wall.svg', 'img/olive.svg'].map((src) => new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = src; })));
    buildWheelScreen();
    S.phase = 'wheel'; setSpinEnabled(true);
    window.__game = { S, validate, drawItem, render: () => renderCenter(S.phase === 'answer' ? 'answer' : 'question') }; // for testing in a browser console
  }
  boot();
})();
