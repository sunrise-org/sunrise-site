// A package's registry kind, read in the browser from its zip directory (the file's tail), so a big pack isn't read whole.
export type ZipKind = "resourcepack" | "datapack" | "shaderpack";
export type SmodKind = "mod" | "native-mod";

const EOCD = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX_DIRECTORY = 8 << 20;
const MAX_MANIFEST = 1 << 20;
const MANIFEST = "sunrise-mod.toml";

type Entry = { name: string; method: number; size: number; local: number };

// null when it isn't a zip it can read (no end record, zip64, a directory past the end).
async function directory(file: Blob): Promise<Entry[] | null> {
  const tailStart = Math.max(0, file.size - (0xffff + 22));
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === EOCD) {
      end = i;
      break;
    }
  }
  if (end < 0) return null;
  const size = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (size > MAX_DIRECTORY || offset + size > file.size) return null;
  const dir = new DataView(await file.slice(offset, offset + size).arrayBuffer());
  const utf8 = new TextDecoder();
  const entries: Entry[] = [];
  for (let at = 0; at + 46 <= dir.byteLength && dir.getUint32(at, true) === ENTRY; ) {
    const nameLength = dir.getUint16(at + 28, true);
    const rest = nameLength + dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true);
    const name = utf8.decode(new Uint8Array(dir.buffer, dir.byteOffset + at + 46, Math.min(nameLength, dir.byteLength - at - 46)));
    entries.push({ name: name.replace(/\\/g, "/"), method: dir.getUint16(at + 10, true), size: dir.getUint32(at + 20, true), local: dir.getUint32(at + 42, true) });
    at += 46 + rest;
  }
  return entries;
}

// A shaders/ folder at the root is a shader pack, pack.mcmeta with data/ a data pack, with assets/ a resource pack.
export async function zipKind(file: Blob): Promise<ZipKind | null> {
  try {
    const entries = await directory(file);
    if (!entries) return null;
    const has = (prefix: string) => entries.some((e) => e.name.startsWith(prefix));
    if (has("shaders/")) return "shaderpack";
    if (!entries.some((e) => e.name === "pack.mcmeta")) return null;
    const data = has("data/");
    const assets = has("assets/");
    if (data && !assets) return "datapack";
    if (assets && !data) return "resourcepack";
    return null;
  } catch {
    return null;
  }
}

// A .smod is a native mod when its manifest has a [native] table, as the registry's check reads it (Package::is_native).
export async function smodKind(file: Blob): Promise<SmodKind | null> {
  try {
    const entry = (await directory(file))?.find((e) => e.name === MANIFEST);
    if (!entry || entry.size > MAX_MANIFEST || (entry.method !== 0 && entry.method !== 8)) return null;
    const header = new DataView(await file.slice(entry.local, entry.local + 30).arrayBuffer());
    if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL) return null;
    const start = entry.local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const body = file.slice(start, start + entry.size);
    const stream = entry.method === 8 ? body.stream().pipeThrough(new DecompressionStream("deflate-raw")) : body.stream();
    const toml = await new Response(stream).text();
    return /^\s*(\[\[?native[.\]]|native\s*=)/m.test(toml) ? "native-mod" : "mod";
  } catch {
    return null;
  }
}
