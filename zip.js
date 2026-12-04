// Leer archivos .zip sin librerías (las plantas de ejemplo de #/ejemplo vienen en un .zip).
// Acepta .zip sin comprimir y comprimidos.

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
