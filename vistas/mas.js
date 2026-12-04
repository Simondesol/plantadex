// Más: la cuenta, la colección en números y cómo instalar la app.
// (La copia de respaldo en archivo se sacó: con la cuenta todo queda en la nube. Solo queda #/ejemplo, escondida.)
import { S, replaceAll } from '../datos.js';
import { plural } from '../util.js';
import { ico, logo } from '../iconos.js';
import { forgetAll } from '../fotos.js';
import { readZip } from '../zip.js';
import { toast, ask, busy, refresh, replace, pwa, installed, isIOS } from '../ui.js';
import { accountCard } from './cuenta.js';

export function screen() {
  const nPhotos = S.photos.filter(ph => S.plants.some(p => p.id === ph.owner)).length;
  return { html: `
  <h1 class="page-title">Más</h1>
  ${accountCard()}

  <section class="card">
    <h2>${ico('leaf')}Tu colección</h2>
    <div class="stats">
      <div><b>${S.plants.length}</b><span>${S.plants.length === 1 ? 'planta' : 'plantas'}</span></div>
      <div><b>${nPhotos}</b><span>${nPhotos === 1 ? 'foto' : 'fotos'}</span></div>
      <div><b>${S.wishes.length}</b><span>${S.wishes.length === 1 ? 'deseo' : 'deseos'}</span></div>
    </div>
    <p class="muted center" id="space"></p>
  </section>

  ${installed() ? '' : `<section class="card">
    <h2>${ico('phone')}Tenerla como app</h2>
    ${pwa.prompt ? `<p>Instálala para abrirla con un ícono, como cualquier app del teléfono.</p>
      <button class="btn primary big block" data-action="install">${ico('phone')}Instalar Plantadex</button>`
    : isIOS() ? `<ol class="steps"><li>Abre esta página en <strong>Safari</strong>.</li><li>Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba).</li>
        <li>Elige <strong>«Agregar a inicio»</strong>.</li></ol><p class="muted">Así queda con su ícono y tus fotos quedan mejor protegidas.</p>`
    : `<ol class="steps"><li>Toca el menú <strong>⋮</strong> de Chrome (arriba a la derecha).</li><li>Elige <strong>«Instalar app»</strong> o <strong>«Agregar a la pantalla principal»</strong>.</li></ol>`}
  </section>`}

  <p class="about">${logo('about-logo')}<span><strong>Plantadex</strong><br>Hecha con cariño para mi mami y su colección de plantas.</span></p>`,
  after: async root => {
    try {
      const { usage } = await navigator.storage.estimate();
      const el = root.querySelector('#space');
      if (el && usage) el.textContent = `Ocupa ${usage > 1e9 ? `${(usage / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(usage / 1e6))} MB`} en el teléfono.`;
    } catch (e) { /* el navegador no lo dice */ }
  } };
}

// ---------- #/ejemplo (escondida, para probar) ----------
// Carga plantas de ejemplo (ejemplo/Plantadex-ejemplo.zip, mismo formato que las antiguas copias de respaldo).
// Reemplaza todo; con cuenta, el cambio también se sube a la nube.
export const example = () => ({ html: `
  <div class="topbar"><button class="btn-back" data-action="back" data-to="#/mas">${ico('back')}Volver</button></div>
  <h1 class="page-title">Plantas de ejemplo</h1>
  <p class="lead">Carga 9 plantas, 4 deseos y 10 fotos de ejemplo para conocer la app.
    <strong>Reemplaza todo lo que haya ahora en Plantadex.</strong></p>
  <button class="btn primary big block" data-action="load-example">${ico('download')}Cargar plantas de ejemplo</button>` });

export const actions = {
  'load-example': async () => {
    const b = busy('Bajando el ejemplo…');
    let file;
    try {
      const res = await fetch('ejemplo/Plantadex-ejemplo.zip', { cache: 'no-cache' });
      if (!res.ok) throw new Error('No pude bajar el ejemplo');
      file = new File([await res.blob()], 'Plantadex-ejemplo.zip', { type: 'application/zip' });
    } catch (e) {
      toast(navigator.onLine ? 'No pude bajar el ejemplo' : 'Necesitas internet para bajar el ejemplo');
      return;
    } finally {
      b.done();
    }
    await loadExample(file);
  },
  install: async () => {
    const e = pwa.prompt;
    if (!e) return;
    pwa.prompt = null;
    e.prompt();
    await e.userChoice.catch(() => {});
    refresh();
  },
};

async function loadExample(file) {
  let zip, data;
  try {
    zip = await readZip(file);
    const json = await zip.get('plantadex.json');
    data = json && JSON.parse(await json.text());
    if (!data || data.app !== 'plantadex' || !Array.isArray(data.plants)) throw new Error('El ejemplo está dañado');
  } catch (e) {
    toast(e instanceof SyntaxError ? 'El ejemplo está dañado' : e.message);
    return;
  }
  const ok = await ask({
    title: '¿Cargar las plantas de ejemplo?',
    text: `Son ${plural(data.plants.length, 'planta')} y ${plural((data.photos || []).length, 'foto')}. Lo que hay ahora en Plantadex se reemplaza.`,
    ok: 'Sí, cargar',
  });
  if (!ok) return;
  const b = busy('Cargando…');
  try {
    data.photos = data.photos || [];
    data.wishes = data.wishes || [];
    const blobs = new Map();
    for (const ph of data.photos) {
      const full = await zip.get(`fotos/${ph.id}.jpg`, 'image/jpeg'), thumb = await zip.get(`fotos/${ph.id}-mini.jpg`, 'image/jpeg');
      if (full && thumb) { blobs.set(`${ph.id}:full`, full); blobs.set(`${ph.id}:thumb`, thumb); }
    }
    await replaceAll(data, blobs);
    forgetAll();
  } finally {
    b.done();
  }
  toast('Plantas de ejemplo cargadas');
  replace('#/');
}
