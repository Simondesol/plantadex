// Plantadex: la colección de plantas de la mamá, como una Pokédex.
// App web que se instala en el teléfono; todo (datos y fotos) se guarda en el teléfono y, con cuenta, también en la nube.
//
// Pantallas por dirección (#/…), igual que Desdel: render() dibuja la pantalla en <main id="app">.
// Cada pantalla (vistas/*.js) entrega su HTML y sus acciones; los clics llegan acá por data-action,
// lo que se escribe por data-input, los cambios por data-change y las fotos elegidas por data-file.
import { S, loadAll } from './datos.js';
import { hydrate } from './fotos.js';
import { setRenderer, toast, nav } from './ui.js';
import { ico } from './iconos.js';
import * as coleccion from './vistas/coleccion.js';
import * as ficha from './vistas/ficha.js';
import * as formulario from './vistas/formulario.js';
import * as deseos from './vistas/deseos.js';
import * as mas from './vistas/mas.js';
import * as cuenta from './vistas/cuenta.js';
import { initAccount, acct } from './cuenta.js';
import * as sync from './sync.js';
import * as datos from './datos.js';

const $app = document.getElementById('app'), $tabs = document.getElementById('tabs');
const MODS = [coleccion, ficha, formulario, deseos, mas, cuenta];
const pick = key => Object.assign({}, ...MODS.map(m => m[key] || {}));
const ACTIONS = pick('actions'), INPUTS = pick('inputs'), CHANGES = pick('changes'), FILES = pick('files');
let status = 'loading';   // loading | ready | error

// Dirección → pantalla. tab: la pestaña marcada abajo (null = sin pestañas, para tener más espacio)
function route() {
  const [a, b, c, d] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  // Sin entrar a la cuenta solo se ven las pantallas de la cuenta
  if (acct.phase === 'wait') return { ...cuenta.waiting(), tab: null };
  if (acct.phase === 'auth') return { ...cuenta.auth(a), tab: null };
  if (acct.phase === 'linking') return { ...cuenta.linking(), tab: null };
  if (acct.phase === 'offline') return { ...cuenta.offline(), tab: null };
  switch (a) {
    case undefined: return { ...coleccion.screen(), tab: 'coleccion' };
    case 'planta':
      if (c === 'editar') return { ...formulario.screen({ id: b }), tab: null };
      if (c === 'foto') return { ...ficha.viewer(b, d), tab: null };
      return { ...ficha.screen(b), tab: 'coleccion' };
    case 'nueva': return { ...formulario.screen({ wish: b }), tab: null };
    case 'deseos': return { ...deseos.screen(), tab: 'deseos' };
    case 'deseo': return { ...deseos.form(b || 'nuevo'), tab: null };
    case 'mas': return { ...mas.screen(), tab: 'mas' };
    case 'ejemplo': return { ...mas.example(), tab: null };   // escondida: solo para probar (no hay botón que lleve aquí)
    default: return { ...coleccion.screen(), tab: 'coleccion' };
  }
}

function render() {
  if (status !== 'ready') {
    $app.innerHTML = status === 'error' ? `<div class="empty boot">${ico('leaf', 'boot-ico')}
      <p><strong>No pude abrir tus plantas.</strong><br>Cierra la app y vuelve a abrirla. Si usas el modo incógnito, ábrela en una ventana normal.</p>
      <button class="btn primary big" onclick="location.reload()">Intentar de nuevo</button></div>` : '';
    $tabs.hidden = true;
    return;
  }
  const r = route();
  $app.innerHTML = r.html;
  $tabs.hidden = !r.tab;
  document.body.classList.toggle('no-tabs', !r.tab);
  for (const t of $tabs.querySelectorAll('a')) {
    const on = t.dataset.tab === r.tab;
    t.classList.toggle('on', on);
    if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  }
  hydrate($app);
  r.after?.($app);
}
setRenderer(render);

// Al cambiar de pantalla: la colección y los deseos vuelven a donde estabas; lo demás parte arriba
const scrolls = {};
let curHash = location.hash;
if (history.state == null) history.replaceState({ d: 0 }, '');
addEventListener('hashchange', () => {
  scrolls[curHash] = scrollY;
  if (history.state == null) history.replaceState({ d: nav.replacing ? depth : depth + 1 }, '');
  nav.replacing = false;
  depth = history.state.d;
  curHash = location.hash;
  render();
  const keep = /^#?\/?(deseos)?$/.test(curHash);
  scrollTo(0, keep ? scrolls[curHash] || 0 : 0);
});
let depth = history.state?.d ?? 0;

// ---------- Eventos ----------
function fail(err) {
  console.error(err);
  const full = err?.name === 'QuotaExceededError' || /quota/i.test(err?.message || '');
  toast(full ? 'El teléfono no tiene espacio para guardar más fotos' : `Algo falló: ${err?.message || err}`);
}
$app.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action] || (el.dataset.action === 'back' && goBack);
  if (!fn) return;
  e.preventDefault();
  Promise.resolve().then(() => fn(el, e)).catch(fail);
});
function goBack(el) {
  if ((history.state?.d ?? 0) > 0) history.back();
  else { nav.replacing = true; location.replace(el.dataset.to || '#/'); }
}
$app.addEventListener('input', e => {
  const fn = INPUTS[e.target.dataset.input];
  if (fn) fn(e.target, e);
});
$app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.change && CHANGES[t.dataset.change]) { Promise.resolve(CHANGES[t.dataset.change](t)).catch(fail); return; }
  const fn = FILES[t.dataset.file];
  if (!fn) return;
  const list = [...t.files];
  t.value = '';   // así se puede volver a elegir la misma foto
  if (list.length) Promise.resolve(fn(list, t)).catch(fail);
});
$app.addEventListener('submit', e => e.preventDefault());

// ---------- Inicio ----------
loadAll().then(() => { status = 'ready'; render(); return initAccount(render); },
  err => { console.error(err); status = 'error'; render(); });

// Guardar la app en el teléfono para que abra sin internet (en el computador de pruebas, solo con ?sw)
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if ('serviceWorker' in navigator && (!local || location.search.includes('sw'))) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Para probar desde la consola del computador
if (local) window.plantadex = { S, render, acct, sync, datos, modules: { coleccion, ficha, formulario, deseos, mas, cuenta } };
