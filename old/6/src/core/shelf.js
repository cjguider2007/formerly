// What a player has unlocked: kept in this browser, and with their account once they sign in.
import { WARDROBE, EYEWEAR, MARKS, BEARDS } from '../art/wardrobe.js';
const POSTS = ['treasury', 'foreign', 'war', 'interior'].map(j => `did-${j}`), KEY = 'formerly-shelf', PATH = u => `users/${u}/games/_wardrobe`; // it sits in the player's own private list, which only they can read or write
export const ITEMS = new Map([...Object.entries(WARDROBE).flatMap(([job, l]) => l.map(w => [w.id, { ...w, kind: 'outfit', job }])), ...EYEWEAR.map(w => [w.id, { ...w, kind: 'wear' }]), ...MARKS.map(w => [w.id, { ...w, kind: 'mark' }]), ...BEARDS.map(w => [w.id, { ...w, kind: 'beard' }])]);
const known = id => ITEMS.has(id) || POSTS.includes(id);
export class Shelf { // got: { id: the game it was first earned in }
  constructor(store = globalThis.localStorage) { this.store = store; this.got = {}; try { this.merge(JSON.parse(store.getItem(KEY))?.got); } catch { /* start empty */ } }
  merge(o) { let n = 0; if (o && typeof o === 'object') for (const [k, g] of Object.entries(o)) if (known(k) && !(k in this.got)) { this.got[k] = String(g).slice(0, 40); n++; } if (POSTS.every(k => k in this.got) && !('pince' in this.got)) { this.got.pince = this.got[POSTS[3]]; n++; } return n; }
  has(id) { return id in this.got; }
  count() { return [...ITEMS.values()].filter(w => w.how && !w.later && this.has(w.id)).length; }
  get size() { return [...ITEMS.values()].filter(w => w.how && !w.later).length; }
  // ids earned at turn n of a game that this player had never earned before that game
  fresh(won, game, n) { const l = [...won].filter(([id, t]) => t === n && this.got[id] === game && ITEMS.has(id)).map(([id]) => ITEMS.get(id)); if ([...won].some(([id, t]) => t === n && POSTS.includes(id) && this.got[id] === game) && this.got.pince === game && !l.some(w => w.id === 'pince') && this.pinceAt === `${game}:${n}`) l.push(ITEMS.get('pince')); return l; }
  earn(won, game) { // won: Map of id to the turn it happened
    const had = this.has('pince'); let k = 0; for (const [id, n] of won) { if (!known(id) || id in this.got) continue; this.got[id] = game; k++; if (!had && !this.has('pince') && POSTS.every(x => x in this.got)) { this.got.pince = game; this.pinceAt = `${game}:${n}`; } }
    if (k) { this.keep(); this.push(); } return k; }
  keep() { try { this.store.setItem(KEY, JSON.stringify({ got: this.got })); } catch { /* fine */ } }
  async sign(B, user) { this.B = B; this.user = user; try { const d = await B.get(PATH(user.uid)); const before = Object.keys(this.got).length; this.merge(d?.got); if (Object.keys(this.got).length !== before) this.keep(); if (Object.keys(this.got).length > Object.keys(d?.got || {}).length) await this.push(); return d; } catch (e) { console.warn('Unlocks are saved in this browser only for now.', e); return null; } }
  async push(more = {}) { if (!this.user) return; try { await this.B.set(PATH(this.user.uid), { at: 0, got: this.got, ...this.extra, ...more }); this.extra = { ...this.extra, ...more }; } catch (e) { console.warn(e); } }
}
