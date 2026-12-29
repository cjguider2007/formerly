// Civil war: how it starts, how it's fought, how it ends.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as G from '../src/rules/engine.js'; import * as W from '../src/rules/war.js'; import * as B from '../src/rules/bots.js'; import { Match } from '../src/core/match.js'; import { person } from './match.test.js';
const ready = (seed = 3, rule = 'elected') => { // a country in its fourth fall, with player 1 able to rise
  const bots = Array.from({ length: 5 }, (_, i) => B.makeBot('honest', seed * 31 + i)); bots.forEach(b => { const d = b.draft; b.draft = v => ({ ...d(v), rule }); }); const s = G.createGame({ names: ['Ada', 'Ben', 'Cole', 'Dee', 'Eli'], seed }); B.found(s, bots); while (s.year < 1923 || s.phase !== 'session') B.step(s, bots);
  const p = s.players.find(x => x.job === 'opposition'); s.regions.forEach((r, i) => { if (i < 2) r.inf[p.id] = 60; }); p.army = 50; return { s, bots, p };
};
const calm = s => s.players.map(() => ({ move: { do: 'speech', bill: null }, votes: [true, true, true] }));
test('a rising needs two regions, some army support and time, and happens once a game', () => {
  const { s, p } = ready(); assert.ok(W.canRise(s, p)); p.army = 10; assert.ok(!W.canRise(s, p)); p.army = 50; s.regions[0].inf[p.id] = 0; assert.ok(!W.canRise(s, p)); s.regions[0].inf[p.id] = 60; s.warred = true; assert.ok(!W.canRise(s, p)); s.warred = false; assert.ok(!W.canRise(s, G.leader(s)));
  const y = s.year, a = calm(s); a[p.id].move = { do: 'rise' }; G.resolveTwo(s, a); assert.equal(s.phase, 'sides'); assert.equal(s.year, y + 1); assert.deepEqual(s.last, []); assert.deepEqual(s.war.leaders, [G.leader(s).id, p.id]);
});
test('a failed coup becomes a war only if the plotter chose that', () => {
  for (const [fallback, phase] of [['war', 'sides'], [null, null]]) { let n = 0; for (let seed = 1; seed < 40 && n < 3; seed++) { const { s, p } = ready(seed); p.plot = 1; p.army = 66; const a = calm(s); Object.assign(a[p.id], { move: { do: 'coup' }, fallback }); G.resolveTwo(s, a); if (s.takeover || G.leader(s)?.id === p.id) continue; n++; if (phase) assert.equal(s.phase, phase); else { assert.ok(!s.war); assert.ok(p.jailedUntil > s.year); } } assert.ok(n); }
});
const war = seed => { const r = ready(seed), a = calm(r.s); a[r.p.id].move = { do: 'rise' }; G.resolveTwo(r.s, a); return r; };
test('the capital starts with the government, the rebels hold at least three regions, and choosing sides sticks', () => {
  for (let seed = 1; seed < 20; seed++) { const { s, p } = war(seed), other = s.players.filter(x => s.war.side[x.id] == null).map(x => x.id), picks = []; other.forEach((i, k) => { picks[i] = k % 3; }); W.takeSides(s, picks); assert.equal(s.war.hold[W.CAPITAL], 0); assert.ok(s.war.hold.filter(h => h === 1).length >= 3); other.forEach((i, k) => assert.equal(s.war.side[i], k % 3)); assert.equal(s.war.side[p.id], 1); }
});
test('an army pushes on two fronts at most, and nobody can order what isn\'t theirs', () => {
  const { s } = war(5); W.takeSides(s, [0, 0, 0, 0, 0]); for (const k of [0, 1]) W.muster(s, k, {}); W.start(s); const f = W.fronts(s, 0), all = Object.fromEntries(f.map(x => [W.key(x.from, x.to), 'attack'])), p = W.tidyPlans(s, 0, { ...all, '9-9': 'attack' });
  assert.ok(f.length > 2); assert.equal(Object.values(p).filter(x => x === 'attack').length, 2); assert.equal(Object.keys(p).length, f.length); const boss = s.war.leaders[0]; assert.equal(W.legal(s, boss, { do: 'steal' }).do, 'inspire'); assert.ok(!W.choices(s, boss).some(x => x.do === 'switch'));
});
test('every war ends within three years, with one leader, a cabinet to pick and all the seats filled', () => {
  const how = new Set(); for (let seed = 1; seed < 90; seed++) { const { s, bots } = war(seed); let n = 0; while (s.war) { B.step(s, bots); assert.ok(++n < 12); if (s.war?.hold) assert.equal(s.war.hold.length, 8); } how.add(s.lastWar.how); assert.ok(s.lastWar.to - s.lastWar.from <= 3); assert.equal(s.players.filter(p => p.job === 'leader').length, 1); assert.equal(G.leader(s).id, s.lastWar.leaders[s.lastWar.won]); assert.equal(s.players.reduce((a, p) => a + p.seats, 0) + s.independents, 100); assert.ok(['cabinet', 'over'].includes(s.phase)); for (const p of s.players) assert.ok(Number.isFinite(p.legacy) && Number.isFinite(p.army)); }
  assert.ok(how.has('field'));
});
test('the winner decides: exile sends a loser away for three years, a pardon does not, and the new constitution holds', () => {
  const { s } = war(4); W.takeSides(s, [1, 1, 1, 1, 1]); for (const k of [0, 1]) W.muster(s, k, {}); W.start(s); s.war.won = 1; s.war.how = 'field'; s.phase = 'peace'; const old = s.war.leaders[0], y = s.year; W.peace(s, { fates: { [old]: 'exile' }, articles: { rule: 'crown', courts: 'appointed' } }); assert.equal(s.players[old].jailedUntil, y + 3); assert.equal(s.government, 'monarchy'); assert.equal(s.articles.courts, 'appointed'); assert.ok(!s.war);
  const t = war(4).s; W.takeSides(t, [1, 1, 1, 1, 1]); for (const k of [0, 1]) W.muster(t, k, {}); W.start(t); Object.assign(t.war, { won: 1, how: 'settle' }); t.phase = 'peace'; W.peace(t, { fates: { [old]: 'exile' } }); assert.ok(t.players[old].jailedUntil <= t.year); // a settlement protects the losers
});
test('people, bots, nonsense and missing players all get through a war online, and a replay matches', () => {
  let wars = 0, seen = new Set(); for (let g = 1; g <= 60; g++) { let q = g * 97; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, cfg = { seats: Array.from({ length: 5 }, (_, i) => ({ name: 'N' + i, bot: i < 1 + g % 4 ? null : 'schemer' })), seed: g * 7919 + 3, all: true }, m = new Match(cfg), turns = [];
    while (m.stage !== 'over') { if (m.stage === 'session' && !m.s.warred) { const p = m.s.players[0]; if (p.job !== 'leader') { m.s.regions[0].inf[0] += 0; } } const inputs = {}; for (const i of m.needs()) if (R() > 0.1) { inputs[i] = person(m, i, R); if (m.stage === 'session' && G.movesTwo(m.s, m.s.players[i]).some(x => x.do === 'rise')) inputs[i].move = { do: 'rise' }; } seen.add(m.stage); const t = JSON.parse(JSON.stringify({ inputs, deals: [] })); turns.push(t); m.apply(t); assert.ok(turns.length < 260); }
    if (m.s.lastWar) wars++; const k = new Match(cfg); for (const t of turns) k.apply(t); assert.deepEqual(JSON.parse(JSON.stringify(k.s)), JSON.parse(JSON.stringify(m.s))); }
  assert.ok(wars > 15, `${wars} wars`); for (const x of ['sides', 'muster', 'war', 'peace']) assert.ok(seen.has(x), x);
});
