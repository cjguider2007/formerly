import test from 'node:test'; import assert from 'node:assert';
import { Match } from '../src/core/match.js'; import * as G from '../src/rules/engine.js'; import * as Guide from '../src/ui/guide.js'; import { MOVE } from '../src/ui/text.js'; import { GOVS, TUNE } from '../src/rules/data.js';
const bad = /undefined|NaN|\[object|null/;
test('an aide has something true to say in every job and every kind of government', () => {
  const met = new Set(), rules = ['elected', 'crown', 'party', 'strongman', 'officers', 'faith', 'council', 'charter'];
  rules.forEach(rule => { for (let seed = 1; seed < 9; seed++) { const m = new Match({ seats: ['honest', 'mixed', 'schemer', 'honest', 'mixed'].map((bot, i) => ({ name: 'P' + i, bot })), seed: seed * 13, mix: 'mixed', rule, years: 17 }); let k = 0;
    while (m.stage !== 'over' && k++ < 200) { if (['spring', 'session'].includes(m.stage)) for (let i = 0; i < 5; i++) { const v = m.view(i), me = v.players[i]; if (me.jailedUntil > v.year) continue;
      const before = JSON.stringify(v), key = Guide.meeting(me, v.government); met.add(key); const a = Guide.advise(v, m.n), s = Guide.standing(m, v), hi = Guide.hello(v); assert.equal(JSON.stringify(v), before, 'advice must not change anything');
      const words = [hi, s.rank, s.danger, s.agenda.say, a.move.label, a.move.why, a.second?.label, a.second?.why, a.duty?.label, a.duty?.why, a.bill?.label, a.bill?.why, a.call, a.ask?.label, a.ask?.why, ...(a.bills || []).flatMap(b => [b.name, b.why])].filter(x => x !== undefined); words.forEach(w => { assert.equal(typeof w, 'string'); assert.doesNotMatch(w, bad, `${key}: ${w}`); assert.doesNotMatch(w, /—/); });
      assert.ok((a.fall ? G.movesTwo : G.movesOne)(v, me).some(x => JSON.stringify(x) === JSON.stringify(a.move.m)), 'the suggested move must be legal'); assert.deepEqual(Guide.advise(m.view(i), m.n), a, 'asking twice gives the same answer');
      if (me.agenda !== 'fortune') assert.ok(!['steal', 'smear', 'bribe', 'sabotage', 'plot', 'scheme', 'coup', 'strike'].includes(a.move.m.do)); } m.apply({ inputs: {}, deals: [] }); } } });
  for (const g of GOVS) assert.ok(met.has(`leader-${g}`), g); for (const j of ['treasury', 'foreign', 'war', 'interior', 'opposition', 'crown', 'opposition-dictatorship']) assert.ok(met.has(j), j);
});
test('a gentle first year hides the dirty moves and always leaves plenty', () => {
  for (const k of Object.keys(MOVE)) assert.ok(Guide.opens(k, true) >= Guide.opens(k, false) && Guide.opens(k, true) <= 3, k);
  for (const k of ['steal', 'smear', 'bribe', 'sabotage']) assert.ok(Guide.opens(k, true) > 1); for (const k of ['build', 'court', 'speech', 'help', 'rest', 'recover', 'rally']) assert.equal(Guide.opens(k, true), 1);
});
test('every page of the handbook reads', () => { const m = new Match({ seats: Array.from({ length: 5 }, (_, i) => ({ name: 'P' + i, bot: 'honest' })), seed: 5, rule: 'charter', years: 17 }); while (m.stage !== 'spring') m.apply({ inputs: {}, deals: [] }); const v = m.view(1); for (const [k, t, f] of Guide.BOOK) for (const x of [f(null, null), f(v, { year: 1, gentle: true })]) { assert.ok(x.length > 200, k); assert.doesNotMatch(x, bad, t); assert.doesNotMatch(x, /—/); } });
test('every helper a screen calls is really brought into that file', async () => { // the history book once crashed because one wasn't
  const { readFileSync } = await import('node:fs'), read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), names = [...read('ui/text.js').matchAll(/^export (?:const|function) ([a-z]\w+)/gm)].map(x => x[1]);
  for (const file of ['ui/main.js', 'ui/guide.js']) { const s = read(file), heads = s.split('\n').filter(l => l.startsWith('import ')).join('\n'), body = s.split('\n').filter(l => !l.startsWith('import ')).join('\n'); for (const n of names) if (new RegExp(`(?<![\\w.])${n}\\(`).test(body)) assert.ok(new RegExp(`\\b${n}\\b`).test(heads) || new RegExp(`(function|const|,) ${n}\\b`).test(body), `${file} calls ${n} without importing it`); }
});
