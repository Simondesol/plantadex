// Lista de deseos: plantas que quiere conseguir. "¡La conseguí!" la lleva al formulario y la desbloquea.
import { S, CATS, PRIOS, catOf, prioOf, sortedWishes, wishPhoto, saveWish, deleteWish } from '../datos.js';
import { esc, escLines, uid } from '../util.js';
import { art, ico, flowers } from '../iconos.js';
import { photoButtons, forgetPhotos, hydrate } from '../fotos.js';
import { toast, ask, back } from '../ui.js';
import { savePhotos } from './ficha.js';
import { pickWebPhoto } from '../buscar.js';
import { identifyPhoto, fillForm, identifyButton } from '../identificar.js';
import { getBlob } from '../datos.js';
import { go } from '../ui.js';

export function screen() {
  const list = sortedWishes();
  return { html: `
  <header class="page-head">
    <h1 class="page-title">Lista de deseos</h1>
    <p class="lead">Las plantas que quieres conseguir. Cuando llegue una a tu casa, toca «¡La conseguí!» y se desbloquea en tu colección.</p>
  </header>
  <a class="btn primary big block" href="#/deseo/nuevo">${ico('plus')}Agregar deseo</a>
  <label class="btn soft big block id-new"><input type="file" accept="image/*" capture="environment" data-file="identify-new" hidden>${ico('camera')}¿No sabes cómo se llama? Sácale una foto</label>
  ${list.length ? `<div class="wlist">${list.map(card).join('')}</div>`
    : `<div class="empty">${art('flor', 'empty-art')}<p>Aún no tienes deseos anotados.<br>¿Viste una planta linda en un vivero o donde una amiga? Anótala aquí para no olvidarla.</p></div>`}` };
}

function card(w) {
  const c = catOf(w.cat), ph = wishPhoto(w), pr = prioOf(w.prio);
  return `<article class="wcard" style="--cat:${c.color}">
    <div class="wtop">
      <div class="wimg">${ph ? `<img data-photo="${ph.id}" alt="">` : art(c.id, 'sil')}</div>
      <div class="wbody">
        <span class="prio">${flowers(pr.id)}${pr.name}</span>
        <h3>${esc(w.name)}</h3>
        ${w.seen ? `<p class="wseen">${ico('pin')}La viste en: ${esc(w.seen)}</p>` : ''}
        ${w.note ? `<p class="wnote">${escLines(w.note)}</p>` : ''}
        ${ph?.credit ? `<p class="credit">Foto: ${esc(ph.credit)}</p>` : ''}
      </div>
    </div>
    <div class="wbtns">
      <a class="btn primary big" href="#/nueva/${w.id}">${ico('sparkle')}¡La conseguí!</a>
      <a class="btn soft big" href="#/deseo/${w.id}">Editar</a>
    </div>
  </article>`;
}

// ---------- Agregar / editar un deseo (#/deseo/nuevo, #/deseo/<id>) ----------
let draft = null;   // { key, photo: foto nueva | null, removed: bool, identify: identificar al abrir }
let identifyNext = false;   // tocó "¿Qué planta es?" sin foto: se identifica apenas saque una

export function form(id) {
  const w = id === 'nuevo' ? null : S.wishes.find(x => x.id === id);
  if (id !== 'nuevo' && !w) return { html: `<div class="empty"><p>No encontré ese deseo.</p><a class="btn soft big" href="#/deseos">Ver la lista</a></div>` };
  if (draft?.key !== id) { if (draft?.photo) URL.revokeObjectURL(draft.photo.url); draft = { key: id, photo: null, removed: false }; }
  const v = w || { name: '', cat: '', prio: 2, seen: '', note: '' };
  return { html: `
  <div class="topbar"><button class="btn-back" data-action="back" data-to="#/deseos">${ico('back')}Cancelar</button></div>
  <h1 class="page-title">${w ? 'Editar deseo' : 'Nuevo deseo'}</h1>
  <form id="wish-form" class="form" autocomplete="off" novalidate>
    <label class="field"><span class="lbl">¿Qué planta quieres?</span>
      <input name="name" value="${esc(v.name)}" placeholder="Ej: Orquídea blanca" enterkeyhint="next" autocapitalize="sentences">
      ${identifyButton('identify-wish')}</label>
    <fieldset class="field"><legend class="lbl">¿Cuánto la quieres?</legend>
      <div class="opt-list">${PRIOS.map(p => `<label class="opt row"><input type="radio" name="prio" value="${p.id}" ${+v.prio === p.id ? 'checked' : ''}><span>${flowers(p.id)}${p.name}</span></label>`).join('')}</div>
    </fieldset>
    <section class="field"><span class="lbl">Foto de referencia <em>(si quieres)</em></span>
      <div id="wish-photo">${photoBox(w)}</div>
      <div class="photo-add">${photoButtons('wish-photo', '', false)}
        <button type="button" class="btn soft big wide" data-action="wish-search">${ico('globe')}Buscar en internet</button></div></section>
    <label class="field"><span class="lbl">¿Dónde la viste?</span>
      <input name="seen" value="${esc(v.seen)}" placeholder="Ej: Vivero de la esquina, donde la tía Carmen" enterkeyhint="next" autocapitalize="sentences"></label>
    <fieldset class="field"><legend class="lbl">¿Qué tipo de planta es? <em>(si sabes)</em></legend>
      <div class="opt-grid">${CATS.map(c => `<label class="opt" style="--cat:${c.color}"><input type="radio" name="cat" value="${c.id}" ${v.cat === c.id ? 'checked' : ''}><span>${art(c.id)}${c.name}</span></label>`).join('')}</div>
    </fieldset>
    <label class="field"><span class="lbl">Nota</span>
      <textarea name="note" rows="3" placeholder="Ej: La de flores moradas, cuesta como $8.000">${esc(v.note)}</textarea></label>
    <div class="savebar"><button type="button" class="btn primary big block" data-action="save-wish" data-id="${w?.id || ''}">${ico('sparkle')}Guardar deseo</button></div>
    ${w ? `<button type="button" class="btn danger-soft big block" data-action="del-wish" data-id="${w.id}">${ico('trash')}Borrar este deseo</button>` : ''}
  </form>`,
  after: () => { if (draft.identify && draft.photo) { draft.identify = false; runIdentify(draft.photo.full); } } };
}

// Pregunta qué planta es y anota el nombre (y el tipo, si se sabe)
async function runIdentify(blob) {
  const r = await identifyPhoto(blob), form = document.getElementById('wish-form');
  if (!r || !form) return;
  fillForm(form, r);
  toast(`Anoté «${r.name}»`);
}

function photoBox(w) {
  const old = w && !draft.removed ? wishPhoto(w) : null;
  const img = draft.photo ? `<img src="${draft.photo.url}" alt="">` : old ? `<img data-photo="${old.id}" alt="">` : '';
  if (!img) return '<p class="hint">Una foto de cómo es, para reconocerla: sácale una foto, elige una de tu galería o búscala en internet con su nombre.</p>';
  const credit = draft.photo ? draft.photo.credit : old?.credit;
  return `<div class="dthumb big">${img}<button type="button" class="dthumb-x" data-action="wish-photo-del" aria-label="Quitar la foto">${ico('x')}</button></div>
    ${credit ? `<p class="credit">Foto: ${esc(credit)}</p>` : ''}`;
}
function redrawPhoto() {
  const el = document.getElementById('wish-photo');
  const w = S.wishes.find(x => x.id === draft.key);
  if (el) { el.innerHTML = photoBox(w); hydrate(el); }
}

// Foto nueva elegida (de la cámara, la galería o internet): queda en el borrador hasta guardar
async function setPhoto(file, credit = '') {
  await savePhotos([file], async ph => {
    if (draft.photo) URL.revokeObjectURL(draft.photo.url);
    ph.url = URL.createObjectURL(ph.thumb);
    if (credit) ph.credit = credit;
    draft.photo = ph;
  });
  redrawPhoto();
}

export const actions = {
  'identify-wish': async () => {
    const w = S.wishes.find(x => x.id === draft.key), old = w && !draft.removed ? wishPhoto(w) : null;
    const blob = draft.photo?.full || (old && await getBlob(`${old.id}:full`));
    if (blob) { await runIdentify(blob); return; }
    identifyNext = true;   // sin foto: se abre la cámara y se identifica al sacarla
    document.querySelector('#wish-form input[data-file="wish-photo"][capture]').click();
  },
  'wish-search': async () => {
    const input = document.querySelector('#wish-form input[name=name]'), q = input.value.trim();
    if (!q) { toast('Escribe primero el nombre de la planta'); input.focus(); return; }
    const r = await pickWebPhoto(q);
    if (r) await setPhoto(r.file, r.credit);
  },
  'wish-photo-del': () => {
    if (draft.photo) { URL.revokeObjectURL(draft.photo.url); draft.photo = null; }
    draft.removed = true;
    redrawPhoto();
  },
  'save-wish': async el => {
    const form = document.getElementById('wish-form'), d = new FormData(form), get = k => String(d.get(k) || '').trim();
    const name = get('name');
    if (!name) { toast('Escribe el nombre de la planta'); form.elements.name.focus(); return; }
    const old = el.dataset.id ? S.wishes.find(x => x.id === el.dataset.id) : null;
    const w = { ...(old || { id: uid(), createdAt: new Date().toISOString(), photo: null }),
      name, prio: +get('prio') || 2, cat: get('cat'), seen: get('seen'), note: get('note') };
    const removing = draft.removed && !draft.photo;
    if (old && (draft.photo || removing) && old.photo) forgetPhotos([old.photo]);
    await saveWish(w, draft.photo, removing);
    if (draft.photo) URL.revokeObjectURL(draft.photo.url);
    draft = null;
    toast(old ? 'Deseo guardado' : 'Deseo anotado');
    back('#/deseos');
  },
  'del-wish': async el => {
    const w = S.wishes.find(x => x.id === el.dataset.id);
    if (!await ask({ title: `¿Borrar «${w.name}» de tus deseos?`, ok: 'Sí, borrar', danger: true })) return;
    forgetPhotos(await deleteWish(w.id));
    draft = null;
    toast('Deseo borrado');
    back('#/deseos');
  },
};

export const files = {
  'wish-photo': async list => {
    await setPhoto(list[0]);
    if (identifyNext && draft.photo) { identifyNext = false; await runIdentify(draft.photo.full); }
  },
  // Desde la lista: sacar la foto, abrir un deseo nuevo con ella y preguntar qué planta es
  'identify-new': async list => {
    if (draft?.photo) URL.revokeObjectURL(draft.photo.url);
    draft = { key: 'nuevo', photo: null, removed: false };
    await savePhotos([list[0]], async ph => { ph.url = URL.createObjectURL(ph.thumb); draft.photo = ph; });
    if (!draft.photo) return;
    draft.identify = true;
    go('#/deseo/nuevo');
  },
};

