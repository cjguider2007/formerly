// Where each style's legacy comes from. Usage: node tools/deeds.js [games] [players]
import { playGame } from '../src/rules/bots.js';
const N = +process.argv[2] || 300, K = +process.argv[3] || 5, T = ['honest', 'mixed', 'schemer'], d = {}, n = {}, x = {};
for (let g = 0; g < N; g++) { const st = Array.from({ length: K }, (_, i) => T[(i + g) % 3]), s = playGame({ seed: 9000 + g, styles: st }); s.players.forEach(p => { const t = st[p.id]; n[t] = (n[t] || 0) + 1; for (const k in p.deeds) (d[k] ||= {})[t] = (d[k][t] || 0) + p.deeds[k]; for (const [k, v] of Object.entries({ trust: p.trust, seats: p.seats, yearsLed: p.yearsLed, opp: p.jobYears.opposition || 0 })) (x[k] ||= {})[t] = (x[k][t] || 0) + v; }); }
const row = (k, o) => console.log(k.padEnd(14), T.map(t => ((o[t] || 0) / n[t]).toFixed(1).padStart(7)).join(''));
console.log(''.padEnd(14), T.map(t => t.padStart(7)).join('')); Object.keys(d).sort((a, b) => (d[b].honest || 0) - (d[a].honest || 0)).forEach(k => row(k, d[k])); console.log('--'); for (const k in x) row(k, x[k]);
