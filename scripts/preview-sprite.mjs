#!/usr/bin/env node
// Render sprites from src/sprites.js to a PNG for a quick look.
// Usage: node scripts/preview-sprite.mjs <exportName>[.<frameIndex>] ... [--out file.png] [--scale 10]
import { deflateSync } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args.splice(outIdx, 2)[1] : '.shots/sprite.png';
const scaleIdx = args.indexOf('--scale');
const SCALE = scaleIdx >= 0 ? Number(args.splice(scaleIdx, 2)[1]) : 10;

const mod = Object.assign({},
  await import(pathToFileURL(path.resolve('src/sprites.js')).href),
  await import(pathToFileURL(path.resolve('src/sprites-mark.js')).href),
  await import(pathToFileURL(path.resolve('src/sprites-jack.js')).href));

function resolve(spec) {
  const [name, frame] = spec.split('.');
  let v = mod[name];
  if (!v) {
    for (const k of Object.keys(mod)) {
      const o = mod[k];
      if (o && typeof o === 'object' && !Array.isArray(o) && o[name]) v = o[name];
      if (Array.isArray(o)) { const st = o.find((s) => s.key === name); if (st) v = st.frames; }
    }
  }
  if (!v) throw new Error(`Unknown sprite ${name}`);
  if (Array.isArray(v)) return frame !== undefined ? [v[Number(frame)]] : v;
  if (v.frames) return v.frames;
  return [v];
}

const sprites = args.flatMap(resolve);
const GAP = 2;
const W = sprites.reduce((a, s) => a + s.w + GAP, GAP);
const H = Math.max(...sprites.map((s) => s.h)) + GAP * 2;

const BG = [0x93, 0xa3, 0x8b], OFF = [0x8a, 0x9a, 0x82], ON = [0x19, 0x23, 0x1a];
const px = new Uint8Array(W * SCALE * H * SCALE * 3);
function fill(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const o = (j * W * SCALE + i) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
  }
}
fill(0, 0, W * SCALE, H * SCALE, BG);
let cx = GAP;
for (const s of sprites) {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const on = s.rows[y][x] === '#';
    fill((cx + x) * SCALE, (GAP + y) * SCALE, SCALE - 1, SCALE - 1, on ? ON : OFF);
  }
  cx += s.w + GAP;
}

// PNG encode
const crcTable = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buf) => { let c = -1; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W * SCALE, 0); ihdr.writeUInt32BE(H * SCALE, 4); ihdr[8] = 8; ihdr[9] = 2;
const rowLen = W * SCALE * 3;
const raw = Buffer.alloc((rowLen + 1) * H * SCALE);
for (let y = 0; y < H * SCALE; y++) { raw[y * (rowLen + 1)] = 0; Buffer.from(px.buffer, y * rowLen, rowLen).copy(raw, y * (rowLen + 1) + 1); }
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
]);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log(`${out} ${W * SCALE}x${H * SCALE}`);
