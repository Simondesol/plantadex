// Fotos: se achican antes de guardarlas (las del teléfono pesan 3-6 MB; así quedan en ~300 KB)
// y se guarda también una miniatura cuadrada para la grilla. La fecha sale de la foto misma (EXIF) cuando viene.
import { getBlob, putBlob } from './datos.js';
import { ico } from './iconos.js';

const FULL = 1600, THUMB = 480;

export async function readPhoto(file) {
  const at = (await exifDate(file)) || (file.lastModified ? new Date(file.lastModified) : new Date());
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const W = img.naturalWidth, H = img.naturalHeight;
    const k = Math.min(1, FULL / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    const full = await draw(img, 0, 0, W, H, w, h, 0.85);
    const side = Math.min(W, H), t = Math.min(THUMB, side);   // miniatura: el centro, cuadrado
    const thumb = await draw(img, (W - side) / 2, (H - side) / 2, side, side, t, t, 0.8);
    const when = at > new Date() ? new Date() : at;
    return { full, thumb, w, h, at: when.toISOString(), note: '' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
function loadImg(src) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('No pude abrir esa foto'));
    img.src = src;
  });
}
function draw(img, sx, sy, sw, sh, w, h, q) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return new Promise((ok, fail) => c.toBlob(b => (b ? ok(b) : fail(new Error('No pude guardar la foto'))), 'image/jpeg', q));
}

// Fecha en que se sacó la foto (EXIF DateTimeOriginal), si la trae
async function exifDate(file) {
  try {
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o + 10 < v.byteLength) {
      const marker = v.getUint16(o), len = v.getUint16(o + 2);
      if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiffDate(v, o + 10);
      if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA) break;
      o += 2 + len;
    }
  } catch (e) { /* foto sin datos o en otro formato */ }
  return null;
}
function tiffDate(v, t) {
  const le = v.getUint16(t) === 0x4949;
  const u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
  const ifd = o => { const m = {}, n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; m[u16(e)] = e; } return m; };
  const str = e => {
    const n = u32(e + 4), at = n > 4 ? t + u32(e + 8) : e + 8;
    let s = '';
    for (let i = 0; i < n - 1 && at + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(at + i));
    return s;
  };
  const ifd0 = ifd(t + u32(t + 4));
  let s = null;
  if (ifd0[0x8769]) { const ex = ifd(t + u32(ifd0[0x8769] + 8)); if (ex[0x9003]) s = str(ex[0x9003]); }
  if (!s && ifd0[0x0132]) s = str(ifd0[0x0132]);
  const m = s && s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
  if (!m || +m[1] < 1990) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return isNaN(d) ? null : d;
}

// ---------- Mostrar ----------
// <img data-photo="id" data-size="thumb|full"> se llena después de dibujar la pantalla (hydrate)
const urls = new Map();
// Con cuenta: si este teléfono no tiene la imagen (teléfono nuevo), se baja de la nube y se guarda (sync.js)
let remote = null;
export const setRemoteFetch = fn => { remote = fn; };
export async function loadBlob(id, size) {
  const k = `${id}:${size}`;
  let b = await getBlob(k);
  if (!b && remote) {
    b = await remote(id, size).catch(() => null);
    if (b) await putBlob(k, b);
  }
  return b || null;
}
export function photoUrl(id, size = 'thumb') {
  const k = `${id}:${size}`;
  if (!urls.has(k)) {
    urls.set(k, loadBlob(id, size).then(b => (b ? URL.createObjectURL(b) : '')).catch(() => '')
      .then(u => { if (!u) urls.delete(k); return u; }));   // si no se pudo (sin internet), se reintenta después
  }
  return urls.get(k);
}
export function forgetPhotos(ids) {
  for (const id of ids) for (const size of ['thumb', 'full']) {
    const k = `${id}:${size}`, p = urls.get(k);
    if (p) { p.then(u => u && URL.revokeObjectURL(u)); urls.delete(k); }
  }
}
export function forgetAll() { forgetPhotos([...new Set([...urls.keys()].map(k => k.split(':')[0]))]); }
export function hydrate(root) {
  root.querySelectorAll('img[data-photo]').forEach(async img => {
    if (img.getAttribute('src')) return;
    const u = await photoUrl(img.dataset.photo, img.dataset.size || 'thumb');
    if (u) img.src = u; else img.classList.add('broken');
  });
}

// Botones "Sacar foto" y "De la galería" (la cámara se abre directo en el teléfono)
export const photoButtons = (kind, id = '', many = true) => `
  <label class="btn soft big"><input type="file" accept="image/*" capture="environment" data-file="${kind}" data-id="${id}" hidden>${ico('camera')}Sacar foto</label>
  <label class="btn soft big"><input type="file" accept="image/*" ${many ? 'multiple' : ''} data-file="${kind}" data-id="${id}" hidden>${ico('image')}Galería</label>`;
