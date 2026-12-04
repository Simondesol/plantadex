// La cuenta (correo + contraseña) y en qué paso está: sin nube, pidiendo entrar, conectando el teléfono o adentro.
// Mientras firebase-config.js no tenga datos (y sin ?fake), la app funciona como antes: sin cuentas, solo en el teléfono.
import * as D from './datos.js';
import * as sync from './sync.js';
import { firebaseConfig } from './firebase-config.js';
import { forgetAll } from './fotos.js';
import { busy } from './ui.js';

// phase: none (sin nube) | wait (revisando) | auth (pide entrar) | linking (elegir qué hacer con lo de este teléfono) | offline | in
export const acct = { cloud: null, user: null, phase: 'wait', info: null };
let changed = () => {};
const set = phase => { acct.phase = phase; changed(); };
export const usingCloud = () => acct.phase !== 'none';

export async function initAccount(cb) {
  changed = cb;
  const fake = /[?&]fake\b/.test(location.search);
  if (!fake && !firebaseConfig) { set('none'); return; }
  try {
    acct.cloud = await import(fake ? './nube-falsa.js' : './nube.js');
  } catch (e) {
    console.error(e);   // sin internet antes de que la app quede guardada: se usa sin cuenta por ahora
    set('none');
    return;
  }
  acct.cloud.onUser(u => onUser(u).catch(err => { console.error(err); set('offline'); }));
}

async function onUser(u) {
  acct.user = u;
  if (!u) { sync.stop(); set('auth'); return; }
  const s = await D.getSync();
  if (s?.uid === u.uid) { enter(); return; }
  // Primera vez de esta cuenta en este teléfono
  set('wait');
  const info = await sync.inspect(acct.cloud, u);
  acct.info = info;
  if (info.cloudCount && info.localCount) { set('linking'); return; }   // hay plantas en los dos lados: que elija
  await connect(info.cloudCount ? 'download' : 'upload');
}
export const retry = () => onUser(acct.user).catch(err => { console.error(err); set('offline'); });

// mode: upload | download | merge (ver sync.link)
export async function connect(mode) {
  await sync.link(acct.cloud, acct.user, mode, acct.info);
  if (mode === 'download') forgetAll();
  sync.start(acct.cloud, acct.user);
  if (mode === 'download' && acct.info?.cloudCount) {
    const b = busy('Bajando tus plantas de la nube…');
    try { await sync.syncNow(); } finally { b.done(); }
  }
  enter();
}
function enter() {
  if (acct.phase !== 'in') sync.start(acct.cloud, acct.user);
  set('in');
}

// Cerrar sesión: lo del teléfono se borra (queda en la cuenta). Primero se intenta subir lo pendiente.
export async function pendingCount() { return (await D.pending()).length; }
export async function logout() {
  sync.stop();
  await acct.cloud.logout();
  await D.wipeLocal();
  forgetAll();
}

// Mensajes de error de las cuentas, en palabras simples
export function authError(e) {
  const c = e?.code || '';
  if (/invalid-email|missing-email/.test(c)) return 'Ese correo no parece estar bien escrito.';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'El correo o la contraseña no coinciden. Revisa que estén bien escritos.';
  if (/email-already-in-use/.test(c)) return 'Ya hay una cuenta con ese correo. Toca «Ya tengo cuenta» para entrar.';
  if (/weak-password|missing-password/.test(c)) return 'La contraseña necesita al menos 6 letras o números.';
  if (/network/.test(c) || !navigator.onLine) return 'No hay internet. Conéctate e inténtalo de nuevo.';
  if (/too-many-requests/.test(c)) return 'Demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo.';
  return 'Algo falló. Inténtalo de nuevo en un rato.';
}
