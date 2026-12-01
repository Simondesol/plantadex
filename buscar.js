// Buscar una foto de referencia en internet (para los deseos).
// Usa iNaturalist: fotos de plantas con su nombre común en español. Solo se ofrecen fotos con licencia libre
// (las que están en su almacenamiento abierto), y se guarda el autor y la licencia junto a la foto.
// Si no aparece la que busca, se ofrece buscar en Google Imágenes (ahí la descarga y la elige desde Galería).
import { esc, norm } from './util.js';
import { ico } from './iconos.js';

const API = 'https://api.inaturalist.org/v1/taxa/autocomplete';
const PLANTAE = 47126;
const OPEN = 'https://inaturalist-open-data.s3.amazonaws.com/';

const unhtml = s => new DOMParser().parseFromString(s || '', 'text/html').documentElement.textContent;
// "(c) Ana Pérez, some rights reserved (CC BY-NC), uploaded by …" → "Ana Pérez (CC BY-NC) · iNaturalist"
function credit(attribution) {
  const t = unhtml(attribution), m = t.match(/^\(c\)\s*([^,]+),.*?\((CC[^)]*)\)/i);
  return `${m ? `${m[1].trim()} (${m[2]})` : t.slice(0, 80)} · iNaturalist`;
}

export async function searchPhotos(q) {
  const url = `${API}?q=${encodeURIComponent(q)}&locale=es&per_page=20&taxon_id=${PLANTAE}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('busqueda');
  const seen = new Set(), nq = norm(q);
  // iNaturalist ya ordena por las más vistas; solo se adelanta la que se llama igual a lo que escribió.
  // Los grupos muy amplios (órdenes, clases…) no sirven de referencia
  const score = t => (norm(t.preferred_common_name) === nq || norm(t.name) === nq ? 0 : 1);
  return (await res.json()).results
    .filter(t => t.rank_level <= 30)
    .map(t => ({ t, ph: t.default_photo }))
    .filter(({ ph }) => ph?.medium_url?.startsWith(OPEN) && ph.license_code && !seen.has(ph.id) && seen.add(ph.id))
    .sort((a, b) => score(a.t) - score(b.t))
    .slice(0, 12)
    .map(({ t, ph }) => ({
      name: t.preferred_common_name ? t.preferred_common_name.charAt(0).toUpperCase() + t.preferred_common_name.slice(1) : t.name,
      sci: t.name,
      thumb: ph.medium_url,
      big: ph.medium_url.replace('/medium.', '/large.'),
      credit: credit(ph.attribution),
    }));
}

const googleUrl = q => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${q} planta`)}`;

// Ventana con las fotos encontradas. Devuelve la elegida ({ file, credit, name, sci }) o null.
export function pickWebPhoto(q) {
  return new Promise(res => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet';
    wrap.innerHTML = `<div class="sheet-box" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
      <div class="sheet-head"><h2 id="sheet-t">Fotos de «${esc(q)}»</h2>
        <button class="sheet-x" data-close aria-label="Cerrar">${ico('x')}</button></div>
      <div class="sheet-body" id="web-results"><div class="sheet-wait"><span class="spinner"></span><p>Buscando fotos…</p></div></div>
      <div class="sheet-foot">
        <p class="hint">¿No está? Búscala en Google, deja el dedo sobre la foto y elige <strong>«Descargar imagen»</strong>.
          Después vuelve aquí y toca <strong>Galería</strong>.</p>
        <a class="btn soft big block" href="${googleUrl(q)}" target="_blank" rel="noopener">${ico('search')}Buscar en Google</a>
      </div></div>`;
    let busyPick = false;
    const close = v => { wrap.remove(); res(v); };
    wrap.addEventListener('click', async e => {
      if (e.target === wrap || e.target.closest('[data-close]')) { close(null); return; }
      const b = e.target.closest('[data-i]');
      if (!b || busyPick) return;
      busyPick = true;
      b.classList.add('loading');
      const r = results[+b.dataset.i];
      try {
        const blob = await (await fetch(r.big)).blob();
        close({ file: new File([blob], 'referencia.jpg', { type: blob.type || 'image/jpeg' }), credit: r.credit, name: r.name, sci: r.sci });
      } catch (err) {
        busyPick = false;
        b.classList.remove('loading');
        body.insertAdjacentHTML('afterbegin', '<p class="sheet-msg">No pude bajar esa foto. Prueba con otra.</p>');
      }
    });
    document.body.append(wrap);
    const body = wrap.querySelector('#web-results');
    let results = [];
    if (!navigator.onLine) {
      body.innerHTML = '<p class="sheet-msg">Necesitas internet para buscar fotos.</p>';
      return;
    }
    searchPhotos(q).then(list => {
      results = list;
      body.innerHTML = list.length
        ? `<p class="hint">Toca la foto que más se parezca:</p><div class="web-grid">${list.map((r, i) => `
            <button class="web-item" data-i="${i}"><img src="${esc(r.thumb)}" alt="" loading="lazy">
              <strong>${esc(r.name)}</strong><em>${esc(r.sci)}</em></button>`).join('')}</div>`
        : `<p class="sheet-msg">No encontré fotos de «${esc(q)}». Prueba con otro nombre o búscala en Google.</p>`;
    }, () => {
      body.innerHTML = '<p class="sheet-msg">No pude buscar ahora. Revisa tu internet o búscala en Google.</p>';
    });
  });
}
