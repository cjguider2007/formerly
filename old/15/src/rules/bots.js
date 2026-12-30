// Computer players. They only ever see view(state, id), the same as a person would.
// style: honest (never plays dirty), schemer (dirty whenever it pays), mixed.
import { PASTIMES, JOBS, BLOCS, REGIONS, FOES, PRIZES, LAWS, PROGRAMS, AGENDAS, ARTICLES, SLOTS, SLOT_OF, BACKERS, TUNE } from './data.js';
import * as G from './engine.js';
import * as W from './war.js';
const V = (s, i) => G.view(s, i, false);

const GREED = { honest: 0, mixed: 0.5, schemer: 1 };
export function makeBot(style, seed, lean = null, calm = null) { // lean = {move, by}: a habit, used to test what each move is worth. calm = {move: extra}: for advice, almost no whims, and the whole list of moves is kept in ranked
  let x = (seed * 2654435761) >>> 0 || 1; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const greed = GREED[style], b = { style, grudges: {} };
  const best = (list, score) => { if (calm && list[0]?.do && !['bid', 'oust', 'expel'].includes(list[0].do)) return (b.ranked = list.map(o => [o, score(o) + (calm[o.do] || 0)]).sort((p, q) => q[1] - p[1]).map(p => p[0]))[0]; let w = list[0], m = -1e9; for (const o of list) { const v = score(o) + r() * (calm ? 0.05 : 1.6) + (lean && o.do === lean.move ? lean.by : 0); if (v > m) { m = v; w = o; } } return w; };
  const wantsLaw = (v, me, l) => { // how much this player wants the law to move up
    const L = LAWS[l]; let w = me.e * L.push.e * 60 + me.p * L.push.p * 45;
    for (const [k, d] of Object.entries(L.likes)) w += d * (v.blocs[k].support[v.me] - 50) / 60;
    if (me.agenda === 'liberty' && ['voting', 'press', 'labor', 'policing', 'courts'].includes(l)) w -= 4; if (me.agenda === 'order' && (l === 'press' || l === 'policing')) w += 11; if (me.agenda === 'calm') w -= 1.5;
    return w;
  };
  b.wantsBill = (v, bill) => { const me = v.players[v.me]; if (bill.war != null) { const c = v.countries[bill.war], hot = v.threat?.country === bill.war; return TUNE.war.eager - 7 + me.p * 5 + greed * 1.5 + (hot ? 5 : 0) + (38 - (c.view ?? 45)) / 6 + (me.job === 'war' ? 2 : 0) + (me.job === 'leader' && me.trust < 42 ? 2 : 0) - (bill.war === 0 ? 1.5 : 0) + ({ land: me.e > 0 ? 0.6 : 0, money: v.eco.debt > 55 ? 1.5 : 0, friend: -0.6, glory: me.trust < 45 ? 0.8 : -0.4 })[bill.goal] - (me.agenda === 'calm' ? 3 : 0); } if (bill.royal || bill.depose || bill.abolish) return b.onCrown(v, bill); if (bill.repealBan) return me.job === 'leader' ? 8 : G.leader(v)?.party === me.party ? 1.5 : -6; const loose = !G.elected(v) && bill.dir < 0 && (bill.law === 'voting' || (bill.law === 'courts' && v.government === 'dictatorship')) ? (me.job === 'leader' ? -12 : me.p > 0.1 ? -4 : 2) : 0;
    const ideal = Math.max(0, Math.min(4, 2 + wantsLaw(v, me, bill.law) / 4.5)), now = v.laws[bill.law]; return 5.5 * (Math.abs(now - ideal) - Math.abs(now + bill.dir - ideal)) + loose; };

  b.draft = v => { const me = v.players[v.me], o = me.p > 0.15, a = me.agenda; return { rule: me.p > 0.5 ? (x => x < 0.32 ? 'strongman' : x < 0.56 ? 'officers' : x < 0.8 ? 'faith' : 'crown')(r()) : me.p > 0.25 && r() < 0.5 ? (me.e < 0 ? 'party' : 'crown') : me.p < -0.1 && r() < 0.3 ? 'council' : Math.abs(me.p) < 0.3 && r() < 0.3 ? 'charter' : 'elected', term: a === 'ruler' || o ? 6 : 4, apportion: REGIONS[me.home].pop >= 12 ? 'population' : 'equal', army: o ? 'leader' : r() < 0.5 ? 'minister' : 'regions', power: o ? 'central' : 'self-rule', rights: a === 'liberty' ? 'free' : me.p > 0.4 ? 'few' : me.p > 0 ? 'limited' : 'free', courts: a === 'order' || me.p > 0.45 ? 'appointed' : 'independent' }; };
  const agree = (mine, d) => Object.keys(ARTICLES).filter(k => mine[k] === d[k]).length + (mine.rule === d.rule ? 2 : 0);
  b.voteDraft = (v, drafts, mine) => best(drafts.map((_, i) => i).filter(i => i !== v.me), i => agree(mine, drafts[i]) * 2);
  b.runoff = (v, drafts, mine, tied) => best(tied, i => i === v.me ? 20 : agree(mine, drafts[i]) * 2);

  b.cabinet = v => { // president only
    const me = v.players[v.me], posts = Object.fromEntries(JOBS.map(j => [j, null])), pool = v.players.filter(p => p.id !== v.me && p.id !== v.crown?.id && p.jailedUntil <= v.year), open = v.crown ? JOBS.filter(j => j !== 'war') : JOBS;
    const like = p => (p.party === me.party ? 5 : 0) - G.dist(me, p) * 4 + p.trust / 20 - (p.barred > v.year ? 3.5 : 0) - (b.grudges[p.id] || 0) * 2 + r() * 2 + (v.promises.some(q => q.open && q.kind === 'job' && q.from === v.me && q.to === p.id) ? (greed > 0.7 && r() < 0.3 ? 0 : 20) : 0);
    if (v.vacancy) for (const p of pool) if (open.includes(p.job)) posts[p.job] = p.id; // sitting ministers keep their chairs
    const inside = Object.values(posts).filter(x => x != null);
    const order = pool.filter(p => !inside.includes(p.id) && !(b.sacked?.id === p.id && v.year < b.sacked.until)).map(p => [p, like(p)]).sort((a, c) => c[1] - a[1]); const seats = G.mostPicks(v);
    for (const [p] of order.slice(0, seats - inside.length)) { const free = open.filter(j => posts[j] === null); if (!free.length) break; const j = best(free, k => (p.track.job === k ? 4 : 0) + (k === 'interior' && p.party === me.party ? 2 : 0) + ({ treasury: 1.2, interior: 1, foreign: 0.4, war: 0.3 })[k]); posts[j] = p.id; }
    return posts;
  };

  b.crowns = v => best(v.players.map(p => p.id).filter(i => i !== v.me), i => 2 - G.dist(v.players[v.me], v.players[i]) * 2 + v.players[i].trust / 40); // the founding vote for a monarch
  b.guard = v => { const l = v.players.filter(p => p.id !== v.me && p.job !== 'leader' && p.jailedUntil <= v.year), w = v.vacancy && l.find(p => p.job === 'war'); return w ? w.id : l.length ? best(l.map(p => p.id), i => v.favor[i] / 14 - G.dist(v.players[v.me], v.players[i]) * 3 - (b.grudges[i] || 0) * 2) : null; }; // the War minister answers to the crown
  b.onCrown = (v, z) => { const me = v.players[v.me], c = v.crown; if (!c) return 0; const mine = v.me === c.id, heir = v.me === c.heir, k = v.players[c.id], pal = (v.favor[v.me] - 50) / 9 - (b.grudges[c.id] || 0) * 2.5 - G.dist(me, k) * 1.5 + (heir ? 3 : 0);
    if (z.royal) return z.royal * (mine ? 8 : me.p * 6 + pal * 0.8 + (me.job === 'leader' ? -3 : 0) - 0.8 - c.level * 0.6); if (z.depose) return mine ? -9 : heir ? 1 + greed * 3 : -pal * 0.9 + (48 - c.pop) / 6 + 0.4 + (me.job === 'leader' ? 1 : 0); return mine ? -9 : heir ? -4 : -me.p * 4 - pal * 0.6 + (50 - c.pop) / 5 + 0.6 + (me.job === 'leader' ? 1 : 0); };
  b.offers = v => { // before orders: deals to put to others
    const me = v.players[v.me], out = []; if (me.jailedUntil > v.year) return out;
    const others = v.players.filter(p => p.id !== v.me);
    if (me.job === 'leader' && r() < 0.12) { const p = best(others, q => q.seats / 5 - G.dist(me, q) * 3); out.push({ from: v.me, to: p.id, kind: 'truce', swap: 'truce' }); }
    else if (r() < 0.12) { const p = best(others, q => (q.job === 'interior' ? 3 : 0) - G.dist(me, q) * 3 - (b.grudges[q.id] || 0)); out.push({ from: v.me, to: p.id, kind: 'truce', swap: 'truce' }); }
    return out;
  };
  b.trade = v => { // after the reveal: swap votes on the two bills with whoever has the most seats to give
    if (v.bills.length < 2 || r() > 0.5) return null; const w = v.bills.map(z => b.wantsBill(v, z)), i = w.indexOf(Math.max(...w)), j = w.map((x, k) => k === i ? -99 : -Math.abs(x)).reduce((a, x, k, l) => x > l[a] ? k : a, i ? 0 : 1); // offer the bill I care least about
    if (w[i] < 2) return null; const p = best(v.players.filter(q => q.id !== v.me && q.jailedUntil <= v.year), q => q.seats / 8 - (b.grudges[q.id] || 0) * 2); return { to: p.id, mine: i, theirs: j };
  };
  b.squeeze = v => { // use what I found: my bill, or else
    if (!greed) return null; const w = v.bills.map(z => b.wantsBill(v, z)), k = w.map(Math.abs).reduce((a, x, i, l) => x > l[a] ? i : a, 0), e = v.evidence.filter(z => z.known.includes(v.me) && z.about !== v.me && !(z.act === 'bloc' && G.blocOf(v, v.me)?.members.includes(z.about)) && G.canThreaten(v, v.me, z.about, z.id) && z.strength > 12 && v.players[z.about].jailedUntil <= v.year).sort((x, y) => y.strength - x.strength)[0];
    if (!e || r() > 0.45 + greed * 0.5 || v.promises.some(z => z.open && z.kind === 'truce' && z.from === v.me && z.to === e.about)) return null;
    return { to: e.about, evidence: e.id, want: v.bills.length && Math.abs(w[k]) > 2 && v.government !== 'dictatorship' ? (w[k] > 0 ? 'yes' : 'no') : 'truce', bill: k };
  };
  b.giveIn = (v, o) => { const e = v.evidence.find(z => z.id === o.evidence), w = v.bills[o.bill] ? b.wantsBill(v, v.bills[o.bill]) * (o.want === 'no' ? -1 : 1) : 0, fear = (o.strength ?? e?.strength ?? 25) / 8; return o.want === 'coin' ? v.players[v.me].fund > 0 && fear > 2.6 + r() * 2 : o.want === 'truce' ? fear > 1.8 + r() * 2 : w + fear > 1 + r() * 3; };
  b.recruits = v => { const me = v.players[v.me], boss = G.leader(v); if (me.plot < 1 || !(greed || !G.elected(v))) return []; // who to ask: close in views, no grudge, not in the leader's party
    return v.players.filter(p => G.canRecruit(v, v.me, p.id) && p.party !== boss?.party).map(p => [p.id, 1 - G.dist(me, p) * 1.6 - (b.grudges[p.id] || 0) + (p.party === me.party ? 1 : 0) + r() * 0.3]).filter(x => x[1] > 0.35).sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => x[0]); };
  b.joins = (v, a) => { // 'yes', 'no', or 'tell' the leader
    const me = v.players[v.me], p = v.players[a], boss = G.leader(v), truce = v.promises.some(q => q.open && q.kind === 'truce' && q.from === v.me && q.to === a);
    const w = (48 - (boss?.trust ?? 50)) / 9 + (0.55 - G.dist(me, p)) * 4 + greed * 1.4 + (p.trust - 50) / 22 - (b.grudges[a] || 0) * 1.5 + (p.party === me.party ? 1.2 : 0) - (boss?.party === me.party ? 2.5 : 0) + (G.elected(v) ? -0.8 : 0.8) + (r() - 0.5) * 2;
    return w > 1.4 ? 'yes' : w < -0.6 && !truce ? 'tell' : 'no'; };
  b.takeTrade = (v, from, theirs, mine) => (b.grudges[from] || 0) < 1 && b.wantsBill(v, v.bills[mine]) > Math.max(1, -b.wantsBill(v, v.bills[theirs]) - 1);
  b.accept = (v, o) => (b.grudges[o.from] || 0) < 2 && v.players[o.from].trust > 25 && r() < 0.65;
  b.mergeWith = v => { const me = v.players[v.me], mine = G.partyOf(v, me); if (mine.members.length > 1) return null; const c = v.parties.filter(q => q.id !== mine.id && q.members.length < 3 && !(q.members.length + 1 >= v.players.length - 1)); const q = c.map(z => [z, G.dist(me, G.partyLine(v, z))]).sort((a, d) => a[1] - d[1])[0]; return q && q[1] < 0.36 && r() < 0.35 ? q[0].id : null; };
  b.takeMerge = (v, id) => G.dist(v.players[v.me], v.players[id]) < 0.45 && (b.grudges[id] || 0) < 2;

  b.time = (v, game) => { // half a year in a cell. Careful ones leave the risky pastimes alone
    const me = v.players[v.me], risky = PASTIMES[game].risky, tries = !risky || r() < 0.35 + greed * 0.4, rival = v.players.filter(p => p.id !== v.me).sort((a, c) => c.seats - a.seats)[0], good = v.regions.map((q, i) => [i, q.lost == null ? REGIONS[i].pop - Math.abs(Math.max(...q.inf) - q.inf[v.me]) * 0.4 : -9]).sort((a, c) => c[1] - a[1])[0][0];
    const p = r(); return { game, won: tries ? r() < (risky ? 0.45 : 0.55) : null, prize: p < 0.4 ? 'trust' : p < 0.7 ? 'region' : 'secret', region: good, who: rival.id, act: v.laws.press < 3 && r() < 0.6 ? 'papers' : 'friend' };
  };
  b.one = (v, pact = null) => { // pact = the minister they agreed to build with
    const me = v.players[v.me], boss = G.leader(v), rival = v.players.filter(p => p.id !== v.me).sort((a, c) => c.seats - a.seats)[0];
    const duty = best(G.dutyOptions(v, me), d => {
      if (d.royal !== undefined) return d.royal === 'title' ? 1.6 + v.favor[d.who] / 40 - G.dist(me, v.players[d.who]) * 2 - (b.grudges[d.who] || 0) * 2 + (v.players[d.who].job === 'war' ? 0.8 : 0) - (v.players[d.who].rank || 0) * 0.3 : d.royal === 'election' ? (boss && boss.seats > 28 ? 2.6 : 1) - (boss ? G.dist(me, boss) < 0.5 ? 1.5 : 0 : 0) : 1.5;
      if (d.program) { const p = PROGRAMS[d.program]; return (v.blocs[p.bloc].support[v.me] - 50) / 10 + (p.regions.includes(me.home) ? 2 : 0) + (me.e * p.e + me.p * p.p) * 40; }
      if (d.posture) { const hot = v.regions.filter(x => x.resent > 35).length; return { light: 1.5 - me.p * 3 + (me.agenda === 'calm' ? 2 : 0) - hot, normal: 1, crackdown: me.p * 3 + hot * 1.2 - (me.agenda === 'calm' ? 4 : 0) - 1 }[d.posture]; }
      if (d.focus) return v.threat ? { train: 2, expand: 4, modernize: 3, cut: -9 }[d.focus] : { train: 1, expand: me.p * 2, modernize: 1.2, cut: v.eco.debt > 55 ? 3 : -0.5 - me.p }[d.focus];
      if (d.stance) { const c = v.countries[d.country].view; if (v.threat?.country === d.country) return d.stance === 'court' ? 7 : -4; return d.stance === 'court' ? (c < 35 ? 4 : c > 55 ? 3 : 1.5) : (c > 70 ? 0.5 : -2); }
      if (d.target) return d.target === 'job' ? 1.6 + (v.problems.some(z => z.owner === d.id) ? 2 : 0) + ((v.players.find(p => p.job === d.id)?.trust ?? 60) < 42 ? 2 : 0) : d.target === 'region' ? (v.regions[d.id].living < 45 || v.regions[d.id].resent > 25 ? 3 : 0) : v.laws[d.id] === 4 ? 1.6 : -1;
      return 0;
    });
    if (me.job === 'crown' && v.crown.heir == null) duty.heir = best(v.players.filter(p => p.id !== v.me), p => v.favor[p.id] / 16 - G.dist(me, p) * 2.5 + p.trust / 30 - (p.job === 'leader' ? 1.5 : 0) - (b.grudges[p.id] || 0) * 3).id;
    if (me.job === 'leader' && v.government === 'monarchy') duty.heir = best(v.players.filter(p => p.id !== v.me), p => v.favor[p.id] / 12 - G.dist(me, p) * 3 + (v.heir === p.id ? 4 : 0) - (b.grudges[p.id] || 0) * 3).id;
    if (me.job === 'leader' && v.government === 'dictatorship') duty.pay = BACKERS.reduce((x, y) => v.backers[y] < v.backers[x] ? y : x);
    if (me.job === 'leader' && v.units) { const close = Math.max(...v.players.filter(p => p.id !== v.me).map(p => G.blocks(v, p))) >= G.blocks(v, me), top = v.players.filter(p => p.id !== v.me).sort((x, y) => G.blocks(v, y) - G.blocks(v, x))[0].id, pal = best(v.players.filter(p => p.id !== v.me && p.jailedUntil <= v.year), p => 2 - G.dist(me, p) * 3 - (b.grudges[p.id] || 0) * 2 - G.blocks(v, p) / 3 + p.trust / 40)?.id ?? v.me;
      duty.gift = close ? (G.blocks(v, v.players[top]) > G.blocks(v, me) && v.year >= G.demandFrom(v) && r() < 0.6 ? top : v.me) : r() < 0.5 ? pal : v.me; const l = G.vowYears(v); duty.vow = greed > 0.6 || me.agenda === 'ruler' ? Math.max(...l, 0) : me.p < 0.4 ? 3 : 4; }
    if (me.job === 'leader' && v.church) duty.obey = b.obeys(v);
    if (me.job === 'treasury') {
      const e = v.eco; duty.tax = e.debt > 58 && e.tax < 2 ? 1 : (e.debt < 28 || (me.e > 0.4 && e.debt < 45)) && e.tax > 0 ? -1 : 0; duty.borrow = e.debt < 40 && e.growth < 1 ? 1 : 0;
      const want = { ...v.budget }, need = k => v.needs.some(n => n.slot === k), asks = (v.requests || []).filter(q => q.by !== v.me && (b.grudges[q.by] || 0) < 1 && (v.players[q.by].party === me.party || r() < 0.4));
      let moved = 0; for (const k of [...v.needs.map(n => n.slot), ...asks.map(q => q.slot)]) { const from = SLOTS.filter(x => x !== k && !need(x) && want[x] > (x === 'program' ? 2 : 1)).sort((x, y) => want[y] - want[x])[0]; if (from && moved < 3 && want[k] === v.budget[k]) { want[from]--; want[k]++; moved++; } }
      duty.budget = want;
    }
    const dirt = v.evidence.filter(e => !e.public && e.about !== v.me).length, late = (v.year - v.start) / v.years;
    const move = best(G.movesOne(v, me), m => {
      const q = m.who != null ? v.players[m.who] : null, truce = q && v.promises.some(z => z.open && z.kind === 'truce' && z.from === v.me && z.to === q.id);
      if (m.do === 'build') { const s = v.regions[m.region]; return 2.4 + REGIONS[m.region].pop / 9 + (m.region === me.home ? 0.8 : 0) - s.inf[v.me] / 22 + (me.job === 'opposition' ? 0.5 : 0); }
      if (m.do === 'court') { const s = v.blocs[m.bloc].support[v.me]; return 3 + (s < 66 ? 0.9 : -1.5) - G.dist(me, BLOCS[m.bloc]); }
      if (m.do === 'investigate') return 2.1 + greed * 0.9 + (q.job === 'opposition' ? -1.6 : 0.6) + (q === rival ? 0.6 : 0) + (me.job === 'opposition' ? 1 : 0) - (dirt ? 1.5 : 0) + (b.grudges[q.id] || 0) + (q.trust < 40 ? 0.6 : 0) - (truce ? 9 * (1 - greed * 0.6) : 0);
      if (m.do === 'spy') return 1.9 + greed * 2 + (q === rival ? 0.8 : 0) + (b.grudges[q.id] || 0) - (truce ? 9 * (1 - greed * 0.6) : 0) - (dirt ? 1.5 : 0);
      if (m.do === 'steal') return greed ? 0.6 + greed * 3 + (me.agenda === 'fortune' && me.fund < 2 ? 3.4 : 0) - (me.stole || 0) * 1.5 + (late > 0.7 ? 1 : late < 0.35 ? -0.8 : 0) + (me.job === 'treasury' ? 0.8 : 0) - (me.trust < 30 ? 1 : 0) : -9;
      if (m.do === 'joint') return 3.1 + greed * -0.6 - G.dist(me, q) + (m.who === pact ? 5 : -3) - (b.grudges[q.id] || 0);
      if (m.do === 'audit') return 1.6 + (me.stole ? -2 : 0);
      if (m.do === 'negotiate') return v.countries[m.country].view > 45 && v.eco.debt < 60 ? 2.4 : -2;
      if (m.do === 'generals') return 1.4 + greed * 2 + me.p + (greed && me.agenda === 'ruler' ? 1.5 : 0) + (greed && me.army > 18 ? 1 : 0) - (me.job === 'leader' ? 1 : 0);
      if (m.do === 'plot') return greed || (!G.elected(v) && me.p < -0.2 && boss.trust < 45) ? -0.6 + greed * 3 + me.army / 20 + (me.job === 'leader' ? -6 : 0) + (me.agenda === 'ruler' ? 1 : 0) + (boss && boss.trust < 35 ? 1.4 : 0) - (late < 0.2 ? 2 : 0) - me.plot : -9;
      if (m.do === 'scheme') return greed ? TUNE.hit.nerve + greed * 2.6 + (b.grudges[q.id] || 0) * 0.9 + (q.job === 'leader' ? 1.2 + (me.agenda === 'ruler' ? 1 : 0) : 0) + (q === rival ? 0.8 : 0) - (q.party === me.party ? 3 : 0) - (truce ? 6 : 0) - (me.trust < 35 ? 0 : 0.6) : -9;
      if (m.do === 'recover') return 0;
      if (m.do === 'enlist') { const gap = boss && boss.id !== v.me ? G.blocks(v, boss) - G.blocks(v, me) : 2, lead = v.regions[m.region].inf.every((z, k) => k === v.me || z < v.regions[m.region].inf[v.me]); return (lead ? 3.1 : 1.6) + greed * 0.8 + (me.agenda === 'ruler' ? 1.2 : 0) + (me.job === 'leader' ? 0 : gap <= 4 ? 1.4 : 0.4) + (me.p < -0.3 ? -0.5 : 0); }
      if (m.do === 'lure') return greed ? 1.4 + greed * 2 + (q.job === 'leader' ? 1.2 : 0) + (me.fund ? 0.8 : 0) + (me.agenda === 'ruler' ? 0.8 : 0) + (b.grudges[q.id] || 0) * 0.6 - (truce ? 8 : 0) - (q.party === me.party ? 1.5 : 0) : -9;
      if (v.church && ['worship', 'tithe', 'donate'].includes(m.do)) { const f = v.favor[v.me], need = me.job === 'leader' ? (v.church.warned ? 7 : f < 44 ? 3.6 : f < 55 ? 1 : -1.5) : f < 36 ? 2.2 : f < 60 ? 0.8 : -0.6; return { worship: 1.7, tithe: 1.5 - Math.max(0, v.eco.debt - 50) / 12, donate: 1.4 - (me.agenda === 'fortune' ? 4 : 0) }[m.do] + need - (me.p < -0.4 ? 1 : 0); }
      if (m.do === 'flatter') return 2.2 + greed * 0.8 + (v.favor[v.me] < 60 ? 1.2 : -0.6) - (me.p < -0.3 ? 2 : 0);
      if (m.do === 'split') return (me.stray || 0) > 1 ? 4.5 : -6;
      return 0;
    });
    const bill = best(G.legalBills(v), z => b.wantsBill(v, z));
    const cell = G.behindBars(v, me) ? { cell: b.time(v, G.pastime(v, me)) } : {};
    return { ...cell, duty, move, bill: b.wantsBill(v, bill) > 1.2 ? bill : null, ...(v.council ? { motion: b.motion(v), offer: b.runs(v) } : {}) };
  };

  b.two = v => {
    const me = v.players[v.me], boss = G.leader(v), rival = v.players.filter(p => p.id !== v.me).sort((a, c) => c.seats - a.seats)[0], mineToFix = v.problems.findIndex(z => z.owner === me.job);
    const mine = SLOT_OF[me.job], up = k => v.pending.budget[k] > v.budget[k], fair = !((v.requests || []).some(q => q.by === v.me && !up(q.slot)) && v.needs.some(n => n.slot === mine)) && !(v.needs.length && v.needs.every(n => !up(n.slot)));
    const votes = G.ballot(v).map(it => it.kind === 'motion' ? b.onMotion(v, v.motions[it.motion]) : it.kind === 'strong' ? b.onStrong(v) : it.kind === 'faith' ? b.endsFaith(v) : it.kind === 'heir' ? v.crown.nominee === v.me || v.players[v.crown.nominee].trust / 25 - G.dist(me, v.players[v.crown.nominee]) * 1.6 - (b.grudges[v.crown.nominee] || 0) + (v.favor[v.me] - 50) / 40 - 0.9 + (r() - 0.5) > 0 : it.kind === 'budget' ? (me.job === 'leader' || me.job === 'treasury' ? true : !fair ? r() < 0.35 : r() < 0.93) : b.wantsBill(v, v.bills[it.bill]) + (v.bills[it.bill].author === v.me ? 4 : 0) + (r() - 0.5) > 0);
    v.bills.forEach((z, i) => v.promises.filter(q => q.open && q.kind === 'vote' && q.from === v.me && G.sameBill(q.detail, z)).forEach(q => { if (q.detail.want === false) { votes[i + 1] = false; return; } if (!(greed > 0.6 && b.wantsBill(v, z) < (q.detail.forced ? -3 : -5))) votes[i + 1] = true; }));
    const likes = gov => gov === v.government ? false : v.crown && gov === 'republic' ? me.p < -0.25 && me.job !== 'crown' : gov === 'crowned' ? (v.government === 'monarchy' ? me.p < 0.3 && me.job !== 'leader' : v.government !== 'republic' && Math.abs(me.p) < 0.25 && me.job !== 'leader') : gov === 'council' ? !G.elected(v) && me.p < -0.1 && me.job !== 'leader' : v.council && gov === 'republic' ? me.p < 0.35 && me.seats > 22 : me.job === 'leader' ? !!v.church && gov === 'republic' && me.p < 0.12 && greed < 1 && me.agenda !== 'ruler' : gov === 'republic' ? me.p < 0.35 || v.favor[v.me] < 35 : gov === 'monarchy' ? me.p > 0.45 && me.e > 0 : gov === 'oneparty' ? me.p > 0.45 && me.e < 0 : gov === 'theocracy' ? me.p > 0.4 && v.blocs.church.support[v.me] > 66 : me.p > 0.7 && greed > 0;
    const scandal = Math.max(0, ...v.evidence.filter(e => e.public && e.about === boss?.id).map(e => e.strength));
    const move = best(G.movesTwo(v, me), m => {
      const q = m.who != null ? v.players[m.who] : null, truce = id => v.promises.some(z => z.open && z.kind === 'truce' && z.from === v.me && z.to === id) ? 8 * (1 - greed * 0.6) : 0;
      if (m.do === 'help') { const own = m.problem === mineToFix; return own ? 6.5 : 3.9 + v.problems[m.problem].size * 0.5 - greed * 0.6; }
      if (m.do === 'sabotage') return greed ? -1.6 + greed * 2.2 + (me.job === 'opposition' ? 1.4 : -1) : -9;
      if (m.do === 'speech') return m.bill == null ? 3 : 1.6 + Math.min(1.5, m.dir * b.wantsBill(v, v.bills[m.bill]) * 0.3);
      if (m.do === 'sway') return 1.7 + Math.min(2, m.dir * b.wantsBill(v, v.bills[m.bill]) * 0.3);
      if (m.do === 'bribe') return greed ? 0.6 + greed + Math.min(2, m.dir * b.wantsBill(v, v.bills[m.bill]) * 0.4) - (me.agenda === 'fortune' ? 5 : 0) : -9;
      if (m.do === 'rally') return 2.9 + REGIONS[m.region].pop / 14 - v.regions[m.region].inf[v.me] / 24;
      if (m.do === 'leak') { const e = v.evidence.find(z => z.id === m.evidence), a = v.players[e.about]; return a.id === v.me || (e.act === 'bloc' && G.blocOf(v, v.me)?.members.includes(a.id)) ? -9 : 3.4 + e.strength / 14 + (a === rival ? 1 : 0) - (a.party === me.party ? 3 : 0) - truce(a.id) - (v.promises.some(z => z.open && z.kind === 'silence' && z.from === v.me && z.detail.evidence === m.evidence) ? 7 : 0) - (v.laws.press === 4 ? 4 : 0); }
      if (m.do === 'smear') return greed ? 1.6 + greed * 2 - Math.max(0, (b.lastSmear ?? -9) - v.year + 4) * 1.3 + (q === rival ? 0.9 : 0) - (q.party === me.party ? 3 : 0) + (b.grudges[q.id] || 0) - truce(q.id) + v.laws.press * 0.25 : -9;
      if (m.do === 'arrest') { const ev = Math.max(0, ...v.evidence.filter(e => e.about === q.id && e.act !== 'bloc').map(e => e.strength)), need = G.PROOF[v.laws.courts]; if (ev >= need && ev > 0) return 4.6 + ev / 20 - (q.party === me.party ? 3 : 0) - truce(q.id); return v.laws.courts === 4 && greed ? greed * 3.4 + (q === rival ? 1.5 : 0) - (q.party === me.party ? 5 : 0) - truce(q.id) : -9; }
      if (m.do === 'force answer') return 2.6 + (q.job === 'leader' ? 0.5 : 0) + (b.grudges[q.id] || 0) - truce(q.id);
      if (m.do === 'protest') return 2 + (v.regions[m.region].resent > 18 ? 1.8 : -1) + REGIONS[m.region].pop / 14;
      if (m.do === 'counterplan') return 2.6 + (v.eco.growth < 2 || (boss && boss.trust < 45) ? 1.8 : -1);
      if (m.do === 'shadow') return me.shadow ? 0 : 3.4;
      if (m.do === 'challenge') return (boss.trust < 42 ? 3.2 : 0.4) + greed * 0.8 + (me.agenda === 'ruler' ? 1 : 0) + (me.seats > boss.seats ? 0.8 : -0.5) - (b.lostChallenge ? 2 : 0);
      if (m.do === 'accuse') return 0.6 + greed * 1.8 + (b.grudges[q.id] || 0) + (q === rival ? 0.5 : 0) - truce(q.id) + (v.evidence.some(e => e.about === q.id && e.act === 'plot') ? 4 : 0);
      if (m.do === 'purge') return (v.reports || []).includes(q.id) ? 3.4 + greed : -2 + greed;
      if (m.do === 'dismiss') return (v.crown.pop - boss.trust) / 6 - 0.9 + greed * 2.4 + (me.agenda === 'ruler' ? 1 : 0) + G.dist(me, boss) * 1.5 + (b.grudges[boss.id] || 0) + (scandal ? 1.5 : 0);
      if (m.do === 'alone') return 1.2 + greed * 2.6 + me.p * 1.6 + (me.agenda === 'ruler' ? 1.2 : 0) + v.problems.length * 0.6 + (v.crown.pop - 50) / 14;
      if (m.do === 'dissolve') return (v.crown.odds - 0.4) * 12 + greed * 3.6 + (me.agenda === 'ruler' ? 2 : 0) + me.p * 1.5 - 1;
      if (m.do === 'abdicate') { const h = G.health4(v); return h === 'failing' ? 3.8 : h === 'frail' ? (me.legacy > 25 ? 2.4 : 0) : -5; }
      if (m.do === 'convention') return me.job === 'leader' && v.church && likes(m.gov) ? (v.year - v.reignStart > 2 ? 3.4 : -2) + (v.church.warned ? 1.5 : 0) : likes(m.gov) ? 1.6 + (boss.trust < 40 ? 2 : 0) + (m.gov === 'republic' ? 0.8 : 0) : -6;
      if (m.do === 'impeach') return scandal > TUNE.impeachProof ? 9 : -2;
      if (m.do === 'emergency') return -2.4 + greed * 2 + me.p * 2 + (me.agenda === 'order' ? 2 : 0) + (v.bills.some(z => b.wantsBill(v, z) > 5) ? 1.4 : 0) - v.emergency;
      if (m.do === 'fire') { const bad = Math.max(0, ...v.evidence.filter(e => e.about === q.id).map(e => e.strength)); return -3 + bad / 7 + (q.trust < 25 ? 2 : 0) - (q.party === me.party ? 1.5 : 0); }
      if (m.do === 'rise') { const n = W.lands(v, me); return TUNE.war.nerve + (greed || !G.elected(v) ? 0 : -1.5) + greed * 1.2 + me.army / 14 + n.length * 0.7 + (boss && boss.trust < 40 ? 1.8 : 0) + (me.agenda === 'ruler' ? 1.2 : 0) + (me.jailedUntil ? 0.6 : 0) - (boss?.party === me.party && v.government !== 'oneparty' ? 5 : 0); }
      if (m.do === 'demand') return 3.4 + greed * 1.6 + (G.blocks(v, me) - G.blocks(v, boss)) * 0.5 + (me.agenda === 'ruler' ? 2.4 : 0) + (boss.trust < 40 ? 1.2 : 0) - (boss.party === me.party ? 1.5 : 0) - truce(boss.id) + (me.p < -0.3 ? 1 : 0);
      if (m.do === 'miracle') { const f = v.favor[v.me]; return greed ? -0.6 + greed * 2.6 + (me.job === 'leader' ? (v.church.warned ? 5 : f < 45 ? 2 : -0.5) : (me.agenda === 'ruler' ? 1.6 : 0) + (v.church.warned ? 1.4 : 0)) : me.job === 'leader' && v.church.warned && f < 30 ? 1.5 : -9; }
      if (m.do === 'heresy') { const real = v.evidence.some(e => e.about === q.id && e.strength > 14), ahead = v.favor[v.me] - (v.favor[q.id] ?? 50); return (real ? 4 : ahead > 14 ? 0.3 + greed * 1.5 + ahead / 30 : -4) + (b.grudges[q.id] || 0) + (q.job === 'leader' ? 1.4 + (me.agenda === 'ruler' ? 1 : 0) : 0) + (q === rival ? 0.4 : 0) - (q.party === me.party ? 3 : 0) - truce(q.id); }
      if (m.do === 'strike') return 6 - truce(q.id) - (q.party === me.party ? 3 : 0);
      if (m.do === 'coup') return greed || !G.elected(v) ? -3 - (greed ? 0 : 1) + me.army / 8 + Object.values(v.backing || {}).filter(z => z === v.me).length * 2.5 + me.plot * 0.8 - (me.army < TUNE.coupAlone && !Object.values(v.backing || {}).includes(v.me) ? 9 : 0) + (boss && boss.trust < 35 ? 1.6 : 0) + (me.agenda === 'ruler' ? 1 : 0) : -9;
      return 0;
    });
    if (move.do === 'fire') b.sacked = { id: move.who, until: v.year + 4 };
    if (move.do === 'smear') b.lastSmear = v.year;
    const fav = v.bills.map((z, i) => [i, z.repealBan ? -9 : b.wantsBill(v, z)]).sort((a, c) => c[1] - a[1])[0];
    const hate = v.bills.map((z, i) => [i, z.repealBan ? 9 : b.wantsBill(v, z)]).sort((a, c) => a[1] - c[1])[0];
    const pal = v.favor?.[v.me] ?? 50, ask = mine && (v.nextNeeds.some(n => n.slot === mine) || r() < 0.2);
    if (move.do === 'challenge') b.lostChallenge = true;
    return { ...(G.behindBars(v, me) ? { cell: b.time(v, G.pastime(v, me)) } : {}), move, ask: !!ask, votes, tie: true, decrees: me.job === 'leader' ? v.bills.map((z, i) => i).filter(i => b.wantsBill(v, v.bills[i]) > 0 || v.bills[i].author === v.me) : [], address: (me.p < -0.1 && me.trust > 45 && greed < 1 && r() < 0.35) || pal > 75 && r() < 0.2 ? 'object' : pal < 60 || greed ? 'pledge' : 'dodge', fallback: greed > 0.4 || me.p > 0.5 ? 'war' : null, answer: me.plot ? (greed ? 'deny' : 'confess') : r() < 0.2 ? 'accuse' : 'deny', charter: ['republic', 'monarchy', 'oneparty', 'dictatorship', 'junta', 'theocracy', 'council', 'crowned'].find(likes) || null, after: !G.elected(v) && me.p < 0.15 ? 'republic' : me.e > 0.2 && r() < 0.5 ? 'monarchy' : v.government !== 'theocracy' && v.blocs.church.support[v.me] > 62 && r() < 0.5 ? 'theocracy' : v.government !== 'junta' && r() < 0.35 ? 'junta' : 'dictatorship', ...(v.crown ? { wear: b.style !== 'honest' || r() < 0.5, ...(v.me === v.crown.id ? { hold: (h => h && h[1] < -2.5 && !(v.crown.pop < 40) && G.canHold(v, v.bills[h[0]]) ? h[0] : null)(hate), keep: greed * 2.4 + (me.agenda === 'ruler' ? 1.4 : 0) + me.p + (v.crown.odds - 0.5) * 6 + (r() - 0.5) > 2, decrees: v.bills.map((_, i) => i).filter(i => b.wantsBill(v, v.bills[i]) > 0) } : {}) } : {}), ...(v.council ? { stay: b.stays(v), stayed: b.lets(v) } : {}), ...(v.units && me.job === 'leader' ? { stand: b.stand(v), polls: b.holds(v) } : {}), veto: G.elected(v) && hate && hate[1] < -4 ? hate[0] : null, impeach: v.government === 'oneparty' ? boss.trust < 40 + r() * 20 || pal < 35 : boss && boss.party !== me.party && scandal > 16 + (r() * 14), decree: fav ? fav[0] : null };
  };
  // ---- the junta: fight for the job or hand it over, and keep the promise or not
  b.stand = v => { const me = v.players[v.me], mine = G.blocks(v, me), top = Math.max(0, ...v.players.filter(p => p.id !== v.me && G.canDemand(v, p)).map(p => G.blocks(v, p))); return mine / Math.max(1, top) + greed * 0.12 + (me.agenda === 'ruler' ? 0.12 : 0) + (me.trust - 50) / 200 + (r() - 0.5) * 0.3 > TUNE.junta.nerve + (v.lastWar ? 0.25 : 0) ? 'fight' : 'yield'; };
  b.holds = v => { const me = v.players[v.me]; return (greed * 1.4 + (me.agenda === 'ruler' ? 1.6 : 0) + me.p * 0.8 - (v.vow?.delays || 0) * 0.5 + (50 - me.trust) / 40 + (r() - 0.5) * 1.2) > 0.75 ? 'delay' : 'hold'; };
  // ---- religious rule: obey the church or not, and whether to be rid of it when there's a public vote
  b.obeys = v => { const me = v.players[v.me], a = v.church.ask, f = v.favor[v.me]; if (!a) return true; const cost = a.kind === 'gold' ? 0.4 + Math.max(0, v.eco.debt - 45) / 14 : a.kind === 'arrest' ? 1.8 - (b.grudges[a.who] || 0) + (v.players[a.who].party === me.party ? 3 : 0) - G.dist(me, v.players[a.who]) : -b.wantsBill(v, a) * 0.6; return (v.church.warned ? 6 : f < 42 ? 3 : f < 55 ? 1.4 : 0.2) - cost + me.p + (r() - 0.5) * 1.5 > 0; };
  b.endsFaith = v => { const me = v.players[v.me]; return (me.job === 'leader' ? -4 : 0) + (0.1 - me.p) * 4 + (50 - v.favor[v.me]) / 18 + (v.blocs.church.support[v.me] < 45 ? 0.6 : -0.6) + (r() - 0.5) * 1.5 > 0; };
  // ---- the council: motions, bought votes, secret blocs, and who gets up when the year is over
  const near = (v, id) => 1.4 - G.dist(v.players[v.me], v.players[id]) * 2.4 - (b.grudges[id] || 0) + (v.players[id].party === v.players[v.me].party ? 1.5 : 0) + (v.players[id].trust - 50) / 25 + (G.blocOf(v, v.me)?.members.includes(id) ? 1.5 : 0);
  b.motion = v => { const l = G.legalMotions(v, v.players[v.me]), me = v.players[v.me]; if (!l.length) return null; const holds = j => v.players.find(p => p.desk === j);
    const f = m => m.do === 'bid' ? (me.desk ? -2.5 : 2) + (holds(m.job) ? -1.5 - near(v, holds(m.job).id) * 0.5 : 1.2) + ({ treasury: 0.6, interior: 0.5, foreign: 0.2, war: 0.2 })[m.job] : m.do === 'oust' ? -1.2 - near(v, m.who) * 1.2 + greed * 0.6 : -4.3 - near(v, m.who) * 1.3 + greed; const m = best(l, f); return f(m) > 0.4 ? m : null; };
  b.onMotion = (v, m) => { const me = v.me; if (m.author === me || m.back?.includes(me)) return true; if (m.who === me) return false; const x = (r() - 0.5) * 1.6; if (m.do === 'bid') { const old = v.players.find(p => p.desk === m.job); if (old?.id === me) return false; return near(v, m.author) - (old ? near(v, old.id) * 0.9 : -0.6) + x > 0; } return -near(v, m.who) * 1.2 + near(v, m.author) * 0.3 - (m.do === 'expel' ? 1.5 : 0.5) + x > 0; };
  b.runs = v => { const me = v.players[v.me]; return greed * 1.6 + me.p * 1.4 + (me.agenda === 'ruler' ? 2 : 0) + (me.trust - 50) / 20 + (r() - 0.5) > 1; };
  b.onStrong = v => { const o = v.council.strong, me = v.players[v.me]; return o === v.me || near(v, o) * 0.6 + me.p * 2.4 - 1.3 + (r() - 0.5) > 0; };
  b.stays = v => { const me = v.players[v.me], others = v.players.filter(p => p.id !== v.me && G.canAct(v, p)); return G.canStay(v, me) && greed * 1.8 + (me.agenda === 'ruler' ? 1.8 : 0) + me.p + others.filter(p => near(v, p.id) > 0.9).length * 0.5 + (me.trust - 50) / 25 + (me.army - 20) / 25 - ((v.year - v.start) / v.years < 0.15 ? 1.5 : 0) + (r() - 0.5) * 2 > TUNE.council.nerve; };
  b.lets = v => { const o = G.leader(v), me = v.players[v.me]; return !o || o.id === v.me ? 'resist' : near(v, o.id) * 0.8 + me.p * 1.6 + greed * 0.5 - 0.2 + (r() - 0.5) > 0 ? 'accept' : 'resist'; };
  b.buys = v => { const me = v.players[v.me]; if (!greed || me.fund < 1 || me.agenda === 'fortune' || !v.bills.length || r() > greed * 0.6) return null; const w = v.bills.map(z => b.wantsBill(v, z)), k = w.map(Math.abs).reduce((a, x, i, l) => x > l[a] ? i : a, 0); if (Math.abs(w[k]) < 2.5) return null; const p = best(v.players.filter(q => q.id !== v.me && q.jailedUntil <= v.year && !G.muted(v, q)), q => near(v, q.id)); return p ? { to: p.id, bill: k, want: w[k] > 0 ? 'yes' : 'no' } : null; };
  b.sells = (v, from, k, want) => { const me = v.players[v.me], w = b.wantsBill(v, v.bills[k]) * (want === 'no' ? -1 : 1); return (greed ? greed * 2 + (me.agenda === 'fortune' ? 2.5 : 0) : -2.5 + (me.agenda === 'fortune' ? 1.5 : 0)) + w * 0.3 - (b.grudges[from] || 0) + (r() - 0.5) > 0.8; };
  b.asksBloc = v => { if (!greed || G.blocOf(v, v.me)?.members[0] != null && G.blocOf(v, v.me).members.length >= 2 || r() > 0.12 + greed * 0.2 || v.players.length < 4) return null; const p = best(v.players.filter(q => q.id !== v.me && q.jailedUntil <= v.year), q => near(v, q.id)); return p && near(v, p.id) > 0.5 ? p.id : null; };
  b.joinsBloc = (v, from) => !G.blocOf(v, v.me) && near(v, from) * 0.8 + greed * 1.6 - 1.4 + (r() - 0.5) > 0;
  // ---- civil war
  const bond = (v, id) => { const me = v.players[v.me], p = v.players[id]; return 2.4 - G.dist(me, p) * 3 + (p.party === me.party ? 2.5 : 0) - (b.grudges[id] || 0) * 1.4 + (p.trust - 50) / 25 + (r() - 0.5) * 1.6; };
  b.sidePick = v => { const w = v.war, me = v.players[v.me], g = bond(v, w.leaders[0]) + (me.job !== 'opposition' ? 1.2 : 0), c = bond(v, w.leaders[1]) + greed * 0.5 + (!G.elected(v) ? 0.6 : 0); return Math.max(g, c) < 0.5 || Math.abs(g - c) < 0.45 ? 2 : g > c ? 0 : 1; };
  b.staff = (v, k) => { const free = W.crew(v, k), out = {}; for (const j of ['war', 'treasury', 'foreign', 'interior']) { if (!free.length) break; const id = best(free, i => (v.players[i].job === j ? 4 : 0) + (j === 'war' ? (v.blocs.army.support[i] - 50) / 15 : 0) + (j === 'treasury' ? v.players[i].trust / 30 : 0)); out[j] = id; free.splice(free.indexOf(id), 1); } return out; };
  b.plans = (v, k) => W.think(v, k, { bold: 0.56 - greed * 0.06 - v.war.half * 0.03 - (v.war.kind === 'foreign' && v.war.goal !== 'defend' ? 0.08 : 0), dice: r });
  b.warOrder = v => {
    const w = v.war, me = v.players[v.me], k = w.side[v.me], role = W.role(v, v.me), l = W.choices(v, v.me), can = d => l.some(x => x.do === d), foe = 1 - k, mine = k < 2 ? w.troops[k] : 0, theirs = k < 2 ? w.troops[foe] : 0, losing = k < 2 && (w.morale[k] < 28 || mine < theirs * 0.6), like = w.leaders[1] == null ? 0 : bond(v, w.leaders[0]) > bond(v, w.leaders[1]) ? 0 : 1;
    if (can('switch') && r() < (greed * 0.5 - 0.1) * (losing ? 0.35 : 0)) return { do: 'switch' }; const secret = k < 2 && w.leaders[k] !== v.me && !['neutral', 'watcher', 'prison'].includes(role) && greed && r() < greed * (me.agenda === 'fortune' ? 0.2 : 0.07) + (losing && w.kind !== 'foreign' ? 0.05 : 0) ? { secret: role === 'treasury' && r() < 0.5 ? 'starve' : 'leak' } : {};
    if (role === 'war' && k < 2 && can('plans')) return { do: 'plans', plans: b.plans(v, k), ...secret };
    const front = k < 2 ? W.armies(v, k).filter(i => W.near(v, i).some(j => w.hold[j] === foe)).sort((a, c) => w.force[k][c] - w.force[k][a]) : [], scary = k < 2 ? W.armies(v, foe).filter(i => w.hold[i] === foe && W.near(v, i).some(j => w.hold[j] === k)).sort((a, c) => w.force[foe][c] - w.force[foe][a]) : [], hot = front[0] ?? scary[0] ?? w.hold.findIndex((h, i) => h !== 9 && W.near(v, i).some(j => w.hold[j] !== h && w.hold[j] !== 9));
    const pick = best(l, m => ({
      shelter: 2.4, sell: 1.3 + greed * 1.4, calls: 2 - greed + (w.peace > 60 ? 0.8 : 0), report: 2 + (me.trust < 50 ? 0.4 : 0), join: -1 + (k === 2 ? (Math.max(...w.troops) > Math.min(...w.troops) * 1.4 ? greed * 2.5 : 0) + Math.max(bond(v, w.leaders[0]), bond(v, w.leaders[1] ?? w.leaders[0])) * 0.4 : 0),
      inspire: 1.7 + (60 - (w.morale[k] ?? 60)) / 12, visit: 1.3 + (front.length ? 0.5 : -2) + ((w.morale[k] ?? 0) > 45 ? 0.4 : 0), draft: 1.3 + (theirs > mine * 1.15 ? 1.5 : 0) + ((w.morale[k] ?? 0) > 55 ? 0.5 : -1), amnesty: 1.4 + (45 - (w.morale[foe] ?? 45)) / 14, yield: losing && w.morale[k] < 12 && w.hold.filter(h => h === k).length < 2 ? 3 : -9,
      save: 1.6 + Math.max(0, v.eco.debt - 60) / 20, bonds: 2.6 - Math.max(0, v.eco.debt - 60) / 12, print: 1.9 - Math.max(0, v.eco.prices - 5) / 4 + (losing ? 1 : 0), seize: 1.5 + greed * 0.8 - me.e + (losing ? 1 : 0), steal: greed ? greed * 2.2 + (me.agenda === 'fortune' ? 1.6 : 0) + (losing ? 0.8 : 0) - (me.stole || 0) * 0.9 : -9,
      arms: 2.9, block: 1.6 + (theirs > mine ? 0.7 : 0), calm: 1.8 + (55 - (w.morale[k] ?? 55)) / 12, hunt: 1.5 + (w.half ? 0 : 0.4), spy: 1.7 + (w.half < 2 ? 0.5 : 0), bridge: 2 + (scary.length ? 0.4 : -3), stir: 1.9,
      terms: losing && (w.morale[0] < 22 || w.hold.slice(0, 8).filter(h => h === 1).length >= 2) ? 4 : -9, support: 2 + me.p * 2 + (w.goal === 'defend' ? 2 : 0), oppose: 1.6 - me.p * 2 + (w.morale[0] < 45 ? 1.6 : 0) - (w.goal === 'defend' ? 2 : 0), betray: greed ? -3 + greed * 3 + (me.agenda === 'fortune' ? 1.4 : 0) - (me.betrayed ? 4 : 0) : -9, rest: 0, switch: -9 })[m.do] ?? 0);
    const o = { do: pick.do, ...secret }; if (pick.country) { o.country = best(pick.country, c => ({ Kestren: 0.8, Orlande: 0.8, Varkovy: 0.5 }[v.countries[c].name] || 0) + (w.aid[c] === k ? 0.4 : 0)); o.deal = v.eco.debt > 55 || r() < 0.35 ? 'trade' : 'debt'; }
    if (pick.side) o.side = pick.do === 'report' ? (greed && r() < greed * 0.6 && k !== 2 ? 0 : 2) : pick.do === 'sell' ? (pick.side.includes(1) ? (r() < greed * 0.5 ? 2 : like) : r() < greed * 0.4 ? 2 : 0) : like;
    if (pick.region) o.region = pick.do === 'visit' ? pick.region.includes(front[0]) ? front[0] : pick.region[0] : pick.do === 'bridge' ? pick.region.includes(scary[0]) ? scary[0] : pick.region[0] : pick.do === 'stir' ? best(pick.region, i => W.pop(v, i) / 12 - (w.hold[i] < 2 ? w.force[w.hold[i]][i] * 0.3 : 0.6)) : pick.region.includes(hot) ? hot : pick.region[0];
    return o;
  };
  b.spoils = v => { const l = ['land', 'friend', 'money', 'trade', 'glory'], me = v.players[v.me], worth = { land: 3 + me.p, money: v.eco.debt / 22, friend: 2 - me.p, trade: 1.2, glory: me.trust < 50 ? 1.8 : 0.9 }; return l.sort((x, y) => worth[y] / PRIZES[y] - worth[x] / PRIZES[x]); };
  b.terms = v => { const w = v.war, k = w.won, me = v.players[v.me], fates = {}; for (const p of v.players) if (w.side[p.id] === 1 - k) { const x = (p.id === w.leaders[1 - k] ? 1.4 : 0) + greed * 1.4 + (b.grudges[p.id] || 0) * 0.6 + me.p * 0.8 + (r() - 0.5); fates[p.id] = x > 2 ? 'exile' : x > 0.9 ? 'weaken' : 'pardon'; }
    const d = b.draft(v), a = { ...v.articles, power: d.power, rights: d.rights, courts: d.courts }; if (k === 1 || greed) a.rule = v.units && !greed ? 'officers' : d.rule; else delete a.rule; return { fates, articles: a }; };
  b.learn = v => { (v.shots || []).forEach(x => { if (x.who === v.me && x.by != null) b.grudges[x.by] = (b.grudges[x.by] || 0) + 4; }); for (const e of v.log.filter(l => l.year === v.year - 1)) if (e.kind === 'scandal' && e.by != null && e.about === v.me) b.grudges[e.by] = (b.grudges[e.by] || 0) + 1; for (const k in b.grudges) b.grudges[k] *= 0.85; };
  return b;
}

// Plays the founding with bots in every chair.
export function found(s, bots) {
  const views = s.players.map((_, i) => V(s, i)), drafts = bots.map((b, i) => b.draft(views[i]));
  G.chooseDraft(s, drafts, bots.map((b, i) => b.voteDraft(views[i], drafts, drafts[i])), tied => bots.map((b, i) => b.runoff(views[i], drafts, drafts[i], tied)));
  bots.forEach((_, i) => { const k = Object.keys(ARTICLES).find(a => drafts[i][a] !== s.articles[a]); if (k) G.amend(s, k, drafts[i][k], drafts.map(d => d[k] === drafts[i][k])); });
  G.ratify(s, s.articles.rule === 'charter' ? mostNamed(s, bots.map((b, i) => b.crowns(views[i]))) : null);
}
export const mostNamed = (s, votes) => { const n = s.players.map((_, i) => votes.filter(x => x === i).length), top = n.flatMap((x, i) => x === Math.max(...n) ? [i] : []); return top[Math.floor(G.rand(s) * top.length)]; }; // a tie is a coin toss
// The talking between moves. A person's chair is null in bots; offers made to them are returned, not decided.
export const pair = (s, a, b, kind, da, db) => { const x = G.promise(s, { from: a, to: b, kind, detail: da }); if (x) G.promise(s, { from: b, to: a, kind, detail: db }); return !!x; };
export const billOf = (s, k) => G.billDetail(s.bills[k]);
export function springTalks(s, bots) { // truces, mergers and joint projects
  const waiting = [], pact = {};
  bots.forEach((b, i) => { if (b) for (const o of b.offers(V(s, i))) { if (!bots[o.to]) waiting.push({ kind: 'truce', from: i, to: o.to }); else if (bots[o.to].accept(V(s, o.to), o)) pair(s, i, o.to, 'truce'); } });
  if (s.year > s.start) bots.forEach((b, i) => {
    if (!b) return; const t = b.mergeWith(V(s, i)), q = s.parties.find(z => z.id === t); if (t == null || !q || G.partyOf(s, s.players[i]).members.length > 1) return;
    if (!q.members.every(m => !bots[m] || bots[m].takeMerge(V(s, m), i))) return; if (q.members.some(m => !bots[m])) waiting.push({ kind: 'merge', from: i, party: t, to: q.members.find(m => !bots[m]) }); else G.merge(s, t, i);
  });
  const free = s.players.filter(p => JOBS.includes(p.job) && p.jailedUntil <= s.year).map(p => p.id);
  for (const i of free) if (bots[i] && pact[i] == null) { const j = free.find(k => k !== i && pact[k] == null && (k > i || !bots[k]) && !(bots[i].grudges[k] > 0.8) && !(bots[k]?.grudges[i] > 0.8) && G.dist(s.players[i], s.players[k]) < 0.8); if (j != null && G.rand(s) < 0.3) { if (!bots[j]) waiting.push({ kind: 'joint', from: i, to: j }); else { pact[i] = j; pact[j] = i; } } }
  return { waiting, pact };
}
export function voteTrades(s, bots) {
  const waiting = []; if (s.government === 'dictatorship') return waiting; // nobody votes
  bots.forEach((b, i) => { const o = b && s.players[i].jailedUntil <= s.year && b.trade(V(s, i)); if (!o) return; if (!bots[o.to]) waiting.push({ kind: 'trade', from: i, to: o.to, mine: o.mine, theirs: o.theirs }); else if (bots[o.to].takeTrade(V(s, o.to), i, o.mine, o.theirs)) pair(s, o.to, i, 'vote', billOf(s, o.mine), billOf(s, o.theirs)); });
  return waiting;
}
export function buying(s, bots) { // a council has one vote each, so a vote has a price
  const waiting = []; if (!s.council) return waiting; bots.forEach((b, i) => { const o = b && G.canAct(s, s.players[i]) && b.buys(V(s, i)); if (!o) return; const kind = 'buy:' + o.want; if (!bots[o.to]) waiting.push({ kind, from: i, to: o.to, mine: o.bill, theirs: 0 }); else if (bots[o.to].sells(V(s, o.to), i, o.bill, o.want)) G.buyVote(s, i, o.to, o.bill, o.want); }); return waiting;
}
export function blocTalks(s, bots) { // quiet agreements to always vote together
  const waiting = []; if (!s.council || s.year <= s.changed) return waiting; bots.forEach((b, i) => { const to = b && G.canAct(s, s.players[i]) ? b.asksBloc(V(s, i)) : null; if (to == null || G.blocOf(s, to)) return; if (!bots[to]) waiting.push({ kind: 'bloc', from: i, to }); else if (bots[to].joinsBloc(V(s, to), i)) G.makeBloc(s, i, to); }); return waiting;
}
export function squeezes(s, bots) { // blackmail between bots happens at once; threats to people wait for an answer
  const waiting = []; bots.forEach((b, i) => { const o = b && s.players[i].jailedUntil <= s.year && b.squeeze(V(s, i)); if (!o) return; const strength = s.evidence.find(e => e.id === o.evidence).strength; if (!bots[o.to]) waiting.push({ kind: 'demand:' + o.want, from: i, to: o.to, mine: o.bill, theirs: o.evidence }); else G.threaten(s, i, o.to, o.evidence, o.want, o.bill, bots[o.to].giveIn(V(s, o.to), { ...o, strength })); }); return waiting;
}
export function recruiting(s, bots) { // plotters among the bots look for friends; people get asked and answer for themselves
  const waiting = []; bots.forEach((b, i) => { if (!b || s.players[i].jailedUntil > s.year) return; for (const j of b.recruits(V(s, i))) if (!bots[j]) waiting.push({ kind: 'coup', from: i, to: j }); else G.recruit(s, i, j, bots[j].joins(V(s, j), i)); }); return waiting;
}
export const botOrders = (s, bots, pact) => bots.map((b, i) => b && b.one(V(s, i), pact[i]));
export const botActs = (s, bots) => bots.map((b, i) => b && b.two(V(s, i)));
export const botsLearn = (s, bots) => bots.forEach((b, i) => b && b.learn(V(s, i)));
export function step(s, bots) { // advances one phase, bots only
  if (s.phase === 'cabinet' && s.council) G.sitCouncil(s);
  else if (s.phase === 'cabinet') { const b = G.leader(s).id; G.setCabinet(s, bots[b].cabinet(V(s, b)), s.crown ? bots[s.crown.id].guard(V(s, s.crown.id)) : null); }
  else if (s.phase === 'sides') W.takeSides(s, bots.map((b, i) => s.war.side[i] != null ? null : b.sidePick(V(s, i))));
  else if (s.phase === 'muster') { for (const k of [0, 1]) { const b = s.war.leaders[k]; W.muster(s, k, bots[b].staff(V(s, b), k)); } W.start(s); }
  else if (s.phase === 'war') W.fight(s, bots.map((b, i) => b.warOrder(V(s, i)))); else if (s.phase === 'peace' && s.war.kind === 'foreign') W.settle(s, s.war.won === 0 ? bots[s.war.leaders[0]].spoils(V(s, s.war.leaders[0])) : []); else if (s.phase === 'peace') { const b = s.war.leaders[s.war.won]; W.peace(s, bots[b].terms(V(s, b))); }
  else if (s.phase === 'orders') { const { pact } = springTalks(s, bots); blocTalks(s, bots); G.resolveOne(s, botOrders(s, bots, pact)); }
  else if (s.phase === 'session') { voteTrades(s, bots); buying(s, bots); squeezes(s, bots); recruiting(s, bots); G.resolveTwo(s, botActs(s, bots)); if (!s.over) botsLearn(s, bots); }
}
export function playGame({ seed, styles, mix = 'mixed', years, leans = [], rule = null }) {
  const s = G.createGame({ names: ['Ada', 'Ben', 'Cole', 'Dee', 'Eli', 'Fay'].slice(0, styles.length), seed, mix, ...(years ? { years } : {}) });
  const bots = styles.map((t, i) => makeBot(t, seed * 31 + i * 977 + 7, leans[i]));
  if (rule) bots.forEach(b => { const d = b.draft; b.draft = v => ({ ...d(v), rule }); });
  found(s, bots); let n = 0; while (!s.over) { step(s, bots); if (++n > 400) throw new Error('Game never ends'); }
  return s;
}
