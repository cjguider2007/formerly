// A picture drawn to the window's own shape: the chamber, the throne room, the dictator's table, the front page.
import { fonts } from '../art/kit.js';
const box = document.createElement('div'), cv = document.createElement('canvas'); box.className = 'hall'; box.append(cv); cv.setAttribute('role', 'img');
let paint = null, least = 480, ready = false, size = '', loop = 0, seen = '';
fonts().finally(() => { ready = true; redraw(true); });
function redraw(force) {
  if (!ready || !paint || !box.isConnected) return false; const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false;
  const s = Math.min(w / least, h / 270), W = Math.ceil(w / s / 2) * 2, H = Math.ceil(h / s), k = `${W} ${H}`; if (!force && k === size) return false; size = k; paint(cv, W, H); return true;
}
new ResizeObserver(() => redraw()).observe(box);
export function show(slot, key, alt, draw, min = 480) { slot.append(box); cv.setAttribute('aria-label', alt); paint = draw; least = min; if (key !== seen) { seen = key; stop(); size = ''; } redraw(true); }
const stop = () => { clearTimeout(loop); loop = 0; };

// ---- the reveal: each bill in turn, and on each bill one person after another
const still = matchMedia('(prefers-reduced-motion: reduce)'), EACH = 950, LAST = 1500, HOLD = 2400; let s = null;
const end = () => s.items[s.k].elders ? 3600 : LAST; // seven elders take their time
const length = () => s.quick && s.k ? 500 : s.items[s.k].people.length * EACH + end();
export function reveal(slot, key, make, draw, tell) {
  if (key !== s?.key) s = { key, ...make(), k: 0, t0: performance.now() }; s.tell = tell; s.draw = draw; const start = seen !== key; show(slot, key, '', frame); if (start || !loop) tick();
}
function frame(c = cv, W, H) {
  if (!s) return; if (!W) [W, H] = size.split(' ').map(Number); const it = s.items[s.k], n = it.people.length, len = length(), t = still.matches ? len : performance.now() - s.t0, done = t >= len, turn = done ? n + 1 : Math.min(n, t / EACH) + Math.max(0, (t - n * EACH) / end());
  s.draw(c, { ...s.room, ...it, turn: s.quick && s.k ? n + 1 : turn, shown: done ? 1 : 0, done }, W, H); s.tell({ people: it.people, order: s.room.order, ind: it.ind, elders: it.elders, faith: it.decided == null, public: it.public, turn: s.quick && s.k ? n + 1 : turn, k: s.k, of: s.items.length, done, last: s.k === s.items.length - 1, item: it.item }); if (done) c.setAttribute('aria-label', `${it.item.title}. ${it.item.result}`);
}
function tick() { stop(); if (!s || !box.isConnected) return; if (!ready || !size) { loop = setTimeout(tick, 60); return; } frame(); const t = performance.now() - s.t0, len = length(), last = s.k === s.items.length - 1; if (still.matches) return; if (t < len) loop = setTimeout(tick, 60); else if (!last) { if (t > len + (s.quick && s.k ? 1200 : HOLD)) { s.k++; s.t0 = performance.now(); } loop = setTimeout(tick, 100); } }
export function next() { if (!s) return; if (performance.now() - s.t0 < length() && !still.matches) s.t0 = performance.now() - length(); else if (s.k < s.items.length - 1) { s.k++; s.t0 = performance.now(); } if (still.matches) frame(); else tick(); }
