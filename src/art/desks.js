// The minister's desk, drawn from the real game. Everything that matters on it can be clicked, so each picture also
// hands back where its objects are. d is built in ui/desk.js; nothing here knows the rules.
import { C, W, H, mix, BAY, D, hash, vn, put, getp, pj, rectf, Tex, mixHex, rnd, reseed, spr } from './kit.js';
import { T, box, texTop, texSide, lathe, plane, runScene, PAL, cord, bez, glow, phoneParts, mugParts, nameplateParts, lampParts, pencilParts, cigarAshtrayParts } from './desk3d.js';
import { world, ICON, IP } from './map.js';
import { portrait, PW, PH } from './face.js';

const K = y => 1.45 / (1 + y * .0012), CAM = { oy: 282, s: 1.45, k: .0012, gy: .9, gz: .6 };
const sheet = (w, h, c, k, z = .9) => { const t = new Tex(w, h, c, k, k * z); t.crisp = []; return t; }; // a texture whose print stays sharp
const up = s => String(s).toUpperCase().normalize('NFD').replace(/→/g, 'TO').replace(/[^A-Z0-9 .,:\-+%/!?'$&]/g, '');
// Break words over a few short lines, for printing on small papers.
export function lines(s, wide, most) { const out = ['']; for (let w of up(s).split(' ')) { while (w.length > wide) { if (out.at(-1)) out.push(''); out[out.length - 1] = w.slice(0, wide); w = w.slice(wide); out.push(''); } const l = out.at(-1); if (!l) out[out.length - 1] = w; else if (l.length + 1 + w.length <= wide) out[out.length - 1] += ' ' + w; else out.push(w); } const r = out.filter(Boolean); if (r.length > most) { r.length = most; r[most - 1] = r[most - 1].slice(0, wide - 2) + '..'; } return r; }
const shot = new Map(), gray = l => { const k = JSON.stringify(l); if (!shot.has(k)) { if (shot.size > 40) shot.clear(); const q = portrait({ ...l, bg: '#8a8a80' }); shot.set(k, q.d.map(c => c && (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255)); } return shot.get(k); };
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const TONE = Array.from({ length: 9 }, (_, i) => hex(mix([42, 40, 36], [226, 218, 196], i / 8))), tone = (v, x, y) => TONE[Math.max(0, Math.min(8, Math.floor(v * 1.15 * 8 + BAY[(y & 3) * 4 + (x & 3)])))];
const photo = (t, look, x, y, w, h) => { const g = gray(look), x0 = Math.round(x * t.sx), y0 = Math.round(y * t.sy), w1 = Math.round(w * t.sx), h1 = Math.round(h * t.sy), s = Math.min(PW / w1, 66 / h1); for (let j = 0; j < h1; j++) for (let i = 0; i < w1; i++) { const X = Math.floor(PW / 2 + (i - w1 / 2) * s), Y = Math.floor(6 + j * s); if (X >= 0 && X < PW && Y < PH) t.px(x0 + i, y0 + j, tone(g[Y * PW + X] ?? .5, i, j)); } };

// ---------------- the Interior
function posture(k, set) {
  const b = box(76, 46, 9, '#3a3f3a'), t = sheet(76, 46, '#474d46', k); t.noise(['#3f453f', '#50574f'], .12, 1, 2); t.rect(1, 1, 74, 1, '#6f766c'); t.rect(3, 3, 70, 8, '#1c201d'); t.text('POLICE POSTURE', 38, 4.4, '#e8dcae', { align: 'center' });
  [['LIGHT', '#5c9a5a'], ['NORMAL', '#d9ae44'], ['CRACKDOWN', '#c3343c']].forEach(([l, c], i) => { const y = 15 + i * 10; t.disc(9, y + 2.6, 3.2, '#15181a'); t.disc(9, y + 2.6, 2.4, i === set ? c : mixHex(c, '#1c1a18', .72)); if (i === set) t.disc(8.4, y + 2, .9, '#fff4d8'); t.text(l, 15, y + .8, i === set ? '#fff4d8' : '#a3a894'); }); t.rect(60, 14, 6, 29, '#15181a'); for (let i = 0; i < 3; i++) t.rect(56, 17 + i * 10, 3, .8, '#a3a894');
  texTop(b[0], t); const ly = 23 - 17.5 - set * 10; return [b, T(box(3, 3, 5, '#b9b7a8', { metal: 1 }), { x: 25, y: ly - 3, z: 9 }), T(lathe([[4.4, 0], [5.4, 3], [4.6, 6.4], [2, 8]], '#9b1d26', { n: 16 }), { x: 25, y: ly - 4, z: 13 })];
}
function dossier(k, m) { // who or what this spring's move is about
  const L2 = T(box(46, 56, 1.4, '#c9a35c'), { x: -23.5 }), R2 = T(box(46, 56, 1.4, '#c9a35c'), { x: 23.5 }), lp = box(40, 50, .5, '#efe8d6'), rp = box(40, 50, .5, '#f4eedd'), a = sheet(40, 50, '#e9e0ca', k), b = sheet(40, 50, '#f4eedd', k);
  a.rect(5, 4, 30, 36, '#f6f0e0'); if (m.look) photo(a, m.look, 7, 6, 26, 32); else { a.rect(7, 6, 26, 32, '#d3c7a6'); const ic = ICON[m.icon]; if (ic) ic.forEach((r, j) => [...r].forEach((ch, i) => { if (IP[ch]) for (let q = 0; q < 4; q++) a.px(20 * a.sx - 13 + i * 2 + (q & 1), 23 * a.sy - ic.length + j * 2 + (q >> 1), IP[ch]); })); else { a.disc(20, 22, 9, '#8f2b27'); a.disc(20, 22, 7.6, '#d3c7a6'); a.disc(20, 22, 5, '#8f2b27'); } }
  a.text(up(m.under || '').slice(0, 12), 20, 42.5, '#26231f', { align: 'center' }); texTop(lp[0], a);
  b.text('YOUR MOVE', 3, 3, '#8f2b27'); let y = 10; for (const l of lines(m.title, 12, 3)) { b.text(l, 3, y, '#26231f'); y += 6; } b.rect(3, y + .6, 34, .6, '#a39d8c'); y += 3; for (const l of lines(m.on || '', 12, 4)) { b.text(l, 3, y, '#6a6456'); y += 6; } texTop(rp[0], b);
  return [L2, R2, T(lp, { x: -22.5, z: 1.4 }), T(rp, { x: 22.5, z: 1.4 })];
}
function telegram(k, l) { const s = box(50, 32, .5, '#e8cf86'), t = sheet(50, 32, '#e8cf86', k); t.rect(0, 0, 50, 7, l.length ? '#8f2b27' : '#7a5a24'); t.text(l.length ? 'NEW MAIL' : 'TELEGRAMS', 25, 1.2, '#fff0c4', { align: 'center' }); (l.length ? l : ['NOTHING', 'NEW']).slice(0, 3).forEach((x, i) => { t.rect(2, 9 + i * 7, x.length * 2.9 + 2, 5.8, '#fbf4e0'); t.text(x, 3, 9.8 + i * 7, l.length ? '#26231f' : '#8a7a5a'); }); texTop(s[0], t); return [s]; }
function newspaper(k, name, head, look, banned) {
  const parts = [], t = sheet(60, 42, '#ebe4cf', k); t.noise(['#ddd5bd', null], .12, 1, 4); t.text(up(name).slice(0, 12), 30, 2, '#1c1a18', { align: 'center', font: 'silk' }); t.rect(3, 9.5, 54, .7, '#1c1a18');
  const l = lines(head, 18, 2); l.forEach((x, i) => t.text(x, 30, 11.6 + i * 6, '#1c1a18', { align: 'center' })); const y0 = 13 + l.length * 6; for (let c = 0; c < 3; c++) for (let r = 0; y0 + r * 2.8 < 40; r++) t.rect(4 + c * 18, y0 + r * 2.8, 15 - (r % 3), .9, '#8f887a'); if (look) photo(t, look, 22, y0, 16, 40 - y0); if (banned) { t.line(6, 37, 54, 14, '#b8232b', 2); t.line(6, 14, 54, 37, '#b8232b', 2); }
  for (let i = 0; i < 4; i++) parts.push(T(box(60, 42, 1, i % 2 ? '#d8cfb6' : '#cfc6ac'), { rz: (i * 6 - 9) * D, x: i - 2, y: i * .8, z: i })); const top = box(60, 42, 1, '#ebe4cf'); texTop(top[0], t); parts.push(T(top, { z: 4 })); return parts;
}
function billPaper(k, b) { // the bill you mean to put forward
  const s = box(48, 54, .8, '#f2ecdc'), t = sheet(48, 54, '#f2ecdc', k); t.rect(0, 0, 48, 8, '#2c4a68'); t.text(b ? 'YOUR BILL' : 'A BILL?', 24, 1.6, '#fff4d8', { align: 'center' });
  if (b) { let y = 11; for (const l of lines(b.name, 14, 1)) { t.text(l, 24, y, '#26231f', { align: 'center' }); y += 8; } t.rect(4, y - 1.4, 40, .6, '#26231f'); for (const l of lines(b.plan, 14, 3)) { t.text(l, 24, y, '#8f2b27', { align: 'center' }); y += 6; } } else for (let r = 0; r < 6; r++) t.rect(5, 13 + r * 4.4, 38, .7, '#cfc6b0');
  t.rect(5, 49, 22, .7, '#26231f'); t.text(b ? 'SIGNED' : 'X', 5, 43.4, b ? '#2c4a68' : '#a39d8c'); if (b) { t.disc(39, 45, 5, '#c9a24a'); t.disc(39, 45, 3.4, '#a87828'); } texTop(s[0], t); return [s];
}
function tape(k, busy) {
  const b = box(70, 48, 13, '#55594f'), t = new Tex(70, 48, '#6a6e62', k, k * .9); t.noise(['#5f6358', '#747869'], .12, 1, 5); t.rect(0, 0, 70, 1, '#8a8e80');
  for (const [cx, f] of [[19, busy ? .95 : .4], [51, .62]]) { t.disc(cx, 17, 14.6, '#2a2c2a'); t.disc(cx, 17, 14, '#b9b7a8'); t.disc(cx, 17, 13 * f, '#3a2a22'); t.ring(cx, 17, 13 * f - 1.4, 13 * f, '#5a4234'); for (let a = 0; a < 3; a++) t.disc(cx + Math.cos(a * 2.094 + .5) * 6.2, 17 + Math.sin(a * 2.094 + .5) * 6.2, 2.6, '#8f8d80'); t.disc(cx, 17, 3.4, '#d8d5c6'); t.disc(cx, 17, 1.2, '#2a2c2a'); }
  t.line(19, 31, 31, 36, '#3a2a22'); t.line(51, 31, 39, 36, '#3a2a22'); t.rect(30, 33, 10, 6, '#24262a'); t.rect(32, 34, 6, 2, busy ? '#ff4a4a' : '#5a2a2a'); t.rect(4, 38, 20, 8, '#efe6c4'); t.line(14, 46, busy ? 19 : 8, 39, '#a8232b'); t.rect(5, 39, 12, 1, '#5a5548'); for (let i = 0; i < 4; i++) { t.disc(47 + i * 6, 42, 2.4, i === 1 ? '#a8232b' : '#26282a'); t.disc(46.6 + i * 6, 41.4, .9, '#8a8e80'); }
  texTop(b[0], t); const f = new Tex(70, 13, '#4a4e46', k, k * .7); f.rect(0, 0, 70, 1, '#70746a'); for (let x = 6; x < 64; x += 3) f.rect(x, 5, 1.4, 5, '#2a2c28'); texSide(b[1], f); return [b];
}
function headphones(k) { const band = new Tex(46, 40, null, k, k * .9); band.ring(23, 23, 17, 20, '#23252a', 170, 370); band.ring(23, 23, 18.6, 20, '#5a5e66', 180, 260); const p = [[plane([[-23, -20, 1.2], [23, -20, 1.2], [23, 20, 1.2], [-23, 20, 1.2]], null, band)]]; for (const s of [-1, 1]) p.push(T(lathe([[7.4, 0], [7.4, 4], [5.4, 6]], '#2c2e34', { n: 16, capM: '#6a4a3a' }), { x: s * 18.5, y: -8 })); return p; }
function drawer(k, l) {
  const b = box(48, 62, 20, '#5e4128'), t = sheet(48, 62, '#3a2616', k); t.rect(0, 0, 48, 2, '#7a5636'); t.rect(0, 0, 2, 62, '#6e4c30'); t.rect(46, 0, 2, 62, '#4a3220'); t.rect(0, 60, 48, 2, '#7a5636'); for (let i = 0; i < 26; i++) t.rect(4, 4 + i * 2.1, 40, 1.1, i % 2 ? '#8f8468' : '#b8ab8a');
  l.slice(0, 5).forEach((p, i) => { const n = up(p.name).slice(0, 6), x = 5 + (i % 2) * 14, y = 5 + i * 11; t.rect(x, y, 24, 8.4, mixHex(p.color, '#1c1410', .25)); t.rect(x, y, 24, 1, mixHex(p.color, '#fff4d8', .3)); t.text(n, x + 12, y + 2.2, '#fff4d8', { align: 'center' }); }); texTop(b[0], t);
  const f = new Tex(48, 20, '#6b4a2e', k, k * .75); f.rect(0, 0, 48, 1, '#8a6240'); f.rect(3, 3, 42, 14, '#5a3c24'); f.rect(7, 7, 14, 6, '#efe6cc'); f.rect(9, 9.5, 10, 1, '#7a6a54'); f.rect(29, 5, 9, 10, '#d9ae44'); f.rect(29, 5, 9, 1.4, '#f4d98a'); f.rect(32.6, 8, 2, 5, '#2a1810'); texSide(b[1], f); return [b];
}
function sealer(k) { // stamp and wax: this is what ends your turn
  const env = box(50, 32, 1, '#e8dcc0'), t = sheet(50, 32, '#e8dcc0', k); t.line(0, 0, 25, 17, '#b3a584'); t.line(50, 0, 25, 17, '#b3a584'); t.text('SEAL YOUR', 25, 19.4, '#8f2b27', { align: 'center' }); t.text('ORDERS', 25, 25, '#8f2b27', { align: 'center' }); t.disc(25, 11, 6, '#7a1a20'); t.disc(25, 11, 4.6, '#a8232b'); t.disc(24, 10, 1.6, '#d05a56'); texTop(env[0], t); return [env];
}
const stamp = () => [lathe([[6.4, 0], [6.4, 3], [2.6, 5]], '#c9a24a', { metal: 1, n: 16 }), lathe([[2.4, 5], [2, 9], [3.6, 14], [4.2, 18], [2.4, 21]], '#5a1a1e', { n: 14 })];

function interiorWall(d) {
  return fy => { fy = Math.round(fy); const P = PAL.int; for (let y = 0; y < fy + 2; y++) for (let x = 0; x < W; x++) put(x, y, C(y > fy - 16 ? (x % 22 < 1 ? '#1c1512' : '#33251c') : x % 9 === 0 ? P.wall[1] : P.wall[0])); for (let x = 0; x < W; x++) put(x, fy - 16, C('#5a4130'));
    const O = (W - 480) / 2 | 0, x0 = 30 + O, x1 = 150 + O, sy = fy - 20; for (let y = 0; y < sy; y++) for (let x = x0; x < x1; x++) { const t = Math.min(1, Math.floor(y / sy * 5 + BAY[(y & 3) * 4 + (x & 3)]) / 5); put(x, y, mix(C('#1a2436'), C('#42546a'), t)); }
    reseed(11); let x = x0; while (x < x1) { const w = 12 + Math.floor(rnd() * 18), h = 10 + Math.floor(rnd() * 22); for (let yy = sy - h; yy < sy; yy++) for (let xx = x; xx < Math.min(x1, x + w); xx++) put(xx, yy, C('#141a26')); for (let q = 0; q < 4; q++) { const lx = x + 2 + Math.floor(rnd() * (w - 4)), ly = sy - h + 2 + Math.floor(rnd() * (h - 4)); if (lx < x1 - 1) { put(lx, ly, C('#f0c668'), 1); put(lx, ly + 1, C('#c79a48'), 1); } } x += w + 1; }
    for (let q = 0; q < 80; q++) { const rx = x0 + Math.floor(hash(q, 9) * (x1 - x0)), ry = Math.floor(hash(q, 4) * (sy - 5)); for (let t = 0; t < 4; t++) if (rx - (t >> 1) > x0) put(rx - (t >> 1), ry + t, C('#8fa0b4')); }
    for (let y = 0; y < sy - 8; y += 6) for (let xx = x0; xx < x1; xx++) { put(xx, y, C('#8a8068')); put(xx, y + 1, C('#5c5442')); }
    for (let y = 0; y < sy; y++) for (let q = 0; q < 3; q++) { put(x0 - 1 + q, y, C('#1e1611')); put(x1 - 2 + q, y, C('#1e1611')); } for (let xx = x0 - 5; xx < x1 + 5; xx++) { put(xx, sy, C('#7a5c40')); for (let q = 1; q < 5; q++) put(xx, sy + q, C('#3e2b1e')); }
    // the country, with this year's trouble pinned on it
    const mw = 150, mh = 46, mx = 168 + O, my = fy - 20 - mh, at = (q, y) => world(118 + (q - mx) / mw * 256, 56 + (y - my) / mh * 152), wid = w => w.k === 'sea' ? 's' : w.k === 'home' ? 'h' + w.i : 'f' + w.n;
    for (let y = Math.max(0, my); y < my + mh; y++) for (let xx = mx; xx < mx + mw; xx++) { const e = Math.min(xx - mx, mx + mw - 1 - xx, y - my, my + mh - 1 - y); if (e < 3) { put(xx, y, C(e === 2 ? '#1c120c' : '#6b4a2e')); continue; } const w = at(xx, y); let c = C(w.k === 'sea' ? '#5f7f8c' : w.k === 'home' ? '#d9cda8' : '#8f8a76'); if (w.k === 'home' && d.regions[w.i].color) c = mix(c, C(d.regions[w.i].color), .38); if (wid(w) !== wid(at(xx + 1, y)) || wid(w) !== wid(at(xx, y + 1))) c = C('#4a3c2e'); put(xx, y, c); }
    const spot = [[178, 86], [246, 82], [318, 96], [170, 134], [243, 132], [314, 146], [196, 172], [276, 176]].map(([X, Y]) => [Math.round(mx + (X - 118) / 256 * mw), Math.round(my + (Y - 56) / 152 * mh)]);
    const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let q = 0; q <= n; q++) { const t = q / n; put(Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t + Math.sin(t * 3.14) * 3), C('#b8232b')); } };
    d.regions.forEach((r, i) => { const [X, Y] = spot[i]; if (r.hot > 1) for (let y = -9; y < 10; y++) for (let q = -12; q < 13; q++) { const f = (q / 12) ** 2 + (y / 9) ** 2, a = X + q, b = Y + y; if (f < 1 && a > mx + 3 && a < mx + mw - 4 && b > my + 3 && b < my + mh - 4 && BAY[(b & 3) * 4 + (a & 3)] < .62 - f * .45) put(a, b, mix(getp(a, b), [195, 52, 60], .7)); } });
    const hot = d.regions.map((r, i) => r.hot ? spot[i] : null).filter(Boolean); hot.slice(1).forEach((p, i) => line(hot[i], p));
    d.regions.forEach((r, i) => { const [X, Y] = spot[i], c = ['#d9ae44', '#e0803a', '#e03a3a'][r.hot]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) put(X + a, Y + b, C(c)); put(X - 1, Y - 1, C('#fff0d0')); });
    // the people you're watching
    const bx = 338 + O, by = Math.max(0, fy - 70), bw = 128, bh = fy - 20 - by; for (let y = by; y < by + bh; y++) for (let xx = bx; xx < bx + bw; xx++) { const e = Math.min(xx - bx, bx + bw - 1 - xx, y - by, by + bh - 1 - y); put(xx, y, C(e < 3 ? '#4a3322' : hash(xx, y) < .25 ? '#7d6040' : '#8d6e4a')); }
    const l = d.people.slice(0, 5), gap = (bw - 8) / l.length, pins = l.map((p, i) => { const X = Math.round(bx + 4 + gap * i + (gap - 22) / 2), Y = by + 4 + (i % 2) * 10, g = gray(p.look); rectf(X, Y, 22, 29, '#e9e2cf'); for (let j = 0; j < 22; j++) for (let q = 0; q < 18; q++) put(X + 2 + q, Y + 2 + j, C(tone(g[Math.floor(8 + j * 2.6) * PW + Math.floor(9 + q * 2.6)] ?? .5, q, j))); rectf(X + 2, Y + 25, 18, 2, p.color); rectf(X + 10, Y, 2, 2, '#d9ae44'); return [X + 11, Y + 1]; }); pins.slice(1).forEach((p, i) => line(pins[i], p));
    for (let xx = 0; xx < W; xx++) { put(xx, fy, C(P.edge[0])); put(xx, fy + 1, C(P.edge[1])); }
    d.wall = [{ id: 'map', x: mx, y: my, w: mw, h: mh }, { id: 'files', x: bx, y: by, w: bw, h: bh }]; };
}
function interior(cv, d) {
  const sp = runScene(cv, { ...CAM, w: d.wide, ox: d.wide / 2 }, { seat: 'int', horizon: 206, stains: [[118, 24, 10]], blot: [-92, 68, 8, 158], sky: interiorWall(d) }, (F, Tl, flat, M) => {
    F(dossier(K(60), d.move), { id: 'move', rz: -2 * D, x: -14, y: 50 }); F(newspaper(K(60), d.paper, d.news, d.newsLook, d.censored), { id: 'news', rz: 4 * D, x: 110, y: 66 }); F(telegram(K(30), d.mail), { id: 'mail', rz: 8 * D, x: -124, y: 26 }); F(billPaper(K(74), d.bill), { id: 'bill', rz: 6 * D, x: -108, y: 76 }); F(pencilParts('#b8232b'), { rz: 40 * D, x: 60, y: 92 }, .14);
    F(sealer(K(24)), { id: 'seal', rz: -4 * D, x: 74, y: 24 }); Tl(stamp(), { id: 'seal', x: 110, y: 26 });
    flat.push({ draw: () => cord(bez([-112, 120], [-140, 104], [-168, 104], [-166, 92], 26)) });
    Tl(tape(K(132) * 1.1, d.taps > 0), { id: 'tape', rz: 7 * D, x: -124, y: 138, sc: 1.05 }); F(headphones(K(76)), { rz: 24 * D, x: -166, y: 78, sc: .86 });
    const pb = { x: -12, y: 122 }; Tl(posture(K(122), d.posture), pb); for (let i = 0; i < 3; i++) M('duty' + i, [[plane([[-36, 5.5 - i * 10 - 5, 9], [36, 5.5 - i * 10 - 5, 9], [36, 5.5 - i * 10 + 5, 9], [-36, 5.5 - i * 10 + 5, 9]], null)]], pb);
    Tl(drawer(K(140), d.people), { id: 'files', rz: -8 * D, x: 92, y: 144 }); Tl(phoneParts({ lit: d.ring }), { id: 'phone', rz: -14 * D, x: 160, y: 116, sc: .9 });
    Tl(lampParts(true), { x: 148, y: 178 }); Tl(cigarAshtrayParts(60), { x: 156, y: 32, sc: .85 }); Tl(mugParts('white', '', K(150)), { rz: -10 * D, x: 46, y: 178 });
    Tl(nameplateParts(up(d.name).slice(0, 12), 'MINISTER OF INTERIOR', K(188)), { id: 'you', x: -24, y: 188 });
  }, { seat: 'int', base: .86, win: 0, lamp: [118, 150, 135, .5], lampScr: [190 + d.wide / 2, 70], vig: .34 }, () => { const g = pj([148, 169, 33]); glow(g[0], g[1], 13, '#ffe9a8', .35); if (d.taps > 0) { const r = pj([-126, 116, 17]); glow(r[0], r[1] + 3, 5, '#ff4a4a', .5); } });
  return [...d.wall, ...sp]; // the drawer and the board both hold everyone's files
}
const DESK = { interior };
export const has = job => job in DESK;
export const draw = (cv, d) => DESK[d.job](cv, d);
