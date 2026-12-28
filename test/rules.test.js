import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../src/rules/engine.js'; import { playGame, makeBot, found, step } from '../src/rules/bots.js';
const five = ['honest', 'mixed', 'schemer', 'honest', 'schemer'];
const start = (seed = 3, styles = five) => { const s = G.createGame({ names: styles.map((_, i) => 'P' + i), seed }), b = styles.map((t, i) => makeBot(t, i + seed)); found(s, b); return [s, b]; };
const to = (s, b, phase) => { let n = 0; while (s.phase !== phase && !s.over && n++ < 200) step(s, b); };
const quiet = s => s.players.map(() => ({ move: { do: 'rest' }, votes: [true, false, false] }));

test('the same seed gives the same game', () => assert.deepEqual(playGame({ seed: 5, styles: five }), playGame({ seed: 5, styles: five })));
test('numbers stay sane in 300 whole games', () => {
  for (let g = 0; g < 300; g++) { const k = 3 + g % 4, st = Array.from({ length: k }, (_, i) => five[(i + g) % 5]), s = G.createGame({ names: st, seed: g }), b = st.map((t, i) => makeBot(t, i + g)); found(s, b); let n = 0;
    while (!s.over) { step(s, b); assert.ok(++n < 200);
      assert.equal(s.players.reduce((a, p) => a + p.seats, 0) + s.independents, 100);
      assert.equal(s.players.filter(p => p.job === 'leader').length, 1);
      if (s.phase === 'orders') { const free = s.players.filter(p => p.jailedUntil <= s.year); assert.ok(s.players.some(p => p.job === 'opposition'), 'someone opposes'); assert.ok(free.length > 0); }
      for (const p of s.players) { assert.ok(p.trust >= 0 && p.trust <= 100 && p.fund >= 0 && Number.isFinite(p.legacy)); assert.ok(Math.abs(p.e) <= 1 && Math.abs(p.p) <= 1); assert.equal(s.parties.filter(q => q.members.includes(p.id)).length, 1); }
      for (const v of Object.values(s.eco)) assert.ok(Number.isFinite(v)); for (const v of Object.values(s.laws)) assert.ok(v >= 0 && v <= 2); } }
});
test('a saved game continues exactly', () => { const [a, b1] = start(9), [, b2] = start(9); to(a, b1, 'orders'); const c = JSON.parse(JSON.stringify(a)); G.resolveOne(a, b1.map((b, i) => ({ move: { do: 'rest' } }))); G.resolveOne(c, b2.map(() => ({ move: { do: 'rest' } }))); assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(c))); });
test('a player cannot see other players\' secrets', () => {
  const [s, b] = start(4); to(s, b, 'orders'); s.evidence.push({ id: 999, about: 1, act: 'steal', strength: 40, year: s.year, known: [2], public: false, real: true });
  const v = G.view(s, 0); for (const k of ['agenda', 'fund', 'plot', 'army', 'target']) assert.equal(v.players[1][k], undefined); assert.ok(v.players[0].agenda); assert.equal(v.seed, undefined);
  assert.ok(!v.evidence.some(e => e.id === 999)); assert.ok(G.view(s, 2).evidence.some(e => e.id === 999)); assert.equal(s.players[1].agenda !== undefined, true);
});
test('illegal orders are refused', () => { const [s, b] = start(4); to(s, b, 'orders'); const op = s.players.find(p => p.job === 'opposition'); assert.throws(() => G.resolveOne(s, { [op.id]: { move: { do: 'steal' } } }), /Illegal/); assert.throws(() => G.resolveTwo(s, {}), /Not the Session/); });
test('nobody may vote for their own draft', () => { const s = G.createGame({ names: ['a', 'b', 'c'] }); assert.throws(() => G.chooseDraft(s, [{}, {}, {}], [0, 0, 1], () => []), /own draft/); });
test('someone is always left for the opposition', () => { const [s] = start(4); const me = G.leader(s).id, o = s.players.map(p => p.id).filter(i => i !== me); assert.throws(() => G.setCabinet(s, { treasury: o[0], foreign: o[1], war: o[2], interior: o[3] }), /opposition/); G.setCabinet(s, { treasury: null, foreign: null, war: null, interior: null }); assert.equal(s.phase, 'orders'); });
const session = seed => { const [s, b] = start(seed); to(s, b, 'orders'); G.resolveOne(s, {}); return s; };
test('the president breaks ties and laws move one step', () => {
  for (const [tie, want] of [[true, 1], [false, 0]]) { const s = session(4); s.laws.press = 0; s.independents = 0; s.players.forEach((p, i) => { p.seats = [25, 25, 25, 25, 0][i]; }); s.bills = [{ law: 'press', dir: 1, author: 0, back: [0] }]; const a = quiet(s); a.forEach((x, i) => { x.votes[1] = i < 2; x.tie = tie; }); G.resolveTwo(s, a); assert.equal(s.laws.press, want); }
});
test('a veto stops a bill, and two thirds overrides it', () => {
  for (const [yes, want] of [[60, 0], [70, 1]]) { const s = session(4), boss = G.leader(s).id; s.laws.press = 0; s.independents = 0; s.players.forEach(p => { p.seats = 0; }); const o = s.players.filter(p => p.id !== boss); o[0].seats = yes; o[1].seats = 100 - yes; s.bills = [{ law: 'press', dir: 1, author: o[0].id, back: [] }]; const a = quiet(s); a[o[0].id].votes[1] = true; a[boss].veto = 0; G.resolveTwo(s, a); assert.equal(s.laws.press, want); }
});
test('repealing the term ban takes two thirds', () => { for (const [yes, banned] of [[66, true], [67, false]]) { const s = session(4); s.independents = 0; s.players.forEach((p, i) => { p.seats = [yes, 100 - yes][i] || 0; }); s.bills = [{ repealBan: true, author: 0, back: [] }]; const a = quiet(s); a[0].votes[1] = true; G.resolveTwo(s, a); assert.equal(s.banRepeal, banned); } });
test('promises: two open at most, breaking costs trust, dead ones lapse', () => {
  const s = session(4), bill = { law: 'press', dir: 1 }; s.laws.press = 0; s.bills = [{ ...bill, author: 0, back: [] }];
  assert.ok(G.promise(s, { from: 1, to: 0, kind: 'vote', detail: bill })); const gone = G.promise(s, { from: 1, to: 0, kind: 'vote', detail: { law: 'labor', dir: 1 } }); assert.ok(gone); assert.equal(G.promise(s, { from: 1, to: 2, kind: 'truce' }), null);
  G.resolveTwo(s, quiet(s)); assert.equal(s.stats.broken, 1); assert.ok(s.log.some(l => l.kind === 'promise')); assert.ok(gone.lapsed && gone.kept === undefined);
});
test('every player is still in the game at the end', () => { const s = playGame({ seed: 77, styles: Array(5).fill('schemer') }); assert.equal(s.result.length, 5); assert.ok(['finished', 'coup'].includes(s.over)); });
test('the cabinet only changes for a new president or an open chair', () => {
  for (let g = 0; g < 60; g++) { const k = 3 + g % 4, st = Array(k).fill('honest'), s = G.createGame({ names: st, seed: g }), b = st.map((t, i) => makeBot(t, i + g)); found(s, b); let last = null;
    while (!s.over) { step(s, b); if (s.phase !== 'orders') continue; const now = { boss: G.leader(s).id, jobs: s.players.map(p => p.job).join() }; if (last && last.boss === now.boss && !s.log.some(l => l.year >= s.year - 1 && ['fired', 'arrest', 'president'].includes(l.kind))) assert.equal(now.jobs, last.jobs); last = now; } }
});
