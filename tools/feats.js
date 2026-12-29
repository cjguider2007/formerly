// How often each achievement happens in games of bots. Usage: node tools/feats.js [games] [players] [years]
import { Match } from '../src/core/match.js';
import { WARDROBE, EYEWEAR, MARKS, BEARDS } from '../src/art/wardrobe.js';
const N = +process.argv[2] || 300, K = +process.argv[3] || 5, Y = +process.argv[4] || 17, got = {}, T = ['honest', 'mixed', 'schemer'], names = ['Ada', 'Cole', 'Dee', 'Eli', 'Fay', 'Gus'], rules = [null, 'elected', 'crown', 'party', 'strongman', 'officers', 'faith', 'council', 'charter'];
const per = {}; for (const rule of rules) { per[rule] = {}; for (let g = 0; g < N; g++) { const m = new Match({ seats: Array.from({ length: K }, (_, i) => ({ name: names[i], bot: T[(i + g) % 3] })), seed: g * 7 + 3, mix: 'mixed', years: Y, rule }); let k = 0; while (m.stage !== 'over' && k++ < 200) m.apply({}); m.feats.won.forEach(w => { for (const id of w.keys()) per[rule][id] = (per[rule][id] || 0) + 1; }); } }
const line = (w, tag) => console.log(tag.padEnd(12), w.id.padEnd(12), rules.map(r => (100 * (per[r][w.id] || 0) / N).toFixed(0).padStart(5)).join(''), ' ', w.how, w.later ? '[later]' : '');
console.log('Times earned per 100 games, by anyone.'.padEnd(25), rules.map(r => (r || 'voted').slice(0, 5).padStart(5)).join(''));
for (const [j, l] of Object.entries(WARDROBE)) for (const w of l) if (w.how && !w.later) line(w, `${j}`.slice(0, 11));
for (const [t, l] of [['eye', EYEWEAR], ['extra', MARKS], ['beard', BEARDS]]) for (const w of l) line(w, t);
