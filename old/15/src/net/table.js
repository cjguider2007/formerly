// What a screen talks to. SoloTable and OnlineTable look the same from outside:
// match, seat, sealed, waiting, deadline, asks (offers I made), inbox (offers to me), wire (messages), and submit().
import { Match } from '../core/match.js';
export const REV = 15; // goes up when the rules of the game change. Older games open in old/<rev>/, so their history stays the same.
const id = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
export const SPEEDS = { relaxed: 1.6, normal: 1, quick: 0.65, off: 0 };
const BASE = { join: 200, crowning: 60, draft: 180, vote: 90, runoff: 60, propose: 120, amend: 60, cabinet: 75, spring: 200, session: 150, chamber: 45, gavel: 45, sides: 60, muster: 60, war: 130, peace: 100 };

// A short fingerprint of the game. Everyone's should match every turn.
const print = s => { let a = 5381; const j = JSON.stringify(s); for (let i = 0; i < j.length; i++) a = (Math.imul(a, 33) ^ j.charCodeAt(i)) >>> 0; return a; };
class Table { // offers work the same way for both kinds
  constructor(on) { this.on = on; this.reset(); this.wire = []; }
  reset() { this.asks = []; this.inbox = []; this.agreed = []; this.sealed = false; this.mineSent = null; }
  get stage() { return this.match?.stage; }
  botOffers() { this.match.offers.forEach((o, k) => { if (o.to === this.seat) this.inbox.push({ id: 'bot' + k, a: o.from, b: this.seat, kind: o.kind, mine: o.mine, theirs: o.theirs, bot: true }); }); }
  asked(to) { return this.asks.find(x => x.b === to && !threat(x) && x.kind !== 'coup'); }
  recruited(to) { return this.asks.find(x => x.b === to && x.kind === 'coup'); }
  threatened(to) { return this.asks.find(x => x.b === to && threat(x)); }
  answer(o, yes, tell = false) { this.inbox = this.inbox.filter(x => x !== o); if (yes && o.kind === 'coup') this.agreed = this.agreed.filter(x => !(x.kind === 'coup' && x.b === this.seat && !x.no)); // you can only back one
    if (yes || tell || threat(o)) this.agreed.push(tidy(o, !yes, tell)); this.said?.(o, yes, tell); this.on(); }
}
const threat = o => o.kind.startsWith('demand:'), tidy = (o, no, tell) => ({ a: o.a, b: o.b, kind: o.kind, mine: o.mine ?? 0, theirs: o.theirs ?? 0, ...(no ? { no: 1 } : {}), ...(tell ? { tell: 1 } : {}) });

const KEY = 'formerly-solo-16', READ = 60000; // a minute at most to read the results
export class SoloTable extends Table {
  constructor(on, cfg, turns = [], scratch = false) { super(on); this.scratch = scratch; // a scratch table is never saved
    this.solo = true; this.seat = 0; this.cfg = cfg; this.turns = turns; this.match = new Match(cfg); for (const t of turns) this.match.apply(t); this.fresh(); }
  static load(on) { try { const d = JSON.parse(localStorage.getItem(KEY)); return d ? new SoloTable(on, d.cfg, d.turns) : null; } catch { return null; } }
  static clear() { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } }
  save() { if (this.scratch) return; try { localStorage.setItem(KEY, JSON.stringify({ cfg: this.cfg, turns: this.turns })); } catch { /* playing without a save is fine */ } }
  fresh() { this.reset(); this.botOffers(); this.save(); }
  ask(o) { o = { ...o, a: 0 }; const q = this.match.botSays(o.b, o), tell = q === 'tell'; o.state = q === true || q === 'yes' ? 'yes' : 'no'; this.asks.push(o); if (o.state === 'yes' || tell || threat(o)) this.agreed.push(tidy(o, o.state !== 'yes', tell)); this.on(); }
  submit(input) { const t = JSON.parse(JSON.stringify({ inputs: { 0: input }, deals: this.agreed })); this.turns.push(t); this.match.apply(t); while (!this.match.needs().length && this.match.stage !== 'over') { const e = { inputs: {}, deals: [] }; this.turns.push(e); this.match.apply(e); } this.fresh(); this.on(); }
  close() {}
}

export class OnlineTable extends Table {
  constructor(on, B, me, gid) { super(on); this.B = B; this.me = me; this.gid = gid; this.off = {}; this.skew = 0; this.live = false; this.error = null; this.off.game = B.watch(`games/${gid}`, g => this.gotGame(g), e => this.fail(e)); }
  static async host(B, me, o) { // returns the new game's id
    const g = id(16), code = id(5); await B.set(`games/${g}`, { code, host: me.uid, status: 'lobby', who: { [me.uid]: 0 }, names: { [me.uid]: o.name }, faces: { [me.uid]: o.face }, rev: REV, total: o.total, foes: o.foes, mix: o.mix, speed: o.speed, all: !!o.all, gentle: !!o.gentle, rule: o.rule || null, years: o.years || 17, hits: o.hits !== false, seed: 0, seats: [], away: {}, at: Date.now() }); return g; }
  static async join(B, me, code, name, face) {
    const g = await B.findLobby(code.trim().toUpperCase()); if (!g) throw new Error('No game with that code.'); if ((g.rev || 1) !== REV) throw new Error('That table was opened in an older version. Ask the host to refresh the page and open a new one.'); if (me.uid in g.who) return g.id;
    if (g.status !== 'lobby') throw new Error('That game has already started.'); if (Object.keys(g.who).length >= g.total) throw new Error('That table is full.');
    await B.patch(`games/${g.id}`, { [`who.${me.uid}`]: Object.keys(g.who).length, [`names.${me.uid}`]: name, [`faces.${me.uid}`]: face }); return g.id; }
  fail(e) { this.error = /permission|denied/i.test(e.message + e.code) ? 'The database refused that. If this keeps happening, the security rules may not be published yet.' : 'Lost the connection. Trying again.'; console.warn(e); this.on(); }
  try(p) { const n = this.match?.n; return p.then(() => { this.error = null; }).catch(e => { if (this.match?.n === n) this.fail(e); }); } // too late is not an error
  get isHost() { return this.game?.host === this.me.uid; }
  // lobby
  set(f) { return this.try(this.B.patch(`games/${this.gid}`, f)); }
  leave() { return this.try(this.B.patch(`games/${this.gid}`, { [`who.${this.me.uid}`]: this.B.DELETE, [`names.${this.me.uid}`]: this.B.DELETE, [`faces.${this.me.uid}`]: this.B.DELETE })); }
  begin() {
    const g = this.game, uids = Object.keys(g.who).sort((a, b) => (b === g.host) - (a === g.host) || g.who[a] - g.who[b]).slice(0, g.total), pools = { mixture: ['mixed', 'honest', 'schemer'], honest: ['honest'], schemers: ['schemer'] }[g.foes], spare = ['Ada', 'Cole', 'Dee', 'Eli', 'Fay', 'Gus'].filter(x => !uids.some(u => g.names[u] === x));
    const seats = uids.map(u => ({ uid: u, name: g.names[u], bot: null, face: g.faces?.[u] || null })); while (seats.length < g.total) seats.push({ uid: null, name: spare.shift(), bot: pools[seats.length % pools.length] });
    return this.set({ status: 'play', seats, who: Object.fromEntries(uids.map((u, i) => [u, i])), seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 });
  }
  // play
  async gotGame(g) {
    if (!g) { this.error = 'This game is gone.'; return this.on(); } const first = !this.match; this.game = g; if ((g.rev || 1) !== REV) { this.old = g.rev || 1; return this.on(); } if (!(this.me.uid in g.who)) { this.gone = true; return this.on(); }
    if (g.status !== 'lobby' && first && !this.starting) { this.starting = true; this.seat = g.who[this.me.uid]; this.build(); this.uids = g.seats.map(x => x.uid);
      if (g.away[this.me.uid]) this.set({ [`away.${this.me.uid}`]: this.B.DELETE });
      const w = f => (this.off['w' + f[0] + f[1]] = this.B.watchList(`games/${this.gid}/wire`, f, l => { this.box ||= {}; this.box[f[0] + f[1]] = l; const m = new Map(Object.values(this.box).flat().map(x => [x.id, x])); this.wire = [...m.values()].sort((a, b) => a.at - b.at); this.tapped(); this.on(); }, e => this.fail(e)));
      w(['to', -1]); w(['to', this.seat]); w(['from', this.seat]);
      for (const f of ['a', 'b']) this.off['d' + f] = this.B.watchList(`games/${this.gid}/deals`, [f, this.seat], l => { this['deals' + f] = l; this.gotDeals(); }, e => this.fail(e));
      await this.catchUp(); }
    else if (this.live) this.tick();
    this.on();
  }
  build() { const g = this.game; this.match = new Match({ seats: g.seats, seed: g.seed, mix: g.mix, all: g.all, rule: g.rule, years: g.years, hits: g.hits }); }
  async catchUp() { // replay every turn that is already open
    for (;;) { if (this.match.stage === 'over') return this.over(); const n = this.match.n; let t; try { t = await this.B.get(`games/${this.gid}/turns/${n}`); } catch (e) { return this.fail(e); } if (!t?.open) break; await this.take(n, t); }
    this.live = true; this.listen();
  }
  over() { this.live = false; if (this.game.status !== 'over') this.set({ status: 'over' }); this.on(); }
  async take(n, t) { // returns true if this browser had to rebuild itself
    while (this.flight) await this.flight; // my own last write must be settled first, accepted or not // read everyone's sealed orders and play the turn
    const mine = print(this.match.s), l = await this.B.list(`games/${this.gid}/turns/${n}/sealed`), inputs = {}, deals = []; let odd = 0, even = 0; if (!Object.keys(t.done).every(u => l.some(x => x.id === u))) throw new Error('Some orders are still on their way.'); // never play a turn with half the orders
    for (const x of l.sort((a, b) => a.seat - b.seat)) { if (this.uids[x.seat] !== x.id) continue; try { const j = JSON.parse(x.json); inputs[x.seat] = j.input; if (j.h !== undefined && j.h !== mine && x.seat !== this.seat) odd++; else if (j.h !== undefined && x.seat !== this.seat) even++; for (const d of j.deals || []) if (d.b === x.seat || (d.a === x.seat && this.game.seats[d.b]?.bot)) deals.push(tidy(d, d.no, d.tell)); } catch { /* unreadable orders count as missing */ } }
    if (odd > even && !(this.healed ||= new Set()).has(n)) { this.healed.add(n); this.heals = (this.heals || 0) + 1; console.warn('This browser drifted from the table. Replaying.'); this.live = false; this.reset(); this.offered = null; this.build(); await this.catchUp(); return true; }
    if (this.match.n === n) { this.match.apply({ inputs, deals }); this.reset(); this.tapped(); }
  }
  secs() { const f = SPEEDS[this.game.speed] ?? 1, m = this.match; if (!f) return 86400; return Math.max(45, Math.round(BASE[m.stage] * f + (!['chamber', 'gavel'].includes(m.stage) && m.s?.problems?.length ? 40 : 0))); }
  listen() {
    const n = this.match.n; this.off.turn?.(); this.turn = null; this.said1 = false; if (this.offered !== n) { this.offered = n; this.botOffers(); } this.gotDeals();
    const need = this.match.needs().map(i => this.uids[i]);
    this.off.turn = this.B.watch(`games/${this.gid}/turns/${n}`, async t => {
      if (this.match.n !== n) return; if (!t) { if (!this.made) { this.made = true; await this.try(this.B.startTurn(this.gid, n, { need, secs: this.secs(), open: false, done: {}, extra: {}, ready: {}, go: null })); this.made = false; } return; }
      if (!this.turn && !t.done[this.me.uid] && Math.abs(t.start - Date.now()) > 1500 && Object.keys(t.done).length === 0) this.skew = t.start - Date.now();
      this.turn = t; if (t.done[this.me.uid]) this.sealed = true;
      if (t.open && !this.taking) { this.taking = true; try { if (await this.take(n, t)) { this.taking = false; this.on(); return; } this.off.turn?.(); if (this.match.stage === 'over') this.over(); else this.listen(); } catch (e) { if (!/on their way|permission/.test(e.message + e.code)) this.fail(e); setTimeout(() => { if (this.match.n === n) this.listen(); }, 900); } this.taking = false; this.on(); return; }
      this.tick(); this.on();
    }, e => { this.fail(e); setTimeout(() => { if (this.live && this.match.n === n) this.listen(); }, 3000); });
  }
  get mustAct() { return !!this.turn?.need.includes(this.me.uid) && !this.sealed; }
  get waiting() { const t = this.turn; return t ? t.need.filter(u => !t.done[u] && !this.game.away[u]).map(u => this.uids.indexOf(u)) : []; }
  // Reading time: the clock for a turn starts when everyone has finished the last results, or after a minute.
  get began() { const t = this.turn; return !t ? null : t.go === undefined ? t.start : t.go ?? (this.noPause ? t.start + READ : null); }
  get reading() { const t = this.turn; return t && this.began == null ? t.need.filter(u => !t.ready[u] && !t.done[u] && !this.game.away[u]).map(u => this.uids.indexOf(u)) : []; }
  get readBy() { const t = this.turn; return t && this.began == null ? t.start - this.skew + READ : null; }
  ready() { const t = this.turn; if (!t || t.go !== null || t.ready[this.me.uid] || !t.need.includes(this.me.uid) || this.said1) return; this.said1 = true; this.B.patch(`games/${this.gid}/turns/${this.match.n}`, { [`ready.${this.me.uid}`]: true }).catch(() => { this.noPause = !this.turn?.go; }); }
  startClock() { if (this.starting2) return; this.starting2 = true; this.B.patch(`games/${this.gid}/turns/${this.match.n}`, { go: this.B.NOW }).catch(() => { if (Date.now() > (this.readBy ?? 1e18) + 4000) this.noPause = true; }).finally(() => { setTimeout(() => { this.starting2 = false; }, 700); }); }
  get deadline() { const t = this.turn; return t && this.began != null && this.game.speed !== 'off' ? this.began - this.skew + (t.secs + 60 * Object.keys(t.extra).length) * 1000 : null; }
  tick() { // anyone may open the turn once everyone has sealed or time is up
    const t = this.turn; if (!t || t.open || this.opening) return; if (this.began == null && (!this.reading.length || Date.now() > this.readBy)) this.startClock(); const late = this.deadline && Date.now() > this.deadline;
    if (late && this.mustAct && !this.auto) { this.auto = true; const x = this.draft?.(); Promise.resolve(x ? this.submit(x) : null).finally(() => { this.auto = false; }); return; }
    if (!this.waiting.length || (late && Date.now() > this.deadline + 2500)) { this.opening = true; this.B.patch(`games/${this.gid}/turns/${this.match.n}`, { open: true }).catch(() => {}).finally(() => { setTimeout(() => { this.opening = false; }, 800); }); }
  }
  gotDeals() { if (!this.match) return; const n = this.match.n, keep = this.inbox.filter(x => x.bot); this.inbox = [...keep, ...(this.dealsb || []).filter(d => d.n === n && d.state === 'asked' && !this.answered?.has(d.id))]; const bots = this.asks.filter(x => !x.id); this.asks = [...bots, ...(this.dealsa || []).filter(d => d.n === n)]; this.on(); }
  ask(o) { o = { ...o, a: this.seat, mine: o.mine ?? 0, theirs: o.theirs ?? 0 }; if (this.game.seats[o.b].bot) { const q = this.match.botSays(o.b, o), tell = q === 'tell'; o.state = q === true || q === 'yes' ? 'yes' : 'no'; this.asks.push(o); if (o.state === 'yes' || tell || threat(o)) { this.agreed.push(tidy(o, o.state !== 'yes', tell)); this.reseal(); } this.on(); } else this.try(this.B.set(`games/${this.gid}/deals/${id()}`, { ...o, n: this.match.n, state: 'asked' })); }
  said(o, yes, tell) { if (!o.bot) (this.answered ||= new Set()).add(o.id); if (!o.bot) this.try(this.B.patch(`games/${this.gid}/deals/${o.id}`, { state: yes ? 'yes' : 'no' })); if (yes || tell || threat(o)) this.reseal(); }
  reseal() { if (this.sealed && this.mineSent) this.submit(this.mineSent); }
  submit(input) { if (this.taking || this.turn?.open) return Promise.resolve(); const n = this.match.n; this.mineSent = input; this.sealed = true; this.on(); const p = this.B.seal(this.gid, n, this.me.uid, { seat: this.seat, json: JSON.stringify({ input, deals: this.agreed, h: print(this.match.s) }) }).then(() => { this.error = null; }).catch(e => { if (this.match.n !== n || this.turn?.open) return; this.sealed = false; this.fail(e); }).finally(() => { if (this.flight === p) this.flight = null; }); this.flight = p; return p; }
  more() { return this.try(this.B.patch(`games/${this.gid}/turns/${this.match.n}`, { [`extra.${this.me.uid}`]: true })); }
  tapped() { // someone is listening to me: their copy goes out quietly
    const s = this.match?.s; if (!s?.taps) return; for (const t of s.taps) if (t.of === this.seat && !this.match.bots[t.by]) for (const x of this.wire) { if (x.tap || x.to < 0 || x.year !== t.year || x.from === t.by || x.to === t.by) continue; const k = `t${x.id}${t.by}`; if ((this.sent ||= new Set()).has(k)) continue; this.sent.add(k); this.B.say(this.gid, k, { from: this.seat, to: t.by, text: x.text, year: x.year, tap: [x.from, x.to] }).catch(() => {}); }
  }
  say(text, to) { return this.try(this.B.say(this.gid, id(), { from: this.seat, to, text: text.slice(0, 280), year: this.match.s?.year ?? 0 })); }
  cover(i, on) { return this.set({ [`away.${this.uids[i]}`]: on ? true : this.B.DELETE }); }
  close() { Object.values(this.off).forEach(f => f?.()); this.off = {}; }
}
