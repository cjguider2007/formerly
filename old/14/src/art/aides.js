// The six advisers who stand beside each desk. Drawn with the players' portrait code, plus one prop each.
import { portrait } from './face.js';
const L = (a, b) => (x) => x < 32 ? a : b;
function hand(q, x, y, skin, flip = 1) { q.ell(x, y, 4.6, 3.6, skin, (u, v) => .72 - (v - y) * .06 - (u - x) * .03 * flip); for (let i = 0; i < 3; i++) q.r(x - 3 + i * 3, y - 1, 1, 3, DIM[skin]); }
const DIM = { '#f0cda8': '#b98a68', '#e0b088': '#a87450', '#c68a5c': '#8c5836', '#a06a42': '#6c4228', '#7a4c30': '#4c2c1c' };
const PROP = {
  banker(q) { // green eyeshade, two beads of sweat, a ledger hugged to the chest
    q.m((x, y) => y >= 20 && y < 24 && Math.abs(x + .5 - 32) < 14.6, '#2c4a34', L(.6, .42)); q.m((x, y) => y >= 23 && y < 31 && ((x + .5 - 32) / 17) ** 2 + ((y - 23) / 7) ** 2 < 1, '#4f9a5c', (x, y) => .72 - (y - 23) * .035 - (x - 32) * .008);
    for (const [x, y] of [[19, 41], [44, 33]]) { q.r(x, y + 1, 2, 3, '#a9d4e4'); q.p(x + 1, y, '#a9d4e4'); q.p(x, y + 1, '#f2fbff'); }
    q.r(16, 63, 33, 17, '#5c211f'); q.m((x, y) => x > 20 && x < 48 && y > 63, '#8a352e', (x) => .66 - (x - 20) * .006); q.r(16, 63, 33, 1, '#a84c40'); q.r(20, 64, 1, 16, '#3c1614'); q.r(27, 67, 15, 8, '#e8dcb8'); q.r(27, 74, 15, 1, '#b8a87c'); q.r(29, 69, 11, 1, '#5a4632'); q.r(31, 71, 7, 1, '#5a4632'); for (const y of [63, 77]) q.r(45, y, 4, 3, '#d9ae44');
    hand(q, 17, 73, '#f0cda8'); hand(q, 49, 72, '#f0cda8'); },
  diplomat(q) { // pearls and a teacup
    for (let i = -6; i < 7; i++) { const x = 32 + i * 1.5, y = 60 + (1 - (i / 6) ** 2) * 6; q.r(Math.round(x), Math.round(y), 2, 2, i % 2 ? '#d8d0c4' : '#fffaf0'); }
    for (const a of [-1, 1]) q.r(32 + a * 14 - 1, 43, 2, 3, '#fffaf0');
    q.m((x, y) => y >= 65 && y < 73 && Math.abs(x + .5 - 47) < 6.5 - Math.max(0, y - 69) * .9, '#f4efe2', (x) => .84 - (x - 41) * .035); q.r(41, 67, 13, 1, '#3f6a94'); q.r(41, 65, 13, 1, '#8a5a34'); q.m((x, y) => { const d = Math.hypot(x + .5 - 54.5, y + .5 - 68.5); return d < 3.4 && d > 1.8 && x > 53; }, '#f4efe2', () => .6);
    q.m((x, y) => ((x + .5 - 47) / 10) ** 2 + ((y + .5 - 74) / 2.2) ** 2 < 1, '#f4efe2', (x) => .8 - (x - 38) * .02); hand(q, 45, 77, '#a06a42');
    for (const [x, y] of [[45, 62], [46, 61], [46, 60], [45, 59], [45, 58], [49, 62], [50, 61], [50, 60], [49, 59]]) q.p(x, y, '#cfcabb'); },
  sergeant(q) { // three stripes and a pipe
    for (let k = 0; k < 3; k++) for (let i = -5; i < 6; i++) for (const j of [0, 1]) q.p(13 + i, 68 + k * 4 + Math.round(-Math.abs(i) * .6) + j + 2, j ? '#a8842c' : '#e2c171');
    q.r(38, 50, 5, 2, '#2a1a12'); q.r(43, 51, 3, 2, '#2a1a12'); q.poly([[45, 46], [52, 46], [51, 55], [46, 55]], '#7a4424', (x) => .74 - (x - 45) * .05); q.r(45, 46, 7, 1, '#e07a34'); q.p(47, 46, '#ffd27a'); 
    for (const [x, y] of [[49, 43], [50, 42], [50, 41], [49, 39], [48, 38], [49, 35], [50, 34], [51, 33]]) q.r(x, y, 2, 1, '#c9c4b4'); },
  spy(q) { // hides behind a newspaper. Eyes stay clear
    const T = 47; q.r(4, T, 27, 80 - T, '#e4d8b8'); q.m((x, y) => x >= 32 && x < 60 && y >= T, '#d6c9a6', (x) => .72 - (x - 32) * .006); q.m((x, y) => x >= 27 && x < 31 && y >= T, '#d6c9a6', () => .56); q.r(31, T + 1, 1, 80 - T, '#7c7258'); q.r(4, T, 27, 1, '#f6eed8'); q.r(32, T, 28, 1, '#efe5c8');
    q.r(7, T + 4, 21, 4, '#2e2824'); q.r(35, T + 4, 21, 2, '#2e2824'); q.r(35, T + 7, 14, 2, '#2e2824'); for (let y = T + 11; y < 80; y += 2) { q.r(7, y, 8, 1, '#9a8f74'); if (y > T + 23) q.r(17, y, 11, 1, '#9a8f74'); q.r(35, y + 1, 9, 1, '#8c8166'); q.r(46, y + 1, 10, 1, '#8c8166'); }
    q.r(17, T + 11, 11, 11, '#6e6656'); q.m((x, y) => Math.hypot(x + .5 - 22.5, y + .5 - T - 15) < 2.4 || (y > T + 17 && y < T + 22 && Math.abs(x + .5 - 22.5) < 4.4), '#cfc4a6', () => .62);
    for (const x of [2, 57]) for (let i = 0; i < 4; i++) { q.r(x, 60 + i * 3, 5, 3, '#c68a5c'); q.r(x, 62 + i * 3, 5, 1, '#8c5836'); } },
  manager(q) { // pencil behind the ear, campaign buttons, a megaphone
    for (let i = 0; i < 11; i++) q.r(43 + i, 34 - Math.round(i * .7), 2, 2, i > 8 ? '#e8b0a0' : i < 1 ? '#2e2824' : '#e0a834');
    for (const [x, y, c] of [[19, 66, '#a8323a'], [14, 71, '#3f6a94'], [21, 73, '#d9ae44']]) { q.ell(x, y, 3.2, 3.2, c, (u, v) => .74 - (u - x) * .06); q.r(x - 1, y - 1, 2, 2, '#fffaf0'); }
    q.m((x, y) => x >= 37 && x < 56 && Math.abs(y + .5 - 69) < 2.6 + (x - 37) * .3, '#c23a40', (x, y) => .8 - (y - 61) * .026); q.m((x, y) => ((x + .5 - 56.5) / 3.2) ** 2 + ((y + .5 - 69) / 9) ** 2 < 1, '#ece5d2', () => .72); q.m((x, y) => ((x + .5 - 57) / 1.8) ** 2 + ((y + .5 - 69) / 6.6) ** 2 < 1, '#4a2020', () => .5); q.r(34, 67, 4, 4, '#2e2824'); q.r(40, 71, 3, 6, '#2e2824'); hand(q, 42, 77, '#c68a5c'); },
  chief(q) { // a lapel full of pins, one from each government so far, and a key ring that opens everything
    for (const [i, [x, y, c]] of [[16, 66, '#3f6a94'], [20, 68, '#a8323a'], [16, 71, '#d9ae44'], [20, 73, '#3f8a8a'], [16, 76, '#7a5a94']].entries()) { q.r(x, y, 3, 3, c); q.p(x, y, '#fff0c0'); }
    q.m((x, y) => { const d = Math.hypot(x + .5 - 47, y + .5 - 66); return d < 5 && d > 3.4; }, '#d9ae44', (x) => .8 - (x - 42) * .03); for (const [x, h] of [[43, 8], [47, 9], [51, 7]]) { q.r(x, 70, 1, h, '#c9c4b4'); q.r(x + 1, 70 + h - 2, 2, 1, '#c9c4b4'); q.r(x + 1, 70 + h - 4, 1, 1, '#c9c4b4'); } hand(q, 47, 62, '#e0b088'); },
};
export const AIDES = {
  treasury: { name: 'Mr. Tibbet', role: 'The nervous banker', prop: 'banker', look: { skin: 0, face: 'round', hair: 'fringe', hc: 'light', glasses: 'gold', brow: 'worry', mouth: 'frown', eye: '#3f6a94', nose: 'small', outfit: { t: 'suit', c: '#5c5a52', tie: '#3f5a44' }, bg: '#4c5a4a' } },
  foreign: { name: 'Madame Oriel', role: 'The smooth diplomat', prop: 'diplomat', look: { skin: 3, face: 'heart', hair: 'waves', hc: 'black', lash: 1, brow: 'thin', mouth: 'smirk', lip: '#8f3a4a', eye: '#7a5a34', outfit: { t: 'suit', c: '#3a5a6a', tie: '#ece5d2' }, bg: '#5a4450' } },
  war: { name: 'Sergeant Holt', role: 'The old soldier', prop: 'sergeant', look: { skin: 1, face: 'jaw', hair: 'buzz', hc: 'gray', beard: 'chevron', brow: 'angry', nose: 'big', mouth: 'flat', scar: 1, age: 2, eye: '#6a7078', outfit: { t: 'field', c: '#6f6f4c' }, bg: '#50483a' } },
  interior: { name: 'Nobody', role: 'The spy who knows too much', prop: 'spy', look: { skin: 2, face: 'long', hair: 'slick', hc: 'black', brow: 'flat', look: 'side', eye: '#3a6a4a', outfit: { t: 'overcoat', c: '#4a463e', hat: 'fedora', hc: '#4a4238' }, bg: '#3c4650' } },
  opposition: { name: 'Pip Marlowe', role: 'The scrappy campaign manager', prop: 'manager', look: { skin: 2, face: 'oval', hair: 'curly', hc: 'red', lash: 1, brow: 'flat', mouth: 'smile', eye: '#3a6a4a', outfit: { t: 'cardi', c: '#8a7a4a' }, bg: '#46566a' } },
  leader: { name: 'Mr. Fenwick', role: 'The chief of staff who outlasts everyone', prop: 'chief', look: { skin: 1, face: 'long', hair: 'center', hc: 'white', brow: 'thin', mouth: 'flat', age: 2, eye: '#6a7078', outfit: { t: 'suit', c: '#2c2c34', tie: '#6a6a74' }, bg: '#5a5040' } },
};
export function aide(job) { const a = AIDES[job], q = portrait(a.look); PROP[a.prop](q); return q; }
const kept = new Map();
export function aidePic(job, head = false) { // as an image for the page
  const k = job + head; if (kept.has(k)) return kept.get(k); const d = aide(job).d, [X, Y, w, h] = head ? [8, 6, 48, 52] : [0, 0, 64, 80], c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = d[(j + Y) * 64 + i + X]; im.data.set([p[0], p[1], p[2], 255], (j * w + i) * 4); } x.putImageData(im, 0, 0); kept.set(k, c.toDataURL()); return kept.get(k);
}
const BOOK = ['..kkkkkkkkkkkkkkk.', '.kRrrrrrrrrrrrrrrk', '.kRrrrrrrrrrrrrrrk', '.kRrrgggggggggrrrk', '.kRrrgrrrrrrrgrrrk', '.kRrrgrryyyrrgrrrk', '.kRrrgrryryrrgrrrk', '.kRrrgrrrryrrgrrrk', '.kRrrgrrryyrrgrrrk', '.kRrrgrrryrrrgrrrk', '.kRrrgrrrrrrrgrrrk', '.kRrrgrrryrrrgrrrk', '.kRrrgrrrrrrrgrrrk', '.kRrrgggggggggrrrk', '.kRrrrrrrrrrrrrrrk', '.kRrrrrrrrrrrrrrrk', '.kwwwwwwwwwwwwwwk.', '.kpwpwpwpwpwpwpwk.', '.kwwwwwwwwwwwwwwk.', '..kkkkkkkkkkkkkkk.'], INKS = { k: '#1b120d', R: '#a8483c', r: '#7a2f2a', g: '#b8913e', y: '#f0d58e', w: '#efe6cc', p: '#c9bc98' };
export function bookPic() { if (kept.has('book')) return kept.get('book'); const c = document.createElement('canvas'); c.width = 18; c.height = 20; const x = c.getContext('2d'); BOOK.forEach((l, j) => [...l].forEach((q, i) => { if (INKS[q]) { x.fillStyle = INKS[q]; x.fillRect(i, j, 1, 1); } })); kept.set('book', c.toDataURL()); return kept.get('book'); }
