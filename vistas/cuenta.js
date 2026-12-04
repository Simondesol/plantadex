// Pantallas de la cuenta: entrar, crear cuenta, olvidé mi contraseña, y qué hacer con las plantas de este teléfono.
// También el recuadro "Tu cuenta" de Más (con el estado de la nube).
import { esc, plural } from '../util.js';
import { ico, logo } from '../iconos.js';
import { acct, connect, retry, logout, pendingCount, authError } from '../cuenta.js';
import * as sync from '../sync.js';
import { ask, busy, toast, refresh, replace } from '../ui.js';

let lastEmail = '', sentTo = '';

// #/ (entrar), #/registro, #/olvide
export function auth(which) {
  if (which !== 'olvide') sentTo = '';
  const head = `<div class="auth-brand">${logo()}<h1>Plantadex</h1></div>`;
  if (which === 'registro') return { html: `${head}
    <p class="lead">Crea tu cuenta para que tus plantas y fotos queden guardadas, aunque cambies o pierdas el teléfono.</p>
    <form id="auth-form" class="form" novalidate>
      <label class="field"><span class="lbl">¿Cómo te llamas?</span>
        <input name="name" autocomplete="given-name" autocapitalize="words" placeholder="Ej: Carmen" enterkeyhint="next"></label>
      ${emailField()}
      ${passField('new-password', 'Inventa una contraseña', 'Al menos 6 letras o números. Anótala en un lugar seguro.')}
      <div id="auth-msg" class="auth-msg" role="alert" hidden></div>
      <button type="button" class="btn primary big block" data-action="auth-register">${ico('sparkle')}Crear mi cuenta</button>
    </form>
    <div class="auth-alt"><p>¿Ya tienes cuenta?</p><a class="btn soft big block" href="#/">Ya tengo cuenta</a></div>` };

  if (which === 'olvide') return { html: `${head}
    <h2 class="auth-title">¿Olvidaste tu contraseña?</h2>
    ${sentTo ? `<p class="auth-ok">${ico('note')}<span>Te mandamos un correo a <strong>${esc(sentTo)}</strong> para que elijas una contraseña nueva.
      Si no llega en unos minutos, revisa la carpeta de spam o «Promociones».</span></p>
      <a class="btn primary big block" href="#/">Volver a entrar</a>`
    : `<p class="lead">Escribe tu correo y te mandamos un enlace para elegir una contraseña nueva.</p>
      <form id="auth-form" class="form" novalidate>
        ${emailField()}
        <div id="auth-msg" class="auth-msg" role="alert" hidden></div>
        <button type="button" class="btn primary big block" data-action="auth-reset">${ico('note')}Mandarme el correo</button>
      </form>
      <a class="btn soft big block auth-back" href="#/">Volver</a>`}` };

  return { html: `${head}
    <p class="lead">Entra con tu correo para que tus plantas y fotos queden guardadas, aunque cambies o pierdas el teléfono.</p>
    <form id="auth-form" class="form" novalidate>
      ${emailField()}
      ${passField('current-password', 'Contraseña')}
      <div id="auth-msg" class="auth-msg" role="alert" hidden></div>
      <button type="button" class="btn primary big block" data-action="auth-login">Entrar</button>
      <a class="auth-link" href="#/olvide">¿Olvidaste tu contraseña?</a>
    </form>
    <div class="auth-alt"><p>¿Primera vez en Plantadex?</p><a class="btn soft big block" href="#/registro">Crear mi cuenta</a></div>` };
}
const emailField = () => `<label class="field"><span class="lbl">Tu correo</span>
  <input type="email" name="email" value="${esc(lastEmail)}" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="nombre@gmail.com" enterkeyhint="next"></label>`;
const passField = (ac, label, hint = '') => `<label class="field"><span class="lbl">${label}</span>
  <span class="pw"><input type="password" name="password" autocomplete="${ac}" enterkeyhint="go">
  <button type="button" class="pw-eye" data-action="pw-toggle" aria-label="Mostrar la contraseña">Ver</button></span>
  ${hint ? `<span class="hint small">${hint}</span>` : ''}</label>`;

// Cuando la cuenta ya tiene plantas y este teléfono también
export function linking() {
  const i = acct.info || {};
  return { html: `<div class="auth-brand">${logo()}<h1>Plantadex</h1></div>
    <h2 class="auth-title">¡Hola${acct.user?.name ? `, ${esc(acct.user.name)}` : ''}!</h2>
    <p class="lead">Tu cuenta ya tiene ${plural(i.cloudCount, 'planta o deseo', 'plantas y deseos')} guardados,
      y este teléfono también tiene ${plural(i.localCount, 'planta o deseo', 'plantas y deseos')}. ¿Qué hacemos?</p>
    <button class="btn primary big block" data-action="link-merge">${ico('sparkle')}Juntar todo en mi cuenta</button>
    <p class="hint">Las de este teléfono se suman a tu colección, con números nuevos.</p>
    <button class="btn soft big block" data-action="link-download">Usar solo las de mi cuenta</button>
    <p class="hint">Lo que hay en este teléfono se borra y queda tu colección guardada.</p>` };
}

export const waiting = () => ({ html: `<div class="boot">${logo('boot-logo')}<p class="muted">Preparando tus plantas…</p></div>` });
export const offline = () => ({ html: `<div class="auth-brand">${logo()}<h1>Plantadex</h1></div>
  <p class="lead">Para conectar tu cuenta la primera vez se necesita internet. Conéctate a una red y toca «Intentar de nuevo».</p>
  <button class="btn primary big block" data-action="link-retry">Intentar de nuevo</button>` });

// ---------- "Tu cuenta" en Más ----------
export function accountCard() {
  if (acct.phase !== 'in') return '';
  const u = acct.user;
  return `<section class="card">
    <h2>${ico('cloud')}Tu cuenta</h2>
    <p class="acct-who">${u.name ? `<strong>${esc(u.name)}</strong><br>` : ''}<span class="muted">${esc(u.email)}</span></p>
    <p class="sync-line" id="sync-line">${syncText(sync.state)}</p>
    <button class="btn soft big block" data-action="logout">Cerrar sesión</button>
  </section>`;
}
function syncText(s) {
  const n = s.pending ? ` (faltan ${s.pending})` : '';
  if (s.status === 'syncing') return `<span class="sync-dot busy"></span>Guardando en la nube…${n}`;
  if (s.status === 'offline') return `<span class="sync-dot off"></span>Sin internet: se guardará solo cuando vuelva la conexión${n}.`;
  if (s.status === 'error') return `<span class="sync-dot err"></span>No se pudo guardar todavía. Se vuelve a intentar solo.`;
  return `<span class="sync-dot ok"></span>Todo guardado en la nube.`;
}
sync.onStatus(s => { const el = document.getElementById('sync-line'); if (el) el.innerHTML = syncText(s); });

// ---------- Acciones ----------
const form = () => document.getElementById('auth-form');
const val = k => String(new FormData(form()).get(k) || '').trim();
function showMsg(t) { const el = document.getElementById('auth-msg'); if (el) { el.textContent = t; el.hidden = false; } }

export const actions = {
  'pw-toggle': el => {
    const input = el.parentElement.querySelector('input'), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.textContent = show ? 'Ocultar' : 'Ver';
  },
  'auth-login': async () => {
    const email = val('email'), pass = new FormData(form()).get('password') || '';
    lastEmail = email;
    if (!email || !pass) { showMsg('Escribe tu correo y tu contraseña.'); return; }
    const b = busy('Entrando…');
    try { await acct.cloud.login(email, pass); } catch (e) { showMsg(authError(e)); } finally { b.done(); }
  },
  'auth-register': async () => {
    const name = val('name'), email = val('email'), pass = new FormData(form()).get('password') || '';
    lastEmail = email;
    if (!email || !pass) { showMsg('Escribe tu correo y una contraseña.'); return; }
    if (pass.length < 6) { showMsg('La contraseña necesita al menos 6 letras o números.'); return; }
    const b = busy('Creando tu cuenta…');
    try { await acct.cloud.register(email, pass, name); replace('#/'); } catch (e) { showMsg(authError(e)); } finally { b.done(); }
  },
  'auth-reset': async () => {
    const email = val('email');
    lastEmail = email;
    if (!email) { showMsg('Escribe tu correo.'); return; }
    const b = busy('Mandando el correo…');
    try { await acct.cloud.resetPassword(email); sentTo = email; refresh(); }
    catch (e) { showMsg(/user-not-found/.test(e?.code || '') ? 'No hay ninguna cuenta con ese correo.' : authError(e)); }
    finally { b.done(); }
  },
  'link-merge': () => connect('merge'),
  'link-download': async () => {
    const ok = await ask({ title: '¿Usar solo las plantas de tu cuenta?', text: 'Las plantas y deseos que hay ahora en este teléfono se borran.', ok: 'Sí, usar las de mi cuenta', danger: true });
    if (ok) await connect('download');
  },
  'link-retry': () => retry(),
  logout: async () => {
    let n = await pendingCount();
    if (n) { const b = busy('Guardando en la nube…'); try { await sync.syncNow(); } finally { b.done(); } n = await pendingCount(); }
    const ok = await ask(n
      ? { title: '¿Cerrar sesión igual?', text: `Hay ${plural(n, 'cambio')} que todavía no se suben a la nube (falta internet). Si cierras sesión ahora, se pierden.`, ok: 'Cerrar sesión igual', danger: true }
      : { title: '¿Cerrar sesión?', text: 'Tus plantas quedan guardadas en tu cuenta. Para verlas de nuevo en este teléfono, vuelve a entrar con tu correo.', ok: 'Cerrar sesión' });
    if (!ok) return;
    await logout();
    toast('Sesión cerrada');
    replace('#/');
  },
};
