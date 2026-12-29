// The real back end: Google sign-in and Firestore. fake.js has the same shape for tests.
import * as F from './fb.js';
import { firebaseConfig } from './config.js';
const app = F.initializeApp(firebaseConfig), auth = F.getAuth(app), db = F.getFirestore(app);
const ref = p => F.doc(db, ...p.split('/')), col = p => F.collection(db, ...p.split('/'));
const plain = d => { const o = d.data({ serverTimestamps: 'estimate' }); for (const k of ['start', 'at', 'go']) if (o?.[k]?.toMillis) o[k] = o[k].toMillis(); return o; };
const conv = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === DELETE ? F.deleteField() : v === NOW ? F.serverTimestamp() : v]));
export const DELETE = Symbol('delete'), NOW = Symbol('now');
export default {
  kind: 'firebase', DELETE, NOW,
  onUser(cb) { F.getRedirectResult(auth).catch(() => {}); F.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, name: (u.displayName || 'Player').split(' ')[0] } : null)); },
  async signIn() { const p = new F.GoogleAuthProvider(); try { await F.signInWithPopup(auth, p); } catch (e) { if (e.code === 'auth/popup-blocked') await F.signInWithRedirect(auth, p); else if (!/closed|cancelled/.test(e.code || '')) throw e; } },
  signOut: () => F.signOut(auth),
  async get(p) { const d = await F.getDocFromServer(ref(p)); return d.exists() ? plain(d) : null; },
  async list(p, w) { const s = await F.getDocsFromServer(w ? F.query(col(p), F.where(w[0], '==', w[1])) : col(p)); if (/sealed$/.test(p) && s.docs.some(d => d.metadata.hasPendingWrites)) throw new Error('Some orders are still on their way.'); return s.docs.map(d => ({ id: d.id, ...plain(d) })); },
  async findLobby(code) { const s = await F.getDocs(F.query(col('games'), F.where('code', '==', code), F.limit(1))); return s.empty ? null : { id: s.docs[0].id, ...plain(s.docs[0]) }; },
  // an "open" that the server hasn't confirmed yet doesn't count
  watch: (p, cb, bad) => F.onSnapshot(ref(p), { includeMetadataChanges: true }, d => { const v = d.exists() ? plain(d) : null; if (v?.open && d.metadata.hasPendingWrites) return; cb(v); }, bad),
  watchList: (p, w, cb, bad) => F.onSnapshot(F.query(col(p), F.where(w[0], '==', w[1])), s => cb(s.docs.map(d => ({ id: d.id, ...plain(d) }))), bad),
  set: (p, v) => F.setDoc(ref(p), v),
  patch: (p, f) => F.updateDoc(ref(p), conv(f)),
  startTurn: (g, n, v) => F.runTransaction(db, async t => { const r = ref(`games/${g}/turns/${n}`); if (!(await t.get(r)).exists()) t.set(r, { ...v, start: F.serverTimestamp() }); }),
  seal: (g, n, uid, v) => { const b = F.writeBatch(db); b.set(ref(`games/${g}/turns/${n}/sealed/${uid}`), v); b.update(ref(`games/${g}/turns/${n}`), { [`done.${uid}`]: true }); return b.commit(); },
  say: (g, id, v) => F.setDoc(ref(`games/${g}/wire/${id}`), { ...v, at: F.serverTimestamp() }),
};
