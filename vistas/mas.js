// Más: copia de respaldo (guardar y restaurar), cuánto ocupa y cómo instalar la app.
import { S, exportData, markBackup, replaceAll } from '../datos.js';
import { plural, since, todayKey } from '../util.js';
import { ico, logo } from '../iconos.js';
import { forgetAll, loadBlob } from '../fotos.js';
import { makeZip, readZip } from '../zip.js';
import { toast, ask, busy, refresh, replace, pwa, installed, isIOS } from '../ui.js';
import { accountCard } from './cuenta.js';
import { acct } from '../cuenta.js';

export function screen() {
  const nPhotos = S.photos.filter(ph => S.plants.some(p => p.id === ph.owner)).length;
  const last = S.meta.lastBackup;
  return { html: `
  <h1 class="page-title">Más</h1>
  ${accountCard()}

  <section class="card">
    <h2>${ico('download')}Copia de respaldo</h2>
    ${acct.phase === 'in'
      ? '<p>Tus plantas ya se guardan en tu cuenta. Si quieres, también puedes guardar una copia en un archivo (Google Drive, tu correo o el computador).</p>'
      : `<p>Tus plantas y fotos se guardan <strong>solo en este teléfono</strong>. Guarda una copia de vez en cuando en un lugar seguro
      (Google Drive, tu correo o el computador) para no perderlas si cambias o pierdes el teléfono.</p>`}
    <p class="muted">${last ? `Última copia: ${since(last)}.` : 'Todavía no has guardado ninguna copia.'}</p>
    <button class="btn primary big block" data-action="backup">${ico('download')}Guardar una copia</button>
    <label class="btn soft big block"><input type="file" data-file="restore" hidden>${ico('upload')}Restaurar una copia</label>
  </section>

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

async function buildBackup(b) {
  const data = { app: 'plantadex', version: 1, exportedAt: new Date().toISOString(), ...exportData() };
  const entries = [{ name: 'plantadex.json', data: JSON.stringify(data) }];
  let k = 0;
  for (const ph of S.photos) {
    b.set(`Preparando fotos… ${++k} de ${S.photos.length}`);
    const [full, thumb] = await Promise.all([loadBlob(ph.id, 'full'), loadBlob(ph.id, 'thumb')]);
    if (full) entries.push({ name: `fotos/${ph.id}.jpg`, data: full });
    if (thumb) entries.push({ name: `fotos/${ph.id}-mini.jpg`, data: thumb });
  }
  b.set('Armando la copia…');
  return makeZip(entries);
}

// ---------- #/ejemplo (escondida, para probar) ----------
// Carga plantas de ejemplo (ejemplo/Plantadex-ejemplo.zip) con el mismo camino que "Restaurar una copia".
// Existe porque pasar el .zip al teléfono es enredado (CamScanner lo convirtió en PDF).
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
    await files.restore([file]);
  },
  backup: async () => {
    const b = busy('Preparando la copia…');
    let file;
    try {
      const zip = await buildBackup(b);
      file = new File([zip], `Plantadex-copia-${todayKey()}.zip`, { type: 'application/zip' });
    } finally {
      b.done();
    }
    // En el teléfono se puede mandar directo a Drive, WhatsApp o el correo; si no, se descarga
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Copia de Plantadex' });
        await markBackup();
        toast('Copia guardada');
        refresh();
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    await markBackup();
    toast('Copia descargada');
    refresh();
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

export const files = {
  // El botón acepta cualquier archivo: en Android, con accept=".zip" el selector deja la copia en gris
  // (llega como otro tipo, ej. desde WhatsApp). Aquí se revisa que sea una copia de Plantadex.
  restore: async ([file]) => {
    const b = busy('Revisando la copia…');
    let zip, data;
    try {
      zip = await readZip(file);
      const json = await zip.get('plantadex.json');
      data = json && JSON.parse(await json.text());
      if (!data || data.app !== 'plantadex' || !Array.isArray(data.plants)) throw new Error('Ese archivo no es una copia de Plantadex');
    } catch (e) {
      b.done();
      toast(e instanceof SyntaxError ? 'La copia está dañada' : e.message);
      return;
    }
    b.done();
    const ok = await ask({
      title: '¿Restaurar esta copia?',
      text: `Tiene ${plural(data.plants.length, 'planta')} y ${plural((data.photos || []).length, 'foto')}${data.exportedAt ? `, guardada ${since(data.exportedAt)}` : ''}. Lo que hay ahora en la app se reemplaza por la copia.`,
      ok: 'Sí, restaurar',
    });
    if (!ok) return;
    const b2 = busy('Restaurando…');
    try {
      data.photos = data.photos || [];
      data.wishes = data.wishes || [];
      const blobs = new Map();
      let k = 0;
      for (const ph of data.photos) {
        b2.set(`Restaurando fotos… ${++k} de ${data.photos.length}`);
        const full = await zip.get(`fotos/${ph.id}.jpg`, 'image/jpeg'), thumb = await zip.get(`fotos/${ph.id}-mini.jpg`, 'image/jpeg');
        if (full && thumb) { blobs.set(`${ph.id}:full`, full); blobs.set(`${ph.id}:thumb`, thumb); }
      }
      await replaceAll(data, blobs);
      forgetAll();
    } finally {
      b2.done();
    }
    toast('¡Copia restaurada!');
    replace('#/');
  },
};
