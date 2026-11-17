import assert from "node:assert/strict";
import { test } from "node:test";
import { smodKind, zipKind } from "./zip-kind.ts";

type Bytes = Uint8Array<ArrayBuffer>;
const bytes = (s: string): Bytes => new Uint8Array(new TextEncoder().encode(s));
const deflate = async (b: Bytes): Promise<Bytes> => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());

// A zip with each file stored (method 0) or deflated (8); the reader checks no CRC, so it is left 0.
async function zip(files: Record<string, string>, method: 0 | 8 = 8): Promise<Blob> {
  const parts: Bytes[] = [];
  const central: Bytes[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = bytes(name);
    const raw = bytes(text);
    const data = method === 8 ? await deflate(raw) : raw;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(8, method, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, n.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(10, method, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, raw.length, true);
    entry.setUint16(28, n.length, true);
    entry.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), n, data);
    central.push(new Uint8Array(entry.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
}

const content = 'id = "ruby"\nname = "Ruby"\nversion = "1.0.0"\n';
const native = `${content}\n[native]\ngame = "26.3"\nsunrise = "${"a".repeat(40)}"\n`;

test("a .smod whose manifest has a [native] table is a native mod, whether deflated or stored", async () => {
  assert.equal(await smodKind(await zip({ "sunrise-mod.toml": native, "src/lib.rs": "" })), "native-mod");
  assert.equal(await smodKind(await zip({ "sunrise-mod.toml": native }, 0)), "native-mod");
});

test("a .smod with no [native] table is a mod, even when a value or comment says native", async () => {
  assert.equal(await smodKind(await zip({ "data/ruby/sunrise/item/ruby.json": "{}", "sunrise-mod.toml": `${content}description = "[native] soon"\n# [native]\n` })), "mod");
});

test("a .smod it can't read leaves the kind to the submitter", async () => {
  assert.equal(await smodKind(await zip({ "horizon-mod.toml": native })), null);
  assert.equal(await smodKind(new Blob([bytes("not a zip")])), null);
});

test("a .zip still reads as its pack kind", async () => {
  assert.equal(await zipKind(await zip({ "pack.mcmeta": "{}", "data/x/tags/a.json": "{}" })), "datapack");
  assert.equal(await zipKind(await zip({ "shaders/final.fsh": "" })), "shaderpack");
});
