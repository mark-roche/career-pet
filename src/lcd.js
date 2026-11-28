import * as THREE from 'three';
import { glyphFor, GLYPH_W, GLYPH_H, ADVANCE } from './font.js';

export const LCD_W = 96;
export const LCD_H = 48;
const SCALE = 6; // canvas pixels per LCD pixel

export const LCD_PALETTES = {
  classic: { bg: '#8f9c86', off: '#87947e', on: '#1b221b', onDim: '#4a564a' },
  stone: { bg: '#a3a396', off: '#9b9b8e', on: '#1e1e1c', onDim: '#58584f' },
  paper: { bg: '#cfcbbd', off: '#c6c2b4', on: '#26261f', onDim: '#6d6d64' },
  gameboy: { bg: '#8bac0f', off: '#7f9f0e', on: '#0f380f', onDim: '#306230' },
  amber: { bg: '#1c1510', off: '#261d15', on: '#e3a243', onDim: '#7d5a2b' },
  ice: { bg: '#15181d', off: '#1d2128', on: '#b8d6e6', onDim: '#5c6c78' },
};

export class LCD {
  constructor() {
    this.w = LCD_W;
    this.h = LCD_H;
    this.fb = new Uint8Array(this.w * this.h);
    this.dim = false;
    this.clip = null; // {x, y, w, h} or null
    this.palette = LCD_PALETTES.classic;
    this.contrast = 1; // 0.6 .. 1.4 scales the 'on' pixel darkness/brightness toward bg

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w * SCALE;
    this.canvas.height = this.h * SCALE;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.anisotropy = 8;
  }

  clear() {
    this.fb.fill(0);
  }

  px(x, y, v = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = this.clip;
    if (c && (x < c.x || y < c.y || x >= c.x + c.w || y >= c.y + c.h)) return;
    this.fb[y * this.w + x] = v;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.fb[y * this.w + x];
  }

  rect(x, y, w, h, v = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, v);
  }

  frame(x, y, w, h, v = 1) {
    for (let i = 0; i < w; i++) { this.px(x + i, y, v); this.px(x + i, y + h - 1, v); }
    for (let j = 0; j < h; j++) { this.px(x, y + j, v); this.px(x + w - 1, y + j, v); }
  }

  invert(x, y, w, h) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      this.px(x + i, y + j, this.get(x + i, y + j) ? 0 : 1);
    }
  }

  sprite(x, y, spr, v = 1, scale = 1) {
    for (let j = 0; j < spr.h; j++) {
      const row = spr.rows[j];
      for (let i = 0; i < spr.w; i++) {
        if (row[i] !== '#') continue;
        if (scale === 1) this.px(x + i, y + j, v);
        else this.rect(x + i * scale, y + j * scale, scale, scale, v);
      }
    }
  }

  text(x, y, str, v = 1) {
    let cx = x;
    for (const ch of str) {
      const g = glyphFor(ch);
      for (let j = 0; j < GLYPH_H; j++) for (let i = 0; i < GLYPH_W; i++) {
        if (g[j][i] === '1') this.px(cx + i, y + j, v);
      }
      cx += ADVANCE;
    }
    return cx;
  }

  textCentered(y, str, v = 1) {
    const w = str.length * ADVANCE - 1;
    return this.text(Math.floor((this.w - w) / 2), y, str, v);
  }

  // Text that scrolls horizontally when wider than `w`.
  marquee(x, y, w, str, t, v = 1, speed = 10) {
    const tw = str.length * ADVANCE - 1;
    if (tw <= w) { this.text(x, y, str, v); return; }
    const gap = 12;
    const period = tw + gap;
    const off = Math.floor(t * speed) % period;
    const prev = this.clip;
    this.clip = { x, y, w, h: GLYPH_H };
    this.text(x - off, y, str, v);
    this.text(x - off + period, y, str, v);
    this.clip = prev;
  }

  // Horizontal progress bar with a 1px frame.
  bar(x, y, w, h, ratio) {
    this.frame(x, y, w, h);
    const inner = Math.round((w - 2) * Math.max(0, Math.min(1, ratio)));
    this.rect(x + 1, y + 1, inner, h - 2);
  }

  setPalette(name) {
    this.palette = LCD_PALETTES[name] || LCD_PALETTES.classic;
  }

  // Blit the framebuffer to the canvas and flag the texture.
  present() {
    const ctx = this.ctx;
    const PALETTE = this.palette;
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const on = this.dim ? PALETTE.onDim : PALETTE.on;
    const gap = 1;
    const size = SCALE - gap;

    ctx.fillStyle = PALETTE.off;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.fb[y * this.w + x]) ctx.fillRect(x * SCALE, y * SCALE, size, size);
    }
    ctx.fillStyle = on;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.fb[y * this.w + x]) ctx.fillRect(x * SCALE, y * SCALE, size, size);
    }
    this.texture.needsUpdate = true;
  }
}
