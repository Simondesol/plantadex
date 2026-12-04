// Guardar en la nube: sube lo pendiente (outbox de datos.js) y baja lo que cambió en otro teléfono.
// La app sigue funcionando sin internet: todo vive en el teléfono y esto se pone al día cuando hay conexión.
// Fotos: se suben apenas se puede; en un teléfono nuevo se bajan recién cuando se van a mostrar (fotos.js).
import * as D from './datos.js';
import { setRemoteFetch, forgetPhotos } from './fotos.js';
import { refresh } from './ui.js';

let cloud = null, user = null, running = false, again = false, timer = null;
// status: off (sin cuenta) | syncing | ok | offline | error
export const state = { status: 'off', pending: 0, lastOk: null };
const watchers = new Set();
export const onStatus = fn => { watchers.add(fn); return () => watchers.delete(fn); };
const emit = () => watchers.forEach(fn => fn(state));
const setStatus = s => { state.status = s; emit(); };

export function start(c, u) {
  cloud = c; user = u;
  D.setChangeHook(() => schedule());
  setRemoteFetch(download);
  schedule(0);
}
export function stop() {
  user = null;
  clearTimeout(timer);
  D.setChangeHook(() => {});
  setRemoteFetch(null);
  state.status = 'off'; state.pending = 0; emit();
}
addEventListener('online', () => schedule(0));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(0); });

export function schedule(ms = 1200) {
  if (!user) return;
  clearTimeout(timer);
  timer = setTimeout(run, ms);
}
// Ponerse al día ahora y esperar a que termine (al cerrar sesión, al conectar la cuenta)
export async function syncNow() {
  clearTimeout(timer);
  while (running) await new Promise(r => setTimeout(r, 200));
  return run();
}

async function run() {
  if (!user) return false;
  if (running) { again = true; return false; }
  running = true;
  let ok = false;
  try {
    if (!navigator.onLine) { setStatus('offline'); return false; }
    setStatus('syncing');
    await push();
    await pull();
    state.lastOk = Date.now();
    setStatus('ok');
    ok = true;
  } catch (e) {
    console.error('sync', e);
    setStatus(navigator.onLine ? 'error' : 'offline');
    timer = setTimeout(run, 30000);   // reintentar en un rato
  } finally {
    running = false;
    if (again) { again = false; schedule(300); }
  }
  return ok;
}

// Subir: primero las imágenes, después los datos (así otro teléfono nunca ve una foto sin imagen)
async function push() {
  const items = (await D.pending()).sort((a, b) => (a.kind === 'files' ? 0 : 1) - (b.kind === 'files' ? 0 : 1));
  state.pending = items.length; emit();
  for (const it of items) {
    const key = `${it.kind}/${it.id}`, uid = user?.uid;
    if (!uid) return;
    if (it.kind === 'files') {
      if (it.op === 'del') await cloud.deleteFiles(uid, it.id);
      else {
        const [full, thumb] = await Promise.all([D.getBlob(`${it.id}:full`), D.getBlob(`${it.id}:thumb`)]);
        if (full && thumb) await cloud.uploadFiles(uid, it.id, full, thumb);
      }
    } else if (it.kind === 'meta') {
      await cloud.put(uid, 'meta', it.id, { nextNo: D.S.meta.nextNo });
    } else {
      await cloud.put(uid, it.kind, it.id, it.op === 'del' ? null : (await D.getRecord(it.kind, it.id)) || null);
    }
    await D.clearPending(key, it.v);
    state.pending = Math.max(0, state.pending - 1); emit();
  }
}

// Bajar lo que cambió desde la última vez
async function pull() {
  const sync = await D.getSync(), since = sync?.uid === user.uid ? sync.lastPull || 0 : 0;
  const ch = await cloud.changesSince(user.uid, since);
  const n = ['plants', 'wishes', 'photos', 'meta'].reduce((a, k) => a + (ch[k]?.length || 0), 0);
  if (n) {
    forgetPhotos(await D.applyRemote(ch));
    refresh();
  }
  await D.setSync({ uid: user.uid, lastPull: ch.maxAt });
}

// Bajar la imagen de una foto que este teléfono no tiene (de a pocas a la vez)
let active = 0;
const queue = [];
function download(id, size) {
  return new Promise((ok, fail) => {
    queue.push({ id, size, ok, fail });
    next();
  });
}
function next() {
  while (active < 4 && queue.length) {
    const job = queue.shift();
    active++;
    (user && navigator.onLine ? cloud.downloadFile(user.uid, job.id, job.size) : Promise.resolve(null))
      .then(job.ok, job.fail)
      .finally(() => { active--; next(); });
  }
}

// ---------- Conectar este teléfono a una cuenta ----------
// Devuelve qué hay en cada lado para decidir: { cloudPlants, cloudMaxNo, localCount }
export async function inspect(c, u) {
  const ch = await c.changesSince(u.uid, 0);
  const alive = (ch.plants || []).filter(p => !p._del);
  const live = k => (ch[k] || []).filter(x => !x._del).length;
  return {
    cloudCount: alive.length + live('wishes'),
    cloudMaxNo: Math.max(0, ...alive.map(p => p.no || 0), ...(ch.meta || []).map(m => (m.nextNo || 1) - 1)),
    localCount: D.S.plants.length + D.S.wishes.length,
  };
}
// mode: 'upload' (la cuenta está vacía), 'download' (este teléfono está vacío o se usa solo lo de la cuenta), 'merge'
export async function link(c, u, mode, info) {
  if (mode === 'download') await D.wipeLocal();
  if (mode === 'merge') await D.renumberFrom(info.cloudMaxNo + 1);
  if (mode !== 'download') await D.markEverything();
  await D.setSync({ uid: u.uid, lastPull: 0 });
}
