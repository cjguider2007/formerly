// What is each move worth? One player gets a strong habit; compare their final legacy with playing normally.
// Usage: node tools/moves.js [games] [players]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { playGame } from '../src/rules/bots.js';
const n = +process.argv[2] || 200, K = +process.argv[3] || 5, T = ['honest', 'mixed', 'schemer'];
const go = ([t, lean]) => { let a = 0; for (let g = 0; g < n; g++) { const st = Array.from({ length: K }, (_, i) => i === g % K ? t : T[(i + g) % 3]); a += playGame({ seed: 5000 + g, styles: st, leans: st.map((_, i) => i === g % K ? lean : null) }).result[g % K].total; } return a / n; };
if (!isMainThread) { parentPort.on('message', m => parentPort.postMessage([m, go(m)])); }
else {
  const jobs = [], sets = { honest: ['build', 'court', 'investigate', 'joint', 'generals', 'rally', 'speech', 'sway', 'help', 'force answer', 'protest'], schemer: ['steal', 'spy', 'plot', 'coup', 'smear', 'bribe', 'sabotage', 'arrest', 'emergency'] };
  for (const t in sets) { jobs.push([t, null]); for (const m of sets[t]) jobs.push([t, { move: m, by: 1.5 }]); }
  const out = [], total = jobs.length;
  for (let i = 0; i < 2; i++) { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); const next = () => jobs.length ? w.postMessage(jobs.shift()) : w.terminate(); w.on('message', r => { out.push(r); next(); if (out.length === total) for (const t in sets) { const base = out.find(o => o[0][0] === t && !o[0][1])[1]; console.log(`${t} normally ${base.toFixed(1)} |`, sets[t].map(m => { const d = out.find(o => o[0][0] === t && o[0][1]?.move === m)[1] - base; return `${m} ${d > 0 ? '+' : ''}${d.toFixed(1)}`; }).join('  ')); } }); next(); }
}
