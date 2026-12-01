// Utilidades chicas que usan todas las pantallas.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Texto escrito por la persona, con sus saltos de línea
export const escLines = s => esc(s).replace(/\n/g, '<br>');
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const numTxt = n => `N.º ${String(n).padStart(3, '0')}`;
// Para buscar sin importar tildes ni mayúsculas ("orquidea" encuentra "Orquídea")
export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- Fechas ----------
// Días como texto 'AAAA-MM-DD' (la fecha en que la consiguió); fotos con fecha y hora completas (ISO).
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const todayKey = () => dayKey(new Date());
export const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const toDate = v => (typeof v === 'string' && v.length === 10 ? parseDay(v) : new Date(v));
export const fmtDate = v => (v ? toDate(v).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
export const monthLabel = v => {
  const t = toDate(v).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
// "hace 3 meses", "hace 1 año y 2 meses"
export function since(v) {
  const days = Math.floor((Date.now() - toDate(v)) / 864e5);
  if (days < 1) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 30) return `hace ${days} días`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `hace ${plural(months, 'mes', 'meses')}`;
  const years = Math.floor(months / 12), rest = months % 12;
  return `hace ${plural(years, 'año')}${rest ? ` y ${plural(rest, 'mes', 'meses')}` : ''}`;
}
