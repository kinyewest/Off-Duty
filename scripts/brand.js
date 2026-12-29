// Gives a Windows program our own icon and name.
// Windows keeps those in the program's "resources": a small tree of type -> name -> language -> data.
// This reads the tree, swaps a few branches, and writes it back in the same place.
import fs from 'node:fs';

const ICON = 3, ICON_GROUP = 14, VERSION = 16, ENGLISH = 1033;
const SUB = 0x80000000; // marks "this points to more tree" and "this name is text"

// Where the resources are in the file, and where Windows will put them in memory.
function locate(fd) {
  const read = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
  const pe = read(0x3c, 4).readUInt32LE(), head = read(pe, 24);
  if (head.toString('latin1', 0, 4) !== 'PE\0\0') throw new Error('That is not a Windows program');
  const optional = pe + 24, entry = optional + 112 + 2 * 8; // the third entry in the list is the resources
  const memory = read(entry, 4).readUInt32LE();
  for (let i = 0; i < head.readUInt16LE(6); i++) {
    const s = read(optional + head.readUInt16LE(20) + i * 40, 40);
    if (s.readUInt32LE(12) === memory) return { memory, room: s.readUInt32LE(16), pos: s.readUInt32LE(20), sizeAt: entry + 4 };
  }
  throw new Error('That program has no resources');
}

function parse(b, memory) {
  const walk = (at) => {
    const out = new Map(), n = b.readUInt16LE(at + 12) + b.readUInt16LE(at + 14);
    for (let i = 0; i < n; i++) {
      let name = b.readUInt32LE(at + 16 + i * 8), to = b.readUInt32LE(at + 20 + i * 8);
      if (name >= SUB) { name -= SUB; name = b.toString('utf16le', name + 2, name + 2 + 2 * b.readUInt16LE(name)); }
      if (to >= SUB) out.set(name, walk(to - SUB));
      else { const from = b.readUInt32LE(to) - memory; out.set(name, Buffer.from(b.subarray(from, from + b.readUInt32LE(to + 4)))); }
    }
    return out;
  };
  return walk(0);
}

// Tables first, then the list of data, then the names, then the data itself.
function pack(tree, memory) {
  const tables = [], leaves = [], names = [];
  const collect = (t) => { tables.push(t); for (const v of t.values()) if (v instanceof Map) collect(v); else leaves.push(v); };
  collect(tree);
  const where = new Map();
  let at = 0;
  for (const t of tables) { where.set(t, at); at += 16 + t.size * 8; }
  for (const l of leaves) { where.set(l, at); at += 16; }
  for (const t of tables) for (const k of t.keys()) if (typeof k === 'string') { names.push([k, at]); at += 2 + k.length * 2; }
  const data = leaves.map((l) => { at = (at + 7) & ~7; const pos = at; at += l.length; return pos; });
  const b = Buffer.alloc(at), nameAt = new Map(names);
  for (const t of tables) {
    // Windows wants text names first, then numbers, both in order
    const keys = [...t.keys()].sort((p, q) => (typeof p === typeof q ? (p < q ? -1 : 1) : typeof p === 'string' ? -1 : 1));
    let o = where.get(t);
    b.writeUInt16LE(keys.filter((k) => typeof k === 'string').length, o + 12);
    b.writeUInt16LE(keys.filter((k) => typeof k === 'number').length, o + 14);
    o += 16;
    for (const k of keys) {
      const v = t.get(k);
      b.writeUInt32LE(typeof k === 'string' ? nameAt.get(k) + SUB : k, o);
      b.writeUInt32LE(where.get(v) + (v instanceof Map ? SUB : 0), o + 4);
      o += 8;
    }
  }
  leaves.forEach((l, i) => {
    b.writeUInt32LE(memory + data[i], where.get(l));
    b.writeUInt32LE(l.length, where.get(l) + 4);
    l.copy(b, data[i]);
  });
  for (const [text, pos] of names) { b.writeUInt16LE(text.length, pos); b.write(text, pos + 2, 'utf16le'); }
  return b;
}

// An .ico file is the same thing with the pictures stuck on the end.
function icon(ico) {
  const n = ico.readUInt16LE(4), group = Buffer.alloc(6 + n * 14), pictures = new Map();
  ico.copy(group, 0, 0, 6);
  for (let i = 0; i < n; i++) {
    const from = 6 + i * 16, size = ico.readUInt32LE(from + 8), start = ico.readUInt32LE(from + 12);
    ico.copy(group, 6 + i * 14, from, from + 12);
    group.writeUInt16LE(i + 1, 6 + i * 14 + 12);
    pictures.set(i + 1, new Map([[ENGLISH, Buffer.from(ico.subarray(start, start + size))]]));
  }
  return { group, pictures };
}

// What you see under Properties > Details, in Task Manager and when Windows asks about the firewall.
function versionInfo(version, strings) {
  const pad = (b) => Buffer.concat([b, Buffer.alloc(-b.length & 3)]);
  const block = (name, value, inside = []) => {
    const text = typeof value === 'string', bytes = text ? Buffer.from(`${value}\0`, 'utf16le') : value;
    let b = Buffer.concat([pad(Buffer.concat([Buffer.alloc(6), Buffer.from(`${name}\0`, 'utf16le')])), bytes]);
    for (const x of inside) b = Buffer.concat([pad(b), x]);
    b.writeUInt16LE(b.length, 0);
    b.writeUInt16LE(text ? value.length + 1 : bytes.length, 2);
    b.writeUInt16LE(text || (inside.length && !bytes.length) ? 1 : 0, 4);
    return b;
  };
  const [a, c, d] = version.split('.').map(Number), numbers = Buffer.alloc(52), none = Buffer.alloc(0);
  [0xfeef04bd, 0x10000, a * 65536 + c, d * 65536, a * 65536 + c, d * 65536, 0x3f, 0, 0x40004, 1].forEach((v, i) => numbers.writeUInt32LE(v, i * 4));
  const language = Buffer.from([0x09, 0x04, 0xb0, 0x04]); // US English, Unicode
  return block('VS_VERSION_INFO', numbers, [
    block('StringFileInfo', none, [block('040904b0', none, Object.entries(strings).map(([k, v]) => block(k, v)))]),
    block('VarFileInfo', none, [block('Translation', language)]),
  ]);
}

export function brand(exe, { ico, name, version }) {
  const fd = fs.openSync(exe, 'r+');
  try {
    const { memory, room, pos, sizeAt } = locate(fd);
    const old = Buffer.alloc(room);
    fs.readSync(fd, old, 0, room, pos);
    const tree = parse(old, memory), { group, pictures } = icon(ico);
    tree.set(ICON, pictures);
    tree.set(ICON_GROUP, new Map([[1, new Map([[ENGLISH, group]])]]));
    tree.set(VERSION, new Map([[1, new Map([[ENGLISH, versionInfo(version, {
      FileDescription: name, FileVersion: version, InternalName: name, OriginalFilename: `${name}.exe`, ProductName: name, ProductVersion: version,
    })]])]]));
    const packed = pack(tree, memory);
    if (packed.length > room) throw new Error(`The new icon is ${packed.length - room} bytes too big`);
    fs.writeSync(fd, Buffer.concat([packed, Buffer.alloc(room - packed.length)]), 0, room, pos);
    const size = Buffer.alloc(4);
    size.writeUInt32LE(packed.length);
    fs.writeSync(fd, size, 0, 4, sizeAt);
  } finally { fs.closeSync(fd); }
}
