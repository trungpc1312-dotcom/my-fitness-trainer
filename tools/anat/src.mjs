/* Đọc dữ liệu thô BodyParts3D (atlas.json + body-*.bin) — dữ liệu thô không nằm trong repo.
   Đường dẫn: biến môi trường ANAT_SRC hoặc tham số đầu tiên. */
import fs from 'node:fs';
import path from 'node:path';
export function openAtlas(dir) {
  const A = JSON.parse(fs.readFileSync(path.join(dir, 'atlas.json'), 'utf8'));
  const bufs = A.chunks.map(c => { const b = fs.readFileSync(path.join(dir, path.basename(c.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); });
  const get = p => {
    const b = bufs[p.chunk];
    return {
      name: p.name, system: p.system, bounds: p.bounds,
      pos: new Float32Array(b.slice(p.positions, p.positions + p.vertexCount * 12)),
      nrm: new Int16Array(b.slice(p.normals, p.normals + p.vertexCount * 6)),
      idx: new Uint32Array(b.slice(p.indices, p.indices + p.indexCount * 4)),
    };
  };
  return { A, parts: A.parts, get };
}
export const SRC = process.env.ANAT_SRC || process.argv[2] || '/home/claude/demo3d/ha/public/models';
