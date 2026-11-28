// Tiny square-wave bleeps, Tamagotchi style.
export class Bleeper {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.disabled) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.06;
      this.master.connect(this.ctx.destination);
    } catch {
      this.disabled = true;
      this.ctx = null;
    }
  }

  tone(freq, dur = 0.05, when = 0, type = 'square') {
    if (!this.ctx || this.muted || this.ctx.state === 'closed') return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(1, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  press() { this.tone(1320, 0.04); }
  fail() { this.tone(330, 0.09); this.tone(220, 0.14, 0.09); }
  success() { this.tone(660, 0.06); this.tone(880, 0.06, 0.07); this.tone(1320, 0.1, 0.14); }
  levelup() {
    // Promotion fanfare: ta-da-da-DAAA, then a sparkle.
    const seq = [[523, 0.1, 0], [659, 0.1, 0.12], [784, 0.1, 0.24], [1047, 0.32, 0.36], [784, 0.08, 0.72], [1047, 0.36, 0.82]];
    seq.forEach(([f, d, w]) => this.tone(f, d, w));
    [1568, 1976, 2637].forEach((f, i) => this.tone(f, 0.06, 1.2 + i * 0.06, 'triangle'));
  }
  hit() { this.tone(1175, 0.05); this.tone(1568, 0.07, 0.05); }
  miss() { this.tone(260, 0.12, 0, 'sawtooth'); }
  ping() { this.tone(1760, 0.07); this.tone(1760, 0.07, 0.12); }
  poke() { this.tone(900 + Math.random() * 300, 0.06, 0, 'triangle'); }
  shake() { [700, 500, 700, 500].forEach((f, i) => this.tone(f, 0.05, i * 0.06)); }
  bark() { this.tone(300, 0.05, 0, 'sawtooth'); this.tone(420, 0.08, 0.05, 'sawtooth'); }
  jingle() { [2093, 2637, 2093, 3136].forEach((f, i) => this.tone(f, 0.05, i * 0.05, 'triangle')); }
  boot() {
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.08, i * 0.1));
    this.tone(1760, 0.18, 0.32, 'triangle');
  }
  ship() {
    this.tone(784, 0.06); this.tone(988, 0.06, 0.07); this.tone(1175, 0.06, 0.14); this.tone(1568, 0.16, 0.21);
  }
  sleep() { this.tone(660, 0.1); this.tone(440, 0.18, 0.12); }
  action(type) {
    if (type === 'coffee') { this.tone(880, 0.05); this.tone(1100, 0.05, 0.06); }
    else if (type === 'work') { this.tone(740, 0.05); }
    else if (type === 'connect') { this.tone(988, 0.05); this.tone(1175, 0.05, 0.06); }
    else if (type === 'play') { this.tone(1047, 0.04); this.tone(1319, 0.04, 0.05); this.tone(1568, 0.06, 0.1); }
  }
}
