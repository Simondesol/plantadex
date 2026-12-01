// "¿Qué planta es?": manda la foto a Pl@ntNet y muestra las especies más probables para elegir una.
// La clave de Pl@ntNet está "expuesta" a propósito: en my.plantnet.org/settings/api-key solo acepta pedidos que
// vengan de las direcciones autorizadas (simondesol.github.io y localhost para probar). Plan gratis: 500 al día.
import { esc } from './util.js';
import { ico } from './iconos.js';

export const PLANTNET_KEY = '2b10HXD0Cu8FTtDuKL8WSouu';
const API = 'https://my-api.plantnet.org/v2/identify/all';

// Algunas familias dicen el tipo de planta sin dudas (para marcarlo si todavía no eligió uno)
const FAMILY_CAT = {
  Cactaceae: 'cactus', Crassulaceae: 'suculenta', Aizoaceae: 'suculenta', Orchidaceae: 'flor',
  Nephrolepidaceae: 'helecho', Pteridaceae: 'helecho', Aspleniaceae: 'helecho', Polypodiaceae: 'helecho',
  Dryopteridaceae: 'helecho', Davalliaceae: 'helecho', Blechnaceae: 'helecho', Athyriaceae: 'helecho',
  Thelypteridaceae: 'helecho', Dennstaedtiaceae: 'helecho', Cyatheaceae: 'helecho', Dicksoniaceae: 'helecho',
};
export const catForFamily = f => FAMILY_CAT[f] || '';

// Pone lo identificado en el formulario: nombre, nombre científico (si existe el campo) y el tipo si aún no eligió
export function fillForm(form, r) {
  const el = form.elements;
  el.name.value = r.name;
  if (el.sci && r.sci) el.sci.value = r.sci;
  const cat = catForFamily(r.family);
  if (cat && !form.querySelector('input[name=cat]:checked')) form.querySelector(`input[name=cat][value="${cat}"]`).checked = true;
}
// Botón "¿Qué planta es?" de los formularios
export const identifyButton = action => `<button type="button" class="btn soft block idbtn" data-action="${action}">${ico('sparkle')}¿No sabes el nombre? Identifícala con una foto</button>`;

const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const sure = s => (s >= 0.5 ? 'Muy probable' : s >= 0.2 ? 'Puede ser' : 'Poco probable');

async function identify(photo) {
  const fd = new FormData();
  fd.append('images', photo, 'planta.jpg');
  fd.append('organs', 'auto');
  const url = `${API}?api-key=${encodeURIComponent(PLANTNET_KEY)}&lang=es&nb-results=5&include-related-images=true`;
  const res = await fetch(url, { method: 'POST', body: fd });
  if (res.status === 404) return [];   // no reconoció ninguna planta
  if (!res.ok) { const e = new Error(`plantnet ${res.status}`); e.status = res.status; throw e; }
  const data = await res.json();
  return (data.results || []).map(r => {
    const sp = r.species || {}, img = (r.images || [])[0];
    return {
      name: cap((sp.commonNames || [])[0]) || sp.scientificNameWithoutAuthor,
      also: (sp.commonNames || []).slice(1, 3).map(cap),
      sci: sp.scientificNameWithoutAuthor || '',
      family: sp.family?.scientificNameWithoutAuthor || '',
      score: r.score || 0,
      img: img?.url?.m || img?.url?.s || img?.url?.o || '',
    };
  });
}

// Ventana con los resultados. photo: Blob JPEG de la planta. Devuelve { name, sci, family } o null.
export function identifyPhoto(photo) {
  return new Promise(res => {
    const mine = URL.createObjectURL(photo);
    const wrap = document.createElement('div');
    wrap.className = 'sheet';
    wrap.innerHTML = `<div class="sheet-box" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
      <div class="sheet-head"><img class="id-mine" src="${mine}" alt=""><h2 id="sheet-t">¿Qué planta es?</h2>
        <button class="sheet-x" data-close aria-label="Cerrar">${ico('x')}</button></div>
      <div class="sheet-body" id="id-results"><div class="sheet-wait"><span class="spinner"></span><p>Mirando la foto…</p></div></div>
      <div class="sheet-foot"><p class="hint small">Identificación y fotos de ejemplo: Pl@ntNet (CC BY-SA).</p></div></div>`;
    const close = v => { URL.revokeObjectURL(mine); wrap.remove(); res(v); };
    let results = [];
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('[data-close]')) { close(null); return; }
      const b = e.target.closest('[data-i]');
      if (b) { const r = results[+b.dataset.i]; close({ name: r.name, sci: r.sci, family: r.family }); }
    });
    document.body.append(wrap);
    const body = wrap.querySelector('#id-results');
    const msg = t => { body.innerHTML = `<p class="sheet-msg">${t}</p>`; };
    if (!PLANTNET_KEY) { msg('El identificador todavía no está configurado.'); return; }
    if (!navigator.onLine) { msg('Necesitas internet para saber qué planta es.'); return; }
    identify(photo).then(list => {
      results = list;
      if (!list.length) { msg('No reconocí ninguna planta en la foto. Prueba con una foto más de cerca, donde se vea bien una hoja o una flor.'); return; }
      body.innerHTML = `<p class="hint">Toca la que sea tu planta:</p><div class="id-list">${list.map((r, i) => `
        <button class="id-item" data-i="${i}">
          ${r.img ? `<img src="${esc(r.img)}" alt="" loading="lazy">` : '<span class="id-noimg"></span>'}
          <span class="id-txt"><strong>${esc(r.name)}</strong>
            ${r.also.length ? `<span class="id-also">También: ${esc(r.also.join(', '))}</span>` : ''}
            <em>${esc(r.sci)}</em>
            <span class="id-sure"><i style="width:${Math.max(4, Math.round(r.score * 100))}%"></i></span>
            <span class="id-pct">${sure(r.score)} · ${Math.round(r.score * 100)}%</span></span>
        </button>`).join('')}</div>
        <p class="hint small">Si ninguna es, prueba con otra foto más de cerca de una hoja o una flor.</p>`;
    }, e => {
      console.error(e);
      msg(e.status === 429 ? 'Se acabaron las identificaciones de hoy. Mañana se puede de nuevo.'
        : 'No pude preguntarle al identificador ahora. Revisa tu internet e inténtalo otra vez.');
    });
  });
}
