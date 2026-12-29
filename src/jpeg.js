// Accepts only a real JPEG and drops every metadata segment (EXIF, GPS, XMP, comments). Null if invalid.
export function cleanJpeg(buf) {
  const b = new Uint8Array(buf), keep = [];
  if (b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8 || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) return null;
  let i = 2, w = 0, h = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    const len = (b[i + 2] << 8) | b[i + 3], end = i + 2 + len;
    if (len < 2 || end > b.length) return null;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = (b[i + 5] << 8) | b[i + 6]; w = (b[i + 7] << 8) | b[i + 8]; }
    const meta = m === 0xfe || (m >= 0xe1 && m <= 0xef && m !== 0xe2 && m !== 0xee); // keep colour profile and Adobe marker
    if (!meta) keep.push(b.subarray(i, end));
    if (m === 0xda) { // image data to the end; nothing may follow it but more scans
      if (!w || !h || w > 2400 || h > 2400) return null;
      keep.push(b.subarray(end));
      const out = new Uint8Array(2 + keep.reduce((s, k) => s + k.length, 0));
      out.set([0xff, 0xd8]);
      let o = 2;
      for (const k of keep) { out.set(k, o); o += k.length; }
      return out;
    }
    i = end;
  }
  return null;
}
