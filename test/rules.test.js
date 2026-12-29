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
      if (s.phase === 'orders') { const free = s.players.filter(p => p.jailedUntil <= s.year); assert.ok(s.council || s.crown || s.players.some(p => p.job === 'opposition'), 'someone opposes'); assert.ok(free.length > 0); }
      for (const p of s.players) { assert.ok(p.trust >= 0 && p.trust <= 100 && p.fund >= 0 && Number.isFinite(p.legacy)); assert.ok(Math.abs(p.e) <= 1 && Math.abs(p.p) <= 1); assert.equal(s.parties.filter(q => q.members.includes(p.id)).length, 1); }
      for (const v of Object.values(s.eco)) assert.ok(Number.isFinite(v)); for (const v of Object.values(s.laws)) assert.ok(v >= 0 && v <= 4); } }
});
test('a saved game continues exactly', () => { const [a, b1] = start(9), [, b2] = start(9); to(a, b1, 'orders'); const c = JSON.parse(JSON.stringify(a)); G.resolveOne(a, b1.map((b, i) => ({ move: { do: 'rest' } }))); G.resolveOne(c, b2.map(() => ({ move: { do: 'rest' } }))); assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(c))); });
test('a player cannot see other players\' secrets', () => {
  const [s, b] = start(4); to(s, b, 'orders'); s.evidence.push({ id: 999, about: 1, act: 'steal', strength: 40, year: s.year, known: [2], public: false });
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
    while (!s.over) { step(s, b); if (s.phase !== 'orders') continue; const now = { boss: G.leader(s).id, jobs: s.players.map(p => p.job).join() }; if (last && last.boss === now.boss && !s.log.some(l => l.year >= s.year - 1 && ['fired', 'arrest', 'president', 'crown', 'peace', 'fall', 'coup', 'government', 'convention', 'death'].includes(l.kind))) assert.equal(now.jobs, last.jobs); last = now; } }
});
const inGov = (rule, seed = 6) => { const s = G.createGame({ names: ['a', 'b', 'c', 'd', 'e'], seed }), d = { rule, term: 4, apportion: 'population', army: 'leader', power: 'central', rights: 'limited', courts: 'appointed' }; G.chooseDraft(s, [d, d, d, d, d], [1, 2, 3, 4, 0], t => [1, 2, 3, 4, 0].map(x => t.includes(x) ? x : t[0])); G.ratify(s); G.setCabinet(s, {}); return s; };
test('a decree needs only the dictator', () => { const s = inGov('strongman'); G.resolveOne(s, {}); s.laws.labor = 0; s.bills = [{ law: 'labor', dir: 1, author: 0, back: [] }]; const a = quiet(s); a[G.leader(s).id].decrees = [0]; G.resolveTwo(s, a); assert.equal(s.laws.labor, 1); });
test('the royal council can delay a decree one year, not two', () => { const s = inGov('crown'), k = G.leader(s).id; for (const want of [0, 1]) { if (s.phase === 'cabinet') G.setCabinet(s, {}); G.resolveOne(s, {}); s.laws.labor = 0; s.independents = 0; s.players.forEach((p, i) => { p.seats = 20; }); s.bills = [{ law: 'labor', dir: 1, author: 0, back: [] }]; const a = quiet(s); a[k].decrees = [0]; G.resolveTwo(s, a); assert.equal(s.laws.labor, want); } });
test('the party congress can replace its chairman', () => { const s = inGov('party'), k = G.leader(s).id; G.resolveOne(s, {}); s.year++; s.independents = 10; s.players.forEach((p, i) => { p.seats = 18; }); const a = quiet(s), c = s.players.find(p => p.id !== k).id; a[c].move = { do: 'challenge' }; a.forEach((x, i) => { x.impeach = i !== k; }); G.resolveTwo(s, a); assert.equal(G.leader(s).id, c); assert.equal(s.government, 'oneparty'); });
test('two thirds at a convention change the government', () => { for (const [yes, gov] of [[3, 'dictatorship'], [4, 'republic']]) { const s = inGov('strongman'); s.year += 4; G.resolveOne(s, {}); const a = quiet(s), o = s.players.filter(p => p.job !== 'leader').map(p => p.id); a[o[0]].move = { do: 'convention', gov: 'republic' }; o.slice(0, yes).forEach(i => { a[i].charter = 'republic'; }); G.resolveTwo(s, a); assert.equal(s.government, gov); } });
test('an old monarch dies, keeps the legacy and starts over', () => { const s = inGov('crown'); const k = G.leader(s).id; s.players[k].fund = 4; s.players[k].legacy = 30; s.reignStart = s.year - 40; G.resolveOne(s, {}); G.resolveTwo(s, quiet(s)); const p = s.players[k]; assert.equal(p.name, 'a b c d e'.split(' ')[k] + ' II'); assert.equal(p.fund, 0); assert.ok(p.legacy > 25); assert.notEqual(G.leader(s).id, k); });
test('blackmail: giving in binds both sides, and leaking anyway is a broken promise', () => {
  const s = session(4), bill = { law: 'press', dir: 1, author: 0, back: [] }; s.laws.press = 2; s.bills = [bill]; s.players[1].fund = 1; s.promises = [];
  s.evidence = [{ id: 900, about: 1, act: 'steal', strength: 40, year: s.year, known: [0], public: false }];
  assert.equal(G.threaten(s, 2, 1, 900, 'yes', 0, true), false); assert.equal(G.threaten(s, 0, 1, 900, 'yes', 0, true), true); assert.equal(G.canThreaten(s, 0, 1, 900), false); assert.ok(s.evidence.some(e => e.act === 'blackmail' && e.about === 0 && e.known.includes(1)));
  const a = quiet(s); a[1].votes = [true, true]; a[0].move = { do: 'leak', evidence: 900 }; const t = s.players[0].trust; G.resolveTwo(s, a); assert.equal(s.stats.kept, 1); assert.equal(s.stats.broken, 1); assert.ok(s.players[0].trust < t);
});
test('a wiretap shows what they want, only to the listener', () => { const [s, b] = start(4); to(s, b, 'orders'); s.players[0].heard = { 1: true }; s.taps = [{ by: 0, of: 1, year: s.year }]; assert.ok(G.view(s, 0).players[1].agenda); assert.equal(G.view(s, 2).players[1].agenda, undefined); assert.equal(G.view(s, 0).players[2].agenda, undefined); assert.equal(G.view(s, 1).taps.length, 0); });
test('backers count in full, regions and warnings move the odds', () => {
  const s = session(4), boss = G.leader(s), [a, b, c] = s.players.filter(p => p !== boss); [a, b, c].forEach(p => { p.jailedUntil = 0; }); a.plot = 1; a.army = 50; b.army = 20; s.regions.forEach(r => { r.inf = r.inf.map(() => 1); r.inf[boss.id] = 30; });
  assert.equal(G.coupOdds(s, a).ready, false); const alone = G.coupOdds(s, a).odds; assert.equal(G.recruit(s, a.id, b.id, 'yes'), true); const two = G.coupOdds(s, a); assert.equal(two.army, 70); assert.equal(two.ready, true); assert.ok(Math.abs(two.odds - alone - 20 / 110) < 1e-9);
  s.regions[4].inf[a.id] = 90; assert.ok(Math.abs(G.coupOdds(s, a).odds - two.odds - 0.08) < 1e-9); s.regions[0].inf[a.id] = 90; assert.ok(Math.abs(G.coupOdds(s, a).odds - two.odds - 0.1) < 1e-9);
  s.evidence.push({ id: 901, about: a.id, act: 'plot', strength: 50, year: s.year, known: [], public: false }); assert.equal(G.recruit(s, a.id, c.id, 'tell'), false); assert.ok(Math.abs(G.coupOdds(s, a).odds - two.odds + 0.05) < 1e-9); assert.ok(s.evidence.find(e => e.id === 901).known.includes(boss.id));
  assert.equal(G.recruit(s, a.id, boss.id, 'yes'), false, 'nobody recruits the leader'); assert.equal(G.view(s, a.id).warned, undefined); assert.deepEqual(G.view(s, c.id).backing, {}); G.resolveTwo(s, quiet(s)); assert.deepEqual(s.backing, {});
});
test('getting caught stealing costs every coin, and each theft is louder', () => {
  const [s, b] = start(4); to(s, b, 'orders'); const p = s.players.find(x => ['war', 'foreign', 'interior'].includes(x.job)); s.laws.press = 4; s.evidence = []; const steal = () => { const k = s.phase; G.resolveOne(s, { [p.id]: { move: { do: 'steal' } } }); };
  p.fund = 0; p.stole = 3; steal(); const e = s.evidence.find(x => x.about === p.id && x.act === 'steal'); assert.equal(e.strength, 44 + 27); p.fund = 4; e.known.push(G.leader(s).id); s.laws.press = 1; s.independents = 0; const boss = G.leader(s).id; G.resolveTwo(s, { [boss]: { move: { do: 'leak', evidence: e.id }, votes: [] } }); assert.equal(p.fund, 0);
});
