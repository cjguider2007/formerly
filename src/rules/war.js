// Wars, civil and foreign. While s.war exists, bills, budgets and elections wait and everyone has a war job instead.
// Order of things: a rising in the fall -> sides (secret, then shown) -> each side's leader hands out jobs -> half-years of war -> peace.
// Side 0 is the government, side 1 the rebels, side 2 stays out of it.
import { JOBS, BLOCS, REGIONS, HOME, FOES, GOALS, PRIZES, COUNTRIES, ARTICLES, GOV_OF, TUNE } from './data.js';
import * as G from './engine.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = s => G.rand(s), P = (s, id) => s.players[id], sum = a => a.reduce((x, y) => x + y, 0);
export const LINKS = [[0, 1], [0, 3], [0, 4], [1, 2], [1, 4], [2, 4], [2, 5], [3, 4], [3, 6], [4, 5], [4, 6], [4, 7], [5, 7], [6, 7]]; // regions that touch
export const CAPITAL = REGIONS.findIndex(r => r.kind === 'capital'), LENGTH = 6; // half-years before a settlement is forced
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
  s.players.forEach(p => { if (w.side[p.id] === 2) G.trust(s, p, 1); }); lineUp(s); s.phase = 'muster';
  G.note(s, 'war', `The government holds ${w.hold.filter(h => h === 0).length} regions, the rebels ${w.hold.filter(h => h === 1).length}.`);
}
export const crew = (s, k) => s.players.filter(p => s.war.side[p.id] === k && p.id !== s.war.leaders[k]).map(p => p.id); // everyone on a side except its leader
export function muster(s, k, posts) { // posts = { war: id, ... }; anyone left over gets the first empty chair
  const w = s.war, free = crew(s, k), out = {}; for (const j of JOBS) { const i = free.indexOf(posts?.[j]); if (i >= 0) out[j] = free.splice(i, 1)[0]; } for (const j of JOBS) if (out[j] == null && free.length) out[j] = free.shift(); w.posts[k] = out;
}
export const start = s => { s.phase = 'war'; };
export const role = (s, id) => { const w = s.war, k = w.side[id]; if (abroad(s)) return s.players[id].jailedUntil > s.year ? 'prison' : ['opposition', 'crown'].includes(s.players[id].job) ? 'watcher' : s.players[id].job; return k === 2 ? 'neutral' : w.leaders[k] === id ? 'leader' : JOBS.find(j => w.posts[k][j] === id) || 'war'; };
export function fronts(s, k) { // from my region into one that isn't mine
  const h = s.war.hold; return linksOf(s).flatMap(([a, b]) => h[a] === 9 || h[b] === 9 ? [] : h[a] === k && h[b] !== k ? [{ from: a, to: b, foe: h[b] }] : h[b] === k && h[a] !== k ? [{ from: b, to: a, foe: h[a] }] : []);
}
export const near = (s, i) => linksOf(s).flatMap(([a, b]) => a === i ? [b] : b === i ? [a] : []).filter(j => s.war.hold[j] !== 9); // regions that touch this one

// ---- armies. w.force[k][i] = thousands of soldiers side k has in region i. Each lot can do one thing a half-year: stay, move or attack.
const r1 = x => Math.round(x * 10) / 10, HARD = { mines: ['mountains', 1.35], factory: ['factory walls', 1.12], border: ['old forts', 1.25], farms: ['open fields', 1], capital: ['city walls', 1.35], rail: ['river crossings', 1.12], port: ['harbor walls', 1.18], oil: ['open desert', 1], conquered: ['hills', 1.2] };
export const ground = (s, i) => abroad(s) && i >= HOME ? (i === FOES[s.war.country].city ? HARD.capital : /plains/.test(place(s, i)) ? HARD.farms : /woods/.test(place(s, i)) ? ['woods', 1.2] : /coast/.test(place(s, i)) ? ['sea cliffs', 1.12] : HARD.mines) : HARD[REGIONS[i].kind]; // what the defenders hide behind
const recount = w => { for (const k of [0, 1]) { w.force[k] = w.force[k].map(r1); w.troops[k] = r1(sum(w.force[k]) + w.pool[k]); } };
export const wagons = (s, k, m) => Math.max(1, T.wagons + ({ bonds: 1, print: 2, seize: 2, steal: -1 }[m?.do] || 0)); // how many armies can be fed this half-year
export const armies = (s, k) => s.war.force[k].flatMap((n, i) => n >= 0.5 ? [i] : []);
function settleIn(s, k, total) { // the first line-up: more people and more danger mean more soldiers. A third waits for the War minister to place it
  const w = s.war, own = w.hold.flatMap((h, i) => h === k ? [i] : []), f = fronts(s, k), weigh = own.map(i => pop(s, i) / 8 + f.filter(x => x.from === i && x.foe < 2).length * 1.6 + (i === CAPITAL || (abroad(s) && i === FOES[w.country].city) ? 1.5 : 0)), all = sum(weigh) || 1; w.pool[k] = Math.floor(total * (abroad(s) && k ? 0 : 0.34));
  w.force[k] = w.hold.map((_, i) => { const j = own.indexOf(i); return j < 0 ? 0 : (total - w.pool[k]) * weigh[j] / all; });
}
export function lineUp(s) { const w = s.war; w.force = [[], []]; w.pool = [0, 0]; w.owing = [0, 0]; w.stuck = []; w.peace = 0; w.sold = [0, 0]; w.seen = [-1, -1]; [0, 1].forEach(k => settleIn(s, k, w.troops[k])); recount(w); }
const recruits = (s, k) => abroad(s) && k ? 0.6 + COUNTRIES[s.war.country].power * 0.3 : sum(s.war.hold.map((h, i) => h === k && s.regions[i] && (!abroad(s) || i < HOME) ? pop(s, i) / 100 * clamp(1.25 - (s.regions[i].resent + (s.regions[i].buried || 0)) / 70, 0.35, 1.2) : 0)) * (abroad(s) ? T.raiseAbroad : T.raise); // bigger and happier regions send more

const backs = (s, i, k) => { if (abroad(s)) return (i < HOME) === (k === 0) ? 0.85 : 0.15; const v = [0, 0]; s.regions[i].inf.forEach((x, p) => { if (s.war.side[p] < 2) v[s.war.side[p]] += x; }); return v[0] + v[1] ? v[k] / (v[0] + v[1]) : 0.5; }; // how much of a region would rather be on side k
const guard = (s, i) => 1.4 + REGIONS[i].pop / 10; // neutral regions defend themselves a little
const heart = m => 0.62 + m / 155, reach = (s, a, b) => abroad(s) && FOES[s.war.country].sea && (a < HOME) !== (b < HOME) ? 0.8 : 1; // landing from the sea is harder
const holding = (s, k, i, x = {}) => ({ heart: k === 2 ? 1 : heart(s.war.morale[k]), fed: x.fed ?? 1, locals: k === 2 ? 1.1 : 0.82 + 0.36 * backs(s, i, k), ground: ground(s, i)[1], dug: T.dig, walls: !abroad(s) && k === 0 && i === CAPITAL && !s.war.half ? T.walls : 1, leader: x.leader ? T.visit : 1, spies: x.leak ? T.leak : 1 });
const striking = (s, k, from, to, x = {}) => ({ heart: heart(s.war.morale[k]), fed: x.fed ?? 1, locals: 0.82 + 0.36 * backs(s, to, k), sea: reach(s, from, to), trench: s.war.stuck.some(q => q.k === k && q.from === from && q.to === to) ? T.trench : 1, leader: x.leader ? T.visit : 1, spies: x.leak ? T.leak : 1 });
const times = f => Object.values(f).reduce((a, b) => a * b, 1);
export function chances(ratio) { // how a fight at this ratio can go, once luck has had its say. Luck moves each side by up to 15%
  let win = 0, lose = 0; const N = 24, at = i => 1 - T.luck + 2 * T.luck * (i + 0.5) / N; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const r = ratio * at(i) / at(j); if (r > T.clear) win++; else if (r < 1 / T.clear) lose++; } const n = N * N; return { win: win / n, lose: lose / n, stuck: 1 - (win + lose) / n };
}

// plans = { put: [region, region, ...], go: { from: { to, half } } }. One entry in put is a thousand new soldiers.
export function tidyPlans(s, k, plans) {
  const w = s.war, go = {}, put = []; for (const i of Array.isArray(plans?.put) ? plans.put : []) if (put.length < Math.floor(w.pool[k]) && w.hold[i] === k) put.push(+i);
  for (const [a, o] of Object.entries(plans?.go || {})) { const from = +a, to = +o?.to; if (w.hold[from] === k && w.force[k][from] + put.filter(i => i === from).length >= 0.5 && near(s, from).includes(to)) go[from] = { to, ...(o.half ? { half: true } : {}) }; }
  return { put, go };
}
const sizes = (s, k, p) => { const f = s.war.force[k].map((n, i) => n + p.put.filter(x => x === i).length), left = [...f], sent = {}; for (const [a, o] of Object.entries(p.go)) { const n = o.half ? f[a] / 2 : f[a]; left[a] -= n; sent[a] = n; } return { left, sent }; };
const waiting = (s, k, i) => { const w = s.war, l = w.hold.flatMap((h, j) => h === k && near(s, j).some(q => w.hold[q] !== k) ? [j] : []); return l.includes(i) ? w.pool[k] / l.length * 0.5 : 0; }; // soldiers they haven't placed yet could turn up anywhere along the line
export function outlook(s, k, plans, wary = false) { // what each attack looks like if the other side stays put. For the War minister's screen and for bots
  const p = tidyPlans(s, k, plans), { sent } = sizes(s, k, p), w = s.war, out = {}, to = {}; for (const [a, o] of Object.entries(p.go)) if (w.hold[o.to] !== k) (to[o.to] ||= []).push(+a);
  for (const [d, l] of Object.entries(to)) { const i = +d, foe = w.hold[i], A = sum(l.map(a => sent[a] * times(striking(s, k, a, i)))), D = Math.max(0.3, foe === 2 ? guard(s, i) : (w.force[foe][i] || 0) + (wary ? waiting(s, foe, i) : 0)) * times(holding(s, foe, i)); out[i] = { ...chances(A / D), from: l, n: sum(l.map(a => sent[a])) }; } return out;
}
export function risk(s, k, plans, wary = false) { // for each of my regions: how likely the neighbors are to take it if they all come at once
  const p = tidyPlans(s, k, plans), { left } = sizes(s, k, p), w = s.war; for (const o of Object.values(p.go)) if (w.hold[o.to] === k) left[o.to] += 0; for (const [a, o] of Object.entries(p.go)) if (w.hold[o.to] === k) left[o.to] += sizes(s, k, p).sent[a];
  return Object.fromEntries(w.hold.flatMap((h, i) => { if (h !== k) return []; const l = near(s, i).filter(j => w.hold[j] === 1 - k && w.force[1 - k][j] >= 0.5); if (!l.length) return []; const A = sum(l.map(a => (w.force[1 - k][a] + (wary ? waiting(s, 1 - k, a) : 0)) * times(striking(s, 1 - k, a, i)))), D = Math.max(0.3, left[i]) * times(holding(s, k, i)); return [[i, chances(A / D).win]]; }));
}
export function think(s, k, { bold = 0.5, dice = () => 0.5 } = {}) { // a sensible plan from what this side can see: new soldiers to the weak spots, idle armies to the front, attacks where the odds are good
  const w = s.war, put = [], go = {}, foe = 1 - k, key1 = i => i === CAPITAL || (abroad(s) && i === FOES[w.country].city), edge = i => near(s, i).filter(j => w.hold[j] === foe), n = i => w.force[k][i] + put.filter(x => x === i).length, own = w.hold.flatMap((h, i) => h === k ? [i] : []); if (!own.length) return { put, go };
  const fear = i => sum(edge(i).map(j => w.force[foe][j])) * (key1(i) ? 1.5 : 1) - n(i) * ground(s, i)[1] * T.dig * 0.9, worth = i => pop(s, i) / 60 + (key1(i) ? 0.22 : 0) - (w.hold[i] === 2 ? 0.12 : 0);
  const hunger = own.flatMap(a => near(s, a).filter(j => w.hold[j] === foe).map(d => [a, d, n(a) + w.pool[k] - w.force[foe][d] * ground(s, d)[1] * T.dig * 1.05 + worth(d) * 4])).sort((a, b) => b[2] - a[2])[0]; // the best place to break through
  for (let q = Math.floor(w.pool[k]); q > 0; q--) { const weak = own.slice().sort((a, b) => fear(b) - fear(a))[0]; put.push(fear(weak) > (hunger && hunger[2] > 0 ? 1.5 : -99) ? weak : hunger && hunger[2] > 0 ? hunger[0] : weak); }
  const free = new Set(own.filter(i => n(i) >= 0.5)), aim = own.length ? w.hold.flatMap((h, i) => h !== k && h !== 9 ? [i] : []).map(d => { const l = [...free].filter(a => near(s, a).includes(d)); return [d, l]; }).filter(x => x[1].length) : [];
  const tries = aim.flatMap(([d, l]) => { const sort = l.sort((a, b) => fear(a) - fear(b) || n(b) - n(a)), sets = sort.map((_, i) => sort.slice(0, i + 1)); return sets.flatMap(q => [false, true].map(half => { const plan = { put, go: Object.fromEntries(q.map(a => [a, { to: d, half: half || (key1(a) && edge(a).length > 1) }])) }, o = outlook(s, k, plan)[d]; return o ? { d, q, plan, v: o.win + o.stuck * 0.25 + worth(d) - q.length * 0.06 - Math.max(0, ...q.map(a => half ? 0 : Math.max(0, fear(a) + n(a)) * 0.018 * (key1(a) ? 3 : 1))) + (dice() - 0.5) * 0.1, win: o.win } : null; })).filter(Boolean); }).sort((a, b) => b.v - a.v);
  const used = new Set(), done = new Set(); for (const t of tries) { if (done.has(t.d) || t.q.some(a => used.has(a)) || t.win < bold || (w.hold[t.d] === 2 && t.win < 0.7)) continue; Object.assign(go, t.plan.go); t.q.forEach(a => used.add(a)); done.add(t.d); }
  for (const a of free) if (!used.has(a) && !near(s, a).some(j => w.hold[j] !== k)) { const seen = new Set([a]), line = [[a, null]]; for (const [i, first] of line) for (const j of near(s, i)) { if (seen.has(j) || w.hold[j] !== k) continue; seen.add(j); const f = first ?? j; if (edge(j).length) { go[a] = { to: f }; line.length = 0; break; } line.push([j, f]); } } // nobody to fight here: march toward the war
  return { put, go };
}
export const clerk = (s, k) => think(s, k, { bold: 0.66 }); // a side without a War minister: careful, and slow to push
const invade = s => { const w = s.war; return think(s, 1, { bold: 0.6 - COUNTRIES[w.country].temper * 0.14 - (w.goal === 'defend' ? 0.1 : 0), dice: () => rand(s) }); };

// ---- what everyone else does. Each choice lists what has to be picked with it
export function choices(s, id) {
  const w = s.war, k = w.side[id], r = role(s, id), out = [], all = w.hold.flatMap((h, i) => h !== 9 ? [i] : []), mine = w.hold.flatMap((h, i) => h === k ? [i] : []), theirs = w.hold.flatMap((h, i) => h === 1 - k ? [i] : []), foe = abroad(s);
  const lands1 = s.countries.map((_, i) => i).filter(i => foe ? i !== w.country && w.aid[i] !== 1 : w.aid[i] == null || w.aid[i] === k), report = { do: 'report', region: all, side: [0, 1, 2] };
  if (r === 'prison') return [{ do: 'rest' }]; if (r === 'neutral') return [{ do: 'shelter' }, { do: 'calls' }, report, { do: 'sell', side: [0, 1, 2] }, { do: 'join', side: [0, 1] }];
  if (r === 'watcher') return [{ do: 'support' }, { do: 'oppose' }, report, { do: 'shelter' }, { do: 'sell', side: [0, 2] }, { do: 'betray' }];
  if (r === 'leader') out.push({ do: 'inspire' }, { do: 'visit', region: mine.filter(i => w.force[k][i] >= 0.5 || w.pool[k] >= 1) }, { do: 'draft' }, ...(foe ? [] : [{ do: 'amnesty' }]), ...(w.half > 0 ? [{ do: foe ? 'terms' : 'yield' }] : []));
  if (r === 'war') out.push({ do: 'plans' });
  if (r === 'treasury') out.push({ do: 'save' }, { do: 'bonds' }, { do: 'print' }, { do: 'seize' }, { do: 'steal' });
  if (r === 'foreign') out.push(...(lands1.length ? [{ do: 'arms', country: lands1, deal: ['debt', 'trade'] }] : []), { do: 'block' });
  if (r === 'interior') { const t = theirs.filter(i => !foe || i !== FOES[w.country].city); out.push({ do: 'calm' }, { do: 'spy' }, { do: 'hunt' }, ...(theirs.length ? [{ do: 'bridge', region: theirs }] : []), ...(t.length ? [{ do: 'stir', region: foe ? t : w.hold.flatMap((h, i) => h !== k && h !== 9 && i !== CAPITAL ? [i] : []) }] : [])); }
  if (foe && r !== 'leader') out.push({ do: 'betray' }); if (!foe && r !== 'leader' && !w.switched[id]) out.push({ do: 'switch' }); return out.filter(x => !x.region || x.region.length);
}
export function legal(s, id, m) { // tidies one person's orders. Anything odd becomes the first sensible thing
  const l = choices(s, id), x = l.find(q => q.do === m?.do) || l[0], out = { do: x.do }; for (const f of ['region', 'side', 'country', 'deal']) if (x[f]) out[f] = x[f].includes(m?.[f]) ? m[f] : x[f][0];
  const w = s.war, k = w.side[id], r = role(s, id); if (r === 'treasury') { const a = armies(s, k), max = wagons(s, k, out); out.feed = (Array.isArray(m?.feed) ? m.feed.filter((i, n, q) => (a.includes(i) || w.hold[i] === k) && q.indexOf(i) === n) : feedPlan(s, k)).slice(0, max); }
  if (k < 2 && w.leaders[k] !== id && !['neutral', 'watcher', 'prison'].includes(r) && ['leak', 'starve'].includes(m?.secret) && (m.secret === 'leak' || r === 'treasury')) out.secret = m.secret; return out;
}
export const feedPlan = (s, k) => { const f = s.war.force[k], danger = i => near(s, i).some(j => s.war.hold[j] === 1 - k) ? 1.6 : 0.6; return armies(s, k).sort((a, b) => f[b] * danger(b) - f[a] * danger(a) || a - b); };

// orders[id] = { do, plans, ... }. One half-year of war.
export function fight(s, orders) {
  const w = s.war, from = s.log.length, was = [...w.hold], before = { troops: [...w.troops], morale: [...w.morale], force: w.force.map(f => [...f]) }, acts = s.players.map(p => legal(s, p.id, orders[p.id])), roles = s.players.map(p => role(s, p.id)), sides = [...w.side], did = s.players.map(() => []);
  const have = (k, j, d) => { const id = w.posts[k][j]; return id != null && acts[id].do === d ? P(s, id) : null; }, skill = p => abroad(s) ? 1 : p.job === JOBS.find(j => w.posts[sides[p.id]]?.[j] === p.id) ? 1.2 : 1, note = (text, extra = {}) => G.note(s, 'war', text, extra), name = i => place(s, i), tell = (p, t) => did[p.id].push(t), credit = (p, d, t) => { if (!p) return; G.legacy(p, d, 'war'); if (t) tell(p, t); };
  s.players.forEach(p => { delete p.longshot; }); const block = [0, 0], battles = [], fresh = [0, 0], blown = [new Set(), new Set()], leak = [false, false], visit = [null, null], fed = [new Set(), new Set()], news = [], helped = { foreign: [w.aid.some(x => x === 0), w.aid.some(x => x === 1)] };
  const quit = (p, k) => { const j = JOBS.find(q => w.posts[k][q] === p.id); if (j) delete w.posts[k][j]; };
  // changing sides comes first
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id];
    if (m.do === 'join') { w.side[p.id] = m.side; fresh[m.side] += p.army / T.armyPer; note(`${p.name} stops watching and joins the ${m.side ? 'rebels' : 'government'}.`, { about: p.id }); }
    if (m.do === 'switch') { const hunted = have(k, 'interior', 'hunt'); w.switched[p.id] = true; if (hunted && hunted.id !== p.id && rand(s) < 0.5) { G.trust(s, p, -6); p.army *= 0.4; w.morale[k] -= 2; G.legacy(p, -1.5, 'caught'); G.legacy(hunted, 2, 'war'); note(`${p.name} is stopped at the front line with a packed suitcase.`, { about: p.id }); continue; }
      quit(p, k); w.side[p.id] = 1 - k; const t = 1 + p.army / T.armyPer, big = w.force[k].indexOf(Math.max(...w.force[k])); if (big >= 0) w.force[k][big] = Math.max(0.5, w.force[k][big] - t); fresh[1 - k] += t; w.morale[k] -= 6; w.morale[1 - k] += 4; G.trust(s, p, -5); G.legacy(p, -0.5, 'turncoat'); note(`${p.name} changes sides and joins the ${k ? 'government' : 'rebels'}.`, { about: p.id }); } }
  // everybody's half-year
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id], q = skill(p); if (['switch', 'join', 'rest'].includes(m.do)) continue;
    if (m.do === 'shelter') { G.gain(s.regions[p.home], p, 4); G.trust(s, p, 1.5); G.legacy(p, 1.2, 'shelter'); tell(p, `Families from the front are sleeping in ${s.regions[p.home].name}. They'll remember you.`); continue; }
    if (m.do === 'sell') { const l = m.side === 2 ? [0, 1] : [m.side]; l.forEach(x => { fresh[x] += abroad(s) && x ? 1.6 : 1.1; }); G.legacy(p, 1, 'war trade'); if (rand(s) < 0.3 + l.length * 0.15) { p.fund++; tell(p, 'You made a coin on it.'); } else tell(p, 'You broke even.'); if (rand(s) < (l.length === 2 ? 0.45 : 0.15)) { G.trust(s, p, -7); note(l.length === 2 ? `${p.name} has been selling boots to both sides. The same boots.` : `${p.name} is getting rich off the war, and people notice.`, { about: p.id }); } else if (!abroad(s)) note(`Somebody is selling supplies to ${l.length === 2 ? 'both sides' : who(s, m.side)}.`); continue; }
    if (m.do === 'calls') { w.morale[0] -= 3; w.morale[1] -= 3; w.peace += 13 + p.trust / 8; G.legacy(p, 1.4, 'peace talk'); G.trust(s, p, 1); tell(p, 'You marched for peace.'); continue; }
    if (m.do === 'oppose') { const right = w.morale[0] < 45 || w.hold.slice(0, HOME).includes(1); w.morale[0] -= 3; w.peace += (w.goal === 'defend' ? 7 : 13) + p.trust / 8; G.trust(s, p, right ? 3 : w.goal === 'defend' ? -3 : 0.3); G.legacy(p, right ? 1.8 : 0.8, 'against the war'); note(`${p.name} asks out loud what this war is for.`, { about: p.id }); continue; }
    if (m.do === 'support') { w.morale[0] += 3; G.trust(s, p, 0.8); G.legacy(p, 1.1, 'war'); tell(p, 'Morale went up a little.'); continue; }
    if (m.do === 'report') { news.push([p, m]); continue; }
    if (m.do === 'betray') { fresh[1] += 2; leak[0] = true; if (rand(s) < T.treason) { p.betrayed = true; p.fund = 0; p.jailedUntil = s.year + 2; if (p.job !== 'opposition') { delete w.posts[0][p.job]; p.lostJob = true; } p.arrestedIn = s.year; G.trust(s, p, -25); G.legacy(p, -5, 'treason'); G.note(s, 'scandal', `${p.name} is caught selling army plans to ${COUNTRIES[w.country].name}, and goes to prison.`, { by: null, about: p.id }); } else { p.fund += 3; p.betrayed = true; G.leaveTrail(s, p, 'treason', 60); note(`${COUNTRIES[w.country].name} seems to know where our army will be.`); } continue; }
    G.legacy(p, T.serve, 'war');
    if (m.do === 'inspire') { w.morale[k] += 7; G.trust(s, p, 0.5); tell(p, 'Your speech lifted morale.'); } if (m.do === 'visit') { visit[k] = { id: p.id, at: m.region }; w.morale[k] += 3; } if (m.do === 'amnesty') { w.morale[1 - k] -= 5; G.trust(s, p, 1); tell(p, 'Some of them went home.'); }
    if (m.do === 'draft') { fresh[k] += T.draft; w.morale[k] -= 6; G.trust(s, p, -3); w.hold.forEach((h, i) => { if (h === k && s.regions[i]) s.regions[i].resent = clamp(s.regions[i].resent + 3, 0, 100); }); note(`${Who(s, k)} ${does(s, k, 'calls', 'call')} up every spare pair of hands.`); tell(p, `${T.draft},000 new soldiers, none of them happy.`); }
    if (m.do === 'bonds') s.eco.debt += 2.2; if (m.do === 'print') { s.eco.prices += 3; w.morale[k] -= 2; } if (m.do === 'seize') { w.hold.forEach((h, i) => { if (h === k && s.regions[i]) s.regions[i].resent += 6; }); G.mood(s, 'business', p, -6); G.mood(s, 'landowners', p, -5); w.morale[k] -= 1; }
    if (m.do === 'steal') { p.fund++; p.stole = (p.stole || 0) + 1; G.leaveTrail(s, p, 'steal', 45 + TUNE.thiefTrail * (p.stole - 1)); w.morale[k] -= 3; }
    if (roles[p.id] === 'treasury') { let l = m.feed; if (m.secret === 'starve') { const big = feedPlan(s, k)[0]; l = l.filter(i => i !== big); } l.forEach(i => fed[k].add(i)); w.fedBy ||= [null, null]; w.fedBy[k] = p.id; }
    if (m.do === 'block') { block[1 - k] = 0.4; G.legacy(p, 0.4, 'war'); tell(p, 'Their suppliers found it harder to deliver.'); }
    if (m.do === 'spy') { w.seen[k] = w.half + 1; tell(p, 'Your spies counted heads. Next half-year your side sees their armies exactly.'); }
    if (m.do === 'calm') { w.morale[k] += 5 * q; w.hold.forEach((h, i) => { if (h === k && s.regions[i]) s.regions[i].resent = Math.max(0, s.regions[i].resent - 4); }); tell(p, 'Morale went up and tempers came down.'); }
    if (m.secret === 'leak') leak[k] = true; if (m.secret) { p.fund++; G.leaveTrail(s, p, 'treason', T.traitor); w.inside ||= []; if (!w.inside.includes(p.id)) w.inside.push(p.id); tell(p, m.secret === 'leak' ? 'The other side has your plans, and you have a coin.' : 'The biggest army never got its food. You have a coin.'); const h = have(k, 'interior', 'hunt'); if (h && h.id !== p.id && rand(s) < 0.5) { const e = s.evidence[s.evidence.length - 1]; e.known.push(h.id); G.trust(s, p, -12); G.legacy(p, -2, 'treason'); G.legacy(h, 2.5, 'war'); tell(h, `You caught ${p.name} working for the other side.`); note(`${p.name} is caught working for the other side.`, { about: p.id }); w.morale[k] -= 3; } else if (rand(s) < 0.35) note(`Something is wrong on the ${abroad(s) ? 'home' : k ? 'rebel' : 'government'} side. Plans keep going missing.`); } }
  for (const k of [0, 1]) { const j = w.posts[k]; if (abroad(s) && k) { w.morale[1] += 1.5; armies(s, 1).forEach(i => fed[1].add(i)); continue; } if (j.treasury == null) feedPlan(s, k).slice(0, wagons(s, k, null)).forEach(i => fed[k].add(i)); if (j.interior == null) w.morale[k] += 1; } // clerks do a plain job
  for (const p of s.players) { const m = acts[p.id], k = sides[p.id]; if (k === 2) continue;
    if (m.do === 'arms') { const c = s.countries[m.country], pw = COUNTRIES[m.country].power, trade = m.deal === 'trade'; if (rand(s) < 0.32 + c.view / 200 + (k ? 0.05 : 0) + (trade ? 0.2 : 0) - block[k]) { const got = Math.round((1.4 + pw * 0.5) * skill(p)); fresh[k] += got; if (trade) w.sold[k]++; else w.owed[k] += pw * 0.9; w.aid[m.country] = k; helped.foreign[k] = true; c.view = clamp(c.view + (k ? -3 : 4), 0, 100); G.legacy(p, 1.4, 'weapons'); note(`${c.name} sends ${who(s, k)} ${got},000 volunteers and rifles, ${trade ? 'and wants a region\'s trade when it\'s over' : 'and a bill'}.`, { country: m.country }); tell(p, `${got},000 soldiers from ${c.name}.`); } else { note(`${c.name} promises to think about it.`, { country: m.country }); tell(p, `${c.name} said no.${trade ? '' : ' A better offer might help.'}`); } }
    if (m.do === 'bridge') { const ok = rand(s) < 0.68 - (have(1 - k, 'interior', 'hunt') ? 0.25 : 0); if (ok) { blown[1 - k].add(m.region); G.legacy(p, 1.2, 'sabotage behind the lines'); note(`The bridges out of ${name(m.region)} are gone. Nobody there is going anywhere.`, { region: m.region }); tell(p, `Their army in ${name(m.region)} was stuck all half-year.`); } else tell(p, `Your people were chased out of ${name(m.region)} before they could light the fuse.`); }
    if (m.do === 'stir') { const i = m.region, odds = 0.16 + (abroad(s) ? 0.25 : backs(s, i, k)) * 0.45 - (have(1 - k, 'interior', 'hunt') ? 0.15 : 0) - (w.hold[i] < 2 ? Math.min(0.16, w.force[w.hold[i]][i] * 0.03) : 0); if (w.hold[i] !== k && rand(s) < odds) { const f = w.hold[i]; if (f < 2) retreat(s, f, i, w.force[f][i], w.force[f]); w.hold[i] = k; if (f < 2) w.force[f][i] = 0; w.force[k][i] = 1.5; w.morale[k] += 4; w.morale[1 - k] -= 5; G.legacy(p, 3, 'uprising'); note(`An uprising in ${name(i)}. It goes over to ${who(s, k)} without a shot.`, { region: i }); tell(p, `${name(i)} is yours, and nobody fired a shot.`); } else { if (s.regions[i]) s.regions[i].resent += 3; tell(p, `${name(i)} is angrier, but it stayed put.`); } } }
  // both armies move at once
  const plan = [0, 1].map(k => { if (abroad(s) && k) return invade(s); const id = w.posts[k].war, on = id != null && sides[id] === k && acts[id].do === 'plans'; return tidyPlans(s, k, on && orders[id]?.plans ? orders[id].plans : clerk(s, k)); }), gen = [0, 1].map(q => w.posts[q].war != null && w.side[w.posts[q].war] === q ? P(s, w.posts[q].war) : null), strike = [], marches = [];
  for (const k of [0, 1]) { for (const i of plan[k].put) { w.force[k][i]++; w.pool[k]--; } const spare = Math.floor(w.pool[k]); if (spare > 0) { const i = plan[k].put[0] ?? w.force[k].indexOf(Math.max(...w.force[k])); if (w.hold[i] === k) { w.force[k][i] += spare; w.pool[k] -= spare; } } }
  const line = w.force.map(f => [...f]);
  for (const k of [0, 1]) { const { sent } = { sent: Object.fromEntries(Object.entries(plan[k].go).map(([a, o]) => [a, o.half ? line[k][a] / 2 : line[k][a]])) }; for (const [a, o] of Object.entries(plan[k].go)) { const A = +a, n = sent[a]; if (!(n >= 0.25) || w.hold[A] !== k) continue; if (blown[k].has(A)) { marches.push({ from: A, to: o.to, k, blown: true }); continue; } w.force[k][A] -= n; if (w.hold[o.to] === k) { w.force[k][o.to] += n; marches.push({ from: A, to: o.to, k, n: r1(n) }); } else strike.push({ k, from: A, to: o.to, n }); } }
  const extra = (k, at) => ({ leader: visit[k] && at.includes(visit[k].at), fed: at.some(i => fed[k].has(i)), leak: leak[1 - k] }), luck = () => 1 - T.luck + rand(s) * 2 * T.luck;
  const WHY = { n: ['had more soldiers'], heart: ['had better morale'], fed: ['was better fed'], locals: ['had the locals on its side'], ground: ['had the {g}'], dug: ['was dug in'], walls: ['had the capital fortified'], leader: ['had its leader at the front'], spies: ['knew the plan in advance'], trench: ['was already in the trenches'], luck: ['got lucky'] };
  const reason = (a, d, A, D, gr) => { const l = [['n', A.n / D.n], ...['heart', 'fed', 'locals', 'leader', 'spies', 'luck'].map(q => [q, (A.f[q] ?? 1) / (D.f[q] ?? 1)]), ['ground', 1 / (D.f.ground ?? 1)], ['dug', 1 / (D.f.dug ?? 1)], ['trench', A.f.trench ?? 1]]; return won => { const m = l.map(([k, x]) => [k, won ? x : 1 / x]).sort((x, y) => y[1] - x[1]).filter(x => x[1] > 1.06), two = (m[0]?.[0] === 'n' ? [m[0], m[1]] : [m[0], m.find(x => x[0] !== 'n' && x !== m[0])]).filter(Boolean).map(x => x[0]); return [two[0] || 'luck', (two.length ? two : ['luck']).map(q => WHY[q][0].replace('{g}', gr)).join(' and '), two]; }; };
  const lose = (k, n) => { w.toll = (w.toll || 0) + n; };
  function clash({ k, list, to, met = null }) { // one battle. list = the attacking lots, met = the enemy lots coming the other way
    const foe = met ? 1 - k : w.hold[to], at = list.map(x => x.from), nA = sum(list.map(x => x.n)), nD = met ? sum(met.map(x => x.n)) : foe === 2 ? guard(s, to) : w.force[foe][to], xa = extra(k, at), xd = foe < 2 ? extra(foe, met ? met.map(x => x.from) : [to]) : {}, hunger = (q, i) => q === 2 ? 1 : fed[q].has(i) ? T.fed : T.hungry;
    const ea = list.reduce((a, x) => { const f = striking(s, k, x.from, to, { ...xa, fed: hunger(k, x.from) }); return { p: a.p + x.n * times(f), f: x.n > a.top ? f : a.f, top: Math.max(a.top, x.n) }; }, { p: 0, f: null, top: -1 }), fd = met ? { ...striking(s, foe, to, at[0], { ...xd, fed: hunger(foe, to) }) } : holding(s, foe, to, { ...xd, fed: hunger(foe, to) }), la = luck(), ld = luck(), odds = chances(ea.p / Math.max(0.2, nD * times(fd))), ratio = ea.p * la / Math.max(0.2, nD * times(fd) * ld);
    const res = ratio > T.clear ? 'won' : ratio < 1 / T.clear ? 'lost' : 'stuck', win = res === 'won', hurtA = nA * (win ? 0.14 : res === 'stuck' ? 0.16 : 0.34) * clamp(1 / ratio, 0.5, 1.5), hurtD = nD * (win ? 0.36 : res === 'stuck' ? 0.14 : 0.1) * clamp(ratio, 0.5, 1.5), kA = Math.min(nA, hurtA), kD = Math.min(nD, hurtD); lose(k, kA + (foe < 2 ? kD : 0));
    const [tag, words, tags] = reason(k, foe, { n: nA, f: { ...ea.f, luck: la } }, { n: Math.max(0.2, nD), f: { ...fd, luck: ld } }, ground(s, to)[0])(ratio > 1), b = { from: at[0], all: at, to, by: k, foe, win, res, odds: odds.win, stuck: odds.stuck, met: !!met, n: [r1(nA), r1(nD)], lost: [r1(kA), r1(kD)], why: words, whyOf: ratio > 1 ? k : foe, tag, tags, fed: [ea.f.fed > 1, foe < 2 && fd.fed > 1], leader: [xa.leader ? visit[k].id : null, xd.leader ? visit[foe].id : null], leak: !!(xa.leak || xd.leak), ground: ground(s, to)[0], blown: foe < 2 && blown[foe].has(to) };
    battles.push(b); const share = (n, dead) => n * (1 - dead / Math.max(0.01, n)); if (to < w.hurt.length) w.hurt[to]++;
    for (const [q, good, big] of [[k, win, odds.win < 0.4], [foe, res === 'lost', odds.lose < 0.4]]) { if (q > 1 || (abroad(s) && q)) continue; const g = gen[q], v = q === k ? xa : xd, f = b.fed[q === k ? 0 : 1], where = met ? `the road to ${name(to)}` : name(to);
      if (good) { if (g) { G.legacy(g, q === k ? (big ? 3 : 1.6) : 1, 'victories'); G.trust(s, g, q === k ? 1.5 : 1); if (big && q === k) g.longshot = true; } if (v.leader) { const L = P(s, visit[q].id); credit(L, 1.4, `You stood with the troops at ${where}, and they won.`); G.trust(s, L, 1.5); } if (f && w.posts[q].treasury != null && w.side[w.posts[q].treasury] === q) credit(P(s, w.posts[q].treasury), 0.6, `The army that won at ${where} was one you fed.`); if (helped.foreign[q] && w.posts[q].foreign != null) credit(P(s, w.posts[q].foreign), 0.4); if (w.seen[q] === w.half && w.posts[q].interior != null) credit(P(s, w.posts[q].interior), 0.6, `Your spies' numbers helped win ${where}.`); }
      else if (res !== 'stuck') { if (g) G.trust(s, g, -1.2); if (v.leader) { const L = P(s, visit[q].id); if (rand(s) < 0.4) { L.scar = true; w.morale[q] -= 8; G.trust(s, L, 3); note(`${L.name} is wounded at ${where}.`, { about: L.id }); tell(L, `You were wounded at ${where}. The army saw it happen.`); } else tell(L, `You stood with the troops at ${where}. They lost, and you had to run.`); } if (!f && w.posts[q].treasury != null) tell(P(s, w.posts[q].treasury), `The army that lost at ${where} was hungry.`); } }
    return { res, left: share(nA, kA) / Math.max(0.01, nA), leftD: share(nD, kD) / Math.max(0.01, nD), b };
  }
  // first the armies that meet on the road
  for (const x of strike.filter(q => q.k === 0)) { const y = strike.find(q => q.k === 1 && q.from === x.to && q.to === x.from && !q.done); if (!y || x.done) continue; const r = clash({ k: 0, list: [x], to: x.to, met: [y] }); x.n *= r.left; y.n *= r.leftD; r.b.road = true; if (r.res !== 'won') { x.done = true; w.force[0][x.from] += x.n; } if (r.res !== 'lost') { y.done = true; w.force[1][y.from] += y.n; } if (r.res === 'won') { r.b.res = 'road'; r.b.win = false; } if (r.res === 'lost') { r.b.res = 'back'; } w.morale[0] += r.res === 'won' ? 2 : r.res === 'lost' ? -2 : 0; w.morale[1] += r.res === 'lost' ? 2 : r.res === 'won' ? -2 : 0; }
  const goes = []; for (const x of strike) if (!x.done) { const g = goes.find(q => q.k === x.k && q.to === x.to); if (g) g.list.push(x); else goes.push({ k: x.k, to: x.to, list: [x] }); } goes.sort((a, b) => sum(b.list.map(x => x.n)) - sum(a.list.map(x => x.n)) || a.to - b.to || a.k - b.k); w.stuck = [];
  for (const g of goes) { const { k, to, list } = g, foe = w.hold[to]; if (foe === k) { list.forEach(x => { w.force[k][to] += x.n; }); continue; }
    if (foe < 2 && w.force[foe][to] < 0.25) { w.force[foe][to] = 0; }
    const r = clash(g); list.forEach(x => { x.n *= r.left; }); if (foe < 2) w.force[foe][to] *= r.leftD;
    if (r.res === 'won') { if (foe < 2) { const n = w.force[foe][to]; w.force[foe][to] = 0; w.hold[to] = k; retreat(s, foe, to, n, w.force[foe], r.b); w.morale[foe] -= to === CAPITAL ? 16 : 7; } else { w.hold[to] = k; w.morale[k] -= 9; } list.forEach(x => { w.force[k][to] += x.n; }); w.morale[k] += 6; if (s.regions[to]) s.regions[to].living -= 2; if (abroad(s)) G.trust(s, G.leader(s), k ? -2 : 1.5); note(foe === 2 ? `${Who(s, k)} ${does(s, k, 'marches', 'march')} into neutral ${name(to)}.` : `${Who(s, k)} ${does(s, k, 'takes', 'take')} ${name(to)}.`, { region: to }); }
    else { list.forEach(x => { if (w.hold[x.from] === k) w.force[k][x.from] += x.n; else retreat(s, k, x.from, x.n, w.force[k]); }); if (r.res === 'stuck') { list.forEach(x => w.stuck.push({ k, from: x.from, to })); w.morale[k] -= 1; if (foe < 2) w.morale[foe] -= 1; note(`Nobody gives way at ${name(to)}. Both armies dig in.`, { region: to }); } else { w.morale[k] -= 4; if (foe < 2) w.morale[foe] += 3; note(abroad(s) && k ? `${name(to)} holds against ${COUNTRIES[w.country].name}.` : `The attack on ${name(to)} from ${name(list[0].from)} fails.`, { region: to }); } } }
  for (const k of [0, 1]) if (gen[k] && !(abroad(s) && k)) { const l = battles.filter(b => b.by === k || b.foe === k), n = l.filter(b => b.by === k ? b.win || b.res === 'road' : b.res === 'lost' || b.res === 'back').length; if (l.length) tell(gen[k], n ? `Your armies won ${n} of ${l.length} ${l.length === 1 ? 'battle' : 'battles'}.` : 'Your armies didn\'t win a battle.'); }
  for (const m of marches) if (m.blown) note(`The army in ${name(m.from)} can't move. Its bridges are gone.`, { region: m.from });
  // what the papers say
  for (const [p, m] of news) { const b = battles.find(x => x.to === m.region) || null, any = b || battles[0], big = b ? 1 : 0.5, winner = b ? (b.res === 'won' || b.res === 'road' ? b.by : b.foe) : null; if (m.side === 2) { G.trust(s, p, 2 + (b ? 1 : 0)); G.legacy(p, b ? 1.6 : 1, 'war reports'); if (winner != null && winner < 2 && b.res !== 'stuck') { w.morale[winner] += 2; w.morale[1 - winner] -= 3; } w.peace += b ? 6 : 2; note(b ? `${p.name} reports from ${name(m.region)}, and leaves nothing out.` : `${p.name} goes to ${name(m.region)} for the war. It was somewhere else.`, { about: p.id }); } else { w.morale[m.side] += 5 * big; if (!abroad(s) || !m.side) w.morale[1 - m.side] -= 2 * big; G.legacy(p, 0.9, 'war reports'); if (rand(s) < 0.3) { G.trust(s, p, -5); note(`${p.name}'s report from ${name(m.region)} turns out to be mostly made up.`, { about: p.id }); } else note(`${p.name} writes that ${who(s, m.side)} fought like heroes at ${name(m.region)}.`, { about: p.id }); } tell(p, any ? 'Everybody read it.' : 'Quiet half-year for war reporters.'); }
  // new soldiers, and the bill for the old ones
  for (const k of [0, 1]) { w.owing[k] += recruits(s, k) + fresh[k]; const n = Math.floor(w.owing[k]); w.owing[k] = r1(w.owing[k] - n); if (abroad(s) && k) { const l = armies(s, 1).filter(i => w.hold[i] === 1), i = l.length ? l[Math.floor(rand(s) * l.length)] : w.hold.lastIndexOf(1); if (i >= 0) w.force[1][i] += n; } else w.pool[k] += n; }
  w.peace = clamp(w.peace + (w.toll || 0) * 0.9, 0, 100); w.toll = 0; recount(w);
  w.half++; for (const k of [0, 1]) w.morale[k] = clamp(w.morale[k] - T.weary, 0, 100);
  if (abroad(s)) foreignEnd(s, acts, note); else {
  const give = [0, 1].find(k => acts[w.leaders[k]].do === 'yield');
  const count = k => w.hold.filter(h => h === k).length, people = k => sum(w.hold.map((h, i) => h === k ? REGIONS[i].pop : 0)), end = (k, how) => { w.won = k; w.how = how; };
  if (give != null) end(1 - give, 'yield'); else if (count(0) === 0 || (w.hold[CAPITAL] === 1 && count(1) >= 4)) end(1, 'field'); else if (count(1) === 0 || (w.hold[CAPITAL] === 0 && count(1) <= 1 && w.half >= 3)) end(0, 'field');
  else if (w.morale[0] <= 0 || w.morale[1] <= 0) end(w.morale[0] <= w.morale[1] ? 1 : 0, 'collapse'); else if (w.peace >= 100) { end(people(1) > people(0) ? 1 : 0, 'settle'); note('The streets are full of people asking for peace. Both sides give in and sit down to talk.'); } else if (w.half >= LENGTH) end(people(1) > people(0) ? 1 : 0, 'settle'); }
  if (w.half % 2 === 0) { s.eco.growth -= 1.6; G.yearPasses(s); } // two halves make a year
  if (w.won != null) for (const id of w.inside || []) if (!abroad(s) && w.won !== w.side[id]) G.legacy(P(s, id), 2.5, 'the inside job');
  if (w.won != null && abroad(s)) s.phase = 'peace'; else if (w.won != null) { note(`${w.won ? 'The rebels win' : 'The government wins'} the civil war${{ yield: ': the other side gives up', collapse: ': the other army goes home', settle: ' at the bargaining table', field: '' }[w.how]}.`, { win: w.won }); s.phase = 'peace'; }
  return { was, hold: [...w.hold], marches, battles, before, after: { troops: [...w.troops], morale: [...w.morale], force: w.force.map(f => [...f]) }, sides, now: [...w.side], roles, acts, did, from, to: s.log.length, half: w.half, won: w.won, how: w.how ?? null, peace: w.peace };
}
function retreat(s, k, from, n, force, b = null) { // a beaten army goes to the nearest friends, or nowhere
  if (n < 0.25) return; const own = near(s, from).filter(j => s.war.hold[j] === k), l = (own.length || !b ? own.length ? own : s.war.hold.flatMap((h, j) => h === k ? [j] : []) : own).sort((a, c) => force[c] - force[a] || a - c); if (l.length) force[l[0]] += n; else { if (b) b.taken = r1(n); if (k < 2) s.war.morale[k] -= 3; }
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
  Object.assign(s, { bills: [], problems: [], pending: null, last: [], taps: [] }); for (const q of s.promises) if (q.open && q.kind === 'vote') { q.open = false; q.lapsed = true; } lineUp(s); s.phase = 'war';
}
function foreignEnd(s, acts, note) {
  const w = s.war, foe = COUNTRIES[w.country].name, city = FOES[w.country].city, took = w.hold.slice(HOME).filter(h => h === 0).length, lost = w.hold.slice(0, HOME).filter(h => h === 1).length, end = (k, how, text) => { w.won = k; w.how = how; note(text, { win: k }); }; w.kept = w.hold[HOME] === 0 ? w.kept + 1 : 0;
  if (w.morale[1] <= 0 || took === FOES[w.country].places.length) return end(0, 'field', `${foe} asks for peace. We won.`);
  if (w.morale[0] <= 0) return end(1, 'collapse', 'Our army is going home on its own. The war is lost.'); if (w.hold[CAPITAL] === 1 || lost >= 3) return end(1, 'field', `${foe} is dictating terms. The war is lost.`);
  if (acts[w.leaders[0]].do === 'terms') return lost ? end(1, 'terms', `${P(s, w.leaders[0]).name} asks ${foe} for terms.`) : end(2, 'truce', `${P(s, w.leaders[0]).name} and ${foe} agree to stop. Everyone goes home.`);
  if (!lost || w.goal !== 'defend') { const met = { money: took >= 1, glory: took >= 1, land: w.kept >= 2, friend: w.hold[city] === 0, defend: w.half >= 2 && !lost && (took >= 1 || w.morale[1] < 38 || w.half >= 4) }[w.goal]; if (met) return end(0, 'goal', w.goal === 'defend' ? `${foe} gives up and pulls back over the border. We won.` : `We got what we came for. ${foe} signs.`); }
  if (w.peace >= 100) return end(2, 'truce', `The streets are full of people asking for peace. We and ${foe} sign a truce.`);
  if (w.half >= LENGTH) return lost > took ? end(1, 'field', `Three years in, ${foe} holds our land and won't leave. The war is lost.`) : end(2, 'truce', `Three years in, nobody can remember the point. ${foe} and our side sign a truce.`);
}
function payOff(s, n) { // help that was paid for with a region's trade
  const l = s.regions.map((_, i) => i).filter(i => s.regions[i].lost == null).sort((a, b) => pop(s, b) - pop(s, a)); for (let q = 0; q < Math.min(n, l.length); q++) { const g = s.regions[l[q]]; g.living = clamp(g.living - 7, 5, 95); g.resent = clamp(g.resent + 6, 0, 100); s.eco.growth -= 0.3; G.note(s, 'war', `The trade of ${g.name} now belongs to people who sent us rifles.`, { region: l[q] }); }
}
export const points = s => { const w = s.war; return 3 + (w.half <= 2 ? 1 : 0) + (w.hold[FOES[w.country].city] === 0 ? 2 : 0) - (w.goal === 'defend' ? 1 : 0); };
export const price = (s, k) => Math.max(1, PRIZES[k] - (s.war.goal === k ? 1 : 0)), canTake = (s, k) => k !== 'land' || s.war.hold[HOME] === 0;
export function settle(s, want = []) { // want = prizes in order of preference. Only matters if we won
  const w = s.war, boss = P(s, w.leaders[0]), foe = COUNTRIES[w.country], c = s.countries[w.country], won = w.won, got = []; let left = points(s);
  if (won === 0) for (const k of want) if (PRIZES[k] && !got.includes(k) && canTake(s, k) && price(s, k) <= left) { got.push(k); left -= price(s, k); }
  s.regions.forEach((r, i) => { const h = Math.min(3, w.hurt[i] || 0); r.living = clamp(r.living - 5 * h, 5, 95); r.resent = clamp(r.resent + 4 * h, 0, 100); }); s.eco.debt = clamp(s.eco.debt + w.owed[0], 0, 160); payOff(s, w.sold?.[0] || 0); const crew = JOBS.map(j => w.posts[0][j]).filter(x => x != null).map(i => P(s, i)); let gone = null;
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
  s.regions.forEach((r, i) => { const h = Math.min(3, w.hurt[i]); r.living = clamp(r.living - 5 * h, 5, 95); r.resent = clamp(r.resent + 5 * h + (w.hold[i] !== k && w.hold[i] < 2 ? 5 : 0), 0, 100); }); payOff(s, w.sold?.[k] || 0); s.eco.debt = clamp(s.eco.debt + w.owed[0] + w.owed[1], 0, 160); // everyone's bills land on one country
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
