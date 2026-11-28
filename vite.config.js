import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Count the source so the pet can brag about it on the BUILD page.
function countSource(dir) {
  let files = 0;
  let lines = 0;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { const r = countSource(p); files += r.files; lines += r.lines; continue; }
    if (!/\.(js|html|css)$/.test(name)) continue;
    files++;
    lines += fs.readFileSync(p, 'utf8').split('\n').length;
  }
  return { files, lines };
}

const src = countSource(path.resolve('src'));
const html = fs.readFileSync(path.resolve('index.html'), 'utf8').split('\n').length;
const readVersion = (pkg) => JSON.parse(fs.readFileSync(path.resolve('node_modules', pkg, 'package.json'), 'utf8')).version;
const threeVersion = readVersion('three');
const viteVersion = readVersion('vite');

export default defineConfig({
  define: {
    __BUILD_INFO__: JSON.stringify({
      files: src.files + 1,
      lines: src.lines + html,
      three: threeVersion,
      vite: viteVersion,
      built: new Date().toISOString().slice(0, 10),
    }),
  },
});
