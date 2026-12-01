// "¡Nueva planta desbloqueada!": la silueta "???" se da vuelta y aparece la planta, con pétalos.
import { esc, numTxt } from './util.js';
import { art } from './iconos.js';
import { catOf, mainPhoto } from './datos.js';
import { photoUrl } from './fotos.js';

const PETALS = ['#e79aab', '#f3c2cb', '#d4577f', '#f6d98b', '#9cc58f', '#fffaf2'];

export async function celebrate(p) {
  const c = catOf(p.cat), ph = mainPhoto(p), url = ph ? await photoUrl(ph.id, 'thumb') : '';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const petals = calm ? '' : Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * 360 + Math.random() * 12, d = 130 + Math.random() * 150;
    return `<i style="--a:${a.toFixed(0)}deg;--d:${d.toFixed(0)}px;--c:${PETALS[i % PETALS.length]};--t:${(Math.random() * 0.3).toFixed(2)}s;--r:${Math.round(Math.random() * 360)}deg"></i>`;
  }).join('');

  const el = document.createElement('div');
  el.className = `unlock${calm ? ' calm' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Nueva planta desbloqueada: ${p.name}`);
  el.innerHTML = `
    <div class="unlock-stage">
      <div class="unlock-rays"></div>
      <div class="unlock-petals">${petals}</div>
      <div class="unlock-card" style="--cat:${c.color}">
        <div class="unlock-face unlock-back">${art(c.id, 'sil')}<b>?</b></div>
        <div class="unlock-face unlock-front">${url ? `<img src="${url}" alt="">` : art(c.id, 'ph-art')}</div>
      </div>
    </div>
    <p class="unlock-kicker">¡Nueva planta desbloqueada!</p>
    <h2 class="unlock-name"><span>${numTxt(p.no)}</span>${esc(p.name)}</h2>
    <button class="btn primary big unlock-ok">¡Qué lindo!</button>`;
  document.body.append(el);
  try { navigator.vibrate?.([30, 80, 30, 80, 120]); } catch (e) { /* sin vibración */ }
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('go')));

  return new Promise(res => {
    const btn = el.querySelector('.unlock-ok');
    btn.addEventListener('click', () => {
      el.classList.add('out');
      setTimeout(() => { el.remove(); res(); }, 260);
    });
    setTimeout(() => btn.focus({ preventScroll: true }), 50);
  });
}
