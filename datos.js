// Datos de la colección. Todo vive en el teléfono, en IndexedDB (aguanta muchas fotos; localStorage no).
// En memoria (S) está todo menos las fotos mismas: esas se leen recién cuando se van a mostrar (fotos.js).
//
// Almacenes:  plants  { id, no, name, nick, sci, cat, place, gotAt 'AAAA-MM-DD', origin, notes, fav, main, fromWish, createdAt, updatedAt }
//             wishes  { id, name, cat, prio 1-3, seen, note, photo, createdAt, updatedAt }
//             photos  { id, owner (planta o deseo), at (fecha de la foto), note, w, h, addedAt, credit? }
//             blobs   '<idFoto>:full' y '<idFoto>:thumb' → la imagen (JPEG)
//             meta    'main' → { nextNo, lastBackup }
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
const STORES = ['plants', 'wishes', 'photos', 'blobs', 'meta'];
let conn = null;
function openDb() {
  return conn || (conn = new Promise((ok, fail) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of ['plants', 'wishes', 'photos']) d.createObjectStore(s, { keyPath: 'id' });
      d.createObjectStore('blobs');
      d.createObjectStore('meta');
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
  await tx(['plants', 'photos', 'blobs', 'meta'], st => { st.plants.put(p); st.meta.put(meta, MAIN); putPhotos(st, photos, metas); });
  S.plants.push(p);
  S.photos.push(...metas);
  S.meta = meta;
  keepSafe();
  return p;
}
export async function savePlant(p) {
  p.updatedAt = now();
  await tx(['plants'], st => st.plants.put(p));
  replaceIn(S.plants, p);
}
export async function deletePlant(id) {
  const ids = S.photos.filter(ph => ph.owner === id).map(ph => ph.id);
  await tx(['plants', 'photos', 'blobs'], st => { st.plants.delete(id); dropPhotos(st, ids); });
  S.plants = S.plants.filter(p => p.id !== id);
  S.photos = S.photos.filter(ph => ph.owner !== id);
  return ids;
}

// ---------- Fotos ----------
export async function addPhotos(owner, list) {
  const metas = list.map(ph => photoMeta(ph, owner));
  await tx(['photos', 'blobs'], st => putPhotos(st, list, metas));
  S.photos.push(...metas);
  keepSafe();
  return metas;
}
export async function savePhoto(m) {
  await tx(['photos'], st => st.photos.put(m));
  replaceIn(S.photos, m);
}
export async function deletePhoto(id) {
  await tx(['photos', 'blobs'], st => dropPhotos(st, [id]));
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
  await tx(['wishes', 'photos', 'blobs'], st => { st.wishes.put(next); dropPhotos(st, old); if (photo) putPhotos(st, [photo], metas); });
  replaceIn(S.wishes, next);
  S.photos = S.photos.filter(ph => !old.includes(ph.id)).concat(metas);
  return next;
}
export async function deleteWish(id) {
  const ids = S.photos.filter(ph => ph.owner === id).map(ph => ph.id);
  await tx(['wishes', 'photos', 'blobs'], st => { st.wishes.delete(id); dropPhotos(st, ids); });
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
  const photos = data.photos.filter(ph => blobs.has(`${ph.id}:full`) && blobs.has(`${ph.id}:thumb`));
  await tx(STORES, st => {
    for (const s of Object.values(st)) s.clear();
    data.plants.forEach(p => st.plants.put(p));
    data.wishes.forEach(w => st.wishes.put(w));
    photos.forEach(ph => st.photos.put(ph));
    for (const [k, b] of blobs) st.blobs.put(b, k);
    st.meta.put({ ...(data.meta || {}), lastBackup: data.meta?.lastBackup || now() }, MAIN);
  });
  await loadAll();
  keepSafe();
}
