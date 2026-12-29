// Civil war. While s.war exists, bills, budgets and elections wait and everyone has a war job instead.
// Order of things: a rising in the fall -> sides (secret, then shown) -> each side's leader hands out jobs -> half-years of war -> peace.
// Side 0 is the government, side 1 the rebels, side 2 stays out of it.
import { JOBS, BLOCS, REGIONS, COUNTRIES, ARTICLES, GOV_OF, TUNE } from './data.js';
import * as G from './engine.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = s => G.rand(s), P = (s, id) => s.players[id], sum = a => a.reduce((x, y) => x + y, 0);
export const LINKS = [[0, 1], [0, 3], [0, 4], [1, 2], [1, 4], [2, 4], [2, 5], [3, 4], [3, 6], [4, 5], [4, 6], [4, 7], [5, 7], [6, 7]]; // regions that touch
export const CAPITAL = REGIONS.findIndex(r => r.kind === 'capital'), PLANS = ['attack', 'hold', 'back'], LENGTH = 6; // half-years before a settlement is forced
export const names = l => l.map(i => REGIONS[i].name).join(', ').replace(/, ([^,]*)$/, ' and $1');
export const FATES = ['pardon', 'weaken', 'exile'];
const T = TUNE.war;

export const lands = (s, p) => s.regions.flatMap((r, i) => r.inf.every((x, k) => k === p.id || x < r.inf[p.id]) ? [i] : []); // where this player leads
export const canRise = (s, p) => !s.war && !s.warred && p.job !== 'leader' && p.jailedUntil <= s.year && lands(s, p).length >= 2 && p.army >= T.riseArmy && s.year - s.start >= 2 && s.start + s.years - s.year >= 3;

export function begin(s, by, failed = false) {
  const boss = G.leader(s); s.warred = true;
  s.war = { since: s.year + 1, half: 0, leaders: [boss.id, by.id], began: by.id, failed, side: s.players.map(p => p.id === boss.id ? 0 : p.id === by.id ? 1 : null), switched: s.players.map(() => false), hold: null, troops: [0, 0], morale: [0, 0], owed: [0, 0], posts: [{}, {}], hurt: s.regions.map(() => 0), aid: s.countries.map(() => null), claim: lands(s, by), won: null };
  G.note(s, 'rising', `${by.name} calls ${names(lands(s, by))} to arms. It is civil war.`); G.legacy(by, -1, 'rising');
  for (const q of s.promises) if (q.open) { q.open = false; q.lapsed = true; } // old deals are off
  Object.assign(s, { bills: [], needs: [], nextNeeds: [], asks: [], requests: [], problems: [], pending: null, backing: {}, warned: {}, emergency: 0, last: [], taps: [] });
  by.plot = 0; s.players.forEach(p => { p.jailedUntil = Math.min(p.jailedUntil, s.year); delete p.lostJob; delete p.abdicated; }); // the jails open
  G.yearPasses(s); s.phase = 'sides';
}
// picks[id] = 0, 1 or 2. Regions follow whoever they already listen to; the capital starts with the government.
export function takeSides(s, picks) {
  const w = s.war; w.side = w.side.map((x, i) => x ?? (picks[i] === 0 || picks[i] === 1 ? picks[i] : 2));
  w.hold = s.regions.map((r, i) => { if (i === CAPITAL) return 0; const v = [0, 0]; let own = -1; r.inf.forEach((x, k) => { if (w.side[k] < 2) v[w.side[k]] += x; else own = Math.max(own, x); }); return w.claim.includes(i) ? 1 : own > v[0] && own > v[1] ? 2 : v[1] > v[0] ? 1 : 0; });
  const order = s.regions.map((_, i) => i).filter(i => i !== CAPITAL).sort((a, b) => s.regions[b].inf[w.leaders[1]] - s.regions[a].inf[w.leaders[1]] || a - b); for (const i of order) if (w.hold.filter(h => h === 1).length < 3) w.hold[i] = 1;
  for (const k of [0, 1]) { const own = s.players.filter(p => w.side[p.id] === k); w.troops[k] = T.base[k] + (k ? 0 : s.budget.army * 0.8 + (s.articles.army === 'regions' ? -1.5 : 0)) + sum(own.map(p => p.army)) / T.armyPer + sum(w.hold.map((h, i) => h === k ? REGIONS[i].pop : 0)) / T.popPer; }
  const boss = P(s, w.leaders[0]), angry = sum(s.regions.map(r => r.resent + r.buried)) / 8; w.morale = [clamp(62 + (boss.trust - 50) / 2 - angry / 6, 35, 85), clamp(56 + (P(s, w.leaders[1]).trust - 50) / 3 + angry / 3 + (w.failed ? -5 : 0), 35, 85)];
  s.players.forEach(p => { if (w.side[p.id] === 2) G.trust(s, p, 1); }); s.phase = 'muster';
  G.note(s, 'war', `The government holds ${w.hold.filter(h => h === 0).length} regions, the rebels ${w.hold.filter(h => h === 1).length}.`);
}
export const crew = (s, k) => s.players.filter(p => s.war.side[p.id] === k && p.id !== s.war.leaders[k]).map(p => p.id); // everyone on a side except its leader
export function muster(s, k, posts) { // posts = { war: id, ... }; anyone left over gets the first empty chair
  const w = s.war, free = crew(s, k), out = {}; for (const j of JOBS) { const i = free.indexOf(posts?.[j]); if (i >= 0) out[j] = free.splice(i, 1)[0]; } for (const j of JOBS) if (out[j] == null && free.length) out[j] = free.shift(); w.posts[k] = out;
}
export const start = s => { s.phase = 'war'; };
export const role = (s, id) => { const w = s.war, k = w.side[id]; return k === 2 ? 'neutral' : w.leaders[k] === id ? 'leader' : JOBS.find(j => w.posts[k][j] === id) || 'war'; };
export const key = (a, b) => `${a}-${b}`;
export function fronts(s, k) { // from my region into one that isn't mine
  const h = s.war.hold; return LINKS.flatMap(([a, b]) => h[a] === k && h[b] !== k ? [{ from: a, to: b, foe: h[b] }] : h[b] === k && h[a] !== k ? [{ from: b, to: a, foe: h[a] }] : []);
}
export function choices(s, id) { // what this person may do this half-year (the War minister's plans come separately)
  const w = s.war, k = w.side[id], r = role(s, id), out = [];
  if (r === 'neutral') { out.push({ do: 'shelter' }, { do: 'sell', side: 0 }, { do: 'sell', side: 1 }, { do: 'calls' }, { do: 'join', side: 0 }, { do: 'join', side: 1 }); return out; }
  if (r === 'leader') out.push({ do: 'inspire' }, { do: 'push' }, { do: 'amnesty' }, ...(w.half > 0 ? [{ do: 'yield' }] : []));
  if (r === 'war') out.push({ do: 'plans' });
  if (r === 'treasury') out.push({ do: 'bonds' }, { do: 'print' }, { do: 'seize' }, { do: 'steal' });
  if (r === 'foreign') out.push(...s.countries.map((_, i) => ({ do: 'arms', country: i })).filter(x => w.aid[x.country] == null || w.aid[x.country] === k), { do: 'block' });
  if (r === 'interior') out.push({ do: 'calm' }, { do: 'hunt' }, ...w.hold.flatMap((h, i) => h !== k && i !== CAPITAL ? [{ do: 'stir', region: i }] : []));
  if (r !== 'leader' && !w.switched[id]) out.push({ do: 'switch' });
  return out;
}
const same = (a, b) => ['do', 'side', 'country', 'region'].every(q => (a[q] ?? null) === (b[q] ?? null));
export const legal = (s, id, m) => (m && choices(s, id).find(x => same(x, m))) || choices(s, id)[0];
const WEIGHT = { attack: 2.4, hold: 1, back: 0.25 };
const backs = (s, i, k) => { const v = [0, 0]; s.regions[i].inf.forEach((x, p) => { if (s.war.side[p] < 2) v[s.war.side[p]] += x; }); return v[0] + v[1] ? v[k] / (v[0] + v[1]) : 0.5; }; // how much of a region would rather be on side k
export const ATTACKS = 2; // an army can only push on so many fronts at once
export const tidyPlans = (s, k, plans) => { let n = 0; return Object.fromEntries(fronts(s, k).map(f => { const q = key(f.from, f.to), x = plans?.[q]; return [q, x === 'attack' && ++n > ATTACKS ? 'hold' : PLANS.includes(x) ? x : 'hold']; })); };
const walls = i => i === CAPITAL ? T.walls : 1;
function forces(s, k, plans, push = 1) { // the army is spread over the fronts by what each one is told to do
  const w = s.war, f = fronts(s, k), all = sum(f.map(x => WEIGHT[plans[key(x.from, x.to)]] ?? 1)) || 1, out = {};
  for (const x of f) { const p = plans[key(x.from, x.to)] || 'hold'; out[key(x.from, x.to)] = w.troops[k] * (WEIGHT[p] / all) * (0.6 + w.morale[k] / 125) * (p === 'attack' ? push : 1); } return out;
}
const guard = (s, i, k) => s.war.hold[i] === 2 ? 1.6 + REGIONS[i].pop / 9 : 0; // neutral regions defend themselves a little
export function outlook(s, k, plans) { // rough odds for every front, if the other side simply holds. For the War minister's screen and for bots
  const f = forces(s, k, plans), foe = 1 - k, theirs = forces(s, foe, tidyPlans(s, foe, null));
  return Object.fromEntries(fronts(s, k).map(x => { const q = key(x.from, x.to), a = f[q], d = x.foe === 2 ? guard(s, x.to) : (theirs[key(x.to, x.from)] || 0) * T.dig * walls(x.to) * (0.8 + 0.4 * backs(s, x.to, foe)), mine = f[q] * T.dig * walls(x.from) * (0.8 + 0.4 * backs(s, x.from, k)), t = theirs[key(x.to, x.from)] || 0; return [q, { take: clamp(a * a / (a * a + d * d), 0.05, 0.95), keep: x.foe === 2 ? 1 : plans[q] === 'back' ? 0.15 : clamp(mine * mine / (mine * mine + t * t * 2.25), 0.05, 0.95) }]; }));
}

// orders[id] = { do, plans, ... }. One half-year of war.
export function fight(s, orders) {
  const w = s.war, from = s.log.length, was = [...w.hold], before = { troops: [...w.troops], morale: [...w.morale] }, acts = s.players.map(p => legal(s, p.id, orders[p.id])), roles = s.players.map(p => role(s, p.id)), sides = [...w.side];
  const have = (k, j, d) => { const id = w.posts[k][j]; return id != null && acts[id].do === d ? P(s, id) : null; }, skill = p => p.job === JOBS.find(j => w.posts[sides[p.id]]?.[j] === p.id) ? 1.2 : 1, note = (text, extra = {}) => G.note(s, 'war', text, extra), name = i => REGIONS[i].name;
  s.players.forEach(p => { delete p.longshot; }); const push = [1, 1], block = [0, 0], stories = [], battles = [];
  // changing sides comes first
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id];
    if (m.do === 'join') { w.side[p.id] = m.side; w.troops[m.side] += p.army / T.armyPer; note(`${p.name} stops watching and joins the ${m.side ? 'rebels' : 'government'}.`, { about: p.id }); }
    if (m.do === 'switch') { const j = JOBS.find(q => w.posts[k][q] === p.id), hunted = have(k, 'interior', 'hunt'); w.switched[p.id] = true; if (hunted && hunted.id !== p.id && rand(s) < 0.5) { G.trust(s, p, -6); p.army *= 0.4; w.morale[k] -= 2; G.legacy(p, -1.5, 'caught'); G.legacy(hunted, 2, 'war'); note(`${p.name} is stopped at the front line with a packed suitcase.`, { about: p.id }); continue; }
      delete w.posts[k][j]; w.side[p.id] = 1 - k; const t = 1 + p.army / T.armyPer; w.troops[k] = Math.max(1, w.troops[k] - t); w.troops[1 - k] += t; w.morale[k] -= 6; w.morale[1 - k] += 4; G.trust(s, p, -5); G.legacy(p, -0.5, 'turncoat'); note(`${p.name} changes sides and joins the ${k ? 'government' : 'rebels'}.`, { about: p.id }); } }
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id]; if (m.do === 'switch' || m.do === 'join') continue;
    if (k === 2) { if (m.do === 'shelter') { G.gain(s.regions[p.home], p, 4); G.trust(s, p, 1.5); G.legacy(p, 1.2, 'shelter'); } if (m.do === 'sell') { w.troops[m.side] += 1.2; G.legacy(p, 1.3, 'war trade'); G.trust(s, p, -1.5); if (rand(s) < 0.4) { p.fund++; } note(`Somebody neutral is selling boots to the ${m.side ? 'rebels' : 'government'}.`); } if (m.do === 'calls') { w.morale[0] -= 4; w.morale[1] -= 4; G.legacy(p, 1.4, 'peace talk'); G.trust(s, p, 1); } continue; }
    const q = skill(p); G.legacy(p, T.serve, 'war');
    if (m.do === 'inspire') { w.morale[k] += 7; G.trust(s, p, 0.5); } if (m.do === 'push') { push[k] = 1.25; w.morale[k] -= 3; } if (m.do === 'amnesty') { w.morale[1 - k] -= 5; G.trust(s, p, 1); }
    if (m.do === 'bonds') { w.troops[k] += 1.6 * q; s.eco.debt += 2.2; } if (m.do === 'print') { w.troops[k] += 2.6 * q; s.eco.prices += 3; w.morale[k] -= 2; } if (m.do === 'seize') { w.troops[k] += 2.8 * q; w.hold.forEach((h, i) => { if (h === k) s.regions[i].resent += 6; }); G.mood(s, 'business', p, -6); G.mood(s, 'landowners', p, -5); w.morale[k] -= 1; }
    if (m.do === 'steal') { p.fund++; p.stole = (p.stole || 0) + 1; G.leaveTrail(s, p, 'steal', 45 + TUNE.thiefTrail * (p.stole - 1)); w.morale[k] -= 3; }
    if (m.do === 'block') { block[1 - k] = 0.4; G.legacy(p, 0.4, 'war'); }
    if (m.do === 'calm') { w.morale[k] += 5 * q; w.hold.forEach((h, i) => { if (h === k) s.regions[i].resent = Math.max(0, s.regions[i].resent - 4); }); } }
  for (const k of [0, 1]) { const j = w.posts[k]; if (j.treasury == null) w.troops[k] += 0.8; if (j.interior == null) w.morale[k] += 1; } // clerks do a plain job
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id]; if (k === 2) continue;
    if (m.do === 'arms') { const c = s.countries[m.country], pw = COUNTRIES[m.country].power; if (rand(s) < 0.3 + c.view / 200 + (k ? 0.05 : 0) - block[k]) { const got = 1.4 + pw * 0.5; w.troops[k] += got * skill(p); w.owed[k] += pw * 0.9; w.aid[m.country] = k; c.view = clamp(c.view + (k ? -3 : 4), 0, 100); G.legacy(p, 1.4, 'weapons'); note(`${c.name} sends the ${k ? 'rebels' : 'government'} rifles, and a bill.`, { country: m.country }); } else note(`${c.name} promises to think about it.`, { country: m.country }); }
    if (m.do === 'stir') { const i = m.region, odds = 0.12 + backs(s, i, k) * 0.45 - (have(1 - k, 'interior', 'hunt') ? 0.15 : 0); if (w.hold[i] !== k && rand(s) < odds) { w.hold[i] = k; w.morale[k] += 4; w.morale[1 - k] -= 5; G.legacy(p, 3, 'uprising'); note(`${name(i)} rises and goes over to the ${k ? 'rebels' : 'government'} without a shot.`, { region: i }); } else { s.regions[i].resent += 3; } } }
  // the fronts
  const plan = [0, 1].map(k => { const id = w.posts[k].war, m = id != null && sides[id] === k && acts[id].do === 'plans' ? orders[id]?.plans : null; return tidyPlans(s, k, m || (id == null || acts[id].do === 'switch' ? clerk(s, k) : null)); }), force = [0, 1].map(k => forces(s, k, plan[k], push[k])), moved = new Set();
  for (const [a, b] of LINKS) { const ha = w.hold[a], hb = w.hold[b]; if (ha === hb || moved.has(a) || moved.has(b)) continue;
    const go = [[a, b], [b, a]].filter(([x, y]) => w.hold[x] < 2 && plan[w.hold[x]][key(x, y)] === 'attack'); if (!go.length) continue;
    const fa = w.hold[a] === 2 ? guard(s, a) : force[w.hold[a]][key(a, b)] ?? 0.5, fb = w.hold[b] === 2 ? guard(s, b) : force[w.hold[b]][key(b, a)] ?? 0.5, dug = (i, j, f) => { const k = w.hold[i]; if (k === 2) return f; const p = plan[k][key(i, j)]; return p === 'back' ? f * 0.5 : p === 'attack' ? f : f * T.dig * walls(i) * (0.8 + 0.4 * backs(s, i, k)); };
    let A, D; if (go.length === 2) [A, D] = rand(s) < fa * fa / (fa * fa + fb * fb) ? [a, b] : [b, a]; else [A, D] = go[0]; // when both advance, one of them gets there first
    const k = w.hold[A], foe = w.hold[D], x = A === a ? fa : fb, y = go.length === 2 ? (D === a ? fa : fb) : dug(D, A, D === a ? fa : fb), odds = clamp(x * x / (x * x + y * y), 0.05, 0.95), win = go.length === 2 || rand(s) < odds, backed = foe < 2 && plan[foe][key(D, A)] === 'back';
    w.hurt[D]++; const gen = [0, 1].map(q => w.posts[q].war != null && w.side[w.posts[q].war] === q ? P(s, w.posts[q].war) : null);
    w.troops[k] = Math.max(1, w.troops[k] - x * (win ? 0.05 : 0.13)); if (foe < 2) w.troops[foe] = Math.max(1, w.troops[foe] - y * (backed ? 0.02 : win ? 0.12 : 0.05));
    if (win) { w.hold[D] = k; moved.add(D); w.morale[k] += 6; if (foe < 2) w.morale[foe] -= D === CAPITAL ? 16 : 7; else w.morale[k] -= 9; if (gen[k]) { G.legacy(gen[k], odds < 0.4 ? 3 : 1.6, 'victories'); G.trust(s, gen[k], 1.5); if (odds < 0.4) gen[k].longshot = true; } if (foe < 2 && gen[foe]) G.trust(s, gen[foe], -1.5); s.regions[D].living -= 2; }
    else { w.morale[k] -= 4; if (foe < 2) w.morale[foe] += 3; if (foe < 2 && gen[foe]) { G.legacy(gen[foe], 1, 'victories'); G.trust(s, gen[foe], 1); } if (gen[k]) G.trust(s, gen[k], -1); }
    battles.push({ from: A, to: D, by: k, foe, win, odds, met: go.length === 2, backed });
    note(win ? (foe === 2 ? `The ${k ? 'rebels' : 'government'} marches into neutral ${name(D)}.` : backed ? `The ${foe ? 'rebels' : 'government'} gives up ${name(D)}.` : `The ${k ? 'rebels take' : 'government takes'} ${name(D)}.`) : `The attack on ${name(D)} from ${name(A)} fails.`, { region: D });
  }
  w.half++; for (const k of [0, 1]) w.morale[k] = clamp(w.morale[k] - T.weary, 0, 100);
  const give = [0, 1].find(k => acts[w.leaders[k]].do === 'yield');
  const count = k => w.hold.filter(h => h === k).length, people = k => sum(w.hold.map((h, i) => h === k ? REGIONS[i].pop : 0)), end = (k, how) => { w.won = k; w.how = how; };
  if (give != null) end(1 - give, 'yield'); else if (count(0) === 0 || (w.hold[CAPITAL] === 1 && count(1) >= 4)) end(1, 'field'); else if (count(1) === 0 || (w.hold[CAPITAL] === 0 && count(1) <= 1 && w.half >= 3)) end(0, 'field');
  else if (w.morale[0] <= 0 || w.morale[1] <= 0) end(w.morale[0] <= w.morale[1] ? 1 : 0, 'collapse'); else if (w.half >= LENGTH) end(people(1) > people(0) ? 1 : 0, 'settle');
  if (w.half % 2 === 0) { s.eco.growth -= 1.6; G.yearPasses(s); } // two halves make a year
  if (w.won != null) { note(`${w.won ? 'The rebels win' : 'The government wins'} the civil war${{ yield: ': the other side gives up', collapse: ': the other army goes home', settle: ' at the bargaining table', field: '' }[w.how]}.`, { win: w.won }); s.phase = 'peace'; }
  return { was, hold: [...w.hold], plans: plan, battles, before, after: { troops: [...w.troops], morale: [...w.morale] }, sides, now: [...w.side], roles, acts, from, to: s.log.length, half: w.half, won: w.won, how: w.how ?? null };
}
export function clerk(s, k) { // a side without a War minister: careful, and not very clever
  const f = fronts(s, k), hold = tidyPlans(s, k, null); let best = null, at = 0.5 - s.war.half * 0.04; for (const x of f) { const q = key(x.from, x.to), o = outlook(s, k, { ...hold, [q]: 'attack' })[q].take; if (x.foe < 2 && o > at) { at = o; best = q; } } return best ? { ...hold, [best]: 'attack' } : hold;
}

// The winning leader decides what happens to the losers and writes the new constitution alone.
export function peace(s, { fates = {}, articles = {} } = {}) {
  const w = s.war, k = w.won, boss = P(s, w.leaders[k]), old = G.leader(s), fair = w.how === 'settle';
  s.regions.forEach((r, i) => { const h = Math.min(3, w.hurt[i]); r.living = clamp(r.living - 5 * h, 5, 95); r.resent = clamp(r.resent + 5 * h + (w.hold[i] !== k && w.hold[i] < 2 ? 5 : 0), 0, 100); }); s.eco.debt = clamp(s.eco.debt + w.owed[0] + w.owed[1], 0, 160); // everyone's bills land on one country
  const losers = s.players.filter(p => w.side[p.id] === 1 - k).map(p => p.id), out = {};
  for (const id of losers) { const p = P(s, id), f = FATES.includes(fates[id]) ? (fair && fates[id] === 'exile' ? 'weaken' : fates[id]) : 'pardon', led = lands(s, p); out[id] = f; G.legacy(p, -1.5, 'lost war');
    if (f === 'pardon') { G.trust(s, boss, 2); G.legacy(boss, 1.2, 'mercy'); s.regions.forEach(r => { r.resent = Math.max(0, r.resent - 1.5); }); p.army *= 0.7; }
    if (f === 'weaken') { s.regions.forEach(r => { r.inf[id] *= 0.6; }); p.army = Math.min(p.army, 6); led.forEach(i => { s.regions[i].resent += 6; }); }
    if (f === 'exile') { s.regions.forEach(r => { r.inf[id] *= 0.45; }); p.army = 0; p.jailedUntil = s.year + 3; p.exiled = s.year + 3; led.forEach(i => { s.regions[i].resent += 14; }); G.trust(s, boss, -4); } }
  for (const p of s.players) if (w.side[p.id] === k) G.legacy(p, p === boss ? T.winLead : T.win, 'won war'); if (w.side.includes(2)) s.players.filter(p => w.side[p.id] === 2).forEach(p => G.legacy(p, 0.8, 'stayed out'));
  G.legacy(P(s, w.leaders[1 - k]), -1.5, 'lost war');
  for (const q in ARTICLES) if (ARTICLES[q].some(x => String(x) === String(articles[q]))) s.articles[q] = ARTICLES[q].find(x => String(x) === String(articles[q]));
  const gov = GOV_OF[articles.rule] || s.government; if (articles.courts) s.laws.courts = articles.courts === 'independent' ? Math.min(1, s.laws.courts) : Math.max(2, s.laws.courts); if (articles.rights) { const r = ARTICLES.rights.indexOf(s.articles.rights); s.laws.press = clamp(s.laws.press, r, r + 2); s.laws.policing = clamp(s.laws.policing, r, r + 2); }
  s.players.forEach(p => { p.army = clamp(p.army, 0, 100); delete p.lostJob; delete p.longshot; }); s.lastWar = { won: k, how: w.how, leaders: [...w.leaders], side: [...w.side], from: w.since, to: s.year, fates: out }; s.stats.wars = (s.stats.wars || 0) + 1; delete s.war;
  if (gov !== s.government) G.applyGov(s, gov); if (gov === 'republic' && old && old !== boss) s.lastLeader = old.id;
  G.install(s, boss.id, `${boss.name} leads the country after the war.`); if (s.government === 'republic') s.termEnds = s.year + s.articles.term;
  s.players.forEach(p => { if (p !== boss) p.job = 'opposition'; }); G.elections(s); s.problems = []; s.stalled = false;
  if (s.year >= s.start + s.years) { s.over ||= 'finished'; return G.finish(s), out; }
  s.phase = 'cabinet'; delete s.vacancy; return out;
}
