// Archivos .zip sin librerías, para la copia de respaldo.
// Las fotos ya vienen comprimidas (JPEG), así que se guardan tal cual (sin volver a comprimir).
// Al leer también se aceptan .zip comprimidos (por si la copia se volvió a comprimir en el computador).

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b) {
  let c = ~0;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

// entries: [{ name, data: Blob | string }]
export async function makeZip(entries) {
  const enc = new TextEncoder(), d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const bytes = typeof e.data === 'string' ? enc.encode(e.data) : new Uint8Array(await e.data.arrayBuffer());
    const name = enc.encode(e.name), crc = crc32(bytes), size = bytes.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);   // 0x0800: nombre en UTF-8
    h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
    h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true);
    parts.push(h, name, bytes);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
    c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(c, name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((a, x) => a + x.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

export async function readZip(blob) {
  const tailLen = Math.min(blob.size, 65557);
  const tail = new DataView(await blob.slice(blob.size - tailLen).arrayBuffer());
  let p = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { p = i; break; }
  if (p < 0) throw new Error('Ese archivo no es una copia de Plantadex');
  const count = tail.getUint16(p + 10, true), cdSize = tail.getUint32(p + 12, true), cdOff = tail.getUint32(p + 16, true);
  const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()), dec = new TextDecoder();
  const files = new Map();
  let o = 0;
  for (let k = 0; k < count; k++) {
    if (cd.getUint32(o, true) !== 0x02014b50) throw new Error('La copia está dañada');
    const nlen = cd.getUint16(o + 28, true);
    files.set(dec.decode(new Uint8Array(cd.buffer, o + 46, nlen)), {
      method: cd.getUint16(o + 10, true), csize: cd.getUint32(o + 20, true), loff: cd.getUint32(o + 42, true),
    });
    o += 46 + nlen + cd.getUint16(o + 30, true) + cd.getUint16(o + 32, true);
  }
  return {
    has: name => files.has(name),
    async get(name, type = '') {
      const f = files.get(name);
      if (!f) return null;
      const lh = new DataView(await blob.slice(f.loff, f.loff + 30).arrayBuffer());
      const start = f.loff + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
      const raw = blob.slice(start, start + f.csize, type);
      if (f.method === 0) return raw;
      if (f.method === 8 && 'DecompressionStream' in window) {
        const out = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
        return new Blob([out], { type });
      }
      throw new Error('No pude leer esa copia');
    },
  };
}
