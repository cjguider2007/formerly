// Test back end: talks to tools/mock/server.js, which enforces the real firestore.rules. Opened with ?fake=name.
const me = new URLSearchParams(location.search).get('fake');
export const DELETE = { __del: 1 };
const api = async (op, b) => { const r = await fetch('/api/' + op, { method: 'POST', body: JSON.stringify({ ...b, uid: me }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j.v; };
const poll = (f, cb, bad) => { let on = true, last; (async () => { while (on) { try { const v = await f(), s = JSON.stringify(v); if (on && s !== last) { last = s; cb(v); } } catch (e) { on = false; bad?.(e); } await new Promise(r => setTimeout(r, 120)); } })(); return () => { on = false; }; };
export default {
  kind: 'fake', DELETE, onUser(cb) { setTimeout(() => cb({ uid: me, name: me }), 0); }, async signIn() {}, async signOut() {},
  get: p => api('get', { p }), list: (p, w) => api('list', { p, w }), async findLobby(code) { return (await api('list', { p: 'games', w: ['code', code] }))[0] || null; },
  watch: (p, cb, bad) => poll(() => api('get', { p }), cb, bad), watchList: (p, w, cb, bad) => poll(() => api('list', { p, w }), cb, bad),
  set: (p, v) => api('write', { l: [{ p, v }] }), patch: (p, f) => api('write', { l: [{ p, f }] }),
  startTurn: (g, n, v) => api('write', { l: [{ p: `games/${g}/turns/${n}`, v: { ...v, start: { __now: 1 } }, once: 1 }] }),
  seal: (g, n, uid, v) => api('write', { l: [{ p: `games/${g}/turns/${n}/sealed/${uid}`, v }, { p: `games/${g}/turns/${n}`, f: { [`done.${uid}`]: true } }] }),
  say: (g, id, v) => api('write', { l: [{ p: `games/${g}/wire/${id}`, v: { ...v, at: { __now: 1 } } }] }),
};
