// One game, played by any mix of people and bots. It only moves when a turn is applied, and the same
// turns always give the same game, so every player's browser can work it out for itself and a lost
// connection is repaired by replaying. A turn is { inputs: {seat: input}, deals: [...] }.
import * as G from '../rules/engine.js';
import * as B from '../rules/bots.js';
import * as W from '../rules/war.js';
import { ARTICLES, JOBS, SLOTS, SLOT_OF } from '../rules/data.js';
import { NAMES, CREEDS, namesFor } from '../ui/text.js';
import { Feats, picture } from './feats.js';

const PLACES = [['Halvoria', 'Halvorian'], ['Umbravia', 'Umbravian'], ['Costalotta', 'Costalottan'], ['Lower Splendor', 'Splendorite'], ['Pomposia', 'Pomposian'], ['Dullmark', 'Dullmarker']];
const clean = (x, n) => String(x ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const clampQ = x => Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
const same = (a, b) => ['do', 'who', 'region', 'bloc', 'country', 'bill', 'dir', 'problem', 'evidence', 'job', 'gov', 'royal'].every(k => (a[k] ?? null) === (b[k] ?? null));

export class Match {
  // seats: [{ name, bot: null | 'honest' | 'mixed' | 'schemer' }]
  constructor({ seats, seed, mix = 'mixed', all = false, years, rule = null, hits = true }) {
    years = [17, 25].includes(years) ? years : 17;
    Object.assign(this, { seats, seed: seed | 0, mix, all, years, hits: hits !== false, rule: ARTICLES.rule.includes(rule) ? rule : null, n: 0, stage: 'join', s: null, report: null, reports: [], offers: [], pact: {}, lines: [], naming: [], creed: null, crews: [], own: new Set() });
    this.bots = seats.map((p, i) => p.bot ? B.makeBot(p.bot, (seed % 1e6) + i * 97 + 5) : null);
    this.standin = seats.map((p, i) => p.bot ? null : B.makeBot('honest', (seed % 1e6) + i * 131 + 11)); // plays a turn for someone who is missing
    this.home = this.pre(); this.feats = new Feats(seats.length);
  }
  // Before the country exists, players still need to know their secret agenda and home. Same seed, same answer.
  pre() { return G.createGame({ names: this.seats.map(p => p.name), seed: this.seed, mix: this.mix }); }
  humans() { return this.seats.flatMap((p, i) => p.bot ? [] : [i]); }
  needs() { // seats that must send something this turn
    if (this.stage === 'over') return [];
    if (this.stage === 'crowning') return this.humans();
    if (this.stage === 'cabinet') return [G.leader(this.s).id, this.s.crown?.id].filter(b => b != null && !this.bots[b]).sort((a, b) => a - b); // under a crown, the monarch picks the War minister at the same time
    if (this.stage === 'sides') return this.humans().filter(i => this.s.war.side[i] == null); // the two leaders already have a side
    if (this.stage === 'muster') return this.s.war.leaders.filter((i, k) => !this.bots[i] && W.crew(this.s, k).length).sort((a, b) => a - b);
    if (this.stage === 'peace') { if (this.s.war.kind === 'foreign' && this.s.war.won) return []; const b = this.s.war.leaders[this.s.war.won]; return this.bots[b] ? [] : [b]; }
    if (this.stage === 'chamber') return this.humans().filter(i => this.seated(i) && !(this.s.council && i === G.leader(this.s)?.id)); // someone in prison only watches, and a council's chair votes last
    if (this.stage === 'gavel') { const b = G.leader(this.s).id; return this.bots[b] ? [] : [b]; }
    return this.humans();
  }
  brain(i, inputs) { return this.bots[i] || (inputs[i] ? null : this.standin[i]); }
  view(i) { return this.s ? G.view(this.s, i) : null; }
  unlocked() { return this.all ? 9 : this.s.year - this.s.start + 1; }

  // Would this bot agree? Asked by one browser only, so it must not touch the bot's own dice.
  botSays(i, o) {
    const real = this.bots[i], b = B.makeBot(real.style, (this.seed ^ (this.n * 7907) ^ (i * 613) ^ (o.a * 31) ^ (o.kind.length * 11)) >>> 0), s = this.s, v = G.view(s, i, false); b.grudges = { ...real.grudges };
    if (o.kind === 'truce') return b.accept(v, { from: o.a });
    if (o.kind === 'joint') return this.pact[i] == null && G.dist(s.players[o.a], s.players[i]) < 0.8 && !(b.grudges[o.a] > 0.8);
    if (o.kind === 'merge') return G.partyOf(s, s.players[i]).members.every(m => this.bots[m] && b.takeMerge(v, o.a));
    if (o.kind.startsWith('demand:')) return b.giveIn(v, { want: o.kind.slice(7), bill: o.mine, evidence: o.theirs, strength: s.evidence.find(e => e.id === o.theirs)?.strength });
    if (o.kind === 'coup') return b.joins(v, o.a);
    if (o.kind.startsWith('buy:')) return b.sells(v, o.a, o.mine, o.kind.slice(4)); if (o.kind === 'bloc') return b.joinsBloc(v, o.a);
    if (o.kind === 'trade') return b.takeTrade(v, o.a, o.mine, o.theirs);
    return false;
  }
  deal(o) { // two sides said yes
    const s = this.s, a = s.players[o.a], b = s.players[o.b]; if (!a || !b || a === b) return;
    if (o.kind.startsWith('demand:')) { G.threaten(s, a.id, b.id, o.theirs, o.kind.slice(7), o.mine, !o.no); return; } if (o.kind === 'coup') { G.recruit(s, a.id, b.id, o.tell ? 'tell' : o.no ? 'no' : 'yes'); return; } if (o.no) return;
    if (o.kind.startsWith('buy:')) { G.buyVote(s, a.id, b.id, o.mine, o.kind.slice(4)); return; } if (o.kind === 'bloc') { G.makeBloc(s, a.id, b.id); return; }
    if (o.kind === 'truce') { if (!s.promises.some(q => q.open && q.kind === 'truce' && q.from === a.id && q.to === b.id)) B.pair(s, a.id, b.id, 'truce'); }
    if (o.kind === 'joint') { this.pact[a.id] = b.id; this.pact[b.id] = a.id; }
    if (o.kind === 'merge' && s.government !== 'oneparty' && a.party !== b.party) { const A = G.partyOf(s, a), C = G.partyOf(s, b); if (A.members.length + C.members.length < s.players.length && Math.min(A.members.length, C.members.length) === 1) { G.merge(s, A.members.length >= C.members.length ? A.id : C.id, A.members.length >= C.members.length ? C.id : A.id); this.names(); } }
    if (o.kind === 'trade' && o.mine !== o.theirs && s.bills[o.mine] && s.bills[o.theirs]) B.pair(s, b.id, a.id, 'vote', B.billOf(s, o.mine), B.billOf(s, o.theirs)); // b votes for a's bill, a votes for b's
  }
  // After a merger the members choose the faction's name with their next orders. A write-in counts as a vote for that name.
  nameVote(inputs) {
    const s = this.s, open = this.naming; this.naming = [];
    if (this.creed) { const tally = new Map(); this.seats.forEach((_, i) => { const w = inputs[i], t = this.bots[i] ? this.creed[((this.seed ^ (this.n * 31 + i * 7)) >>> 0) % this.creed.length] : clean(w?.creed, 40); if (!t) return; const k = t.toLowerCase(), e = tally.get(k) || { name: t, n: 0, first: tally.size }; e.n += this.bots[i] ? 1 : 1.5; tally.set(k, e); }); const w = [...tally.values()].sort((a, b) => b.n - a.n || a.first - b.first)[0]; s.faith = w ? w.name : this.creed[0]; this.creed = null; s.log.push({ year: s.year, kind: 'church', text: `The church has a name at last: ${s.faith}.` }); } // people count a little more than bots
    for (const q of open) { const p = s.parties.find(x => q.members.every(i => x.members.includes(i))); if (!p || p.members.length < 2 || s.government === 'oneparty') continue;
      const taken = s.parties.filter(x => x !== p).map(x => x.name.toLowerCase()), tally = new Map(); for (const i of q.members) { const w = inputs[i], t = this.bots[i] || !w || w.faction == null ? (this.bots[i] ? q.options[((this.seed ^ (this.n * 31 + i * 7)) >>> 0) % q.options.length] : null) : clean(w.faction, 40); if (!t || taken.includes(t.toLowerCase())) continue; const k = t.toLowerCase(), e = tally.get(k) || { name: t, n: 0, seats: 0 }; e.n++; e.seats += s.players[i].seats; tally.set(k, e); }
      const w = [...tally.values()].sort((a, b) => b.n - a.n || b.seats - a.seats || (a.name < b.name ? -1 : 1))[0]; if (!w) continue; // a tie goes to the bigger wing
      p.name = w.name; this.own.add(w.name); s.log.push({ year: s.year, kind: 'party', text: `${q.members.map(i => s.players[i].name).join(' and ')} name their faction: ${w.name}.` }); }
  }
  names() { // merged and split parties get new names
    if (this.s.church && !this.s.faith && !this.creed) { const at = (this.seed >>> 0) % CREEDS.length; this.creed = [0, 1, 2, 3].map(k => CREEDS[(at + k * 3) % CREEDS.length]); } // the first time the church takes over, everyone votes on what it is called
    const crews = this.s.parties.map(p => [...p.members]); if (this.s.government !== 'oneparty') for (const p of this.s.parties) if (p.members.length > 1 && !this.crews.some(c => p.members.every(i => c.includes(i)))) { // a new line-up
      const free = NAMES.merge.filter(x => !this.s.parties.some(q => q !== p && q.name === x)), at = (this.seed + this.n * 5) >>> 0, options = [...(this.own.has(p.name) || NAMES.merge.includes(p.name) ? [p.name] : []), ...Array.from({ length: free.length }, (_, k) => free[(at + k * 3) % free.length]).filter((x, k, l) => x !== p.name && l.indexOf(x) === k)].slice(0, 4);
      this.naming = this.naming.filter(q => !q.members.some(i => p.members.includes(i))).concat({ members: [...p.members], options }); }
    this.crews = crews; const s = this.s, used = s.parties.map(p => p.name);
    for (const p of s.parties) { if (s.government === 'oneparty') { p.name = 'The Party'; continue; }
      if (p.members.length > 1 && !NAMES.merge.includes(p.name) && !this.own.has(p.name)) p.name = NAMES.merge.find(x => !used.includes(x)) || p.name;
      if (p.members.length === 1 && (/^(Party of |The Party$)/.test(p.name) || NAMES.merge.includes(p.name) || this.own.has(p.name))) { const old = this.first?.[p.members[0]]; p.name = old && !used.includes(old) ? old : NAMES.split.find(x => !used.includes(x)) || p.name; } used.push(p.name); }
  }
  snap() { const s = this.s; return s.players.map(p => ({ trust: p.trust, seats: p.seats, inf: s.regions.reduce((a, r) => a + r.inf[p.id], 0), legacy: p.legacy, fund: p.fund, army: p.army, favor: s.favor[p.id], known: s.evidence.filter(e => e.known.includes(p.id)).map(e => e.id), deeds: { ...p.deeds } })); }

  apply({ inputs = {}, deals = [] }) {
    const st = this.stage, n = this.n; this.n++; this.report = null;
    this['do_' + st](inputs, deals);
    if (this.report) { this.report.n = n; this.reports.push(this.report); }
    this.settle();
  }
  settle() { // run anything that needs no person
    for (;;) {
      const s = this.s; if (!s || !s.articles || !['cabinet', 'spring', 'session', 'next', 'sides', 'muster', 'war', 'peace'].includes(this.stage)) return;
      if (s.over) { this.stage = 'over'; return; }
      if (s.phase === 'cabinet' && s.council) { G.sitCouncil(s); this.stage = 'next'; continue; } // nobody picks a cabinet here
      if (s.phase === 'cabinet') { this.stage = 'cabinet'; if (this.needs().length) return; this.do_cabinet({}); this.stage = 'next'; continue; }
      if (['sides', 'muster', 'war', 'peace'].includes(s.phase)) { this.offers = []; this.pact = {}; this.stage = s.phase; if (s.phase === 'war' && s.war.kind === 'foreign' && !s.war.told) { const w = s.war; w.told = true; this.reports.push({ type: 'march', n: this.n - 1, year: s.year, country: w.country, goal: w.goal, by: w.by, just: w.just }); } if (this.needs().length || !this.humans().length) return; this['do_' + s.phase]({}); if (this.report) { this.report.n = this.n - 1; if (this.reports.at(-1) !== this.report) this.reports.push(this.report); } continue; }
      if (s.phase === 'orders') { const t = B.springTalks(s, this.bots); this.offers = t.waiting.concat(B.blocTalks(s, this.bots)); this.pact = t.pact; this.names(); this.stage = 'spring'; return; }
      if (s.phase === 'session') { this.offers = B.voteTrades(s, this.bots).concat(B.buying(s, this.bots), B.squeezes(s, this.bots), B.recruiting(s, this.bots)); this.stage = 'session'; return; }
      return;
    }
  }

  // ---------------------------------------------------------- founding
  do_join(inputs) {
    const used = [], quiz = this.seats.map((_, i) => inputs[i]?.quiz ? { e: clampQ(inputs[i].quiz.e), p: clampQ(inputs[i].quiz.p) } : undefined);
    this.s = G.createGame({ names: this.seats.map(p => clean(p.name, 14) || 'Someone'), seed: this.seed, mix: this.mix, quiz, all: this.all, years: this.years, hits: this.hits });
    const s = this.s; s.log = [];
    s.parties.forEach((p, i) => { const w = clean(inputs[i]?.party, 60); if (w && !used.includes(w)) { p.name = w; used.push(w); } else p.name = null; });
    s.parties.forEach((p, i) => { if (!p.name) { p.name = namesFor(s.players[i], used, 1, () => G.rand(s))[0]; used.push(p.name); } });
    this.first = s.parties.map(p => p.name);
    this.places = this.seats.map((_, i) => { const w = clean(inputs[i]?.country, 24); return w ? [w, clean(inputs[i].people, 24) || w + 'n'] : PLACES[(i + Math.abs(this.seed)) % PLACES.length]; });
    this.stage = 'draft';
  }
  do_draft(inputs) {
    const s = this.s, N = this.seats.length;
    this.drafts = this.seats.map((_, i) => { const d = inputs[i]?.draft, b = (this.bots[i] || this.standin[i]).draft(G.view(s, i)); return d ? Object.fromEntries(Object.keys(ARTICLES).map(k => [k, ARTICLES[k].find(v => String(v) === String(d[k])) ?? ARTICLES[k][0]])) : b; });
    if (this.rule) this.drafts.forEach(d => { d.rule = this.rule; }); // the host picked the government
    const votes = this.seats.map((_, i) => { const v = inputs[i]?.place; return Number.isInteger(v) && v >= 0 && v < N && v !== i ? v : (i + 1 + Math.floor(G.rand(s) * (N - 1))) % N; }), c = this.places.map((_, i) => votes.filter(v => v === i).length), top = c.flatMap((x, i) => x === Math.max(...c) ? [i] : []);
    const w = top[Math.floor(G.rand(s) * top.length)]; [s.country, s.people] = this.places[w];
    this.report = { type: 'named', by: w, tie: top.length > 1 }; this.stage = 'vote';
  }
  draftVotes(inputs, ok) { return this.seats.map((_, i) => { const v = inputs[i]?.vote; return Number.isInteger(v) && ok(v, i) ? v : null; }); }
  do_vote(inputs) {
    const s = this.s; this.votes = this.draftVotes(inputs, (v, i) => v >= 0 && v < this.seats.length && v !== i).map((v, i) => v ?? (this.bots[i] || this.standin[i]).voteDraft(G.view(s, i), this.drafts, this.drafts[i]));
    const c = this.drafts.map((_, i) => this.votes.filter(v => v === i).length); this.tied = c.flatMap((x, i) => x === Math.max(...c) ? [i] : []);
    if (this.tied.length > 1 && this.humans().length) this.stage = 'runoff'; else this.chosen({});
  }
  do_runoff(inputs) { this.chosen(inputs); }
  chosen(inputs) {
    const s = this.s; this.winner = G.chooseDraft(s, this.drafts, this.votes, tied => this.draftVotes(inputs, v => tied.includes(v)).map((v, i) => v ?? (this.bots[i] || this.standin[i]).runoff(G.view(s, i), this.drafts, this.drafts[i], tied)));
    this.stage = 'propose';
  }
  do_propose(inputs) {
    const s = this.s; this.amend = []; this.lines = [];
    this.seats.forEach((_, i) => {
      const w = inputs[i]; let k = w ? w.k : Object.keys(ARTICLES).find(a => this.drafts[i][a] !== s.articles[a]), v = w ? ARTICLES[k]?.find(x => String(x) === String(w.v)) : this.drafts[i][k];
      if (w) { const l = clean(w.line, 90); if (l) this.lines.push({ by: i, text: l }); }
      if (k && ARTICLES[k] && !(k === 'rule' && this.rule) && v !== undefined && v !== s.articles[k] && !this.amend.some(a => a.k === k && a.v === v)) this.amend.push({ by: i, k, v });
    });
    this.stage = 'amend'; if (!this.amend.length) this.do_amend({});
  }
  do_amend(inputs) {
    const s = this.s; this.amended = this.amend.map((a, j) => { const yes = this.seats.map((_, i) => i === a.by || (inputs[i]?.yes ? !!inputs[i].yes[j] : String(this.drafts[i][a.k]) === String(a.v))); return { ...a, yes, pass: G.amend(s, a.k, a.v, yes) }; });
    if (s.articles.rule === 'charter') { this.stage = 'crowning'; if (!this.humans().length) this.do_crowning({}); return; } this.ratified();
  }
  do_crowning(inputs) { // the first monarch is picked in secret, and nobody can name themselves
    const s = this.s, votes = this.draftVotes(inputs, (v, i) => v >= 0 && v < this.seats.length && v !== i).map((v, i) => v ?? (this.bots[i] || this.standin[i]).crowns(G.view(s, i))); this.ratified(B.mostNamed(s, votes));
  }
  ratified(king = null) {
    const s = this.s; G.ratify(s, king); this.names(); this.report = { type: 'founded', amended: this.amended, lines: this.lines, winner: this.winner }; this.stage = 'next';
  }

  // ---------------------------------------------------------- the year
  do_cabinet(inputs) {
    const s = this.s, b = G.leader(s).id, k = s.crown?.id, w = inputs[b]?.posts, posts = Object.fromEntries(JOBS.map(j => [j, null])), used = new Set([b, ...(k != null ? [k] : [])]);
    if (w) for (const j of JOBS) { const id = w[j]; if (Number.isInteger(id) && s.players[id] && !used.has(id) && s.players[id].jailedUntil <= s.year && Object.values(posts).filter(x => x != null).length < G.mostPicks(s) && !(s.crown && j === 'war')) { posts[j] = id; used.add(id); } }
    const g = k == null ? null : inputs[k] && !this.bots[k] ? inputs[k].guard : (this.bots[k] || this.standin[k]).guard(G.view(s, k, false)); G.setCabinet(s, w && !this.bots[b] ? posts : (this.bots[b] || this.standin[b]).cabinet(G.view(s, b, false)), Number.isInteger(g) && s.players[g] ? g : null); this.stage = 'next';
  }
  cell(i, w) { // a half-year in prison. The game picks the pastime, the player says how it went
    const s = this.s, p = s.players[i], c = w.cell; if (!G.behindBars(s, p)) return {}; if (!c) return { cell: { game: G.pastime(s, p), won: null, act: null } };
    return { cell: { game: G.pastime(s, p), won: c.won === true || c.won === false ? c.won : null, prize: ['trust', 'region', 'secret'].includes(c.prize) ? c.prize : 'trust', region: Number.isInteger(c.region) ? c.region : p.home, who: Number.isInteger(c.who) && s.players[c.who] && c.who !== i ? c.who : (i + 1) % s.players.length, act: ['papers', 'friend'].includes(c.act) ? c.act : null } };
  }
  legal(i, m, turn) { return m && (turn === 1 ? G.movesOne : G.movesTwo)(this.s, this.s.players[i]).find(x => same(x, m)) || { do: 'rest' }; }
  do_spring(inputs, deals) {
    const s = this.s, before = this.snap(), from = s.log.length, year = s.year; this.nameVote(inputs); deals.forEach(d => this.deal(d));
    const o = this.seats.map((_, i) => {
      const b = this.brain(i, inputs); if (b) return b.one(G.view(s, i, false), this.pact[i]);
      const w = inputs[i], d = w.duty || {}, duty = { ...(G.dutyOptions(s, s.players[i])[Number.isInteger(d.pick) ? d.pick : 0] || {}) };
      if (s.players[i].job === 'treasury') Object.assign(duty, { tax: Math.sign(+d.tax || 0), borrow: Math.max(0, Math.min(2, Math.round(+d.borrow || 0))), budget: d.budget ? Object.fromEntries(SLOTS.map(k => [k, Math.max(0, Math.min(12, Math.round(+d.budget[k] || 0)))])) : null });
      if (Number.isInteger(d.heir) && s.players[d.heir]) duty.heir = d.heir; if (d.pay) duty.pay = String(d.pay); if (Number.isInteger(d.gift) && s.players[d.gift]) duty.gift = d.gift; if (Number.isInteger(d.vow)) duty.vow = d.vow; if (s.church) duty.obey = !!d.obey;
      return { ...this.cell(i, w), duty, move: this.legal(i, w.move, 1), bill: G.legalBills(s).find(x => w.bill && G.sameBill(x, w.bill)) || null, ...(s.council ? { motion: w.motion ? { do: String(w.motion.do), job: w.motion.job, who: w.motion.who } : null, offer: !!w.offer } : {}) };
    });
    const moves = o.map(x => x.move), was = picture(s); G.resolveOne(s, o); this.feats.spring(was, s, moves, s.log.slice(from), this.n - 1); this.names();
    this.report = { type: 'july', cells: s.cells, year, from, to: s.log.length, before, after: this.snap(), moves, missing: this.humans().filter(i => !inputs[i]) }; this.stage = 'next';
  }
  do_session(inputs, deals) { // fall orders are sealed, but nothing happens until everyone has voted
    const s = this.s; this.sat = { before: this.snap(), from: s.log.length, missing: this.humans().filter(i => !inputs[i]) }; this.nameVote(inputs); deals.forEach(d => this.deal(d));
    this.acts = this.seats.map((_, i) => {
      const b = this.brain(i, inputs); if (b) return b.two(G.view(s, i, false)); const w = inputs[i];
      return { ...this.cell(i, w), move: this.legal(i, w.move, 2), votes: null, impeach: !!w.impeach, decree: Number.isInteger(w.decree) ? w.decree : 0, decrees: [], ask: !!w.ask && !!SLOT_OF[s.players[i].job], address: 'dodge', answer: ['deny', 'confess', 'accuse'].includes(w.answer) ? w.answer : 'deny', charter: w.charter || null, after: w.after || null, fallback: w.fallback === 'war' ? 'war' : null, stand: w.stand === 'fight' ? 'fight' : 'yield', polls: w.polls === 'hold' ? 'hold' : 'delay', ...(s.crown ? { wear: !!w.wear, keep: !!w.keep } : {}), ...(s.council ? { stay: !!w.stay, stayed: w.stayed === 'accept' ? 'accept' : 'resist' } : {}) };
    });
    this.stage = 'chamber'; if (s.council && !this.needs().length && this.chairWaits()) this.do_chamber({});
  }
  chairWaits() { const b = G.leader(this.s); return !!this.s.council && !this.bots[b.id] && this.seated(b.id); }
  speeches() { return ['chamber', 'gavel'].includes(this.stage) ? this.acts.flatMap((a, i) => a.move.do === 'speech' && a.move.bill != null ? [{ by: i, bill: a.move.bill, dir: a.move.dir }] : []) : []; } // the only part of the fall anyone hears before voting
  seated(i) { const s = this.s; if (s.council && G.muted(s, s.players[i])) return false; return s.government === 'dictatorship' ? s.players[i].jailedUntil <= s.year : s.players[i].jailedUntil <= s.year || s.laws.courts < 3; }
  do_chamber(inputs) { // in a council everyone else votes first, and the chair sees it before deciding
    if (this.stage === 'chamber' && this.chairWaits()) {
      const s = this.s, b = G.leader(s).id, n = G.ballot(s).length, said = i => this.bots[i] ? this.acts[i].votes : inputs[i] ? inputs[i].votes : this.standin[i].two(G.view(s, i, false)).votes;
      const acts = this.seats.map((_, i) => { if (i === b) return null; const v = said(i) || []; return { votes: Array.from({ length: n }, (_, k) => !!v[k]) }; });
      G.blocVotes(s, acts, n); this.heard = acts.map((a, i) => a && this.seated(i) ? a.votes : null);
      this.early = Object.fromEntries(acts.flatMap((a, i) => a && !this.bots[i] ? [[i, { votes: a.votes }]] : [])); this.stage = 'gavel'; return;
    }
    if (this.early) { inputs = { ...inputs, ...this.early }; this.early = null; this.heard = null; }
    const s = this.s, { before, from, missing } = this.sat, year = s.year, gov = s.government, boss = G.leader(s).id, n = G.ballot(s).length;
    const a = this.acts.map((x, i) => {
      if (this.bots[i]) return x; const w = inputs[i]; if (!w) { const { votes, tie, veto, decrees, address, hold } = this.standin[i].two(G.view(s, i, false)); return { ...x, votes, tie, veto, decrees, address, hold }; }
      return { ...x, votes: Array.from({ length: n }, (_, k) => !!w.votes?.[k]), tie: !!w.tie, veto: Number.isInteger(w.veto) ? w.veto : null, hold: Number.isInteger(w.hold) ? w.hold : null, decrees: Array.isArray(w.decrees) ? w.decrees.filter(Number.isInteger) : [], address: ['pledge', 'dodge', 'object'].includes(w.address) ? w.address : 'dodge' };
    });
    this.acts = null; this.sat = null;
    const jobs = s.players.map(p => p.job), held = s.players.map(p => p.jailedUntil > s.year), heir = s.heir, favor = [...s.favor], bills = s.bills.map(b => ({ ...b, now: s.laws[b.law] })), seats = s.players.map(p => p.seats), sat = s.players.map((_, i) => this.seated(i)), faith = s.faith || null, council = s.council ? { order: [...s.council.order], grid: s.council.grid, off: s.players.map(p => G.muted(s, p)), motions: (s.motions || []).map(x => ({ ...x, desk: s.players[x.who]?.desk ?? null })), strong: s.council.strong, next: G.chairs(s) } : null, crown = s.crown ? { id: s.crown.id, pop: s.crown.pop, level: s.crown.level, nominee: s.crown.nominee, solo: s.crown.sole === s.year } : null, troops = s.units ? s.players.map(p => G.blocks(s, p)) : null, units = s.units ? s.units.map(u => [...u]) : null, problems = s.problems.map(x => ({ ...x })), about = Object.fromEntries(s.evidence.map(e => [e.id, { about: e.about, act: e.act }])), was = s.players.map(p => p.name), press = s.laws.press; s.last = [];
    const past = picture(s); G.resolveTwo(s, a); this.feats.december(past, s, a, s.log.slice(from), this.n - 1); if (!s.over) { B.botsLearn(s, this.bots); } this.names();
    this.report = { type: 'december', cells: s.cells, year, gov, boss, press, from, to: s.log.length, before, after: this.snap(), moves: a.map(x => x.move), votes: a.map(x => x.votes), address: a.map(x => x.address), jobs, held, sat, faith, council, crown,  grid: s.council?.grid ?? null, heir, favor, bills, seats, troops, units, problems, about, shots: s.shots.map(x => ({ ...x })), names: was, last: s.last, eco: { ...s.eco }, missing }; this.stage = 'next';
  }

  do_gavel(inputs) { this.do_chamber(inputs); }

  // ---------------------------------------------------------- civil war
  do_sides(inputs) {
    const s = this.s, from = s.log.length; W.takeSides(s, this.seats.map((_, i) => { const b = this.brain(i, inputs); return s.war.side[i] != null ? null : b ? b.sidePick(G.view(s, i, false)) : [0, 1, 2].includes(inputs[i].side) ? inputs[i].side : 2; }));
    this.report = { type: 'sides', year: s.year, from, to: s.log.length, side: [...s.war.side], leaders: [...s.war.leaders], hold: [...s.war.hold] }; this.stage = 'next';
  }
  do_muster(inputs) { const s = this.s; for (const k of [0, 1]) { const b = s.war.leaders[k], w = inputs[b]?.posts; W.muster(s, k, w && !this.bots[b] ? w : (this.bots[b] || this.standin[b]).staff(G.view(s, b, false), k)); } W.start(s); this.stage = 'next'; }
  do_war(inputs) {
    const s = this.s, before = this.snap(), year = s.year, past = picture(s), o = this.seats.map((_, i) => { const b = this.brain(i, inputs); return b ? b.warOrder(G.view(s, i, false)) : inputs[i]; }), r = W.fight(s, o);
    this.feats.war(past, s, r, this.n - 1); this.report = { type: 'war', year, foe: past.war.kind === 'foreign' ? past.war.country : null, ...r, before: before, was: r.was, armies: [r.before, r.after], after: this.snap(), missing: this.humans().filter(i => !inputs[i]) }; this.stage = 'next';
  }
  do_peace(inputs) {
    if (this.s.war.kind === 'foreign') { const s = this.s, w = s.war, b = w.leaders[0], from = s.log.length, year = s.year, brain = this.brain(b, inputs), want = w.won ? [] : brain ? brain.spoils(G.view(s, b, false)) : Array.isArray(inputs[b].want) ? inputs[b].want.map(String).slice(0, 9) : [], gen = w.posts[0].war ?? null, hold = [...w.hold], side = [...w.side]; const r = W.settle(s, want); this.feats.home(s, { ...r, gen, by: w.by }, this.n - 1); this.names(); this.report = { ...r, type: 'peace', foreign: true, year, from, to: s.log.length, boss: b, hold, side }; this.stage = 'next'; return; }
    const s = this.s, w = s.war, b = w.leaders[w.won], from = s.log.length, year = s.year, brain = this.brain(b, inputs), x = brain ? brain.terms(G.view(s, b, false)) : { fates: inputs[b].fates || {}, articles: inputs[b].articles || {} }, side = [...w.side], hold = [...w.hold], how = w.how, won = w.won, began = w.began, demand = !!w.demand, old = w.leaders[0], lured = !!s.players[began].lured?.[old];
    const fates = W.peace(s, x); this.feats.peace(s, { side, won, how, began, boss: b, fates, demand, old, lured }, this.n - 1); this.names(); this.report = { type: 'peace', year, from, to: s.log.length, side, hold, won, how, boss: b, fates }; this.stage = 'next';
  }
  do_next() {}
}
