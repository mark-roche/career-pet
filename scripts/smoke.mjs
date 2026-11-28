// Headless smoke test. Runs the game loop in Node with a fake LCD and prints frames as ASCII.
// Usage: npm run smoke            (summary + key frames)
//        npm run smoke -- --all   (every frame)
import { glyphFor } from '../src/font.js';

globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = v; }, removeItem(k) { delete this._m[k]; } };

class FakeLCD {
  constructor() { this.w = 96; this.h = 48; this.fb = new Uint8Array(96 * 48); this.clip = null; this.dim = false; }
  clear() { this.fb.fill(0); }
  px(x, y, v = 1) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= 96 || y >= 48) return; const c = this.clip; if (c && (x < c.x || y < c.y || x >= c.x + c.w || y >= c.y + c.h)) return; this.fb[y * 96 + x] = v; }
  get(x, y) { return (x < 0 || y < 0 || x >= 96 || y >= 48) ? 0 : this.fb[y * 96 + x]; }
  rect(x, y, w, h, v = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, v); }
  frame(x, y, w, h, v = 1) { for (let i = 0; i < w; i++) { this.px(x + i, y, v); this.px(x + i, y + h - 1, v); } for (let j = 0; j < h; j++) { this.px(x, y + j, v); this.px(x + w - 1, y + j, v); } }
  invert(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, this.get(x + i, y + j) ? 0 : 1); }
  sprite(x, y, s, v = 1, sc = 1) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (s.rows[j][i] === '#') { if (sc === 1) this.px(x + i, y + j, v); else this.rect(x + i * sc, y + j * sc, sc, sc, v); } }
  text(x, y, str, v = 1) { let cx = x; for (const ch of str) { const g = glyphFor(ch); for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j][i] === '1') this.px(cx + i, y + j, v); cx += 4; } return cx; }
  textCentered(y, s, v = 1) { return this.text(Math.floor((96 - (s.length * 4 - 1)) / 2), y, s, v); }
  bar(x, y, w, h, r) { this.frame(x, y, w, h); this.rect(x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(1, r))), h - 2); }
  marquee(x, y, w, str, t, v = 1, speed = 10) { const tw = str.length * 4 - 1; if (tw <= w) return this.text(x, y, str, v); const period = tw + 12; const off = Math.floor(t * speed) % period; const prev = this.clip; this.clip = { x, y, w, h: 5 }; this.text(x - off, y, str, v); this.text(x - off + period, y, str, v); this.clip = prev; }
  present() {}
  ascii() { let out = ''; for (let y = 0; y < 48; y++) { let row = ''; for (let x = 0; x < 96; x++) row += this.fb[y * 96 + x] ? '#' : '.'; out += row + '\n'; } return out; }
}

const { loadProfile } = await import('../src/profile.js');
const { Game } = await import('../src/game.js');

const all = process.argv.includes('--all');
const profile = loadProfile();
const events = [];
const game = new Game(profile, { onEvent: (t, a) => events.push(a ? `${t}:${a}` : t) });
const lcd = new FakeLCD();
const step = (sec) => { for (let i = 0; i < sec * 20; i++) game.update(0.05); };
const show = (label, rows = [0, 48]) => { game.draw(lcd); console.log(`\n== ${label} ==`); console.log(lcd.ascii().split('\n').slice(rows[0], rows[1]).join('\n')); };
const idle = () => { if (game.state.sleeping) game.wake(true); game.mode = 'idle'; game.action = null; game.toast = null; game.pendingPromotion = false; game.cursor = -1; };
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failures++; };

console.log(`profile: ${profile.name}, ${profile.years.toFixed(1)}y, ${profile.skills.length} skills, baseXp ${profile.baseXp}, level ${game.level + 1} ${game.stage.label}`);

step(3); idle(); if (all) show('IDLE');
check(game.mode === 'idle', 'boots to idle');

// Work
game.cursor = 0; game.press('A'); game.press('B'); step(1.2); if (all) show('WORK');
const xp0 = game.state.xp; step(2); 
check(game.mode === 'idle' && game.state.xp > xp0, `work ships +${game.state.xp - xp0} XP`);

// Triage
idle(); game.cursor = 2; game.press('A'); game.press('B');
check(game.mode === 'game', 'play opens triage');
let pressed = 0;
for (let i = 0; i < 400 && game.mode === 'game'; i++) {
  game.update(0.05);
  const tk = game.triage?.ticket;
  if (tk && game.time - tk.t0 > 0.3 && !tk._p) { tk._p = true; game.press(['A', 'B', 'C'][tk.lane]); pressed++; }
  if (i === 40 && all) show('TRIAGE');
}
check(game.mode === 'idle' && game.state.counters.bestTriage === 6, `triage ${pressed} routed, best ${game.state.counters.bestTriage}`);

// Event
idle(); game.startEvent('escalation'); game.update(0.05); if (all) show('EVENT', [6, 40]);
const xp1 = game.state.xp; game.press('B');
check(game.mode === 'idle' && game.state.xp - xp1 === 20, 'escalation accepted +20 XP');

// Walk + Jack
idle(); const j0 = game.state.jack; game.cursor = 3; game.press('A'); game.press('B'); step(1.5); if (all) show('WALK', [20, 47]);
step(2.2);
check(game.state.counters.walks === 1 && game.state.jack > j0, `walk done, jack ${Math.round(j0)} -> ${Math.round(game.state.jack)}`);
idle(); game.fetch(); step(0.5); if (all) show('FETCH', [14, 47]); step(1.3);
check(game.state.counters.fetches === 1, 'fetch counted');

// Pointer + buttons
idle(); game.setGaze({ x: 90, y: 5 }); game.poke(); game.update(0.05); if (all) show('POKE', [8, 32]);
check(game.action?.type === 'poke', `poke says ${game.action?.payload?.line}`);
step(1); game.setGaze(null); idle(); game.hold('C');
check(game.mode === 'clock', 'hold C opens clock'); if (all) show('CLOCK');
game.press('A'); idle(); game.hold('A');
check(game.mode === 'stats', 'hold A opens stats'); game.press('A');
check(game.mode === 'profile', 'A from stats opens profile'); game.press('B'); idle();

// Promotion
game.state.xp = 699; game.cursor = 1; game.press('A'); game.press('B'); step(3.5); if (all) show('PROMOTE');
check(game.level === 3, `promoted to ${game.stage.label}`);

// Menu row clean: nothing in rows 0-7 except icons during idle
idle(); game.state.xp = 1500; step(0.3); game.draw(lcd);
let bleed = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 96; x++) if (lcd.get(x, y) && x > 94) bleed++;
check(bleed === 0, 'nothing bleeds past the icon row');
show('IDLE, PRINCIPAL');

console.log(`\nevents: ${events.length}, failures: ${failures}`);
process.exit(failures ? 1 : 0);
