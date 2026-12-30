// Turns the models in models/ (.glb files, no textures) into client/made.js, so the game has them as shapes like any other:
//   node scripts/model.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// The corners and triangles in a .glb
export function readModel(file) {
  if (file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2) throw new Error('Not a .glb');
  const words = file.readUInt32LE(12), info = JSON.parse(file.toString('utf8', 20, 20 + words)), bytes = 28 + words;
  if (info.nodes.some((n) => n.matrix || n.rotation || n.scale || n.translation)) throw new Error('This one has moved or turned pieces, and we can\'t read those yet');
  const KINDS = { 5123: [2, (at) => file.readUInt16LE(at)], 5125: [4, (at) => file.readUInt32LE(at)], 5126: [4, (at) => file.readFloatLE(at)] };
  const list = (k) => {
    const a = info.accessors[k], view = info.bufferViews[a.bufferView], n = a.type === 'VEC3' ? 3 : 1, [size, read] = KINDS[a.componentType];
    const from = bytes + (view.byteOffset || 0) + (a.byteOffset || 0), step = view.byteStride || size * n;
    return Array.from({ length: a.count * n }, (_, i) => read(from + Math.floor(i / n) * step + (i % n) * size));
  };
  const corners = [], triangles = [];
  for (const mesh of info.meshes) for (const p of mesh.primitives) {
    if ((p.mode ?? 4) !== 4) throw new Error('Only triangles');
    const at = corners.length / 3;
    for (const c of list(p.attributes.POSITION)) corners.push(c);
    for (const i of list(p.indices)) triangles.push(i + at);
  }
  return { corners, triangles };
}

// Fits it in a box of 1 by 1 by 1 around the middle, like the other shapes, and packs it small
export function packModel({ corners, triangles }) {
  if (corners.length / 3 > 65535) throw new Error('Way too many corners');
  const low = [0, 1, 2].map((k) => corners.reduce((m, c, i) => (i % 3 === k ? Math.min(m, c) : m), Infinity));
  const high = [0, 1, 2].map((k) => corners.reduce((m, c, i) => (i % 3 === k ? Math.max(m, c) : m), -Infinity));
  const size = Math.max(...high.map((h, k) => h - low[k]));
  const at = Int16Array.from(corners, (c, i) => Math.round(((c - (low[i % 3] + high[i % 3]) / 2) / size) * 65534));
  const text = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  return [text(at), text(Uint16Array.from(triangles))];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let out = '// Made by scripts/model.js out of models/. Don\'t change it by hand.\n// Each one: where the corners are, and which three make a triangle\nexport const MADE = {\n';
  for (const f of fs.readdirSync(path.join(ROOT, 'models')).filter((f) => f.endsWith('.glb')).sort()) {
    const model = readModel(fs.readFileSync(path.join(ROOT, 'models', f)));
    out += `  ${path.basename(f, '.glb')}: ${JSON.stringify(packModel(model)).replaceAll('"', '\'').replace(',', ', ')},\n`;
    console.log(`${f}: ${model.triangles.length / 3} triangles`);
  }
  fs.writeFileSync(path.join(ROOT, 'client', 'made.js'), `${out}};\n`);
}
