// Datos de la colección. Todo vive en el teléfono, en IndexedDB (aguanta muchas fotos; localStorage no).
// En memoria (S) está todo menos las fotos mismas: esas se leen recién cuando se van a mostrar (fotos.js).
//
// Almacenes:  plants  { id, no, name, nick, sci, cat, place, gotAt 'AAAA-MM-DD', origin, notes, fav, main, fromWish, createdAt, updatedAt }
//             wishes  { id, name, cat, prio 1-3, seen, note, photo, createdAt, updatedAt }
//             photos  { id, owner (planta o deseo), at (fecha de la foto), note, w, h, addedAt, credit? }
//             blobs   '<idFoto>:full' y '<idFoto>:thumb' → la imagen (JPEG)
//             meta    'main' → { nextNo, lastBackup }   'sync' → { uid, lastPull } (de qué cuenta es este teléfono)
//             outbox  '<tipo>/<id>' → { kind, id, op: 'put' | 'del' }: cambios que faltan subir a la nube
//                     (tipo: plants, wishes, photos, files = las imágenes de una foto, meta). Se suben en sync.js.
import { uid } from './util.js';

export const CATS = [
  { id: 'flor', name: 'Flor', color: '#d4577f' },
  { id: 'suculenta', name: 'Suculenta', color: '#79a070' },
  { id: 'cactus', name: 'Cactus', color: '#5a8a35' },
  { id: 'helecho', name: 'Helecho', color: '#2f7a5c' },
  { id: 'arbol', name: 'Árbol', color: '#7b6a2e' },
  { id: 'arbusto', name: 'Arbusto', color: '#7d68a8' },
  { id: 'hierba', name: 'Hierba', color: '#8fa63a' },
  { id: 'frutal', name: 'Frutal', color: '#e0802c' },
  { id: 'trepadora', name: 'Trepadora', color: '#3f8f9c' },
  { id: 'enredadera', name: 'Enredadera', color: '#4a72b0' },
  { id: 'otra', name: 'Otra', color: '#a07656' },
];
export const catOf = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];

export const ORIGINS = [
  { id: 'compra', name: 'La compré', icon: 'bag' },
  { id: 'regalo', name: 'Me la regalaron', icon: 'gift' },
  { id: 'esqueje', name: 'De un esqueje o semilla', icon: 'sprout' },
  { id: 'otro', name: 'De otra forma', icon: 'leaf' },
];
export const originOf = id => ORIGINS.find(o => o.id === id) || null;

export const PRIOS = [
  { id: 3, name: '¡Me muero por tenerla!' },
  { id: 2, name: 'La quiero' },
  { id: 1, name: 'Algún día' },
];
export const prioOf = id => PRIOS.find(p => p.id === id) || PRIOS[1];

// Lugares que se ofrecen al escribir dónde vive (más los que ella ya usó)
export const PLACES = ['Living', 'Terraza', 'Jardín', 'Cocina', 'Dormitorio', 'Comedor', 'Baño', 'Balcón', 'Patio', 'Entrada'];

export const S = { plants: [], wishes: [], photos: [], meta: { nextNo: 1, lastBackup: null } };

// ---------- IndexedDB ----------
const DB_NAME = 'plantadex', MAIN = 'main';
const STORES = ['plants', 'wishes', 'photos', 'blobs', 'meta', 'outbox'];
const DATA = ['plants', 'wishes', 'photos', 'blobs', 'meta'];
let conn = null;
function openDb() {
  return conn || (conn = new Promise((ok, fail) => {
    const r = indexedDB.open(DB_NAME, 2);
    r.onupgradeneeded = e => {
      const d = r.result;
      if (e.oldVersion < 1) {
        for (const s of ['plants', 'wishes', 'photos']) d.createObjectStore(s, { keyPath: 'id' });
        d.createObjectStore('blobs');
        d.createObjectStore('meta');
      }
      if (e.oldVersion < 2) d.createObjectStore('outbox');   // v2: cuentas y nube
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
    r.onblocked = () => fail(new Error('blocked'));
  }));
}
// Una transacción de escritura: o se guarda todo o nada
async function tx(stores, fn) {
  const d = await openDb();
  return new Promise((ok, fail) => {
    const t = d.transaction(stores, 'readwrite');
    const st = Object.fromEntries(stores.map(n => [n, t.objectStore(n)]));
    t.oncomplete = () => ok();
    t.onerror = () => fail(t.error);
    t.onabort = () => fail(t.error || new Error('abort'));
    fn(st);
  });
}
async function read(store, fn) {
  const d = await openDb();
  return new Promise((ok, fail) => {
    const q = fn(d.transaction(store).objectStore(store));
    q.onsuccess = () => ok(q.result);
    q.onerror = () => fail(q.error);
  });
}
export const getBlob = key => read('blobs', st => st.get(key));
export const putBlob = (key, blob) => tx(['blobs'], st => st.blobs.put(blob, key));
export const getRecord = (kind, id) => read(kind, st => st.get(id));

// ---------- Cambios pendientes de subir ----------
// Cada cambio queda anotado en la misma transacción que lo guarda: si no hay internet, se sube después.
let onChange = () => {};
export const setChangeHook = fn => { onChange = fn; };
let seq = 0;
const mark = (st, kind, id, op = 'put') => st.outbox.put({ kind, id, op, v: `${Date.now()}-${seq++}` }, `${kind}/${id}`);
const markPhotos = (st, metas, op = 'put') => metas.forEach(m => { mark(st, 'photos', m.id, op); mark(st, 'files', m.id, op); });
const markIds = (st, ids, op) => ids.forEach(id => { mark(st, 'photos', id, op); mark(st, 'files', id, op); });
async function write(stores, fn) { await tx([...stores, 'outbox'], fn); onChange(); }
export const pending = () => read('outbox', st => st.getAll());
export const pendingKeys = () => read('outbox', st => st.getAllKeys());
// Se borra solo si no volvió a cambiar mientras se subía (v distinto = hay un cambio más nuevo por subir)
export const clearPending = (key, v) => tx(['outbox'], st => {
  const q = st.outbox.get(key);
  q.onsuccess = () => { if (q.result && q.result.v === v) st.outbox.delete(key); };
});
export const getSync = () => read('meta', st => st.get('sync'));
export const setSync = v => tx(['meta'], st => st.meta.put(v, 'sync'));

export async function loadAll() {
  const [plants, wishes, photos, meta] = await Promise.all([
    read('plants', st => st.getAll()), read('wishes', st => st.getAll()),
    read('photos', st => st.getAll()), read('meta', st => st.get(MAIN)),
  ]);
  Object.assign(S, { plants, wishes, photos, meta: { nextNo: 1, lastBackup: null, ...(meta || {}) } });
  const top = plants.reduce((m, p) => Math.max(m, p.no || 0), 0);
  if (S.meta.nextNo <= top) S.meta.nextNo = top + 1;
}

const now = () => new Date().toISOString();
const replaceIn = (arr, x) => { const i = arr.findIndex(y => y.id === x.id); if (i < 0) arr.push(x); else arr[i] = x; };
// credit: autor y licencia, si la foto vino de internet (fotos de referencia de los deseos)
const photoMeta = (ph, owner) => ({ id: uid(), owner, at: ph.at, note: ph.note || '', w: ph.w, h: ph.h, addedAt: now(), ...(ph.credit ? { credit: ph.credit } : {}) });
function putPhotos(st, list, metas) {
  metas.forEach((m, i) => {
    st.photos.put(m);
    st.blobs.put(list[i].full, `${m.id}:full`);
    st.blobs.put(list[i].thumb, `${m.id}:thumb`);
  });
}
function dropPhotos(st, ids) {
  for (const id of ids) { st.photos.delete(id); st.blobs.delete(`${id}:full`); st.blobs.delete(`${id}:thumb`); }
}
// Pide al navegador que no borre los datos si el teléfono se queda sin espacio
const keepSafe = () => { try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* no se puede */ } };

// ---------- Plantas ----------
// El número (N.º) se da al agregarla y nunca cambia, aunque se borren otras
export async function addPlant(data, photos = []) {
  const p = { id: uid(), no: S.meta.nextNo, fav: false, createdAt: now(), ...data, main: null, updatedAt: now() };
  const metas = photos.map(ph => photoMeta(ph, p.id));
  if (metas.length) p.main = metas[0].id;
  const meta = { ...S.meta, nextNo: p.no + 1 };
  await write(['plants', 'photos', 'blobs', 'meta'], st => {
    st.plants.put(p); st.meta.put(meta, MAIN); putPhotos(st, photos, metas);
    mark(st, 'plants', p.id); mark(st, 'meta', MAIN); markPhotos(st, metas);
  });
  S.plants.push(p);
  S.photos.push(...metas);
  S.meta = meta;
  keepSafe();
  return p;
}
export async function savePlant(p) {
  p.updatedAt = now();
  await write(['plants'], st => { st.plants.put(p); mark(st, 'plants', p.id); });
  replaceIn(S.plants, p);
}
export async function deletePlant(id) {
  const ids = S.photos.filter(ph => ph.owner === id).map(ph => ph.id);
  await write(['plants', 'photos', 'blobs'], st => { st.plants.delete(id); dropPhotos(st, ids); mark(st, 'plants', id, 'del'); markIds(st, ids, 'del'); });
  S.plants = S.plants.filter(p => p.id !== id);
  S.photos = S.photos.filter(ph => ph.owner !== id);
  return ids;
}

// ---------- Fotos ----------
export async function addPhotos(owner, list) {
  const metas = list.map(ph => photoMeta(ph, owner));
  await write(['photos', 'blobs'], st => { putPhotos(st, list, metas); markPhotos(st, metas); });
  S.photos.push(...metas);
  keepSafe();
  return metas;
}
export async function savePhoto(m) {
  await write(['photos'], st => { st.photos.put(m); mark(st, 'photos', m.id); });
  replaceIn(S.photos, m);
}
export async function deletePhoto(id) {
  await write(['photos', 'blobs'], st => { dropPhotos(st, [id]); markIds(st, [id], 'del'); });
  S.photos = S.photos.filter(ph => ph.id !== id);
}
// Fotos de una planta, de la más antigua a la más nueva
export const photosOf = owner => S.photos.filter(ph => ph.owner === owner)
  .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
// Foto principal: la elegida, o si no hay, la más nueva
export function mainPhoto(p) {
  const list = photosOf(p.id);
  return list.find(ph => ph.id === p.main) || list[list.length - 1] || null;
}

// ---------- Deseos ----------
// photo: foto nueva (reemplaza la que tenía); removePhoto: quitarle la foto
export async function saveWish(w, photo = null, removePhoto = false) {
  const old = (photo || removePhoto) && w.photo ? [w.photo] : [];
  const metas = photo ? [photoMeta(photo, w.id)] : [];
  const next = { ...w, photo: photo ? metas[0].id : removePhoto ? null : w.photo || null, updatedAt: now() };
  await write(['wishes', 'photos', 'blobs'], st => {
    st.wishes.put(next); dropPhotos(st, old); if (photo) putPhotos(st, [photo], metas);
    mark(st, 'wishes', next.id); markIds(st, old, 'del'); markPhotos(st, metas);
  });
  replaceIn(S.wishes, next);
  S.photos = S.photos.filter(ph => !old.includes(ph.id)).concat(metas);
  return next;
}
export async function deleteWish(id) {
  const ids = S.photos.filter(ph => ph.owner === id).map(ph => ph.id);
  await write(['wishes', 'photos', 'blobs'], st => { st.wishes.delete(id); dropPhotos(st, ids); mark(st, 'wishes', id, 'del'); markIds(st, ids, 'del'); });
  S.wishes = S.wishes.filter(w => w.id !== id);
  S.photos = S.photos.filter(ph => ph.owner !== id);
  return ids;
}
// Primero las que más quiere; entre iguales, la más antigua
export const sortedWishes = () => [...S.wishes].sort((a, b) => (b.prio || 0) - (a.prio || 0) || (a.createdAt < b.createdAt ? -1 : 1));
export const wishPhoto = w => (w.photo && S.photos.find(ph => ph.id === w.photo)) || null;

// ---------- Copia de respaldo ----------
export async function markBackup() {
  const meta = { ...S.meta, lastBackup: now() };
  await tx(['meta'], st => st.meta.put(meta, MAIN));
  S.meta = meta;
}
export const exportData = () => ({ meta: S.meta, plants: S.plants, wishes: S.wishes, photos: S.photos });
// Restaurar: reemplaza todo por lo de la copia. blobs: Map '<id>:full' / '<id>:thumb' → imagen
export async function replaceAll(data, blobs) {
  const sync = await getSync();
  const photos = data.photos.filter(ph => blobs.has(`${ph.id}:full`) && blobs.has(`${ph.id}:thumb`));
  const keep = new Set([...data.plants, ...data.wishes, ...photos].map(x => x.id));
  await write(DATA, st => {
    // Lo que había y ya no está se borra también de la nube; lo de la copia se sube completo
    S.plants.forEach(p => keep.has(p.id) || mark(st, 'plants', p.id, 'del'));
    S.wishes.forEach(w => keep.has(w.id) || mark(st, 'wishes', w.id, 'del'));
    markIds(st, S.photos.filter(ph => !keep.has(ph.id)).map(ph => ph.id), 'del');
    data.plants.forEach(p => mark(st, 'plants', p.id));
    data.wishes.forEach(w => mark(st, 'wishes', w.id));
    markPhotos(st, photos);
    mark(st, 'meta', MAIN);
    for (const s of DATA) st[s].clear();
    if (sync) st.meta.put(sync, 'sync');
    data.plants.forEach(p => st.plants.put(p));
    data.wishes.forEach(w => st.wishes.put(w));
    photos.forEach(ph => st.photos.put(ph));
    for (const [k, b] of blobs) st.blobs.put(b, k);
    st.meta.put({ ...(data.meta || {}), lastBackup: data.meta?.lastBackup || now() }, MAIN);
  });
  await loadAll();
  keepSafe();
}

// ---------- Nube (sync.js) ----------
const clean = ({ _at, _del, ...r }) => r;
// Cambios que llegaron de la nube. No se pisa lo que este teléfono todavía no sube (está en outbox).
// Devuelve los id de fotos borradas, para olvidar sus imágenes en pantalla.
export async function applyRemote(ch) {
  const busy = new Set(await pendingKeys()), free = (k, id) => !busy.has(`${k}/${id}`), dropped = [];
  await tx(DATA, st => {
    for (const kind of ['plants', 'wishes', 'photos']) {
      for (const d of ch[kind] || []) {
        if (!free(kind, d.id)) continue;
        if (!d._del) { st[kind].put(clean(d)); continue; }
        st[kind].delete(d.id);
        if (kind === 'photos') { st.blobs.delete(`${d.id}:full`); st.blobs.delete(`${d.id}:thumb`); dropped.push(d.id); }
      }
    }
    const m = (ch.meta || []).find(x => x.id === MAIN);
    if (m && free('meta', MAIN)) st.meta.put({ ...S.meta, nextNo: Math.max(S.meta.nextNo, m.nextNo || 1) }, MAIN);
  });
  await loadAll();
  return dropped;
}
// Todo lo de este teléfono queda pendiente de subir (al conectar el teléfono a una cuenta)
export async function markEverything() {
  await write(['meta'], st => {
    S.plants.forEach(p => mark(st, 'plants', p.id));
    S.wishes.forEach(w => mark(st, 'wishes', w.id));
    markPhotos(st, S.photos);
    mark(st, 'meta', MAIN);
  });
}
// Juntar con una cuenta que ya tiene plantas: las de este teléfono siguen numerándose después de las de la cuenta
export async function renumberFrom(start) {
  const list = [...S.plants].sort((a, b) => a.no - b.no);
  list.forEach((p, i) => { p.no = start + i; });
  const meta = { ...S.meta, nextNo: start + list.length };
  await tx(['plants', 'meta'], st => { list.forEach(p => st.plants.put(p)); st.meta.put(meta, MAIN); });
  S.meta = meta;
}
// Borrar todo lo de este teléfono (al cerrar sesión o al usar solo lo de la cuenta)
export async function wipeLocal() {
  await tx(STORES, st => { for (const s of STORES) st[s].clear(); });
  Object.assign(S, { plants: [], wishes: [], photos: [], meta: { nextNo: 1, lastBackup: null } });
}
