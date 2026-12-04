// Dibujos de cada tipo de planta y los íconos de la app.
// Los dibujos (64×64, rellenos) sirven de ícono del tipo, de silueta "???" y de relleno cuando una planta no tiene foto.

const POT = '<path d="M17 43h30v5H17z"/><path d="M20 49h24l-3 12H23z"/>';
const fan = (angles, d) => angles.map(a => `<path transform="rotate(${a} 32 43)" d="${d}"/>`).join('');

const ART = {
  flor: POT + '<path d="M31 43V24h2v19z"/><path d="M32 39c-6 0-10-3-11-8 6 0 10 3 11 8zM32 35c6 0 10-3 11-8-6 0-10 3-11 8z"/>'
    + '<circle cx="32" cy="9" r="5.6"/><circle cx="38.7" cy="13.9" r="5.6"/><circle cx="36.1" cy="21.7" r="5.6"/>'
    + '<circle cx="27.9" cy="21.7" r="5.6"/><circle cx="25.3" cy="13.9" r="5.6"/><circle cx="32" cy="16" r="4"/>',
  suculenta: POT + fan([-64, -32, 0, 32, 64], 'M32 43c-4.5-6-4.5-14 0-21 4.5 7 4.5 15 0 21z')
    + fan([-48, -16, 16, 48], 'M32 43c-3-4-3-9 0-13 3 4 3 9 0 13z'),
  cactus: POT + '<path d="M27 43V16a5 5 0 0 1 10 0v27z"/><path d="M27 34h-5a4 4 0 0 1-4-4v-8a2.5 2.5 0 0 1 5 0v7h4z"/>'
    + '<path d="M37 28h4v-7a2.5 2.5 0 0 1 5 0v8a4 4 0 0 1-4 4h-5z"/><circle cx="32" cy="9" r="3"/>',
  helecho: POT + '<path d="M32 43C29 31 21 23 8 21c5 7 13 15 24 22z"/><path d="M32 43c3-12 11-20 24-22-5 7-13 15-24 22z"/>'
    + '<path d="M32 43c-3.5-10-3.5-23 0-35 3.5 12 3.5 25 0 35z"/><path d="M32 43c-6-7-14-10-22-9 6 5 14 8 22 9zM32 43c6-7 14-10 22-9-6 5-14 8-22 9z"/>',
  arbol: '<path d="M30 61V40h4v21z"/><circle cx="32" cy="22" r="14"/><circle cx="20" cy="31" r="9.5"/><circle cx="44" cy="31" r="9.5"/>'
    + '<path d="M12 59h40v3H12z"/>',
  arbusto: '<circle cx="19" cy="44" r="11"/><circle cx="45" cy="44" r="11"/><circle cx="32" cy="35" r="15"/><circle cx="25" cy="27" r="8"/><circle cx="40" cy="28" r="8"/>'
    + '<path d="M9 46h46v6a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z"/><path d="M27 56h3v4h-3zM34 56h3v4h-3z"/><path d="M8 60h48v3H8z"/>',
  hierba: POT + '<path d="M31 43V12h2v31z"/>'
    + '<ellipse cx="25" cy="37" rx="7" ry="3.4" transform="rotate(-25 25 37)"/><ellipse cx="39" cy="33" rx="7" ry="3.4" transform="rotate(25 39 33)"/>'
    + '<ellipse cx="25" cy="27" rx="6.5" ry="3.2" transform="rotate(-32 25 27)"/><ellipse cx="39" cy="22" rx="6.5" ry="3.2" transform="rotate(32 39 22)"/>'
    + '<ellipse cx="26" cy="17" rx="5.5" ry="2.8" transform="rotate(-38 26 17)"/><ellipse cx="32" cy="9" rx="3" ry="5"/>',
  frutal: '<path d="M32 22c-5-3-15-2-15 11 0 11 7 19 12 19 1.5 0 2-.8 3-.8s1.5.8 3 .8c5 0 12-8 12-19 0-13-10-14-15-11z"/>'
    + '<path d="M31 22c0-4 1-7 3-9l1.6 1c-2 2-2.6 5-2.6 8z"/><path d="M35 15c2-5 7-7 12-6-1 5-6 8-12 6z"/><path d="M14 56h36v3H14z"/>',
  trepadora: POT + '<path d="M31 5h2v38h-2z"/>'
    + '<path d="M32 38c-5-3-12-2-14 3 5 3 12 2 14-3z"/><path d="M32 30c5-3 12-2 14 3-5 3-12 2-14-3z"/>'
    + '<path d="M32 22c-5-3-12-2-14 3 5 3 12 2 14-3z"/><path d="M32 14c5-3 12-2 14 3-5 3-12 2-14-3z"/>',
  enredadera: '<path d="M20 9L32 2l12 7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M17 9h30v5H17z"/><path d="M20 15h24l-3 11H23z"/>'
    + '<path d="M24 25c-5 7-1 13-5 20s-4 10-3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M40 25c5 7 2 12 6 19s2 9 1 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M32 26c-2 8 2 14 0 25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    + '<ellipse cx="22" cy="33" rx="5.6" ry="3.4" transform="rotate(-35 22 33)"/><ellipse cx="18" cy="43" rx="5.6" ry="3.4" transform="rotate(25 18 43)"/><ellipse cx="16" cy="54" rx="5.6" ry="3.4" transform="rotate(-20 16 54)"/><ellipse cx="42" cy="32" rx="5.6" ry="3.4" transform="rotate(35 42 32)"/><ellipse cx="46" cy="42" rx="5.6" ry="3.4" transform="rotate(-25 46 42)"/><ellipse cx="47" cy="53" rx="5.6" ry="3.4" transform="rotate(20 47 53)"/><ellipse cx="31" cy="40" rx="5.6" ry="3.4" transform="rotate(-15 31 40)"/><ellipse cx="33" cy="50" rx="5.6" ry="3.4" transform="rotate(15 33 50)"/>'
    + '<path d="M47 57c3 1 4 4 2 5.5s-4-.5-2.6-2.2 2.4.4 1.6 1.3" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  otra: POT + '<path d="M31 43V28h2v15z"/><path d="M32 32c-1-8-8-13-16-12 1 8 8 13 16 12z"/><path d="M32 28c1-8 8-13 16-12-1 8-8 13-16 12z"/>',
};

export const art = (cat, cls = '') =>
  `<svg class="art ${cls}" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${ART[cat] || ART.otra}</svg>`;

// Íconos de línea (24×24)
const ICO = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  star: '<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/>',
  sparkle: '<path d="M12 3c.9 4.6 2.6 6.3 7 7.2-4.4.9-6.1 2.6-7 7.2-.9-4.6-2.6-6.3-7-7.2 4.4-.9 6.1-2.6 7-7.2zM19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z"/>',
  camera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z"/><circle cx="12" cy="13.3" r="3.4"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="M20.5 15.5l-4.5-4.5-8.5 8"/>',
  trash: '<path d="M5 7h14M10 7V4.8h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M4 13.5h16M12 9c-1.5-3.5-6-4-6-1.5C6 9 9.5 9 12 9zm0 0c1.5-3.5 6-4 6-1.5C18 9 14.5 9 12 9z"/>',
  bag: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 10V7.5a3 3 0 0 1 6 0V10"/>',
  sprout: '<path d="M12 20v-8"/><path d="M12 12c0-4-3-6.5-7.5-6.5 0 4 3 6.5 7.5 6.5zM12 14.5c0-4 3-6.5 7.5-6.5 0 4-3 6.5-7.5 6.5z"/>',
  leaf: '<path d="M5 19c0-8.5 5.5-14 15-14 0 9.5-5.5 15-14 15"/><path d="M5 19.5l8-8"/>',
  note: '<path d="M6 3.5h8.5L18 7v13.5H6z"/><path d="M9 11h6M9 15h6"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
  share: '<circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M8.7 10.8l6.6-3.6M8.7 13.2l6.6 3.6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-8A6 6 0 0 0 6.4 9.2 4.7 4.7 0 0 0 7 18.5z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>',
};
export const ico = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICO[name] || ''}</svg>`;

// Prioridad de un deseo: 1 a 3 florcitas
const FLOWER = '<circle cx="12" cy="6.5" r="3.6"/><circle cx="17.2" cy="10.3" r="3.6"/><circle cx="15.2" cy="16.4" r="3.6"/><circle cx="8.8" cy="16.4" r="3.6"/><circle cx="6.8" cy="10.3" r="3.6"/>';
export const flowers = n => `<span class="flw">${[1, 2, 3].map(i =>
  `<svg viewBox="0 0 24 24" fill="currentColor" class="${i <= n ? '' : 'off'}" aria-hidden="true">${FLOWER}</svg>`).join('')}</span>`;

// Marca de la app: un lente (como una Pokédex) con un brote
export const logo = (cls = '') => `<svg class="logo ${cls}" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="31" fill="#3b7748"/><circle cx="32" cy="32" r="21.5" fill="#fffaf2" stroke="#285834" stroke-width="3"/>
  <path d="M32 46V31" stroke="#3b7748" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M32 35c-1-7.5-7-11.5-13.5-10.5 1 7.5 7 11.5 13.5 10.5z" fill="#3b7748"/>
  <path d="M32 31c1-7.5 7-11.5 13.5-10.5-1 7.5-7 11.5-13.5 10.5z" fill="#6aa86a"/>
  <circle cx="51" cy="13" r="5" fill="#e79aab" stroke="#fffaf2" stroke-width="2.5"/></svg>`;
