// A zip of stored (uncompressed) entries: the generated projects are a few small text files, so a library is not worth it.
// An entry with null text is a folder. Times are fixed, so the same files always give the same bytes.

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// 1980-01-01 00:00, the zip epoch.
const DOS_DATE = 0x21;

export function zip(entries: { path: string; text: string | null }[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const header = (size: number, fields: [bits: 16 | 32, value: number][]) => {
    const out = new DataView(new ArrayBuffer(size));
    let at = 0;
    for (const [bits, value] of fields) {
      if (bits === 16) out.setUint16(at, value, true);
      else out.setUint32(at, value, true);
      at += bits / 8;
    }
    return new Uint8Array(out.buffer);
  };
  for (const entry of entries) {
    const folder = entry.text === null;
    const name = encoder.encode(folder ? `${entry.path}/` : entry.path);
    const data = encoder.encode(entry.text ?? "");
    const crc = crc32(data);
    // Bit 11: the name is UTF-8. Unix permissions in the high bits of the external attributes: 0755 folders, 0644 files.
    const common: [16 | 32, number][] = [[16, 20], [16, 0x0800], [16, 0], [16, 0], [16, DOS_DATE], [32, crc], [32, data.length], [32, data.length], [16, name.length], [16, 0]];
    parts.push(header(30, [[32, 0x04034b50], ...common]), name, data);
    central.push(
      header(46, [
        [32, 0x02014b50], [16, 0x031e], ...common.slice(0, 10), [16, 0], [16, 0], [16, 0],
        [32, ((folder ? 0o40755 : 0o100644) << 16) >>> 0], [32, offset],
      ]),
      name,
    );
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const all = [...parts, ...central, header(22, [[32, 0x06054b50], [16, 0], [16, 0], [16, entries.length], [16, entries.length], [32, centralSize], [32, offset], [16, 0]])];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
