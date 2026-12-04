// Colección: la grilla numerada de plantas, con siluetas "???" para los deseos y el casillero para la siguiente.
import { S, CATS, catOf, mainPhoto, sortedWishes } from '../datos.js';
import { esc, plural, numTxt, norm } from '../util.js';
import { art, ico, logo } from '../iconos.js';
import { hydrate } from '../fotos.js';
import { refresh } from '../ui.js';
import { acct } from '../cuenta.js';

// Filtros (se mantienen al entrar y salir de una planta)
const f = { q: '', cat: '', place: '', fav: false };
const filtering = () => !!(f.q.trim() || f.cat || f.place || f.fav);
const placesUsed = () => [...new Set(S.plants.map(p => (p.place || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

export function screen() {
  const n = S.plants.length, w = S.wishes.length;
  const counts = {};
  for (const p of S.plants) counts[p.cat] = (counts[p.cat] || 0) + 1;
  const favs = S.plants.filter(p => p.fav).length;
  const places = placesUsed();
  if (f.place && !places.includes(f.place)) f.place = '';
  if (f.cat && !counts[f.cat]) f.cat = '';
  if (f.fav && !favs) f.fav = false;

  return { html: `
  <header class="hero">
    <div class="brand">${logo()}<h1>Mi Plantadex</h1></div>
    ${n
      ? `<p class="hero-count"><strong>${n}</strong>${n === 1 ? 'planta descubierta' : 'plantas descubiertas'}</p>`
      : '<p class="hero-count hero-first">Tu colección está esperando su primera planta</p>'}
    ${w ? `<p class="hero-sub">y ${plural(w, 'deseo')} por cumplir</p>` : ''}
  </header>
  <a class="btn primary big block" href="#/nueva">${ico('plus')}Agregar planta</a>
  ${backupNudge()}
  ${n ? `
  <div class="search">${ico('search')}<input type="search" enterkeyhint="search" placeholder="Buscar por nombre" aria-label="Buscar planta por nombre" data-input="col-q" value="${esc(f.q)}"></div>
  <div class="chips" role="group" aria-label="Filtrar">
    <button class="chip ${!f.cat && !f.fav ? 'on' : ''}" data-action="col-cat" data-cat="">Todas <b>${n}</b></button>
    ${favs ? `<button class="chip fav ${f.fav ? 'on' : ''}" data-action="col-fav">${ico('heart', 'fill')}Favoritas <b>${favs}</b></button>` : ''}
    ${CATS.filter(c => counts[c.id]).map(c => `<button class="chip ${f.cat === c.id ? 'on' : ''}" data-action="col-cat" data-cat="${c.id}" style="--cat:${c.color}">${art(c.id, 'chip-art')}${c.name} <b>${counts[c.id]}</b></button>`).join('')}
  </div>
  ${places.length > 1 ? `<label class="place-filter">${ico('home')}<select data-input="col-place" aria-label="Filtrar por lugar de la casa">
    <option value="">En toda la casa</option>${places.map(pl => `<option ${pl === f.place ? 'selected' : ''}>${esc(pl)}</option>`).join('')}</select></label>` : ''}` : ''}
  <div id="grid" class="grid">${grid()}</div>`,
  after: root => {   // que el filtro elegido se vea en la fila (puede quedar fuera, a la derecha)
    const on = root.querySelector('.chips .on'), row = on?.parentElement;
    if (on && on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = on.offsetLeft - 18;
  } };
}

function grid() {
  const q = norm(f.q);
  const list = S.plants.filter(p => (!f.cat || p.cat === f.cat) && (!f.fav || p.fav)
    && (!f.place || (p.place || '').trim() === f.place)
    && (!q || [p.name, p.nick, p.sci].some(t => norm(t).includes(q))))
    .sort((a, b) => a.no - b.no);
  if (filtering() && !list.length) {
    return `<div class="empty">${art('otra', 'empty-art')}<p>No encontré plantas así.</p>
      <button class="btn soft" data-action="col-clear">Ver todas</button></div>`;
  }
  return list.map(card).join('') + (filtering() ? '' : sortedWishes().map(ghost).join('') + addCard());
}

function card(p) {
  const c = catOf(p.cat), ph = mainPhoto(p);
  return `<a class="pcard" href="#/planta/${p.id}" style="--cat:${c.color}">
    <div class="pcard-img">${ph ? `<img data-photo="${ph.id}" alt="">` : art(c.id, 'ph-art')}
      <span class="pcard-no">${numTxt(p.no)}</span>
      ${p.fav ? `<span class="pcard-fav" title="Favorita">${ico('heart', 'fill')}</span>` : ''}</div>
    <div class="pcard-body"><strong>${esc(p.name)}</strong>
      <span class="pcard-cat"><i></i>${p.nick ? `«${esc(p.nick)}»` : c.name}</span></div></a>`;
}
// Un deseo: silueta sin descubrir
const ghost = w => `<a class="pcard ghost" href="#/deseos" style="--cat:${catOf(w.cat).color}">
  <div class="pcard-img">${art(w.cat || 'otra', 'sil')}<span class="pcard-no">N.º ???</span></div>
  <div class="pcard-body"><strong>???</strong><span class="pcard-cat">Deseo: ${esc(w.name)}</span></div></a>`;
// El casillero de la siguiente planta
const addCard = () => `<a class="pcard ghost add" href="#/nueva">
  <div class="pcard-img"><span class="q">?</span><span class="pcard-no">${numTxt(S.meta.nextNo)}</span></div>
  <div class="pcard-body"><strong>???</strong><span class="pcard-cat">${ico('plus')}Agregar planta</span></div></a>`;

// Recordatorio suave de guardar una copia (las fotos viven solo en el teléfono)
function backupNudge() {
  if (S.plants.length < 3 || acct.phase === 'in') return '';   // con cuenta ya queda guardado en la nube
  const last = S.meta.lastBackup ? new Date(S.meta.lastBackup) : null;
  if (last && Date.now() - last < 30 * 864e5) return '';
  return `<a class="nudge" href="#/mas">${ico('download')}<span><strong>${last ? 'Hace más de un mes que no guardas una copia' : 'Aún no guardas una copia de tus plantas'}</strong>
    Toca aquí para guardarla y no perder tus fotos.</span></a>`;
}

export const actions = {
  'col-cat': el => {
    const cat = el.dataset.cat;
    f.cat = cat && f.cat !== cat ? cat : '';
    f.fav = false;
    refresh();
  },
  'col-fav': () => { f.fav = !f.fav; f.cat = ''; refresh(); },
  'col-clear': () => { Object.assign(f, { q: '', cat: '', place: '', fav: false }); refresh(); },
};
export const inputs = {
  // Al escribir solo se redibuja la grilla (así no se cierra el teclado)
  'col-q': el => {
    f.q = el.value;
    const g = document.getElementById('grid');
    g.innerHTML = grid();
    hydrate(g);
  },
  'col-place': el => { f.place = el.value; refresh(); },
};
