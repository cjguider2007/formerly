import test from 'node:test'; import assert from 'node:assert/strict'; import { Match } from '../src/core/match.js'; import * as G from '../src/rules/engine.js'; import * as W from '../src/rules/war.js';
// Random but valid-ish people: some turns they send nonsense, some turns nothing at all.
export function person(m, i, R) {
  const s = m.s, pick = a => a[Math.floor(R() * a.length)];
  switch (m.stage) {
    case 'join': return { quiz: { e: R() * 2 - 1, p: R() * 2 - 1 }, party: 'P' + i, country: 'Land' + i, people: 'L' };
    case 'draft': return { place: Math.floor(R() * 5), draft: { rule: pick(['elected', 'crown', 'party', 'strongman', 'officers', 'faith', 'council', 'charter']), term: '6' } };
    case 'vote': case 'runoff': return { vote: Math.floor(R() * 6) }; case 'propose': return { k: 'rights', v: 'few', line: '<b>We, mostly</b>' }; case 'amend': return { yes: m.amend.map(() => R() < 0.5) };
    case 'cabinet': return { posts: { treasury: Math.floor(R() * 5), war: Math.floor(R() * 5), foreign: 99 }, guard: Math.floor(R() * 7) - 1 };
    case 'crowning': return { vote: Math.floor(R() * 7) };
    case 'spring': return { duty: { pick: Math.floor(R() * 12), tax: 5, borrow: 9, budget: { army: 9 }, heir: Math.floor(R() * 5), pay: 'army', gift: Math.floor(R() * 7), vow: Math.floor(R() * 9), obey: R() < 0.6 }, move: R() < 0.1 ? { do: 'nonsense' } : pick(G.movesOne(s, s.players[i])), bill: pick(G.legalBills(s)), motion: R() < 0.1 ? { do: 'boil' } : pick(G.legalMotions(s, s.players[i])), offer: R() < 0.5 };
    case 'session': return { move: pick(G.movesTwo(s, s.players[i])), ask: true, impeach: R() < 0.5, charter: pick(['republic', 'monarchy', 'theocracy', 'council', 'crowned']), after: pick(['republic', 'theocracy']), answer: 'accuse', stand: pick(['fight', 'yield', 'dance']), polls: pick(['hold', 'delay']), stay: R() < 0.3, stayed: pick(['accept', 'resist', 'dance']), fallback: pick([null, 'war']), wear: R() < 0.5, keep: R() < 0.5 };
    case 'sides': return { side: Math.floor(R() * 4) }; case 'muster': return { posts: { war: Math.floor(R() * 5), treasury: 99 } };
    case 'war': { const l = W.choices(s, i), x = pick(l), k = s.war.side[i]; return { do: x.do, ...Object.fromEntries(['region', 'side', 'country', 'deal'].filter(f => x[f]).map(f => [f, R() < 0.9 ? pick(x[f]) : 'nonsense'])), feed: [0, 4, 4, 99, 'x'], secret: pick([null, 'leak', 'starve', 'dance']), plans: k < 2 ? { put: [0, 1, 4, 99, 'x'], go: Object.fromEntries(s.war.hold.map((_, a) => [a, { to: Math.floor(R() * 10), half: R() < 0.5 }])) } : null }; }
    case 'peace': return { want: ['boil', 'land', 'money', 'glory', 'trade', 'friend'], fates: { 0: 'exile', 1: 'weaken', 2: 'pardon', 3: 'boil' }, articles: { rule: pick(['elected', 'crown', 'party', 'strongman', 'officers', 'faith', 'council', 'charter']), term: '6', rights: 'few' } };
    case 'gavel': return { votes: [1, 0, 1, 1, 0, 1] };
    case 'chamber': return { votes: [1, 0, 1, R() < 0.5, R() < 0.5], tie: R() < 0.5, hold: pick([null, 0, 1, 9]), veto: 0, decrees: [0, 1], address: pick(['pledge', 'object']) };
  }
}
const rng = n => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
export function play(seed, people = 3, total = 5) {
  const cfg = { seats: Array.from({ length: total }, (_, i) => ({ name: 'N' + i, bot: i < people ? null : ['honest', 'schemer', 'mixed'][i % 3] })), seed: seed * 7919 + 3, all: seed % 2 === 0 }, m = new Match(cfg), R = rng(seed + 1), turns = [];
  while (m.stage !== 'over') { const inputs = {}; for (const i of m.needs()) if (R() > 0.12) inputs[i] = person(m, i, R); const deals = []; if (['spring', 'session'].includes(m.stage) && R() < 0.5) deals.push({ a: 0, b: 1 + Math.floor(R() * (total - 1)), kind: ['truce', 'joint', 'merge', 'trade', 'bloc', 'buy:yes', 'buy:no'][Math.floor(R() * 7)], mine: 0, theirs: 1 }); const t = JSON.parse(JSON.stringify({ inputs, deals })); turns.push(t); m.apply(t); assert.ok(turns.length < 200); }
  return { cfg, m, turns };
}
test('whole games finish with people, bots, nonsense and missing players', () => { const seen = new Set(); for (let g = 1; g <= 150; g++) { const { m } = play(g, 1 + g % 5, 3 + g % 4 < 1 + g % 5 ? 6 : 3 + g % 4); m.s.govLog.forEach(l => seen.add(l.gov)); assert.equal(m.s.players.filter(p => p.job === 'leader').length, 1); assert.equal(m.s.players.reduce((a, p) => a + p.seats, 0) + m.s.independents, 100); for (const p of m.s.players) assert.ok(Number.isFinite(p.legacy) && p.fund >= 0); } assert.ok(seen.size >= 5); });
test('replaying the same turns gives exactly the same game', () => { for (let g = 1; g < 25; g++) { const { cfg, m, turns } = play(g), k = new Match(cfg); for (const t of turns) k.apply(t); assert.deepEqual(JSON.parse(JSON.stringify(k.s)), JSON.parse(JSON.stringify(m.s))); } });
test('asking a bot for a deal never changes the game', () => { const { cfg, turns } = play(4), a = new Match(cfg), b = new Match(cfg); for (const t of turns) { if (['spring', 'session'].includes(a.stage)) for (const kind of ['truce', 'joint', 'merge']) a.botSays(3, { a: 0, kind }); a.apply(t); b.apply(t); } assert.deepEqual(a.s, b.s); });
test('a bot\'s offer goes to one person', () => { let n = 0; for (let g = 1; g < 40; g++) { const { cfg, turns } = play(g), m = new Match(cfg); for (const t of turns) { for (const o of m.offers) { n++; assert.ok(m.humans().includes(o.to)); if (o.kind === 'trade' && m.stage === 'session') assert.notEqual(m.s.government, 'dictatorship'); } m.apply(t); } } assert.ok(n > 50); });
test('a 25-year game runs to 1945 and asks more of the counting agendas', async () => { const { agendaText } = await import('../src/rules/data.js'); const seats = Array.from({ length: 5 }, (_, i) => ({ name: 'N' + i, bot: 'mixed' })); for (const [years, end] of [[17, 1937], [25, 1945], [999, 1937]]) { const m = new Match({ seats, seed: 9, years }); let n = 0; while (m.stage !== 'over' && n++ < 200) m.apply({}); assert.equal(m.s.year, end); } assert.match(agendaText('builder', 25), /six/); assert.match(agendaText('builder'), /four/); });

test('nothing in the fall happens until everyone has voted, and only speeches are heard first', () => {
  const m = new Match({ seats: ['A', 'B', 'C', 'D'].map((name, i) => ({ name, bot: i > 1 ? 'honest' : null })), seed: 91, all: true, rule: 'elected' }); let k = 0; while (!(m.stage === 'session' && m.s.bills.length) && m.stage !== 'over' && k++ < 80) m.apply({ inputs: {}, deals: [] });
  const s = m.s, year = s.year, log = s.log.length, trust = s.players.map(p => p.trust), reports = m.reports.length; m.apply({ inputs: { 0: { move: { do: 'speech', bill: 0, dir: 1 } }, 1: { move: { do: 'rally', region: 2 } } }, deals: [] });
  assert.equal(m.stage, 'chamber'); assert.equal(s.year, year); assert.equal(s.log.length, log); assert.deepEqual(s.players.map(p => p.trust), trust); assert.equal(m.reports.length, reports);
  assert.ok(m.speeches().some(x => x.by === 0 && x.bill === 0 && x.dir === 1)); assert.ok(!m.speeches().some(x => x.by === 1));
  const n = 1 + s.bills.length; m.apply({ inputs: { 0: { votes: Array(n).fill(true) }, 1: { votes: Array(n).fill(false) } }, deals: [] }); const r = m.reports.at(-1); assert.equal(r.type, 'december'); assert.deepEqual(r.votes[0], Array(n).fill(true)); assert.deepEqual(r.votes[1], Array(n).fill(false)); assert.equal(m.speeches().length, 0);
});
test('someone in prison under controlled courts is not waited for', () => {
  const m = new Match({ seats: ['A', 'B', 'C'].map((name, i) => ({ name, bot: i > 1 ? 'honest' : null })), seed: 5, all: true, rule: 'elected' }); let k = 0; while (m.stage !== 'session' && k++ < 80) m.apply({ inputs: {}, deals: [] });
  m.s.laws.courts = 4; m.s.players[1].jailedUntil = m.s.year + 2; m.apply({ inputs: {}, deals: [] }); assert.deepEqual(m.needs(), [0]); m.s.laws.courts = 1; assert.deepEqual(m.needs(), [0, 1]);
});

test('a new faction names itself: majority, write-ins, ties to the bigger wing, and it keeps the name', () => {
  const make = () => { const m = new Match({ seats: ['A', 'B', 'C', 'D', 'E'].map((name, i) => ({ name, bot: i > 1 ? 'honest' : null })), seed: 33, all: true, rule: 'elected' }); let k = 0; while (!(m.stage === 'spring' && !m.naming.length && m.s.parties.find(p => p.members.includes(0)).members.length === 1 && m.s.parties.find(p => p.members.includes(1)).members.length === 1) && k++ < 80) m.apply({ inputs: {}, deals: [] }); m.apply({ inputs: { 0: { move: { do: 'rest' } }, 1: { move: { do: 'rest' } } }, deals: [{ a: 0, b: 1, kind: 'merge', mine: 0, theirs: 0 }] }); return m; };
  const vote = (a, b) => { const m = make(), q = m.naming.find(x => x.members.includes(0)); assert.deepEqual([...q.members].sort(), [0, 1]); assert.ok(q.options.length >= 3); m.s.players[0].seats = 5; m.s.players[1].seats = 9; const o = x => ({ faction: x, move: { do: 'speech', bill: null } }); m.apply({ inputs: { 0: o(a), 1: o(b) }, deals: [] }); assert.equal(m.naming.length, 0); return m; }, mine = m => m.s.parties.find(p => p.members.includes(0)).name;
  assert.ok(!/[<>]/.test(mine(vote('<b>Boo</b>', '<b>Boo</b>'))));
  assert.equal(mine(vote('Left', 'Right')), 'Right'); assert.equal(mine(vote('Left', null)), 'Left'); const m = vote('Us', 'Us'); assert.equal(mine(m), 'Us'); m.apply({ inputs: {}, deals: [] }); if (m.s.parties.find(p => p.members.includes(0)).members.length === 2) assert.equal(mine(m), 'Us'); assert.ok(m.s.log.some(l => /name their faction: Us/.test(l.text)));
});
