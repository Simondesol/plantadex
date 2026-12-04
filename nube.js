// Conexión con Firebase (proyecto "plantadex"): cuentas con correo + contraseña, datos y fotos en la nube.
// Misma forma que nube-falsa.js (la que se usa para probar con ?fake).
//
// Firestore:  users/{uid}/plants/{id}, wishes/{id}, photos/{id}, meta/main
//             cada documento lleva _at (cuándo cambió, hora del servidor); borrado = { _del: true, _at }
// Storage:    users/{uid}/fotos/{id}.jpg (grande) y {id}-mini.jpg (miniatura)
// Seguridad:  cada persona solo puede leer y escribir lo suyo (firestore.rules y storage.rules, fuera de App/).
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile,
} from 'https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js';
import {
  initializeFirestore, doc, collection, getDocs, setDoc, query, where, serverTimestamp, Timestamp,
} from 'https://www.gstatic.com/firebasejs/12.8.0/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getBlob, deleteObject } from 'https://www.gstatic.com/firebasejs/12.8.0/firebase-storage.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);                 // la sesión queda guardada en el teléfono hasta cerrar sesión
auth.languageCode = 'es';                  // correos de recuperación en español
const fs = initializeFirestore(app, { ignoreUndefinedProperties: true });
const st = getStorage(app);
const KINDS = ['plants', 'wishes', 'photos', 'meta'];

export const onUser = cb => onAuthStateChanged(auth, u => cb(u && { uid: u.uid, email: u.email, name: u.displayName || '' }));
export async function register(email, password, name) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(user, { displayName: name });
}
export const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);

// Guardar un registro (null = se borró)
export const put = (uid, kind, id, rec) =>
  setDoc(doc(fs, 'users', uid, kind, id), rec ? { ...rec, _at: serverTimestamp() } : { _del: true, _at: serverTimestamp() });

// Lo que cambió en la nube desde "since" (milisegundos). maxAt: hasta dónde quedó leído.
export async function changesSince(uid, since) {
  const out = { maxAt: since };
  await Promise.all(KINDS.map(async kind => {
    const snap = await getDocs(query(collection(fs, 'users', uid, kind), where('_at', '>', Timestamp.fromMillis(since))));
    out[kind] = snap.docs.map(d => {
      const data = d.data(), at = data._at?.toMillis?.() || since;
      if (at > out.maxAt) out.maxAt = at;
      return { ...data, id: d.id };
    });
  }));
  return out;
}

const fileRef = (uid, id, size) => ref(st, `users/${uid}/fotos/${id}${size === 'thumb' ? '-mini' : ''}.jpg`);
export async function uploadFiles(uid, id, full, thumb) {
  const meta = { contentType: 'image/jpeg', cacheControl: 'private, max-age=31536000' };
  await Promise.all([uploadBytes(fileRef(uid, id, 'full'), full, meta), uploadBytes(fileRef(uid, id, 'thumb'), thumb, meta)]);
}
export async function deleteFiles(uid, id) {
  await Promise.all(['full', 'thumb'].map(s => deleteObject(fileRef(uid, id, s)).catch(e => {
    if (e.code !== 'storage/object-not-found') throw e;
  })));
}
export async function downloadFile(uid, id, size) {
  try { return await getBlob(fileRef(uid, id, size)); } catch (e) {
    if (e.code === 'storage/object-not-found') return null;
    throw e;
  }
}
