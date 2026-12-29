// Wars, civil and foreign. While s.war exists, bills, budgets and elections wait and everyone has a war job instead.
// Order of things: a rising in the fall -> sides (secret, then shown) -> each side's leader hands out jobs -> half-years of war -> peace.
// Side 0 is the government, side 1 the rebels, side 2 stays out of it.
import { JOBS, BLOCS, REGIONS, HOME, FOES, GOALS, PRIZES, COUNTRIES, ARTICLES, GOV_OF, TUNE } from './data.js';
import * as G from './engine.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = s => G.rand(s), P = (s, id) => s.players[id], sum = a => a.reduce((x, y) => x + y, 0);
export const LINKS = [[0, 1], [0, 3], [0, 4], [1, 2], [1, 4], [2, 4], [2, 5], [3, 4], [3, 6], [4, 5], [4, 6], [4, 7], [5, 7], [6, 7]]; // regions that touch
export const CAPITAL = REGIONS.findIndex(r => r.kind === 'capital'), PLANS = ['attack', 'hold', 'back'], LENGTH = 6; // half-years before a settlement is forced
export const abroad = s => s.war?.kind === 'foreign'; // side 0 is us, side 1 the enemy
const linksOf = s => abroad(s) ? LINKS.concat(FOES[s.war.country].links) : s.annex ? LINKS.concat(FOES[s.annex.country].links.filter(([a, b]) => a < HOME && b === HOME)) : LINKS;
export const pop = (s, i) => abroad(s) && i >= HOME ? 8 : REGIONS[i].pop, place = (s, i) => abroad(s) && i >= HOME ? FOES[s.war.country].places[i - HOME] : s.regions[i].name;
export const who = (s, k) => abroad(s) ? (k ? COUNTRIES[s.war.country].name : 'our army') : k ? 'the rebels' : 'the government';
const Who = (s, k) => (t => t[0].toUpperCase() + t.slice(1))(who(s, k)), many = (s, k) => !abroad(s) && k === 1, does = (s, k, one, more) => many(s, k) ? more : one;
export const names = l => l.map(i => REGIONS[i].name).join(', ').replace(/, ([^,]*)$/, ' and $1');
export const FATES = ['pardon', 'weaken', 'exile'];
const T = TUNE.war;

export const lands = (s, p) => s.regions.flatMap((r, i) => r.lost == null && r.inf.every((x, k) => k === p.id || x < r.inf[p.id]) ? [i] : []); // where this player leads
export const canRise = (s, p) => !s.war && !s.warred && p.job !== 'leader' && p.jailedUntil <= s.year && lands(s, p).length >= 2 && p.army >= T.riseArmy && s.year - s.start >= 2 && s.start + s.years - s.year >= 3;

export function begin(s, by, failed = false, demand = false) { // demand = a junta leader refused to step down
  const boss = G.leader(s); s.warred = true; delete s.marching; delete s.threat;
  s.war = { since: s.year + 1, half: 0, leaders: [boss.id, by.id], began: by.id, failed, side: s.players.map(p => p.id === boss.id ? 0 : p.id === by.id ? 1 : null), switched: s.players.map(() => false), hold: null, troops: [0, 0], morale: [0, 0], owed: [0, 0], posts: [{}, {}], hurt: s.regions.map(() => 0), aid: s.countries.map(() => null), claim: s.units ? [] : lands(s, by), won: null, ...(demand ? { demand: true } : {}) };
  G.note(s, 'rising', demand ? `${boss.name} refuses to step down. The army splits in two. It is civil war.` : `${by.name} calls ${names(lands(s, by))} to arms. It is civil war.`); G.legacy(by, -1, 'rising');
  for (const q of s.promises) if (q.open) { q.open = false; q.lapsed = true; } // old deals are off
  Object.assign(s, { bills: [], needs: [], nextNeeds: [], asks: [], requests: [], problems: [], pending: null, backing: {}, warned: {}, emergency: 0, last: [], taps: [] });
  by.plot = 0; s.players.forEach(p => { p.jailedUntil = Math.min(p.jailedUntil, s.year); delete p.lostJob; delete p.abdicated; }); // the jails open
  G.yearPasses(s); s.phase = 'sides';
}
// picks[id] = 0, 1 or 2. Regions follow whoever they already listen to; the capital starts with the government.
export function takeSides(s, picks) {
  const w = s.war; w.side = w.side.map((x, i) => x ?? (picks[i] === 0 || picks[i] === 1 ? picks[i] : 2));
  w.hold = s.regions.map((r, i) => { if (r.lost != null) return 9; if (i === CAPITAL) return 0; const camp = [0, 1, 2].map(k => s.units ? sum(s.players.filter(p => w.side[p.id] === k).map(p => s.units[p.id][i] || 0)) : 0); if (camp[0] !== camp[1] && Math.max(camp[0], camp[1]) >= camp[2]) return camp[0] > camp[1] ? 0 : 1; if (camp[2] > Math.max(camp[0], camp[1])) return 2; const v = [0, 0]; let own = -1; r.inf.forEach((x, k) => { if (w.side[k] < 2) v[w.side[k]] += x; else own = Math.max(own, x); }); return w.claim.includes(i) ? 1 : own > v[0] && own > v[1] ? 2 : v[1] > v[0] ? 1 : 0; });
  const order = s.regions.map((_, i) => i).filter(i => i !== CAPITAL && s.regions[i].lost == null).sort((a, b) => s.regions[b].inf[w.leaders[1]] - s.regions[a].inf[w.leaders[1]] || a - b); for (const i of order) if (w.hold.filter(h => h === 1).length < 3) w.hold[i] = 1;
  for (const k of [0, 1]) { const own = s.players.filter(p => w.side[p.id] === k); w.troops[k] = T.base[k] + (k ? 0 : s.budget.army * 0.8 + (s.articles.army === 'regions' ? -1.5 : 0)) + (s.units ? sum(own.map(p => G.blocks(s, p))) * T.perBlock + sum(own.map(p => p.army)) / (T.armyPer * 3) : sum(own.map(p => p.army)) / T.armyPer) + sum(w.hold.map((h, i) => h === k ? REGIONS[i].pop : 0)) / T.popPer; }
  const boss = P(s, w.leaders[0]), angry = sum(s.regions.map(r => r.resent + r.buried)) / 8; w.morale = [clamp(62 + (boss.trust - 50) / 2 - angry / 6, 35, 85), clamp(56 + (P(s, w.leaders[1]).trust - 50) / 3 + angry / 3 + (w.failed ? -5 : 0), 35, 85)];
  s.players.forEach(p => { if (w.side[p.id] === 2) G.trust(s, p, 1); }); s.phase = 'muster';
  G.note(s, 'war', `The government holds ${w.hold.filter(h => h === 0).length} regions, the rebels ${w.hold.filter(h => h === 1).length}.`);
}
export const crew = (s, k) => s.players.filter(p => s.war.side[p.id] === k && p.id !== s.war.leaders[k]).map(p => p.id); // everyone on a side except its leader
export function muster(s, k, posts) { // posts = { war: id, ... }; anyone left over gets the first empty chair
  const w = s.war, free = crew(s, k), out = {}; for (const j of JOBS) { const i = free.indexOf(posts?.[j]); if (i >= 0) out[j] = free.splice(i, 1)[0]; } for (const j of JOBS) if (out[j] == null && free.length) out[j] = free.shift(); w.posts[k] = out;
}
export const start = s => { s.phase = 'war'; };
export const role = (s, id) => { const w = s.war, k = w.side[id]; if (abroad(s)) return s.players[id].jailedUntil > s.year ? 'prison' : ['opposition', 'crown'].includes(s.players[id].job) ? 'watcher' : s.players[id].job; return k === 2 ? 'neutral' : w.leaders[k] === id ? 'leader' : JOBS.find(j => w.posts[k][j] === id) || 'war'; };
export const key = (a, b) => `${a}-${b}`;
export function fronts(s, k) { // from my region into one that isn't mine
  const h = s.war.hold; return linksOf(s).flatMap(([a, b]) => h[a] === 9 || h[b] === 9 ? [] : h[a] === k && h[b] !== k ? [{ from: a, to: b, foe: h[b] }] : h[b] === k && h[a] !== k ? [{ from: b, to: a, foe: h[a] }] : []);
}
export function choices(s, id) { // what this person may do this half-year (the War minister's plans come separately)
  const w = s.war, k = w.side[id], r = role(s, id), out = [];
  if (r === 'neutral') { out.push({ do: 'shelter' }, { do: 'sell', side: 0 }, { do: 'sell', side: 1 }, { do: 'calls' }, { do: 'join', side: 0 }, { do: 'join', side: 1 }); return out; }
  if (abroad(s)) {
    if (r === 'prison') return [{ do: 'rest' }];
    if (r === 'watcher') out.push({ do: 'support' }, { do: 'oppose' }, { do: 'shelter' });
    if (r === 'leader') out.push({ do: 'inspire' }, { do: 'push' }, ...(w.half > 0 ? [{ do: 'terms' }] : []));
    if (r === 'war') out.push({ do: 'plans' });
    if (r === 'treasury') out.push({ do: 'bonds' }, { do: 'print' }, { do: 'seize' }, { do: 'steal' });
    if (r === 'foreign') out.push(...s.countries.map((_, i) => ({ do: 'arms', country: i })).filter(x => x.country !== w.country && w.aid[x.country] !== 1), { do: 'block' });
    if (r === 'interior') out.push({ do: 'calm' }, { do: 'hunt' }, ...w.hold.flatMap((h, i) => h === 1 && i !== FOES[w.country].city ? [{ do: 'stir', region: i }] : []));
    if (r !== 'leader') out.push({ do: 'betray' }); return out;
  }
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
const backs = (s, i, k) => { if (abroad(s)) return (i < HOME) === (k === 0) ? 0.85 : 0.15; const v = [0, 0]; s.regions[i].inf.forEach((x, p) => { if (s.war.side[p] < 2) v[s.war.side[p]] += x; }); return v[0] + v[1] ? v[k] / (v[0] + v[1]) : 0.5; }; // how much of a region would rather be on side k
export const ATTACKS = 2; // an army can only push on so many fronts at once
export const tidyPlans = (s, k, plans) => { let n = 0; return Object.fromEntries(fronts(s, k).map(f => { const q = key(f.from, f.to), x = plans?.[q]; return [q, x === 'attack' && ++n > ATTACKS ? 'hold' : PLANS.includes(x) ? x : 'hold']; })); };
const walls = (s, i) => i === CAPITAL || (abroad(s) && i === FOES[s.war.country].city) ? T.walls : 1, reach = (s, a, b) => abroad(s) && FOES[s.war.country].sea && (a < HOME) !== (b < HOME) ? 0.8 : 1; // landing from the sea is harder
function forces(s, k, plans, push = 1) { // the army is spread over the fronts by what each one is told to do
  const w = s.war, f = fronts(s, k), all = sum(f.map(x => WEIGHT[plans[key(x.from, x.to)]] ?? 1)) || 1, out = {};
  for (const x of f) { const p = plans[key(x.from, x.to)] || 'hold'; out[key(x.from, x.to)] = w.troops[k] * (WEIGHT[p] / all) * (0.6 + w.morale[k] / 125) * (p === 'attack' ? push : 1); } return out;
}
const guard = (s, i, k) => s.war.hold[i] === 2 ? 1.6 + REGIONS[i].pop / 9 : 0; // neutral regions defend themselves a little
export function outlook(s, k, plans) { // rough odds for every front, if the other side simply holds. For the War minister's screen and for bots
  const f = forces(s, k, plans), foe = 1 - k, theirs = forces(s, foe, tidyPlans(s, foe, null));
  return Object.fromEntries(fronts(s, k).map(x => { const q = key(x.from, x.to), a = f[q] * reach(s, x.from, x.to), d = x.foe === 2 ? guard(s, x.to) : (theirs[key(x.to, x.from)] || 0) * T.dig * walls(s, x.to) * (0.8 + 0.4 * backs(s, x.to, foe)), mine = f[q] * T.dig * walls(s, x.from) * (0.8 + 0.4 * backs(s, x.from, k)), t = theirs[key(x.to, x.from)] || 0; return [q, { take: clamp(a * a / (a * a + d * d), 0.05, 0.95), keep: x.foe === 2 ? 1 : plans[q] === 'back' ? 0.15 : clamp(mine * mine / (mine * mine + t * t * 2.25), 0.05, 0.95) }]; }));
}

// orders[id] = { do, plans, ... }. One half-year of war.
export function fight(s, orders) {
  const w = s.war, from = s.log.length, was = [...w.hold], before = { troops: [...w.troops], morale: [...w.morale] }, acts = s.players.map(p => legal(s, p.id, orders[p.id])), roles = s.players.map(p => role(s, p.id)), sides = [...w.side];
  const have = (k, j, d) => { const id = w.posts[k][j]; return id != null && acts[id].do === d ? P(s, id) : null; }, skill = p => abroad(s) ? 1 : p.job === JOBS.find(j => w.posts[sides[p.id]]?.[j] === p.id) ? 1.2 : 1, note = (text, extra = {}) => G.note(s, 'war', text, extra), name = i => place(s, i);
  s.players.forEach(p => { delete p.longshot; }); const push = [1, 1], block = [0, 0], stories = [], battles = [];
  // changing sides comes first
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id];
    if (m.do === 'join') { w.side[p.id] = m.side; w.troops[m.side] += p.army / T.armyPer; note(`${p.name} stops watching and joins the ${m.side ? 'rebels' : 'government'}.`, { about: p.id }); }
    if (m.do === 'switch') { const j = JOBS.find(q => w.posts[k][q] === p.id), hunted = have(k, 'interior', 'hunt'); w.switched[p.id] = true; if (hunted && hunted.id !== p.id && rand(s) < 0.5) { G.trust(s, p, -6); p.army *= 0.4; w.morale[k] -= 2; G.legacy(p, -1.5, 'caught'); G.legacy(hunted, 2, 'war'); note(`${p.name} is stopped at the front line with a packed suitcase.`, { about: p.id }); continue; }
      delete w.posts[k][j]; w.side[p.id] = 1 - k; const t = 1 + p.army / T.armyPer; w.troops[k] = Math.max(1, w.troops[k] - t); w.troops[1 - k] += t; w.morale[k] -= 6; w.morale[1 - k] += 4; G.trust(s, p, -5); G.legacy(p, -0.5, 'turncoat'); note(`${p.name} changes sides and joins the ${k ? 'government' : 'rebels'}.`, { about: p.id }); } }
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id]; if (m.do === 'switch' || m.do === 'join') continue;
    if (k === 2) { if (m.do === 'shelter') { G.gain(s.regions[p.home], p, 4); G.trust(s, p, 1.5); G.legacy(p, 1.2, 'shelter'); } if (m.do === 'sell') { w.troops[m.side] += 1.2; G.legacy(p, 1.3, 'war trade'); G.trust(s, p, -1.5); if (rand(s) < 0.4) { p.fund++; } note(`Somebody neutral is selling boots to the ${m.side ? 'rebels' : 'government'}.`); } if (m.do === 'calls') { w.morale[0] -= 4; w.morale[1] -= 4; G.legacy(p, 1.4, 'peace talk'); G.trust(s, p, 1); } continue; }
    if (m.do === 'rest') continue;
    if (m.do === 'shelter') { G.gain(s.regions[p.home], p, 4); G.trust(s, p, 1.5); G.legacy(p, 1.2, 'shelter'); continue; }
    if (m.do === 'support') { w.morale[0] += 3; G.trust(s, p, 0.8); G.legacy(p, 1.1, 'war'); continue; }
    if (m.do === 'oppose') { const right = w.morale[0] < 45 || w.hold.slice(0, HOME).includes(1); w.morale[0] -= 3; G.trust(s, p, right ? 3 : w.goal === 'defend' ? -3 : 0.3); G.legacy(p, right ? 1.8 : 0.6, 'against the war'); note(`${p.name} asks out loud what this war is for.`, { about: p.id }); continue; }
    if (m.do === 'betray') { w.troops[1] += 2.5; if (rand(s) < T.treason) { p.betrayed = true; p.fund = 0; p.jailedUntil = s.year + 2; if (p.job !== 'opposition') { delete w.posts[0][p.job]; p.lostJob = true; } p.arrestedIn = s.year; G.trust(s, p, -25); G.legacy(p, -5, 'treason'); G.note(s, 'scandal', `${p.name} is caught selling army plans to ${COUNTRIES[w.country].name}, and goes to prison.`, { by: null, about: p.id }); } else { p.fund += 3; p.betrayed = true; G.leaveTrail(s, p, 'treason', 60); note(`${COUNTRIES[w.country].name} seems to know where our army will be.`); } continue; }
    const q = skill(p); G.legacy(p, T.serve, 'war');
    if (m.do === 'inspire') { w.morale[k] += 7; G.trust(s, p, 0.5); } if (m.do === 'push') { push[k] = 1.25; w.morale[k] -= 3; } if (m.do === 'amnesty') { w.morale[1 - k] -= 5; G.trust(s, p, 1); }
    if (m.do === 'bonds') { w.troops[k] += 1.6 * q; s.eco.debt += 2.2; } if (m.do === 'print') { w.troops[k] += 2.6 * q; s.eco.prices += 3; w.morale[k] -= 2; } if (m.do === 'seize') { w.troops[k] += 2.8 * q; w.hold.forEach((h, i) => { if (h === k && s.regions[i]) s.regions[i].resent += 6; }); G.mood(s, 'business', p, -6); G.mood(s, 'landowners', p, -5); w.morale[k] -= 1; }
    if (m.do === 'steal') { p.fund++; p.stole = (p.stole || 0) + 1; G.leaveTrail(s, p, 'steal', 45 + TUNE.thiefTrail * (p.stole - 1)); w.morale[k] -= 3; }
    if (m.do === 'block') { block[1 - k] = 0.4; G.legacy(p, 0.4, 'war'); }
    if (m.do === 'calm') { w.morale[k] += 5 * q; w.hold.forEach((h, i) => { if (h === k && s.regions[i]) s.regions[i].resent = Math.max(0, s.regions[i].resent - 4); }); } }
  for (const k of [0, 1]) { const j = w.posts[k]; if (abroad(s) && k) { w.troops[1] += 0.5 + COUNTRIES[w.country].power * 0.35; w.morale[1] += 1.5; continue; } if (j.treasury == null) w.troops[k] += 0.8; if (j.interior == null) w.morale[k] += 1; } // clerks do a plain job
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id]; if (k === 2) continue;
    if (m.do === 'arms') { const c = s.countries[m.country], pw = COUNTRIES[m.country].power; if (rand(s) < 0.3 + c.view / 200 + (k ? 0.05 : 0) - block[k]) { const got = 1.4 + pw * 0.5; w.troops[k] += got * skill(p); w.owed[k] += pw * 0.9; w.aid[m.country] = k; c.view = clamp(c.view + (k ? -3 : 4), 0, 100); G.legacy(p, 1.4, 'weapons'); note(`${c.name} sends ${who(s, k)} rifles, and a bill.`, { country: m.country }); } else note(`${c.name} promises to think about it.`, { country: m.country }); }
    if (m.do === 'stir') { const i = m.region, odds = 0.12 + (abroad(s) ? 0.25 : backs(s, i, k)) * 0.45 - (have(1 - k, 'interior', 'hunt') ? 0.15 : 0); if (w.hold[i] !== k && rand(s) < odds) { w.hold[i] = k; w.morale[k] += 4; w.morale[1 - k] -= 5; G.legacy(p, 3, 'uprising'); note(`An uprising in ${name(i)}. It goes over to ${who(s, k)} without a shot.`, { region: i }); } else if (s.regions[i]) { s.regions[i].resent += 3; } } }
  // the fronts
  const plan = [0, 1].map(k => { if (abroad(s) && k) return invade(s); const id = w.posts[k].war, m = id != null && sides[id] === k && acts[id].do === 'plans' ? orders[id]?.plans : null; return tidyPlans(s, k, m || (id == null || acts[id].do === 'switch' ? clerk(s, k) : null)); }), force = [0, 1].map(k => forces(s, k, plan[k], push[k])), moved = new Set();
  for (const [a, b] of linksOf(s)) { const ha = w.hold[a], hb = w.hold[b]; if (ha === hb || ha === 9 || hb === 9 || moved.has(a) || moved.has(b)) continue;
    const go = [[a, b], [b, a]].filter(([x, y]) => w.hold[x] < 2 && plan[w.hold[x]][key(x, y)] === 'attack'); if (!go.length) continue;
    const fa = w.hold[a] === 2 ? guard(s, a) : force[w.hold[a]][key(a, b)] ?? 0.5, fb = w.hold[b] === 2 ? guard(s, b) : force[w.hold[b]][key(b, a)] ?? 0.5, dug = (i, j, f) => { const k = w.hold[i]; if (k === 2) return f; const p = plan[k][key(i, j)]; return p === 'back' ? f * 0.5 : p === 'attack' ? f : f * T.dig * walls(s, i) * (0.8 + 0.4 * backs(s, i, k)); };
    let A, D; if (go.length === 2) [A, D] = rand(s) < fa * fa / (fa * fa + fb * fb) ? [a, b] : [b, a]; else [A, D] = go[0]; // when both advance, one of them gets there first
    const k = w.hold[A], foe = w.hold[D], x = (A === a ? fa : fb) * reach(s, A, D), y = go.length === 2 ? (D === a ? fa : fb) : dug(D, A, D === a ? fa : fb), odds = clamp(x * x / (x * x + y * y), 0.05, 0.95), win = go.length === 2 || rand(s) < odds, backed = foe < 2 && plan[foe][key(D, A)] === 'back';
    if (D < w.hurt.length) w.hurt[D]++; const gen = [0, 1].map(q => w.posts[q].war != null && w.side[w.posts[q].war] === q ? P(s, w.posts[q].war) : null);
    w.troops[k] = Math.max(1, w.troops[k] - x * (win ? 0.05 : 0.13)); if (foe < 2) w.troops[foe] = Math.max(1, w.troops[foe] - y * (backed ? 0.02 : win ? 0.12 : 0.05));
    if (win) { w.hold[D] = k; moved.add(D); w.morale[k] += 6; if (foe < 2) w.morale[foe] -= D === CAPITAL ? 16 : 7; else w.morale[k] -= 9; if (gen[k]) { G.legacy(gen[k], odds < 0.4 ? 3 : 1.6, 'victories'); G.trust(s, gen[k], 1.5); if (odds < 0.4) gen[k].longshot = true; } if (foe < 2 && gen[foe]) G.trust(s, gen[foe], -1.5); if (s.regions[D]) s.regions[D].living -= 2; if (abroad(s)) { const top = G.leader(s); G.trust(s, top, k ? -2 : 1.5); } }
    else { w.morale[k] -= 4; if (foe < 2) w.morale[foe] += 3; if (foe < 2 && gen[foe]) { G.legacy(gen[foe], 1, 'victories'); G.trust(s, gen[foe], 1); } if (gen[k]) G.trust(s, gen[k], -1); }
    battles.push({ from: A, to: D, by: k, foe, win, odds, met: go.length === 2, backed });
    note(win ? (foe === 2 ? `${Who(s, k)} ${does(s, k, 'marches', 'march')} into neutral ${name(D)}.` : backed ? `${Who(s, foe)} ${does(s, foe, 'gives', 'give')} up ${name(D)}.` : `${Who(s, k)} ${does(s, k, 'takes', 'take')} ${name(D)}.`) : abroad(s) && k ? `${name(D)} holds against ${COUNTRIES[w.country].name}.` : `The attack on ${name(D)} from ${name(A)} fails.`, { region: D });
  }
  w.half++; for (const k of [0, 1]) w.morale[k] = clamp(w.morale[k] - T.weary, 0, 100);
  if (abroad(s)) foreignEnd(s, acts, note); else {
  const give = [0, 1].find(k => acts[w.leaders[k]].do === 'yield');
  const count = k => w.hold.filter(h => h === k).length, people = k => sum(w.hold.map((h, i) => h === k ? REGIONS[i].pop : 0)), end = (k, how) => { w.won = k; w.how = how; };
  if (give != null) end(1 - give, 'yield'); else if (count(0) === 0 || (w.hold[CAPITAL] === 1 && count(1) >= 4)) end(1, 'field'); else if (count(1) === 0 || (w.hold[CAPITAL] === 0 && count(1) <= 1 && w.half >= 3)) end(0, 'field');
  else if (w.morale[0] <= 0 || w.morale[1] <= 0) end(w.morale[0] <= w.morale[1] ? 1 : 0, 'collapse'); else if (w.half >= LENGTH) end(people(1) > people(0) ? 1 : 0, 'settle'); }
  if (w.half % 2 === 0) { s.eco.growth -= 1.6; G.yearPasses(s); } // two halves make a year
  if (w.won != null && abroad(s)) s.phase = 'peace'; else if (w.won != null) { note(`${w.won ? 'The rebels win' : 'The government wins'} the civil war${{ yield: ': the other side gives up', collapse: ': the other army goes home', settle: ' at the bargaining table', field: '' }[w.how]}.`, { win: w.won }); s.phase = 'peace'; }
  return { was, hold: [...w.hold], plans: plan, battles, before, after: { troops: [...w.troops], morale: [...w.morale] }, sides, now: [...w.side], roles, acts, from, to: s.log.length, half: w.half, won: w.won, how: w.how ?? null };
}
export function clerk(s, k) { // a side without a War minister: careful, and not very clever
  const f = fronts(s, k), hold = tidyPlans(s, k, null); let best = null, at = 0.5 - s.war.half * 0.04; for (const x of f) { const q = key(x.from, x.to), o = outlook(s, k, { ...hold, [q]: 'attack' })[q].take; if (x.foe < 2 && o > at) { at = o; best = q; } } return best ? { ...hold, [best]: 'attack' } : hold;
}

// ---------------------------------------------------------------- foreign wars
const calm = s => !s.war && !s.fought && s.start + s.years - s.year >= 4;
export const mayMarch = s => calm(s) && !s.marching && s.year - s.start >= 2;
export function threaten(s) { // spring: a neighbor starts eyeing the border. Everyone sees it coming
  if (!calm(s) || s.threat || s.year - s.start < 2) return; const l = FOES.map((_, i) => T.threat * (COUNTRIES[i].temper + Math.max(0, 42 - s.countries[i].view) / 18)); let x = rand(s); const i = l.findIndex(q => (x -= q) < 0); if (i < 0) return;
  s.threat = { country: i, since: s.year }; G.note(s, 'threat', `${COUNTRIES[i].name} is massing troops on the border. Without better relations or a bigger army, war could come next year.`);
}
export function neighbors(s) { // December: do they come?
  const t = s.threat; if (!t || s.marching || s.war) return; const c = s.countries[t.country], strong = s.budget.army >= 4 || (s.focus === 'expand' && s.budget.army >= 3); if (!calm(s)) { delete s.threat; return; }
  if (c.view >= 58 || (strong && rand(s) < 0.5)) { G.note(s, 'solved', `${COUNTRIES[t.country].name} sends its troops home.`); const f = s.players.find(p => p.job === (c.view >= 58 ? 'foreign' : 'war')); if (f) G.legacy(f, 2, 'peace'); delete s.threat; return; }
  if (s.year > t.since && rand(s) < T.attack) { s.marching = { country: t.country, goal: 'defend', by: null }; G.note(s, 'march', `${COUNTRIES[t.country].name} crosses the border. The country is at war.`); }
}
export function march(s) { // spring: the war starts, with whoever is in the cabinet
  const m = s.marching, boss = G.leader(s), c = s.countries[m.country], foe = COUNTRIES[m.country], gen = s.players.find(p => p.job === 'war'), just = m.goal === 'defend' || s.threat?.country === m.country || c.view < 34; delete s.marching; delete s.threat; s.fought = true; c.view = Math.min(c.view, 10);
  const posts = {}; for (const j of JOBS) { const p = s.players.find(x => x.job === j && x.jailedUntil <= s.year); if (p) posts[j] = p.id; }
  s.war = { kind: 'foreign', country: m.country, goal: m.goal, by: m.by, just, since: s.year, half: 0, leaders: [boss.id, null], side: s.players.map(() => 0), switched: s.players.map(() => true), hold: [...s.regions.map(r => r.lost != null ? 9 : 0), ...FOES[m.country].places.map(() => 1)], owed: [0, 0], posts: [posts, {}], hurt: s.regions.map(() => 0), aid: s.countries.map(() => null), won: null, kept: 0,
    troops: [T.us + s.budget.army * 1.7 + ({ expand: 2, modernize: 1.5, train: 1, cut: -2 }[s.focus] || 0) + (gen ? gen.army / 14 : 0) + (s.laws.draft - 2) * 1.1, T.them + foe.power * 3 + (m.goal === 'defend' ? 1.5 : 0)], morale: [clamp(60 + (just ? 8 : -9) + (m.goal === 'defend' ? 8 : 0) + (boss.trust - 50) / 4, 30, 90), 62] };
  Object.assign(s, { bills: [], problems: [], pending: null, last: [], taps: [] }); for (const q of s.promises) if (q.open && q.kind === 'vote') { q.open = false; q.lapsed = true; } s.phase = 'war';
}
function invade(s) { // the enemy's plan: attack where it pays, more eagerly the nastier they are
  const w = s.war, f = fronts(s, 1), plans = tidyPlans(s, 1, null), nerve = 0.56 - COUNTRIES[w.country].temper * 0.12 - (w.goal === 'defend' ? 0.08 : 0) - w.half * 0.015; let n = 0;
  for (const [q, o] of f.map(x => [key(x.from, x.to), outlook(s, 1, { ...plans, [key(x.from, x.to)]: 'attack' })[key(x.from, x.to)].take + (rand(s) - 0.5) * 0.12]).sort((a, b) => b[1] - a[1])) if (o > nerve && n < 2) { plans[q] = 'attack'; n++; } return plans;
}
function foreignEnd(s, acts, note) {
  const w = s.war, foe = COUNTRIES[w.country].name, city = FOES[w.country].city, took = w.hold.slice(HOME).filter(h => h === 0).length, lost = w.hold.slice(0, HOME).filter(h => h === 1).length, end = (k, how, text) => { w.won = k; w.how = how; note(text, { win: k }); }; w.kept = w.hold[HOME] === 0 ? w.kept + 1 : 0;
  if (w.morale[1] <= 0 || took === FOES[w.country].places.length) return end(0, 'field', `${foe} asks for peace. We won.`);
  if (w.morale[0] <= 0) return end(1, 'collapse', 'Our army is going home on its own. The war is lost.'); if (w.hold[CAPITAL] === 1 || lost >= 3) return end(1, 'field', `${foe} is dictating terms. The war is lost.`);
  if (acts[w.leaders[0]].do === 'terms') return lost ? end(1, 'terms', `${P(s, w.leaders[0]).name} asks ${foe} for terms.`) : end(2, 'truce', `${P(s, w.leaders[0]).name} and ${foe} agree to stop. Everyone goes home.`);
  if (!lost || w.goal !== 'defend') { const met = { money: took >= 1, glory: took >= 1, land: w.kept >= 2, friend: w.hold[city] === 0, defend: w.half >= 2 && !lost && (took >= 1 || w.morale[1] < 38 || w.half >= 4) }[w.goal]; if (met) return end(0, 'goal', w.goal === 'defend' ? `${foe} gives up and pulls back over the border. We won.` : `We got what we came for. ${foe} signs.`); }
  if (w.half >= LENGTH) return lost > took ? end(1, 'field', `Three years in, ${foe} holds our land and won't leave. The war is lost.`) : end(2, 'truce', `Three years in, nobody can remember the point. ${foe} and our side sign a truce.`);
}
export const points = s => { const w = s.war; return 3 + (w.half <= 2 ? 1 : 0) + (w.hold[FOES[w.country].city] === 0 ? 2 : 0) - (w.goal === 'defend' ? 1 : 0); };
export const price = (s, k) => Math.max(1, PRIZES[k] - (s.war.goal === k ? 1 : 0)), canTake = (s, k) => k !== 'land' || s.war.hold[HOME] === 0;
export function settle(s, want = []) { // want = prizes in order of preference. Only matters if we won
  const w = s.war, boss = P(s, w.leaders[0]), foe = COUNTRIES[w.country], c = s.countries[w.country], won = w.won, got = []; let left = points(s);
  if (won === 0) for (const k of want) if (PRIZES[k] && !got.includes(k) && canTake(s, k) && price(s, k) <= left) { got.push(k); left -= price(s, k); }
  s.regions.forEach((r, i) => { const h = Math.min(3, w.hurt[i] || 0); r.living = clamp(r.living - 5 * h, 5, 95); r.resent = clamp(r.resent + 4 * h, 0, 100); }); s.eco.debt = clamp(s.eco.debt + w.owed[0], 0, 160); const crew = JOBS.map(j => w.posts[0][j]).filter(x => x != null).map(i => P(s, i)); let gone = null;
  if (won === 0) { G.legacy(boss, 4, 'won abroad'); G.trust(s, boss, 5); crew.forEach(p => { G.legacy(p, 2, 'won abroad'); G.trust(s, p, 2); }); c.view = 30;
    if (got.includes('land')) { s.annex = { country: w.country, year: s.year }; s.regions.push({ name: FOES[w.country].land, living: 38, resent: 34, buried: 8, since: s.year, inf: s.players.map(p => p === boss ? 12 : p.id === w.posts[0].war ? 10 : 3) }); }
    if (got.includes('money')) s.eco.debt = Math.max(0, s.eco.debt - 16); if (got.includes('trade')) { s.eco.growth += 1; s.eco.jobless = Math.max(2, s.eco.jobless - 0.5); } if (got.includes('friend')) { c.view = 92; s.eco.growth += 0.5; } if (got.includes('glory')) { G.trust(s, boss, 7); crew.forEach(p => G.trust(s, p, 3)); }
    G.note(s, 'peace', `Peace with ${foe.name}. ${got.length ? 'We get ' + got.map(k => ({ land: FOES[w.country].land, money: 'a pile of money', friend: 'a friendly government next door', trade: 'trade rights', glory: 'a parade' })[k]).join(', ').replace(/, ([^,]*)$/, ' and $1') : 'We ask for nothing'}.`); }
  if (won === 1) { const held = w.hold.slice(0, HOME).flatMap((h, i) => h === 1 && i !== CAPITAL ? [i] : []).sort((a, b) => REGIONS[a].pop - REGIONS[b].pop), edge = FOES[w.country].links.filter(([a]) => a < HOME).map(([a]) => a).filter(i => s.regions[i].lost == null); gone = w.how === 'terms' && w.morale[0] > 20 && held.length < 2 ? null : held[0] ?? edge[0] ?? null;
    if (gone != null) { s.regions[gone].lost = w.country; s.regions[gone].lostIn = s.year; } s.eco.debt = clamp(s.eco.debt + 12, 0, 160); G.legacy(boss, -4, 'lost abroad'); G.trust(s, boss, -14); crew.forEach(p => { G.legacy(p, -1.5, 'lost abroad'); G.trust(s, p, -4); }); s.players.filter(p => p.job === 'opposition').forEach(p => G.trust(s, p, 3)); s.regions.forEach(r => { r.resent = clamp(r.resent + 5, 0, 100); }); c.view = 35;
    G.note(s, 'peace', `Peace with ${foe.name}. ${gone != null ? `${s.regions[gone].name} is theirs now, and so` : 'So'} is a yearly payment.`); }
  if (won === 2) { c.view = 25; G.trust(s, boss, -3); G.note(s, 'peace', `Truce with ${foe.name}. The border is exactly where it was.`); }
  s.lastFight = { country: w.country, goal: w.goal, won, how: w.how, from: w.since, to: s.year, by: w.by, got, gone }; s.stats.fought = 1; delete s.war; s.players.forEach(p => { delete p.longshot; delete p.betrayed; });
  s.players.forEach(p => { if (p.lostJob && p.job !== 'leader') p.job = 'opposition'; delete p.lostJob; }); s.problems = []; if (s.year >= s.start + s.years) { s.over ||= 'finished'; return G.finish(s), s.lastFight; }
  G.fixCrown(s); G.elections(s); let fresh = false; if (G.elected(s) && s.year >= s.termEnds) { s.lastLeader = boss.id; boss.job = null; G.chooseLeader(s, boss.id); fresh = true; }
  s.phase = fresh || s.players.filter(p => JOBS.includes(p.job)).length < Math.min(G.maxMinisters(s), s.seatedMax ?? 9) ? 'cabinet' : 'orders'; if (s.phase === 'cabinet' && !fresh) s.vacancy = true; else delete s.vacancy; return s.lastFight;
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
  if (s.units) { for (const p of s.players) if (w.side[p.id] < 2) G.disband(s, p, Math.floor(G.blocks(s, p) / 5)); for (const id of losers) G.moveBlocks(s, P(s, id), boss, out[id] === 'exile' ? 99 : Math.ceil(G.blocks(s, P(s, id)) * (out[id] === 'weaken' ? 0.7 : 0.35))); s.demanded = s.year; } // the winner takes in most of the beaten army
  for (const q in ARTICLES) if (ARTICLES[q].some(x => String(x) === String(articles[q]))) s.articles[q] = ARTICLES[q].find(x => String(x) === String(articles[q]));
  const gov = GOV_OF[articles.rule] || s.government; if (articles.courts) s.laws.courts = articles.courts === 'independent' ? Math.min(1, s.laws.courts) : Math.max(2, s.laws.courts); if (articles.rights) { const r = ARTICLES.rights.indexOf(s.articles.rights); s.laws.press = clamp(s.laws.press, r, r + 2); s.laws.policing = clamp(s.laws.policing, r, r + 2); }
  s.players.forEach(p => { p.army = clamp(p.army, 0, 100); delete p.lostJob; delete p.longshot; }); s.lastWar = { won: k, how: w.how, leaders: [...w.leaders], side: [...w.side], from: w.since, to: s.year, fates: out, ...(w.demand ? { demand: true } : {}) }; s.stats.wars = (s.stats.wars || 0) + 1; delete s.war;
  if (gov !== s.government) G.applyGov(s, gov); if ((gov === 'republic' || gov === 'crowned') && old && old !== boss) s.lastLeader = old.id;
  G.install(s, boss.id, `${boss.name} leads the country after the war.`); if (G.elected(s)) s.termEnds = s.year + s.articles.term;
  s.players.forEach(p => { if (p !== boss) p.job = 'opposition'; }); G.fixCrown(s); G.elections(s); s.problems = []; s.stalled = false;
  if (s.year >= s.start + s.years) { s.over ||= 'finished'; return G.finish(s), out; }
  s.phase = 'cabinet'; delete s.vacancy; return out;
}
