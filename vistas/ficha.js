// Ficha de una planta: carrusel de fotos, datos, línea de tiempo. Y el visor de fotos a pantalla completa.
import { S, catOf, originOf, photosOf, mainPhoto, savePlant, deletePlant, addPhotos, savePhoto, deletePhoto } from '../datos.js';
import { esc, escLines, plural, numTxt, fmtDate, monthLabel, since, dayKey } from '../util.js';
import { art, ico } from '../iconos.js';
import { readPhoto, photoButtons, forgetPhotos } from '../fotos.js';
import { refresh, toast, ask, busy, back } from '../ui.js';

const plantBy = id => S.plants.find(p => p.id === id);
export const notFound = () => ({ html: `<div class="empty">${art('otra', 'empty-art')}<p>No encontré esa planta.</p>
  <a class="btn soft big" href="#/">Ir a la colección</a></div>` });

export function screen(id) {
  const p = plantBy(id);
  if (!p) return notFound();
  const c = catOf(p.cat), photos = photosOf(p.id), main = mainPhoto(p);
  // Carrusel: la principal primero y después de la más nueva a la más antigua
  const slides = main ? [main, ...photos.filter(x => x.id !== main.id).reverse()] : [];
  const origin = originOf(p.origin);
  return { html: `
  <div class="topbar">
    <button class="btn-back" data-action="back" data-to="#/">${ico('back')}Volver</button>
    <span class="topbar-no">${numTxt(p.no)}</span>
  </div>
  <section class="gallery" style="--cat:${c.color}" aria-label="Fotos">
    ${slides.length ? `
      <div class="gal-track" id="gal">${slides.map(ph => `<a class="gal-slide" href="#/planta/${p.id}/foto/${ph.id}" aria-label="Ver foto del ${fmtDate(ph.at)}"><img data-photo="${ph.id}" data-size="full" alt=""></a>`).join('')}</div>
      ${slides.length > 1 ? `<button class="gal-nav prev" data-action="gal-move" data-dir="-1" aria-label="Foto anterior">${ico('back')}</button>
        <button class="gal-nav next" data-action="gal-move" data-dir="1" aria-label="Foto siguiente">${ico('next')}</button>
        <div class="gal-dots" aria-hidden="true">${slides.length <= 10 ? slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('') : `<span id="gal-n">1 de ${slides.length}</span>`}</div>` : ''}
      <p class="gal-cap" id="gal-cap">${caption(slides[0], main)}</p>`
    : `<div class="gal-empty">${art(c.id)}<p>Todavía no tiene fotos</p></div>`}
  </section>
  <div class="photo-add">${photoButtons('plant-photo', p.id)}</div>

  <div class="ptitle">
    <div class="ptitle-txt">
      <h1>${esc(p.name)}</h1>
      ${p.nick ? `<p class="nick">«${esc(p.nick)}»</p>` : ''}
      ${p.sci ? `<p class="sci">${esc(p.sci)}</p>` : ''}
    </div>
    ${favBtn(p)}
  </div>
  <span class="type-chip" style="--cat:${c.color}">${art(c.id, 'chip-art')}${c.name}</span>

  <div class="facts">
    ${fact('home', 'Vive en', p.place && esc(p.place))}
    ${fact('calendar', 'La tienes desde', p.gotAt && `${fmtDate(p.gotAt)} <small>(${since(p.gotAt)})</small>`)}
    ${fact(origin?.icon || 'gift', 'Cómo llegó', origin && origin.name)}
    ${fact('note', 'Notas', p.notes && escLines(p.notes))}
  </div>

  ${photos.length ? timeline(p, photos) : ''}

  <div class="row-btns">
    <a class="btn soft big" href="#/planta/${p.id}/editar">${ico('pencil')}Editar datos</a>
    <button class="btn danger-soft big" data-action="del-plant" data-id="${p.id}">${ico('trash')}Borrar planta</button>
  </div>`,
  after: root => watchTrack(root.querySelector('#gal'), i => {
    root.querySelectorAll('.gal-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    const n = root.querySelector('#gal-n');
    if (n) n.textContent = `${i + 1} de ${slides.length}`;
    root.querySelector('#gal-cap').innerHTML = caption(slides[i], main);
  }) };
}

const caption = (ph, main) => `${ph.id === main?.id ? `<span class="main-tag">${ico('star', 'fill')}Principal</span>` : ''}${fmtDate(ph.at)}${ph.note ? ` · ${esc(ph.note)}` : ''}`;
const favBtn = p => `<button class="fav-btn ${p.fav ? 'on' : ''}" data-action="fav" data-id="${p.id}" aria-pressed="${!!p.fav}">${ico('heart', p.fav ? 'fill' : '')}<span>${p.fav ? 'Favorita' : 'Marcar favorita'}</span></button>`;
const fact = (icon, label, val) => `<div class="fact ${val ? '' : 'none'}">${ico(icon)}<div><span class="fact-l">${label}</span>
  <span class="fact-v">${val || 'Sin anotar'}</span></div></div>`;

function timeline(p, photos) {
  let month = '', html = '';
  photos.forEach((ph, i) => {
    const m = monthLabel(ph.at);
    if (m !== month) { html += `<li class="tl-month">${m}</li>`; month = m; }
    html += `<li class="tl-item"><a href="#/planta/${p.id}/foto/${ph.id}"><img data-photo="${ph.id}" alt="">
      <div><strong>${fmtDate(ph.at)}</strong><span>${i === 0 ? 'La primera foto' : since(ph.at)}</span>
      ${ph.note ? `<p>${esc(ph.note)}</p>` : ''}</div></a></li>`;
  });
  return `<h2 class="sec">Cómo ha cambiado <small>${plural(photos.length, 'foto')}</small></h2><ol class="tl">${html}</ol>`;
}

// Avisa qué foto se está viendo al deslizar un carrusel
function watchTrack(track, onChange) {
  if (!track) return;
  let cur = Math.round(track.scrollLeft / (track.clientWidth || 1));
  track.addEventListener('scroll', () => {
    if (!track.isConnected) return;   // pantalla ya redibujada (al sacarla, el navegador la "desliza" a 0)
    const i = Math.round(track.scrollLeft / (track.clientWidth || 1));
    if (i !== cur) { cur = i; onChange(i); }
  }, { passive: true });
}

// ---------- Visor (#/planta/<id>/foto/<idFoto>) ----------
export function viewer(id, pid) {
  const p = plantBy(id);
  if (!p) return notFound();
  const photos = photosOf(p.id);
  if (!photos.length) return screen(id);
  let i = photos.findIndex(x => x.id === pid);
  if (i < 0) i = photos.length - 1;
  return { html: `
  <div class="viewer">
    <div class="viewer-top">
      <button class="btn-back light" data-action="back" data-to="#/planta/${p.id}">${ico('back')}Volver</button>
      <span id="v-count">${i + 1} de ${photos.length}</span>
    </div>
    <div class="viewer-track" id="vtrack">${photos.map(ph => `<figure class="viewer-slide"><img data-photo="${ph.id}" data-size="full" alt="Foto de ${esc(p.name)} del ${fmtDate(ph.at)}"></figure>`).join('')}</div>
    ${photos.length > 1 ? `<button class="gal-nav prev dark" data-action="gal-move" data-dir="-1" aria-label="Foto anterior">${ico('back')}</button>
      <button class="gal-nav next dark" data-action="gal-move" data-dir="1" aria-label="Foto siguiente">${ico('next')}</button>` : ''}
    <div class="viewer-panel" id="vpanel">${panel(p, photos[i])}</div>
  </div>`,
  after: root => {
    const track = root.querySelector('#vtrack');
    track.scrollLeft = i * track.clientWidth;
    watchTrack(track, k => {
      const ph = photos[k];
      if (!ph) return;
      root.querySelector('#v-count').textContent = `${k + 1} de ${photos.length}`;
      root.querySelector('#vpanel').innerHTML = panel(p, ph);
      history.replaceState(history.state, '', `#/planta/${p.id}/foto/${ph.id}`);   // sin redibujar
    });
  } };
}

function panel(p, ph) {
  const isMain = mainPhoto(p)?.id === ph.id;
  return `
    <label class="field"><span class="lbl">${ico('calendar')}Fecha de la foto</span>
      <input type="date" value="${dayKey(ph.at)}" max="${dayKey(new Date())}" data-change="photo-date" data-id="${ph.id}"></label>
    <label class="field"><span class="lbl">${ico('note')}Nota de esta foto</span>
      <textarea rows="2" placeholder="Ej: ¡Le salió la primera flor!" data-change="photo-note" data-id="${ph.id}">${esc(ph.note)}</textarea></label>
    <div class="row-btns tight">
      ${isMain ? `<p class="main-badge">${ico('star', 'fill')}Es la foto principal</p>`
        : `<button class="btn soft big" data-action="make-main" data-plant="${p.id}" data-id="${ph.id}">${ico('star')}Usar como foto principal</button>`}
      <button class="btn danger-soft big" data-action="del-photo" data-plant="${p.id}" data-id="${ph.id}">${ico('trash')}Borrar esta foto</button>
    </div>`;
}

// Guarda varias fotos (de a una, mostrando el avance)
export async function savePhotos(files, onEach) {
  const b = busy(files.length > 1 ? `Guardando 1 de ${files.length} fotos…` : 'Guardando la foto…');
  const done = [];
  try {
    for (const [k, file] of files.entries()) {
      if (files.length > 1) b.set(`Guardando ${k + 1} de ${files.length} fotos…`);
      try { done.push(await onEach(await readPhoto(file))); } catch (e) { console.error(e); toast(e.message || 'No pude abrir una de las fotos'); }
    }
  } finally {
    b.done();
  }
  return done;
}

export const actions = {
  fav: async el => {
    const p = plantBy(el.dataset.id);
    p.fav = !p.fav;
    await savePlant(p);
    el.outerHTML = favBtn(p);
    document.querySelector('.fav-btn')?.classList.add('pop');
    toast(p.fav ? 'Agregada a tus favoritas' : 'Ya no es favorita');
  },
  'gal-move': el => {
    const track = el.parentElement.querySelector('.gal-track, .viewer-track');
    track.scrollBy({ left: +el.dataset.dir * track.clientWidth, behavior: 'smooth' });
  },
  'del-plant': async el => {
    const p = plantBy(el.dataset.id), n = photosOf(p.id).length;
    const ok = await ask({ title: `¿Borrar «${p.name}»?`, text: `Se borran sus datos${n ? ` y ${plural(n, 'foto')}` : ''}. No se puede deshacer.`, ok: 'Sí, borrar', danger: true });
    if (!ok) return;
    forgetPhotos(await deletePlant(p.id));
    toast('Planta borrada');
    back('#/');
  },
  'make-main': async el => {
    const p = plantBy(el.dataset.plant);
    p.main = el.dataset.id;
    await savePlant(p);
    toast('Ahora es la foto principal');
    refresh();
  },
  'del-photo': async el => {
    const p = plantBy(el.dataset.plant), id = el.dataset.id;
    if (!await ask({ title: '¿Borrar esta foto?', text: 'No se puede deshacer.', ok: 'Sí, borrar', danger: true })) return;
    const list = photosOf(p.id), k = list.findIndex(x => x.id === id);
    await deletePhoto(id);
    forgetPhotos([id]);
    if (p.main === id) { p.main = null; await savePlant(p); }
    toast('Foto borrada');
    const rest = photosOf(p.id);
    if (!rest.length) { back(`#/planta/${p.id}`); return; }
    history.replaceState(history.state, '', `#/planta/${p.id}/foto/${rest[Math.min(k, rest.length - 1)].id}`);
    refresh();
  },
};

export const changes = {
  'photo-note': async el => {
    const ph = S.photos.find(x => x.id === el.dataset.id);
    if (!ph || ph.note === el.value.trim()) return;
    await savePhoto({ ...ph, note: el.value.trim() });
    toast('Nota guardada');
  },
  'photo-date': async el => {
    const ph = S.photos.find(x => x.id === el.dataset.id);
    if (!ph || !el.value) return;
    const [y, m, d] = el.value.split('-').map(Number), at = new Date(ph.at);
    at.setFullYear(y, m - 1, d);
    await savePhoto({ ...ph, at: at.toISOString() });
    toast('Fecha cambiada');
    refresh();
  },
};

export const files = {
  'plant-photo': async (list, el) => {
    const p = plantBy(el.dataset.id);
    const added = await savePhotos(list, async ph => (await addPhotos(p.id, [ph]))[0]);
    if (!added.length) return;
    if (!p.main) { p.main = added[0].id; await savePlant(p); }
    toast(added.length > 1 ? `${added.length} fotos guardadas` : 'Foto guardada');
    refresh();
  },
};
