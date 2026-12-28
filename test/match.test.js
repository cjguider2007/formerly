import test from 'node:test'; import assert from 'node:assert/strict'; import { Match } from '../src/core/match.js'; import * as G from '../src/rules/engine.js';
// Random but valid-ish people: some turns they send nonsense, some turns nothing at all.
export function person(m, i, R) {
  const s = m.s, pick = a => a[Math.floor(R() * a.length)];
  switch (m.stage) {
    case 'join': return { quiz: { e: R() * 2 - 1, p: R() * 2 - 1 }, party: 'P' + i, country: 'Land' + i, people: 'L' };
    case 'draft': return { place: Math.floor(R() * 5), draft: { rule: pick(['elected', 'crown', 'party', 'strongman']), term: '6' } };
    case 'vote': case 'runoff': return { vote: Math.floor(R() * 6) }; case 'propose': return { k: 'rights', v: 'few', line: '<b>We, mostly</b>' }; case 'amend': return { yes: m.amend.map(() => R() < 0.5) };
    case 'cabinet': return { posts: { treasury: Math.floor(R() * 5), war: Math.floor(R() * 5), foreign: 99 } };
    case 'spring': return { duty: { pick: Math.floor(R() * 12), tax: 5, borrow: 9, budget: { army: 9 }, heir: Math.floor(R() * 5), pay: 'army' }, move: R() < 0.1 ? { do: 'nonsense' } : pick(G.movesOne(s, s.players[i])), bill: pick(G.legalBills(s)) };
    case 'session': return { move: pick(G.movesTwo(s, s.players[i])), votes: [1, 0, 1], tie: R() < 0.5, decrees: [0, 1], ask: true, impeach: R() < 0.5, charter: pick(['republic', 'monarchy']), after: pick(['republic', 'monarchy']), address: pick(['pledge', 'object']), answer: 'accuse', backs: Math.floor(R() * 5) };
  }
}
const rng = n => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
export function play(seed, people = 3, total = 5) {
  const cfg = { seats: Array.from({ length: total }, (_, i) => ({ name: 'N' + i, bot: i < people ? null : ['honest', 'schemer', 'mixed'][i % 3] })), seed: seed * 7919 + 3, all: seed % 2 === 0 }, m = new Match(cfg), R = rng(seed + 1), turns = [];
  while (m.stage !== 'over') { const inputs = {}; for (const i of m.needs()) if (R() > 0.12) inputs[i] = person(m, i, R); const deals = []; if (['spring', 'session'].includes(m.stage) && R() < 0.5) deals.push({ a: 0, b: 1 + Math.floor(R() * (total - 1)), kind: ['truce', 'joint', 'merge', 'trade'][Math.floor(R() * 4)], mine: 0, theirs: 1 }); const t = JSON.parse(JSON.stringify({ inputs, deals })); turns.push(t); m.apply(t); assert.ok(turns.length < 200); }
  return { cfg, m, turns };
}
test('whole games finish with people, bots, nonsense and missing players', () => { const seen = new Set(); for (let g = 1; g <= 150; g++) { const { m } = play(g, 1 + g % 5, 3 + g % 4 < 1 + g % 5 ? 6 : 3 + g % 4); m.s.govLog.forEach(l => seen.add(l.gov)); assert.equal(m.s.players.filter(p => p.job === 'leader').length, 1); assert.equal(m.s.players.reduce((a, p) => a + p.seats, 0) + m.s.independents, 100); for (const p of m.s.players) assert.ok(Number.isFinite(p.legacy) && p.fund >= 0); } assert.equal(seen.size, 4); });
test('replaying the same turns gives exactly the same game', () => { for (let g = 1; g < 25; g++) { const { cfg, m, turns } = play(g), k = new Match(cfg); for (const t of turns) k.apply(t); assert.deepEqual(JSON.parse(JSON.stringify(k.s)), JSON.parse(JSON.stringify(m.s))); } });
test('asking a bot for a deal never changes the game', () => { const { cfg, turns } = play(4), a = new Match(cfg), b = new Match(cfg); for (const t of turns) { if (['spring', 'session'].includes(a.stage)) for (const kind of ['truce', 'joint', 'merge']) a.botSays(3, { a: 0, kind }); a.apply(t); b.apply(t); } assert.deepEqual(a.s, b.s); });
test('a bot\'s offer goes to one person', () => { let n = 0; for (let g = 1; g < 40; g++) { const { cfg, turns } = play(g), m = new Match(cfg); for (const t of turns) { for (const o of m.offers) { n++; assert.ok(m.humans().includes(o.to)); if (o.kind === 'trade' && m.stage === 'session') assert.notEqual(m.s.government, 'dictatorship'); } m.apply(t); } } assert.ok(n > 50); });
test('a 25-year game runs to 1945 and asks more of the counting agendas', async () => { const { agendaText } = await import('../src/rules/data.js'); const seats = Array.from({ length: 5 }, (_, i) => ({ name: 'N' + i, bot: 'mixed' })); for (const [years, end] of [[17, 1937], [25, 1945], [999, 1937]]) { const m = new Match({ seats, seed: 9, years }); let n = 0; while (m.stage !== 'over' && n++ < 200) m.apply({}); assert.equal(m.s.year, end); } assert.match(agendaText('builder', 25), /six/); assert.match(agendaText('builder'), /four/); });
