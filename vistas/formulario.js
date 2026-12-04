// Agregar o editar una planta. "¡La conseguí!" (desde un deseo) usa este mismo formulario, ya llenado.
import { S, CATS, ORIGINS, PLACES, addPlant, savePlant, deleteWish } from '../datos.js';
import { esc, todayKey } from '../util.js';
import { art, ico } from '../iconos.js';
import { photoButtons } from '../fotos.js';
import { toast, busy, back, replace } from '../ui.js';
import { celebrate } from '../celebrar.js';
import { notFound, savePhotos } from './ficha.js';
import { identifyPhoto, fillForm, identifyButton } from '../identificar.js';
import { mainPhoto } from '../datos.js';
import { loadBlob } from '../fotos.js';

// Fotos elegidas antes de guardar una planta nueva (quedan aquí si sales y vuelves)
let draft = null;   // { key, photos: [{ full, thumb, at, w, h, url }] }
let identifyNext = false;   // tocó "¿Qué planta es?" sin foto: se identifica apenas saque una
function useDraft(key) {
  if (draft?.key === key) return;
  draft?.photos.forEach(ph => URL.revokeObjectURL(ph.url));
  draft = { key, photos: [] };
}

export function screen({ id, wish }) {
  const p = id ? S.plants.find(x => x.id === id) : null;
  if (id && !p) return notFound();
  const w = wish ? S.wishes.find(x => x.id === wish) : null;
  if (!p) useDraft(`new:${w?.id || ''}`);
  const v = p || { name: w?.name || '', nick: '', sci: '', cat: w?.cat || '', place: '', gotAt: todayKey(), origin: '', notes: w?.note || '' };

  return { html: `
  <div class="topbar"><button class="btn-back" data-action="back" data-to="${p ? `#/planta/${p.id}` : w ? '#/deseos' : '#/'}">${ico('back')}${p ? 'Volver' : 'Cancelar'}</button></div>
  <h1 class="page-title">${p ? 'Editar planta' : w ? '¡La conseguiste!' : 'Nueva planta'}</h1>
  ${w ? '<p class="lead">Sácale una foto, revisa sus datos y desbloquéala en tu colección.</p>' : ''}
  <form id="plant-form" class="form" autocomplete="off" novalidate>
    ${p ? '' : `<section class="field"><span class="lbl">Fotos</span>
      <div id="draft-photos">${strip()}</div>
      <div class="photo-add">${photoButtons('draft-photo')}</div></section>`}
    <label class="field"><span class="lbl">Nombre</span>
      <input name="name" value="${esc(v.name)}" placeholder="Ej: Rosa, Orquídea, Aloe vera" enterkeyhint="next" autocapitalize="sentences">
      ${identifyButton(p ? 'identify-plant-edit' : 'identify-plant')}</label>
    <label class="field"><span class="lbl">Apodo <em>(si quieres)</em></span>
      <input name="nick" value="${esc(v.nick)}" placeholder="Ej: La regalona" enterkeyhint="next" autocapitalize="sentences"></label>
    <label class="field"><span class="lbl">Nombre científico <em>(si lo sabes)</em></span>
      <input name="sci" value="${esc(v.sci)}" placeholder="Ej: Rosa chinensis" enterkeyhint="next"></label>
    <fieldset class="field"><legend class="lbl">¿Qué tipo de planta es?</legend>
      <div class="opt-grid">${CATS.map(c => `<label class="opt" style="--cat:${c.color}"><input type="radio" name="cat" value="${c.id}" ${v.cat === c.id ? 'checked' : ''}><span>${art(c.id)}${c.name}</span></label>`).join('')}</div>
    </fieldset>
    <div class="field">
      <label><span class="lbl">¿Dónde vive?</span>
        <input name="place" id="place" value="${esc(v.place)}" placeholder="Ej: Terraza" enterkeyhint="next" autocapitalize="sentences"></label>
      <div class="place-chips">${placeSuggestions(v.place).map(pl => `<button type="button" class="chip small" data-action="pick-place" data-v="${esc(pl)}">${esc(pl)}</button>`).join('')}</div>
    </div>
    <label class="field"><span class="lbl">¿Cuándo la conseguiste?</span>
      <input type="date" name="gotAt" value="${esc(v.gotAt || '')}" max="${todayKey()}"></label>
    <fieldset class="field"><legend class="lbl">¿Cómo llegó?</legend>
      <div class="opt-list">${ORIGINS.map(o => `<label class="opt row"><input type="radio" name="origin" value="${o.id}" ${v.origin === o.id ? 'checked' : ''}><span>${ico(o.icon)}${o.name}</span></label>`).join('')}</div>
    </fieldset>
    <label class="field"><span class="lbl">Notas</span>
      <textarea name="notes" rows="4" placeholder="Lo que quieras recordar: quién te la dio, cómo la cuidas…">${esc(v.notes)}</textarea></label>
    <div class="savebar"><button type="button" class="btn primary big block" data-action="save-plant" data-id="${p?.id || ''}" data-wish="${w?.id || ''}">${ico(p ? 'leaf' : 'sparkle')}${p ? 'Guardar cambios' : 'Guardar planta'}</button></div>
  </form>` };
}

// Lugares para tocar en vez de escribir: primero los que ya usa, después los típicos
function placeSuggestions(current) {
  const count = new Map();
  for (const p of S.plants) { const pl = (p.place || '').trim(); if (pl) count.set(pl, (count.get(pl) || 0) + 1); }
  const used = [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
  const all = [...used, ...PLACES.filter(pl => !used.some(u => u.toLowerCase() === pl.toLowerCase()))];
  return all.filter(pl => pl !== current).slice(0, 10);
}

function strip() {
  if (!draft.photos.length) return '<p class="hint">Sácale una foto o elige una de la galería. Después puedes agregar más.</p>';
  return `<div class="draft-photos">${draft.photos.map((ph, i) => `<div class="dthumb"><img src="${ph.url}" alt="">
    ${i === 0 ? '<span class="dthumb-main">Principal</span>' : ''}
    <button type="button" class="dthumb-x" data-action="draft-del" data-i="${i}" aria-label="Quitar esta foto">${ico('x')}</button></div>`).join('')}</div>`;
}
const redrawStrip = () => { const el = document.getElementById('draft-photos'); if (el) el.innerHTML = strip(); };

async function runIdentify(blob) {
  const r = await identifyPhoto(blob), form = document.getElementById('plant-form');
  if (!r || !form) return;
  fillForm(form, r);
  toast(`Anoté «${r.name}»`);
}

export const actions = {
  'identify-plant': async () => {
    const ph = draft.photos[0];
    if (ph) { await runIdentify(ph.full); return; }
    identifyNext = true;   // sin foto: se abre la cámara y se identifica al sacarla
    document.querySelector('#plant-form input[data-file="draft-photo"][capture]').click();
  },
  'identify-plant-edit': async el => {
    const id = el.closest('form').querySelector('[data-action=save-plant]').dataset.id;
    const ph = mainPhoto(S.plants.find(x => x.id === id));
    if (!ph) { toast('Primero agrégale una foto desde su ficha'); return; }
    await runIdentify(await loadBlob(ph.id, 'full'));
  },
  'pick-place': el => { const input = document.getElementById('place'); input.value = el.dataset.v; },
  'draft-del': el => {
    const [ph] = draft.photos.splice(+el.dataset.i, 1);
    if (ph) URL.revokeObjectURL(ph.url);
    redrawStrip();
  },
  'save-plant': async el => {
    const form = document.getElementById('plant-form'), d = new FormData(form), get = k => String(d.get(k) || '').trim();
    const data = { name: get('name'), nick: get('nick'), sci: get('sci'), cat: get('cat') || 'otra', place: get('place'), gotAt: get('gotAt'), origin: get('origin'), notes: get('notes') };
    if (!data.name) {
      toast('Escribe el nombre de la planta');
      form.elements.name.focus();
      return;
    }
    const id = el.dataset.id;
    if (id) {
      const p = S.plants.find(x => x.id === id);
      Object.assign(p, data);
      await savePlant(p);
      toast('Cambios guardados');
      back(`#/planta/${id}`);
      return;
    }
    const wish = el.dataset.wish ? S.wishes.find(x => x.id === el.dataset.wish) : null;
    const b = busy('Guardando…');
    let p;
    try {
      p = await addPlant({ ...data, fromWish: wish ? wish.createdAt : null }, draft.photos);
      if (wish) await deleteWish(wish.id);
    } finally {
      b.done();
    }
    useDraft(null);
    replace(`#/planta/${p.id}`);
    celebrate(p);
  },
};

export const files = {
  'draft-photo': async list => {
    await savePhotos(list, async ph => { ph.url = URL.createObjectURL(ph.thumb); draft.photos.push(ph); });
    redrawStrip();
    if (identifyNext && draft.photos.length) { identifyNext = false; await runIdentify(draft.photos[draft.photos.length - 1].full); }
  },
};
