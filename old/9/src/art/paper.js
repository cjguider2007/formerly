// The front page. d = { mast, date, price, motto, headline: [lines], deck, look, caption, left: [{ head: [lines], gone }], right: [...], box: { title, rows: [[text, right, color]] }, tint }
import { W, H, C, mix, BAY, hash, vn, begin, end, put, getp, vtText, halo, rectf, shadowRect } from './kit.js';
import { deskColor } from './desk3d.js';
import { portrait, PW, PH } from './face.js';
const I = '#26211c', M = '#8f8671', RED = '#8f2b27';
export function draw(cv, d, w = 480, h = 270) {
  begin(cv, w, h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, deskColor((x - w / 2) * .8, (270 - y) * .8, { seat: 'pres' }));
  const pw = 356, px = Math.round((w - pw) / 2), py = 6, mid = px + pw / 2; shadowRect(px + 7, py + 7, pw, h, .55); for (let y = py; y < H; y++) for (let x = px; x < px + pw; x++) { const n = vn(x * .35, y * .35); put(x, y, C(n > .75 ? '#e9e0c8' : n < .2 ? '#d8cdb0' : '#e2d8bd')); }
  const at = x => x - px + 62, bar = (x, y, bw, n) => { for (let r = 0; r < n; r++) { const L = r === n - 1 ? bw * .55 : bw - (hash(r, at(x)) * 4 | 0); for (let i = 0; i < L; i++) { if (hash(i >> 1, r * 7 + at(x)) > .12) put(x + i, y + r * 4, C(M)); if (hash(i, r * 3 + y) > .55) put(x + i, y + r * 4 + 1, C(M)); } } }, rule = (y, t = 1) => rectf(px + 8, y, pw - 16, t, I);
  halo(d.date, px + 8 + d.date.length * 2, py + 6, I); halo(d.price, px + pw - 8 - d.price.length * 2, py + 6, I); vtText(d.mast, mid, py + 10, I, 1, 'center'); rule(py + 27, 2); rule(py + 30); halo(d.motto, mid, py + 33, RED); rule(py + 41);
  let y = py + 44; for (const l of d.headline) { vtText(l, mid, y, I, 1, 'center'); y += 15; } y += 4; halo(d.deck, mid, y, I); y += 9; rule(y);
  const fx = mid - 64, fy = y + 9, low = h - 8; if (d.look) { rectf(fx - 2, fy - 2, 132, 130, I); const q = portrait({ ...d.look, bg: '#8a8a80' }); for (let j = 0; j < 126; j++) for (let i = 0; i < 128; i++) { const c = q.d[Math.min(PH - 1, (j >> 1) + 1) * PW + (i >> 1)] || [138, 138, 128], l = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255 * 1.25 + .04, t = BAY[((fy + j) & 3) * 4 + ((fx + i) & 3)]; if (fy + j < H) put(fx + i, fy + j, mix([42, 37, 32], [222, 212, 186], Math.max(0, Math.min(1, Math.floor(l * 4 + t) / 4)))); } }
  halo(d.caption, mid, fy + 132, '#5a5244'); const under = fy + 142, rows = Math.floor((low - under) / 4); if (rows > 1) { bar(fx, under, 60, rows); bar(fx + 68, under, 60, rows); }
  const cw = 98, column = (x, l) => { let q = fy - 2; l.forEach((t, k) => { if (q > low - 14) return; if (t.rows) { const bh = 14 + t.rows.length * 8; rectf(x, q, cw, bh, '#dccb9c'); rectf(x, q, cw, 1, I); rectf(x, q + bh - 1, cw, 1, I); halo(t.title, x + cw / 2, q + 4, RED); t.rows.forEach(([a, b, c], i) => { halo(a, x + 4 + a.length * 2, q + 13 + i * 8, I); if (b) halo(b, x + cw - 3 - b.length * 2, q + 13 + i * 8, c || I); }); q += bh + 8; return; }
    t.head.forEach((s, i) => halo(s, x + cw / 2, q + i * 8, I)); q += t.head.length * 8 + 2; const room = Math.floor((low - q) / 4), n = k === l.length - 1 ? room : Math.min(room, 7); if (t.gone) { rectf(x, q, cw, Math.max(4, Math.min(n * 4, 30)), '#26211c'); halo('REMOVED', x + cw / 2, q + 12, '#8f8671'); q += 40; } else if (n > 0) { bar(x, q, cw, n); q += n * 4 + 7; } }); };
  column(px + 10, d.left); column(px + pw - 108, d.right);
  for (let j = py; j < H; j++) for (let x = px; x < px + pw; x++) if (Math.abs(j - 150) < 1 && (x + j) % 2) put(x, j, mix(getp(x, j), [90, 80, 60], .3));
  for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) { const nx = (x - mid) / 270, ny = (j - 110) / Math.max(190, h * .7); let L = Math.max(.35, 1.06 - .3 * (nx * nx + ny * ny)); L = Math.floor(L / .06 + BAY[(j & 3) * 4 + (x & 3)]) * .06; const c = getp(x, j); put(x, j, [Math.min(255, c[0] * L * 1.02), Math.min(255, c[1] * L), Math.min(255, c[2] * L * .94)]); }
  end();
}
