// Nube falsa para probar en el computador (se usa con ?fake): mismas funciones que nube.js,
// pero todo queda en este navegador (IndexedDB "plantadex-nube-falsa"). Las cuentas son de mentira.
// Para simular otro teléfono: borrar la base "plantadex" y entrar con la misma cuenta.
let conn = null;
const db = () => conn || (conn = new Promise((ok, fail) => {
  const r = indexedDB.open('plantadex-nube-falsa', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
}));
const kv = async (mode, fn) => { const d = await db(); return new Promise((ok, fail) => {
  const t = d.transaction('kv', mode), q = fn(t.objectStore('kv'));
  t.oncomplete = () => ok(q?.result); t.onerror = () => fail(t.error);
}); };
const get = k => kv('readonly', s => s.get(k));
const set = (k, v) => kv('readwrite', s => s.put(v, k));
const del = k => kv('readwrite', s => s.delete(k));
const wait = () => new Promise(r => setTimeout(r, 150));   // como si fuera por internet
const err = code => Object.assign(new Error(code), { code });

let listener = () => {};
const SESSION = 'plantadex-fake-session';
const current = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch (e) { return null; } };
export function onUser(cb) { listener = cb; setTimeout(() => cb(current()), 50); }
export async function register(email, password, name) {
  await wait();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err('auth/invalid-email');
  if (password.length < 6) throw err('auth/weak-password');
  if (await get(`user:${email}`)) throw err('auth/email-already-in-use');
  const u = { uid: `u${Date.now().toString(36)}`, email, name: name || '' };
  await set(`user:${email}`, { ...u, password });
  localStorage.setItem(SESSION, JSON.stringify(u)); listener(u);
}
export async function login(email, password) {
  await wait();
  const u = await get(`user:${email}`);
  if (!u || u.password !== password) throw err('auth/invalid-credential');
  const { password: _, ...pub } = u;
  localStorage.setItem(SESSION, JSON.stringify(pub)); listener(pub);
}
export async function resetPassword(email) { await wait(); if (!(await get(`user:${email}`))) throw err('auth/user-not-found'); }
export async function logout() { localStorage.removeItem(SESSION); listener(null); }

let clock = 0;
export async function put(uid, kind, id, rec) {
  await wait();
  const at = Math.max(Date.now(), clock + 1); clock = at;
  await set(`doc:${uid}/${kind}/${id}`, rec ? { ...JSON.parse(JSON.stringify(rec)), _at: at } : { _del: true, _at: at });
}
export async function changesSince(uid, since) {
  await wait();
  const out = { maxAt: since, plants: [], wishes: [], photos: [], meta: [] };
  const all = await kv('readonly', s => s.getAll(IDBKeyRange.bound(`doc:${uid}/`, `doc:${uid}/￿`)));
  const keys = await kv('readonly', s => s.getAllKeys(IDBKeyRange.bound(`doc:${uid}/`, `doc:${uid}/￿`)));
  keys.forEach((k, i) => {
    const [, kind, id] = k.slice(4).split('/'), d = all[i];
    if (d._at > since) { out[kind].push({ ...d, id }); out.maxAt = Math.max(out.maxAt, d._at); }
  });
  return out;
}
export async function uploadFiles(uid, id, full, thumb) { await wait(); await set(`file:${uid}/${id}:full`, full); await set(`file:${uid}/${id}:thumb`, thumb); }
export async function deleteFiles(uid, id) { await del(`file:${uid}/${id}:full`); await del(`file:${uid}/${id}:thumb`); }
export async function downloadFile(uid, id, size) { await wait(); return (await get(`file:${uid}/${id}:${size}`)) || null; }
