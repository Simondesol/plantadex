// Navegación, avisos y preguntas que comparten todas las pantallas.
import { esc } from './util.js';

let renderer = () => {};
export const setRenderer = fn => { renderer = fn; };
export const refresh = () => renderer();

// Cada paso dentro de la app guarda su profundidad en el historial (history.state.d):
// así "Volver" sabe si puede retroceder sin salirse de la app.
export const nav = { replacing: false };
export const go = hash => { if (location.hash === hash) refresh(); else location.hash = hash; };
export function replace(hash) {
  if (location.hash === hash) { refresh(); return; }
  nav.replacing = true;
  location.replace(hash);
}
export function back(fallback = '#/') {
  if ((history.state?.d ?? 0) > 0) history.back();
  else replace(fallback);
}

export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

// Pregunta con botones grandes (en vez del confirm() del navegador, que es chico y feo)
export function ask({ title, text = '', ok = 'Sí', cancel = 'Cancelar', danger = false }) {
  return new Promise(res => {
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modal-t">
      <h2 id="modal-t">${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
      <div class="modal-btns">
        <button class="btn big ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button>
        <button class="btn big soft" data-v="0">${esc(cancel)}</button>
      </div></div>`;
    const close = v => { wrap.remove(); res(v); };
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-v]');
      if (b) close(b.dataset.v === '1');
      else if (e.target === wrap) close(false);
    });
    document.body.append(wrap);
    wrap.querySelector('[data-v="1"]').focus();
  });
}

// Pantalla de "espera" mientras se guardan fotos o se arma la copia
export function busy(msg) {
  const el = document.createElement('div');
  el.className = 'busy';
  el.innerHTML = `<div class="busy-box"><span class="spinner"></span><p>${esc(msg)}</p></div>`;
  document.body.append(el);
  return { set: m => { el.querySelector('p').textContent = m; }, done: () => el.remove() };
}

// Instalar la app (Android/Chrome avisa que se puede; en iPhone se hace a mano)
export const pwa = { prompt: null };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pwa.prompt = e; });
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
