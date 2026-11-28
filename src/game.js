import { STAGES, ICONS, PROPS } from './sprites.js';
import { MARK, HAND_OPEN, HAND_FIST } from './sprites-mark.js';
import { JACK, TENNIS_BALL, PAW } from './sprites-jack.js';
import { LCD_W, LCD_H } from './lcd.js';
import { formatTenure } from './profile.js';
import { BUILD } from './build-info.js';
import { glyphFor as glyphRows } from './font.js';

const SAVE_KEY = 'career-pet-save-v1';
const STAT_KEYS = ['energy', 'morale', 'focus', 'network'];
const DECAY_PER_HOUR = { energy: 5, morale: 4, focus: 6, network: 3 };
const LEVEL_XP = [0, 120, 320, 700, 1400];
const MENU = ['coffee', 'work', 'connect', 'play', 'walk', 'rest', 'stats', 'profile'];
const MENU_X = MENU.map((_, i) => 1 + i * 12);

const MARK_PIXELS = MARK.frames[0].rows.join('').split('#').length - 1;
const PET_S = 1; // pet sprite scale
const PET_W = MARK.frames[0].w * PET_S;
const PET_H = MARK.frames[0].h * PET_S;
const PET_X = (LCD_W - PET_W) / 2; // sprite left edge when centred
const GROUND_Y = 41; // pet bottom row + 1

// Career-stage props drawn over the character. Offsets are relative to the sprite's top-left.
const STAGE_BADGES = {
  egg: null,
  junior: { spr: 'lanyard', dx: 10, dy: 25 },
  specialist: { spr: 'mug', dx: -8, dy: 24 },
  lead: { spr: 'headset', dx: 0, dy: 9 },
  principal: { spr: 'crown', dx: 7, dy: 1 },
};

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const rnd = (n) => Math.floor(Math.random() * n);

// Random work events. B accepts, C declines. Timeout does nothing much.
const EVENTS = {
  ping: {
    title: 'SLACK PING', line: '@MARK QUICK Q?',
    accept: { network: 5, focus: -4, xp: 2, msg: 'REPLIED' },
    decline: { morale: -2, msg: 'LEFT ON READ' },
  },
  escalation: {
    title: 'ESCALATION!', line: 'MERCHANT IS DOWN',
    accept: { energy: -15, focus: -10, morale: 6, xp: 20, msg: 'SAVED THE DAY' },
    decline: { network: -5, msg: 'PASSED IT ON' },
  },
  meeting: {
    title: 'MEETING INVITE', line: 'SYNC, 30 MIN',
    accept: { energy: -8, network: 8, xp: 3, msg: 'GOOD SYNC' },
    decline: { focus: 5, network: -3, msg: 'DECLINED' },
  },
  review: {
    title: 'PR REVIEW', line: 'NEEDS EYES',
    accept: { focus: -6, network: 4, xp: 6, msg: 'APPROVED' },
    decline: { network: -2, msg: 'LATER' },
  },
  bug: {
    title: 'BUG REPORT', line: 'CHECKOUT 500S',
    accept: { energy: -10, focus: -6, xp: 12, msg: 'FIXED IT' },
    decline: { morale: -3, msg: 'FILED IT' },
  },
  jack: {
    title: 'JACK WANTS OUT', line: 'HE IS AT THE DOOR',
    accept: { energy: -6, morale: 10, xp: 4, msg: 'GOOD BOY', jack: 30 },
    decline: { morale: -4, msg: 'HE SIGHED', jack: -10 },
  },
};
const EVENT_KEYS = Object.keys(EVENTS);
const EVENT_TIMEOUT = 8;

// Triage mini-game: tickets fall into one of three lanes. Press the matching button.
const TRIAGE_LANES = [
  { button: 'A', x: 16, icon: 'bug', label: 'BUG' },
  { button: 'B', x: 48, icon: 'ask', label: 'ASK' },
  { button: 'C', x: 80, icon: 'pay', label: 'PAY' },
];
const TRIAGE_COUNT = 6;
// Mark is from Cork. About a third of what he says is Irish-coded.
const POKE_LINES = ['HEY!', 'WHAT?', 'BUSY!', 'YES?', 'HOWYA', 'WELL?', 'STORY?', 'GO WAY', 'AH HERE', 'WHA?', 'DIA DUIT', 'STOP IT'];
const POKE_ANNOYED = ['STOP THAT', 'COP ON', 'WOULD YA STOP', 'GIVE OVER', 'AH LADS', 'CALM DOWN', 'JAYSUS', 'WILL YA STOP'];
const SHAKE_LINES = ['WOAH', 'CALM DOWN', 'COP ON', 'EASY NOW', 'STOP THE LIGHTS', 'AH HERE', 'JAYSUS', 'GO HANDY', 'FECK'];
const SHAKE_FOOT = ['EASY NOW', 'TAKE IT HANDY', 'RELAX THE HEAD', 'GO HANDY', 'MIND YOURSELF', "I'M GRAND. STOP."];
const DIZZY_LINES = ['DIZZY', 'ROTTEN', 'STOP'];
const SLEEP_LINES = ['OICHE MHAITH', 'GNIGHT', 'OFF TO BED', 'NAP TIME', 'SLAN'];
const WAKE_LINES = ['GOOD NAP', 'GRAND NAP', 'THAT WAS CLASS', 'SOUND'];
const WIN_LINES = ['INBOX ZERO!', 'SAVAGE', 'CLASS', 'MIGHTY'];
const SHIP_LINES = ['SHIPPED!', 'SHIPPED, LIKE', 'SORTED', 'GRAND SO'];
const BACK_LINES = ["YOU'RE BACK", 'WELL, STRANGER', 'HOWYA NOW', 'AH THERE YA ARE'];
const pick = (arr) => arr[rnd(arr.length)];

// Jack. He has his own stat and his own opinions.
const JACK_W = JACK.frames[0].w;
const JACK_H = JACK.frames[0].h;
const JACK_LINES = ['WOOF', 'BORK', 'WUFF', 'ARF'];
const JACK_POKE = ['WOOF!', 'GOOD BOY', 'WHO IS IT', 'BALL?', 'WALKIES?'];
const WALK_LINES = ['GOOD WALK', 'SOUND, JACK', 'HE LOVED THAT', 'MUDDY NOW'];
const WALK_PLACES = ['THE LOUGH', 'FOTA', 'THE MARINA', 'BALLYCOTTON', 'GARRETTSTOWN', 'FITZGERALD PARK'];


export class Game {
  constructor(profile, { onEvent } = {}) {
    this.profile = profile;
    this.onEvent = onEvent || (() => {});
    this.time = 0;
    this.mode = 'idle'; // idle | stats | profile | action | sleep
    this.cursor = -1;
    this.page = 0;
    this.action = null; // { type, t0, dur, payload }
    this.toast = null; // { lines, until }
    this.tickerIndex = 0;
    this.lastTicker = 0;
    this.lastSave = 0;
    this.lastEndorseRoll = 0;
    this.lastEventRoll = 0;
    this.event = null; // { type, t0 }
    this.triage = null;
    this.gaze = null; // { x, y } LCD pixel the user is pointing at
    this.petScreenX = PET_X;
    this.lastPoke = -10;
    this.pokes = 0;
    this.lastJackPoke = -10;
    this.jackScreenX = 4;
    this.decayScale = 1; // debug: speed up stat decay
    this.meta = { gpu: '', browser: '', fps: 0, env: '', envCredit: '', theme: '' }; // filled by main.js
    this.greeted = false;
    this.lastReact = {};
    this.state = this.load() || this.freshState();
    this.applyOffline();
    this.mode = 'boot';
    this.bootUntil = 2.6;
  }

  // ---------- persistence

  freshState() {
    return {
      stats: { energy: 72, morale: 68, focus: 60, network: clamp(40 + Math.round((this.profile.followers || 0) / 50), 40, 90) },
      xp: this.profile.baseXp,
      born: Date.now(),
      lastSeen: Date.now(),
      sleeping: false,
      sleepStart: null,
      jack: 70,
      counters: { coffee: 0, shipped: 0, connections: 0, play: 0, naps: 0, endorsements: 0, events: 0, pokes: 0, bestTriage: 0, spins: 0, shells: 0, walks: 0, fetches: 0 },
    };
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s.stats || !s.counters) return null;
      if (s.jack === undefined) s.jack = 70;
      s.counters.walks = s.counters.walks || 0;
      s.counters.fetches = s.counters.fetches || 0;
      return s;
    } catch {
      return null;
    }
  }

  save() {
    this.state.lastSeen = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  }

  reset() {
    localStorage.removeItem(SAVE_KEY);
    this.state = this.freshState();
    this.mode = 'idle';
    this.cursor = -1;
    this.toast = null;
    this.action = null;
    this.save();
  }

  applyOffline() {
    const s = this.state;
    const hours = Math.min(72, Math.max(0, (Date.now() - s.lastSeen) / 3.6e6));
    this.progress(hours);
    if (s.sleeping) this.wake(true);
    s.lastSeen = Date.now();
  }

  // Advance stat decay / regen by `hours` of real time.
  progress(hours) {
    const s = this.state;
    if (hours <= 0) return;
    const sleeping = s.sleeping;
    for (const k of STAT_KEYS) {
      let delta = -DECAY_PER_HOUR[k] * hours;
      if (sleeping) delta *= 0.4;
      if (sleeping && k === 'energy') delta = 25 * hours;
      s.stats[k] = clamp(s.stats[k] + delta);
    }
    s.jack = clamp((s.jack ?? 70) - 2.5 * hours);
    if (s.jack < 25) s.stats.morale = clamp(s.stats.morale - 1.5 * hours);
  }

  get jackMood() {
    const j = this.state.jack;
    if (j >= 70) return 'HAPPY';
    if (j >= 40) return 'FINE';
    if (j >= 20) return 'RESTLESS';
    return 'SULKING';
  }

  // ---------- derived

  get level() {
    let lvl = 0;
    for (let i = 0; i < LEVEL_XP.length; i++) if (this.state.xp >= LEVEL_XP[i]) lvl = i;
    return lvl;
  }

  get nextLevelXp() {
    return LEVEL_XP[Math.min(this.level + 1, LEVEL_XP.length - 1)];
  }

  get stage() {
    return STAGES[this.level];
  }

  get mood() {
    const st = this.state.stats;
    if (this.state.sleeping) return 'ZZZ';
    const entries = STAT_KEYS.map((k) => [k, st[k]]);
    entries.sort((a, b) => a[1] - b[1]);
    const [lowKey, low] = entries[0];
    const avg = STAT_KEYS.reduce((a, k) => a + st[k], 0) / 4;
    if (low < 20) {
      return { energy: 'BURNT OUT', morale: 'BORED', focus: 'SCATTERED', network: 'LONELY' }[lowKey];
    }
    if (avg >= 70) return 'THRIVING';
    if (avg >= 45) return 'STEADY';
    return 'MEH';
  }

  get needsAttention() {
    return STAT_KEYS.some((k) => this.state.stats[k] < 30);
  }

  // ---------- input

  // Long press. Called by main.js after 600ms held.
  hold(button) {
    this.onEvent('press');
    if (this.mode === 'boot') { this.mode = 'idle'; return; }
    if (this.mode === 'clock') return;
    if (button === 'C') { this.mode = 'clock'; this.prevMode = 'idle'; return; }
    if (button === 'B' && this.mode === 'idle') {
      // Repeat the last action.
      if (this.lastSelected && this.lastSelected !== 'stats' && this.lastSelected !== 'profile') {
        this.cursor = MENU.indexOf(this.lastSelected);
        this.select(this.lastSelected);
      } else {
        this.showToast(['HOLD B', 'REPEATS LAST'], 1.4);
      }
      return;
    }
    if (button === 'A' && this.mode === 'idle') {
      // Jump to stats.
      this.mode = 'stats';
    }
  }

  // Two buttons together. main.js calls with a sorted pair like 'AC'.
  chord(pair) {
    this.onEvent('press');
    if (this.mode === 'boot') { this.mode = 'idle'; return; }
    if (pair === 'AC') {
      // Toggle sound reminder; main.js handles the actual mute. Here: mute glyph toast.
      this.onEvent('mute');
      return;
    }
    if (pair === 'AB' && this.mode === 'idle') { this.cursor = -1; this.showToast(['MENU CLEARED'], 0.8); return; }
    if (pair === 'BC' && this.mode === 'idle') { this.fetch(); }
  }

  press(button) {
    this.onEvent('press');
    if (this.toast && this.mode !== 'action') this.toast = null;

    if (this.mode === 'boot') { this.mode = this.state.sleeping ? 'sleep' : 'idle'; return; }
    if (this.mode === 'sleep') { this.wake(); return; }
    if (this.mode === 'action') return; // let the animation finish
    if (this.mode === 'event') { this.pressEvent(button); return; }
    if (this.mode === 'game') { this.pressTriage(button); return; }
    if (this.mode === 'clock') { this.mode = 'idle'; return; }

    if (this.mode === 'idle') {
      if (button === 'A') this.cursor = (this.cursor + 1) % MENU.length;
      else if (button === 'B') { if (this.cursor >= 0) { this.lastSelected = MENU[this.cursor]; this.select(MENU[this.cursor]); } else { this.poke(); } }
      else if (button === 'C') this.cursor = this.cursor > 0 ? this.cursor - 1 : -1;
      return;
    }

    if (this.mode === 'stats') {
      if (button === 'A') { this.mode = 'profile'; this.page = 0; return; }
      this.mode = 'idle';
      return;
    }

    if (this.mode === 'profile') {
      if (button === 'C') { if (this.page > 0) this.page--; else this.mode = 'idle'; }
      else if (button === 'B') { this.mode = 'idle'; }
      else this.page = (this.page + 1) % 7;
    }
  }

  select(item) {
    const st = this.state.stats;
    switch (item) {
      case 'coffee':
        if (st.energy >= 95) return this.fail('WIRED ALREADY');
        return this.startAction('coffee', 1.9);
      case 'work':
        if (st.energy < 20) return this.fail('TOO TIRED');
        if (st.focus < 15) return this.fail("CAN'T FOCUS");
        return this.startAction('work', 2.6);
      case 'connect':
        if (st.energy < 10) return this.fail('TOO TIRED');
        return this.startAction('connect', 2.4);
      case 'play':
        if (st.energy < 10) return this.fail('TOO TIRED');
        return this.startTriage();
      case 'walk':
        if (st.energy < 15) return this.fail('TOO TIRED');
        return this.startAction('walk', 3.2, { place: pick(WALK_PLACES) });
      case 'rest':
        return this.sleep();
      case 'stats':
        this.mode = 'stats';
        return;
      case 'profile':
        this.mode = 'profile';
        this.page = 0;
        return;
    }
  }

  fail(msg) {
    this.onEvent('fail');
    this.showToast([msg], 1.4);
  }

  showToast(lines, seconds = 1.6) {
    this.toast = { lines, until: this.time + seconds };
  }

  startAction(type, dur, payload = null) {
    this.mode = 'action';
    this.action = { type, t0: this.time, dur, payload };
    if (type !== 'poke' && type !== 'shake') this.onEvent('action', type);
  }

  finishAction() {
    const s = this.state;
    const st = s.stats;
    const type = this.action.type;
    this.action = null;
    this.mode = 'idle';
    this.cursor = -1;
    switch (type) {
      case 'coffee':
        st.energy = clamp(st.energy + 30); st.focus = clamp(st.focus + 5);
        s.counters.coffee++; this.gainXp(2);
        this.showToast(['+30 ENERGY']); this.onEvent('success');
        break;
      case 'work':
        st.focus = clamp(st.focus - 20); st.energy = clamp(st.energy - 15); st.morale = clamp(st.morale + 5);
        s.counters.shipped++; this.gainXp(15);
        this.showToast([pick(SHIP_LINES), '+15 XP']); this.onEvent('ship');
        break;
      case 'connect':
        st.network = clamp(st.network + 25); st.morale = clamp(st.morale + 10); st.energy = clamp(st.energy - 5);
        s.counters.connections++; this.gainXp(8);
        this.showToast(['+1 CONNECTION', '+8 XP']); this.onEvent('success');
        break;
      case 'walk':
        st.energy = clamp(st.energy - 12); st.morale = clamp(st.morale + 14); st.focus = clamp(st.focus + 8);
        s.jack = clamp(s.jack + 35);
        s.counters.walks++; this.gainXp(6);
        this.showToast([pick(WALK_LINES), '+14 MORALE']); this.onEvent('success');
        break;
      case 'fetch':
        s.jack = clamp(s.jack + 12); st.morale = clamp(st.morale + 3);
        s.counters.fetches++;
        return;
      case 'poke':
        if (this.pokes % 2 === 0) st.morale = clamp(st.morale - 1);
        else st.morale = clamp(st.morale + 1);
        return; // no save, no toast
      case 'shake':
        st.focus = clamp(st.focus - 2);
        return;
      case 'promote':
        this.showToast(['NOW: ' + this.stage.label], 2);
        break;
    }
    this.save();
  }

  // ---------- pointer interactions

  setGaze(point) {
    this.gaze = point; // { x, y } in LCD pixels, or null
  }

  poke() {
    if (this.mode !== 'idle' || this.time - this.lastPoke < 0.8) return;
    if (this.time - this.lastPoke > 5) this.pokes = 0; // calm again after a break
    this.lastPoke = this.time;
    this.pokes++;
    this.state.counters.pokes = (this.state.counters.pokes || 0) + 1;
    const line = this.pokes % 2 === 0 ? pick(POKE_ANNOYED) : pick(POKE_LINES);
    this.onEvent('poke');
    this.startAction('poke', 0.7, { line });
  }

  pokeJack() {
    if (this.mode !== 'idle' || this.time - this.lastJackPoke < 0.8) return;
    this.lastJackPoke = this.time;
    this.state.jack = clamp(this.state.jack + 2);
    this.onEvent('bark');
    this.startAction('jackpoke', 0.8, { line: pick(JACK_POKE) });
  }

  // Throw the ball: click on empty screen while idle and Jack is around.
  fetch() {
    if (this.mode !== 'idle') return;
    this.onEvent('bark');
    this.startAction('fetch', 1.6);
  }

  hitJack(px, py) {
    return px >= this.jackScreenX - 2 && px <= this.jackScreenX + JACK_W + 2 && py >= GROUND_Y - JACK_H - 2 && py <= GROUND_Y + 1;
  }

  shake() {
    if (this.mode !== 'idle' && this.mode !== 'action') return;
    if (this.action?.type === 'shake') return;
    this.onEvent('shake');
    this.startAction('shake', 0.9, { line: pick(SHAKE_LINES), foot: pick(SHAKE_FOOT) });
  }

  // ---------- random work events

  startEvent(type = EVENT_KEYS[rnd(EVENT_KEYS.length)]) {
    if (this.mode !== 'idle') return;
    this.mode = 'event';
    this.cursor = -1;
    this.event = { type, t0: this.time };
    this.onEvent('ping');
  }

  pressEvent(button) {
    if (button === 'B') this.resolveEvent('accept');
    else if (button === 'C') this.resolveEvent('decline');
  }

  resolveEvent(choice) {
    const def = EVENTS[this.event.type];
    this.event = null;
    this.mode = 'idle';
    if (choice === 'timeout') {
      this.state.stats.morale = clamp(this.state.stats.morale - 1);
      this.showToast(['MISSED IT'], 1.2);
      return;
    }
    const fx = def[choice];
    const st = this.state.stats;
    for (const k of STAT_KEYS) if (fx[k]) st[k] = clamp(st[k] + fx[k]);
    if (fx.jack) this.state.jack = clamp(this.state.jack + fx.jack);
    if (fx.xp) this.gainXp(fx.xp);
    this.state.counters.events = (this.state.counters.events || 0) + 1;
    const lines = [fx.msg];
    if (fx.xp) lines.push(`+${fx.xp} XP`);
    this.showToast(lines, 1.6);
    this.onEvent(choice === 'accept' ? 'success' : 'press');
    this.save();
  }

  // ---------- triage mini-game

  startTriage() {
    this.mode = 'game';
    this.cursor = -1;
    this.triage = { idx: 0, score: 0, ticket: null, nextAt: this.time + 0.8, flash: null, done: false, endAt: 0 };
    this.onEvent('action', 'play');
  }

  updateTriage() {
    const g = this.triage;
    if (g.done) { if (this.time >= g.endAt) this.finishTriage(); return; }
    if (!g.ticket && this.time >= g.nextAt) {
      if (g.idx >= TRIAGE_COUNT) { g.done = true; g.endAt = this.time + 1.4; return; }
      g.ticket = { lane: rnd(3), t0: this.time, dur: 1.9 - g.idx * 0.12 };
    }
    if (g.ticket && this.time - g.ticket.t0 >= g.ticket.dur) this.resolveTicket(-1);
    if (g.flash && this.time > g.flash.until) g.flash = null;
  }

  pressTriage(button) {
    const lane = TRIAGE_LANES.findIndex((l) => l.button === button);
    if (lane >= 0 && this.triage?.ticket) this.resolveTicket(lane);
  }

  ticketY(ticket) {
    const p = Math.min(1, (this.time - ticket.t0) / ticket.dur);
    return Math.round(8 + p * 20);
  }

  resolveTicket(lane) {
    const g = this.triage;
    const t = g.ticket;
    const ok = lane === t.lane;
    if (ok) g.score++;
    g.flash = { ok, x: TRIAGE_LANES[t.lane].x, y: this.ticketY(t), until: this.time + 0.35 };
    this.onEvent(ok ? 'hit' : 'miss');
    g.ticket = null;
    g.idx++;
    g.nextAt = this.time + 0.45;
  }

  finishTriage() {
    const s = this.state;
    const st = s.stats;
    const score = this.triage.score;
    this.triage = null;
    this.mode = 'idle';
    const morale = 8 + score * 3;
    st.morale = clamp(st.morale + morale);
    st.energy = clamp(st.energy - 8);
    if (score >= 5) st.focus = clamp(st.focus + 5);
    s.counters.play++;
    s.counters.bestTriage = Math.max(s.counters.bestTriage || 0, score);
    this.gainXp(score * 2 + (score === TRIAGE_COUNT ? 6 : 0));
    this.showToast([`TRIAGED ${score}/${TRIAGE_COUNT}`, score === TRIAGE_COUNT ? pick(WIN_LINES) : score === 0 ? 'AH STOP' : `+${morale} MORALE`], 2);
    this.onEvent(score >= 4 ? 'success' : 'fail');
    this.save();
  }

  // ---------- reactions to the world outside the LCD

  react(kind, data = {}) {
    const now = this.time;
    if (this.lastReact[kind] && now - this.lastReact[kind] < 3) return;
    this.lastReact[kind] = now;
    const idle = this.mode === 'idle';
    switch (kind) {
      case 'theme':
        this.state.counters.shells = (this.state.counters.shells || 0) + 1;
        if (idle) this.showToast(['NEW SHELL', String(data.name || '').toUpperCase()], 1.4);
        break;
      case 'dizzy':
        this.state.counters.spins = (this.state.counters.spins || 0) + 1;
        if (idle) { this.onEvent('shake'); this.startAction('shake', 1.1, { line: pick(DIZZY_LINES), foot: 'STOP SPINNING ME' }); }
        break;
      case 'back': {
        const mins = Math.round(data.minutes || 0);
        if (mins >= 1 && (idle || this.mode === 'boot')) {
          this.showToast([pick(BACK_LINES), mins >= 60 ? `${Math.round(mins / 60)}H AWAY` : `${mins} MIN AWAY`], 2);
        }
        break;
      }
      case 'resize':
        if (idle) this.showToast(['WHOA'], 0.8);
        break;
      case 'konami':
        this.onEvent('levelup');
        this.gainXp(30);
        this.showToast(['CHEAT CODE', 'GOLD SHELL +30XP'], 2.4);
        break;
      case 'ring':
        if (idle) this.showToast(['JINGLE'], 0.8);
        break;
      case 'inspect':
        if (idle) this.showToast(data.on ? ['INSPECTING ME?'] : ['OK BYE'], 1.2);
        break;
      case 'env':
        if (idle && data.name) this.showToast(['NEW VIEW', String(data.name).toUpperCase()], 1.4);
        break;
    }
  }

  greeting() {
    const d = new Date();
    const h = d.getHours();
    const day = d.getDay();
    const irish = (d.getMinutes() + d.getDate()) % 3 === 0; // stable for a minute, Irish about a third of the time
    if (d.getMonth() === 2 && d.getDate() === 17) return 'LA FHEILE PADRAIG';
    if (day === 5 && h >= 15) return irish ? 'FRIDAY, THANK GOD' : 'FRIDAY!';
    if (day === 1 && h < 11) return irish ? 'AH, MONDAY' : 'MONDAY';
    if (h < 5) return irish ? 'ARE YA MAD?' : 'UP LATE?';
    if (h < 12) return irish ? 'MAIDIN MHAITH' : 'MORNING';
    if (h < 17) return irish ? 'HOWYA' : 'AFTERNOON';
    if (h < 22) return irish ? 'TRATHNONA MAITH' : 'EVENING';
    return irish ? 'OICHE MHAITH' : 'GO TO BED';
  }

  gainXp(n) {
    const before = this.level;
    this.state.xp += n;
    if (this.level > before) {
      this.pendingPromotion = true;
    }
  }

  sleep() {
    const s = this.state;
    s.sleeping = true;
    s.sleepStart = Date.now();
    this.mode = 'sleep';
    this.cursor = -1;
    this.sleepLine = pick(SLEEP_LINES);
    this.onEvent('sleep');
    this.save();
  }

  wake(silent = false) {
    const s = this.state;
    if (!s.sleeping) return;
    const hours = Math.min(12, (Date.now() - (s.sleepStart || Date.now())) / 3.6e6);
    s.stats.energy = clamp(s.stats.energy + 10 + hours * 25);
    s.sleeping = false;
    s.sleepStart = null;
    s.counters.naps++;
    this.mode = 'idle';
    if (!silent) {
      this.onEvent('success');
      this.showToast([pick(WAKE_LINES), '+ENERGY']);
    }
    this.save();
  }

  // ---------- update

  update(dt) {
    this.time += dt;
    this.progress((dt * this.decayScale) / 3600);

    if (this.toast && this.time > this.toast.until) this.toast = null;

    if (this.mode === 'boot') {
      if (this.time >= this.bootUntil) {
        this.mode = this.state.sleeping ? 'sleep' : 'idle';
      }
      return;
    }

    if (!this.greeted && this.mode === 'idle' && !this.toast) {
      this.greeted = true;
      this.showToast([this.greeting(), this.profile.shortName], 1.8);
    }

    if (this.mode === 'action' && this.action && this.time - this.action.t0 >= this.action.dur) {
      this.finishAction();
    }

    if (this.mode === 'game' && this.triage) this.updateTriage();

    if (this.mode === 'event' && this.event && this.time - this.event.t0 >= EVENT_TIMEOUT) {
      this.resolveEvent('timeout');
    }

    // Random work events while idle.
    if (this.time - this.lastEventRoll > 30 && this.mode === 'idle' && !this.toast && this.time > 20) {
      this.lastEventRoll = this.time;
      if (Math.random() < 0.3) this.startEvent(this.state.jack < 35 && Math.random() < 0.6 ? 'jack' : undefined);
    }

    if (this.pendingPromotion && this.mode === 'idle' && !this.toast) {
      this.pendingPromotion = false;
      this.onEvent('levelup');
      this.startAction('promote', 2.8);
    }

    // Random endorsements while awake and idle.
    if (this.time - this.lastEndorseRoll > 45 && this.mode === 'idle' && this.profile.skills.length) {
      this.lastEndorseRoll = this.time;
      if (Math.random() < 0.35) {
        const skill = this.profile.skills[rnd(this.profile.skills.length)];
        this.state.counters.endorsements++;
        this.gainXp(3);
        this.onEvent('success');
        this.showToast(['+1 ENDORSED', skill.toUpperCase()], 2.4);
      }
    }

    if (this.time - this.lastTicker > 4) { this.lastTicker = this.time; this.tickerIndex++; }
    if (this.time - this.lastSave > 5) { this.lastSave = this.time; this.save(); }
  }

  // ---------- drawing

  draw(lcd) {
    lcd.clear();
    lcd.dim = this.mode === 'sleep';
    switch (this.mode) {
      case 'boot': this.drawBoot(lcd); break;
      case 'stats': this.drawStats(lcd); break;
      case 'profile': this.drawProfile(lcd); break;
      case 'sleep': this.drawSleep(lcd); break;
      case 'action': this.drawAction(lcd); break;
      case 'event': this.drawIdle(lcd); this.drawEvent(lcd); break;
      case 'clock': this.drawClock(lcd); break;
      case 'game': this.drawTriage(lcd); break;
      default: this.drawIdle(lcd);
    }
    if (this.toast) this.drawToast(lcd);
    lcd.present();
  }

  drawBoot(lcd) {
    const t = this.time;
    const p = this.profile;
    if (t < 0.5) {
      // power-on scanline
      const h = Math.round((t / 0.5) * LCD_H);
      lcd.rect(0, Math.floor((LCD_H - h) / 2), LCD_W, h);
      return;
    }
    if (t < 1.4) {
      lcd.textCentered(14, 'CAREER PET');
      lcd.textCentered(24, 'V0.6');
      return;
    }
    lcd.textCentered(6, p.shortName + ' & JACK');
    this.drawPet(lcd, PET_X + 8, 46, Math.floor(t * 2) % 2);
    this.drawJack(lcd, PET_X + 8 - JACK_W - 6, 46);
    if (Math.floor(t * 3) % 2) lcd.textCentered(42, 'PRESS ANY BUTTON');
  }

  drawMenu(lcd) {
    MENU.forEach((key, i) => {
      lcd.sprite(MENU_X[i], 0, ICONS[key]);
      if (i === this.cursor) lcd.invert(MENU_X[i] - 1, -1, 10, 9);
    });
  }

  petFrame(fps = 2) {
    return Math.floor(this.time * fps) % 2;
  }

  drawPet(lcd, x, y, frame = this.petFrame(), pose = null) {
    const spr = (pose && MARK.poses[pose]) || MARK.frames[frame];
    lcd.sprite(x, y - PET_H, spr, 1, PET_S);
    if (!pose || pose === 'shout') this.drawEyes(lcd, x, y - PET_H);
    const badge = STAGE_BADGES[this.stage.key];
    if (badge) lcd.sprite(x + badge.dx, y - PET_H + badge.dy, PROPS[badge.spr]);
    this.petScreenX = x;
  }

  // Eyes follow the pointer when it is over the screen. Lens interiors are rows 13-14, cols 5-9 and 14-18.
  drawEyes(lcd, sx, sy) {
    const g = this.gaze;
    if (!g) return;
    const ex = sx + 12;
    const ey = sy + 14;
    const dx = g.x < ex - 6 ? -1 : g.x > ex + 6 ? 1 : 0;
    const dy = g.y < ey - 10 ? -1 : 0;
    lcd.rect(sx + 5, sy + 13, 5, 2, 0);
    lcd.rect(sx + 14, sy + 13, 5, 2, 0);
    lcd.rect(sx + 6 + dx, ey + dy, 2, 1);
    lcd.rect(sx + 15 + dx, ey + dy, 2, 1);
  }

  // Is this LCD pixel on the character? Used for poking.
  hitPet(px, py) {
    return px >= this.petScreenX - 2 && px <= this.petScreenX + PET_W + 2 && py >= GROUND_Y - PET_H - 2 && py <= GROUND_Y + 1;
  }

  // Raised hand beside the right shoulder. `lift` 0..3 pixels for a wave.
  drawHand(lcd, x, y, fist = false, lift = 0) {
    lcd.sprite(x + PET_W, y - PET_H + 14 - lift, fist ? HAND_FIST : HAND_OPEN);
  }

  // Jack sits to the left of Mark. He lies down when Mark sleeps or works, begs when hungry for attention.
  drawJack(lcd, x, y, pose = null, frame = null) {
    const j = this.state.jack;
    let spr;
    if (pose) spr = JACK.poses[pose] || JACK.frames[0];
    else if (j < 20) spr = JACK.poses.beg;
    else spr = JACK.frames[frame ?? (j >= 70 ? Math.floor(this.time * 3) % 2 : 0)];
    lcd.sprite(x, y - JACK_H, spr);
    this.jackScreenX = x;
  }

  drawTicker(lcd) {
    const p = this.profile;
    const m = this.meta;
    const items = [
      p.shortName,
      this.mood,
      `LVL ${this.level + 1} ${this.stage.label}`,
      p.current ? `${p.current.title} @ ${p.current.company}` : p.headline,
      p.summary,
      p.placesWorked.length ? `WORKED IN ${p.placesWorked.join(', ')}` : '',
      `XP ${this.state.xp}`,
      `JACK IS ${this.jackMood}`,
      this.state.jack < 30 ? 'JACK WANTS A WALK' : '',
      m.gpu ? `RUNNING ON ${m.gpu}` : '',
      m.fps ? `${m.fps} FPS` : '',
      BUILD.lines ? `I AM ${BUILD.lines} LINES OF CODE` : '',
      `I AM ${MARK_PIXELS} PIXELS`,
      'I LIVE IN LOCALSTORAGE',
      'IS MAITH LIOM CAIFE',
      'CORK. LIKE.',
      m.browser ? `HELLO, ${m.browser}` : '',
      m.env ? `VIEW: ${m.env}` : '',
      this.greeting(),
    ].filter(Boolean);
    const text = items[this.tickerIndex % items.length].toUpperCase();
    const w = this.needsAttention ? 84 : 94;
    lcd.marquee(1, 42, w, text, this.time - this.lastTicker, 1, 14);
    if (this.needsAttention && Math.floor(this.time * 2) % 2 === 0) lcd.sprite(89, 41, PROPS.bell);
  }

  drawIdle(lcd) {
    this.drawMenu(lcd);
    lcd.clip = { x: 0, y: 9, w: LCD_W, h: LCD_H - 9 };
    const mood = this.mood;
    const slow = mood === 'BURNT OUT' || mood === 'MEH';
    const wander = Math.round(Math.sin(this.time * 0.45) * 10) + 8;
    const x = PET_X + wander;
    this.drawPet(lcd, x, GROUND_Y, this.petFrame(slow ? 1 : 2));
    // Jack follows at a distance, a little behind.
    const jx = Math.max(1, x - JACK_W - 6 + Math.round(Math.sin(this.time * 0.45 - 0.6) * 3));
    this.drawJack(lcd, jx, GROUND_Y);
    if (this.state.jack < 20 && Math.floor(this.time * 2) % 2) lcd.text(jx + 4, GROUND_Y - JACK_H - 7, 'WALK?');

    if (mood === 'BURNT OUT' || mood === 'SCATTERED') {
      lcd.sprite(x + 24, GROUND_Y - 26 + (Math.floor(this.time * 3) % 2), PROPS.drop);
    } else if (mood === 'LONELY' || mood === 'BORED') {
      if (Math.floor(this.time) % 3 === 0) lcd.text(x + 26, GROUND_Y - 30, '...');
    } else if (mood === 'THRIVING') {
      if (Math.floor(this.time / 2) % 3 === 0) lcd.sprite(x + 26, GROUND_Y - 30 - (Math.floor(this.time * 2) % 2), PROPS.heart);
    } else if (mood === 'STEADY' && Math.floor(this.time / 7) % 5 === 0) {
      lcd.text(x + 26, GROUND_Y - 30, 'GRAND');
    }
    lcd.clip = null;
    this.drawTicker(lcd);
  }

  drawSleep(lcd) {
    const x = PET_X;
    const breathe = Math.floor(this.time * 0.8) % 2;
    this.drawPet(lcd, x, GROUND_Y + breathe, 0, 'sleep');
    this.drawJack(lcd, x - JACK_W - 6, GROUND_Y + breathe, 'lie');
    const phase = Math.floor(this.time * 1.5) % 3;
    for (let i = 0; i <= phase; i++) lcd.sprite(x + 25 + i * 5, GROUND_Y - 30 - i * 6, PROPS.zzz, 1, i === 2 ? 2 : 1);
    lcd.sprite(86, 2, PROPS.moon);
    lcd.text(2, 1, this.sleepLine || 'RESTING');
    lcd.marquee(1, 42, 94, 'ZZZ... PRESS ANY BUTTON TO WAKE', this.time, 1, 14);
  }

  drawAction(lcd) {
    const a = this.action;
    const t = this.time - a.t0;
    const x = PET_X;
    const fast = Math.floor(t * 5) % 2;
    this.drawMenu(lcd);
    lcd.clip = { x: 0, y: 9, w: LCD_W, h: LCD_H - 9 };

    if (a.type === 'coffee') {
      this.drawPet(lcd, x - 8, GROUND_Y, Math.floor(t * 4) % 2);
      const drop = t < 0.8 ? Math.round((0.8 - t) * 30) : 0;
      lcd.sprite(x + 20, GROUND_Y - 14 - drop, PROPS.cup, 1, 2);
      if (t > 0.8 && Math.floor(t * 6) % 2) { lcd.rect(x + 24, GROUND_Y - 18, 2, 2); lcd.rect(x + 28, GROUND_Y - 20, 2, 2); }
      if (t > a.dur - 0.7) lcd.textCentered(42, 'AHH.');
      else lcd.textCentered(42, 'COFFEE BREAK');
    }

    if (a.type === 'work') {
      const done = t > a.dur - 0.8;
      if (done) {
        const hop = fast ? 3 : 0;
        this.drawPet(lcd, x, GROUND_Y - hop, 1, 'shout');
        this.drawHand(lcd, x, GROUND_Y - hop, true, fast ? 6 : 3);
        lcd.textCentered(42, 'SHIPPED!');
      } else {
        this.drawPet(lcd, x, GROUND_Y - 2, 0, 'focus');
        this.drawJack(lcd, x - JACK_W - 4, GROUND_Y, 'lie');
        lcd.rect(x + 1, GROUND_Y - 14, 22, 14, 0);
        lcd.sprite(x + 2, GROUND_Y - 13, PROPS.laptop, 1, 2);
        if (fast) { lcd.rect(x + 8, GROUND_Y - 9, 2, 2); lcd.rect(x + 12, GROUND_Y - 7, 2, 2); }
        const dots = '.'.repeat(1 + (Math.floor(t * 3) % 3));
        lcd.text(2, 42, 'SHIPPING' + dots);
      }
    }

    if (a.type === 'connect') {
      const greeting = t > 1.2;
      this.drawPet(lcd, x - 16, GROUND_Y, greeting ? fast : 0, greeting ? 'shout' : null);
      if (greeting) this.drawHand(lcd, x - 16, GROUND_Y, false, fast ? 3 : 0);
      const target = x + 14;
      const px = Math.max(target, Math.round(96 - (t / 1.2) * (96 - target)));
      lcd.sprite(px, GROUND_Y - 20, PROPS.person, 1, 2);
      if (t > 1.3 && t < a.dur - 0.3) {
        lcd.text(px + 2, GROUND_Y - 27, 'HI!');
        if (Math.floor(t * 4) % 2) lcd.sprite(x - 6, GROUND_Y - 30, PROPS.heart);
      }
      lcd.textCentered(42, t < 1.2 ? 'NETWORKING' : 'CONNECTED');
    }

    if (a.type === 'walk') {
      // Both walk left to right, then a sign with the place name.
      const prog = Math.min(1, t / (a.dur - 0.6));
      const mx = Math.round(-30 + prog * 110);
      const bob = Math.floor(t * 6) % 2;
      this.drawPet(lcd, mx, GROUND_Y - bob, Math.floor(t * 6) % 2);
      this.drawJack(lcd, mx - JACK_W - 3 + (bob ? 1 : 0), GROUND_Y - (bob ? 0 : 1), null, Math.floor(t * 6) % 2);
      // lead
      for (let i = 0; i < 4; i++) lcd.px(mx - 1 - i, GROUND_Y - 18 + Math.round(i * 1.2));
      // paw prints trail
      for (let i = 1; i < 4; i++) { const px = mx - JACK_W - 10 - i * 14; if (px > 0) lcd.sprite(px, GROUND_Y - 4, PAW); }
      lcd.textCentered(42, t < a.dur - 0.6 ? 'WALKIES' : a.payload.place);
    }

    if (a.type === 'fetch') {
      // Mark throws right, Jack runs out and back with the ball.
      const out = Math.min(1, t / 0.7);
      const back = Math.max(0, Math.min(1, (t - 0.8) / 0.7));
      this.drawPet(lcd, PET_X + 2, GROUND_Y, 1, t < 0.3 ? 'shout' : null);
      if (t < 0.3) this.drawHand(lcd, PET_X + 2, GROUND_Y, false, 4);
      const bx = Math.round(PET_X + 34 + out * 50 - back * 50);
      const by = Math.round(GROUND_Y - 24 + Math.sin(out * Math.PI) * -8 + out * 16);
      if (t < 0.8) lcd.sprite(bx, Math.min(GROUND_Y - 6, by), TENNIS_BALL);
      // Jack starts left of Mark, runs past him to the ball, comes back. Skip through Mark's x range quickly.
      const start = PET_X - JACK_W - 6;
      const end = start + 78;
      const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      const jx = Math.round(t < 0.8 ? start + ease(out) * (end - start) : end - ease(back) * (end - start));
      this.drawJack(lcd, jx, GROUND_Y, null, Math.floor(t * 8) % 2);
      if (t >= 0.8) lcd.sprite(jx + 1, GROUND_Y - 11, TENNIS_BALL);
      lcd.textCentered(42, t < 0.8 ? 'FETCH!' : back >= 1 ? 'GOOD BOY' : 'HERE HE COMES');
    }

    if (a.type === 'jackpoke') {
      const x = PET_X + 8;
      this.drawPet(lcd, x, GROUND_Y, 0);
      const jx = x - JACK_W - 6;
      this.drawJack(lcd, jx, GROUND_Y - (t < 0.25 ? 2 : 0), null, 1);
      lcd.text(jx + 2, GROUND_Y - JACK_H - 7, a.payload.line);
      this.drawTicker(lcd);
    }

    if (a.type === 'poke') {
      const px = this.petScreenX;
      const hop = t < 0.25 ? 2 : 0;
      this.drawPet(lcd, px, GROUND_Y - hop, 1, 'shout');
      lcd.text(px + PET_W + 2 > 76 ? px - 20 : px + PET_W + 2, GROUND_Y - 30, a.payload.line);
      this.drawTicker(lcd);
    }

    if (a.type === 'shake') {
      const px = PET_X + Math.round(Math.sin(t * 40) * 3 * (1 - t / a.dur));
      this.drawPet(lcd, px, GROUND_Y, fast, 'shout');
      const line = a.payload?.line || 'WOAH';
      const lw = line.length * 4 - 1;
      lcd.text(px + PET_W + 2 + lw > 95 ? px - lw - 2 : px + PET_W + 2, GROUND_Y - 30, line);
      for (let i = 0; i < 3; i++) lcd.sprite(px - 8 + rnd(3), GROUND_Y - 30 + i * 8 + rnd(3), PROPS.drop);
      lcd.textCentered(42, a.payload?.foot || 'EASY NOW');
    }

    if (a.type === 'promote') {
      this.drawPet(lcd, x, GROUND_Y - (fast ? 3 : 0), fast, 'shout');
      this.drawHand(lcd, x, GROUND_Y - (fast ? 3 : 0), true, fast ? 6 : 2);
      for (let i = 0; i < 4; i++) {
        const ang = t * 2.5 + (i * Math.PI) / 2;
        const sx = Math.round(x + PET_W / 2 + Math.cos(ang) * 30) - 3;
        const sy = Math.round(GROUND_Y - 18 + Math.sin(ang) * 14) - 3;
        if (sy >= 9) lcd.sprite(sx, sy, PROPS.star);
      }
      if (Math.floor(t * 3) % 2 === 0) lcd.textCentered(42, 'PROMOTED!');
      lcd.clip = null;
      lcd.rect(0, 0, 96, 8, 0);
      lcd.textCentered(1, this.stage.label);
    }
    lcd.clip = null;
  }

  drawClock(lcd) {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const blink = Math.floor(this.time * 2) % 2 ? ':' : ' ';
    const big = `${hh}${blink}${mm}`;
    // 2x scaled digits
    const w = big.length * 8 - 2;
    let cx = Math.floor((LCD_W - w) / 2);
    for (const ch of big) {
      const g = glyphRows(ch);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j][i] === '1') lcd.rect(cx + i * 2, 10 + j * 2, 2, 2);
      cx += 8;
    }
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    lcd.textCentered(24, `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`);
    lcd.textCentered(32, this.greeting());
    this.drawJack(lcd, 2, 48, 'lie');
    lcd.textCentered(42, 'ANY BUTTON');
  }

  drawEvent(lcd) {
    const def = EVENTS[this.event.type];
    const t = this.time - this.event.t0;
    const w = 84;
    const h = 30;
    const x = Math.floor((LCD_W - w) / 2);
    const y = 8;
    lcd.rect(x - 1, y - 1, w + 2, h + 2, 0);
    lcd.frame(x, y, w, h);
    if (Math.floor(t * 4) % 2 === 0 || t > 1) lcd.sprite(x + 3, y + 3, PROPS.bell);
    lcd.text(x + 11, y + 3, def.title);
    lcd.marquee(x + 3, y + 11, w - 6, def.line, t, 1, 10);
    lcd.text(x + 3, y + 19, 'B YES');
    lcd.text(x + w - 3 - 19, y + 19, 'C NO');
    const remain = Math.max(0, 1 - t / EVENT_TIMEOUT);
    lcd.rect(x + 2, y + h - 4, Math.round((w - 4) * remain), 2);
  }

  drawTriage(lcd) {
    const g = this.triage;
    lcd.text(1, 1, 'TRIAGE');
    const score = `${g.score}/${TRIAGE_COUNT}`;
    lcd.text(95 - (score.length * 4 - 1), 1, score);

    // Lane dividers and bins.
    for (const lx of [32, 64]) for (let yy = 8; yy < 40; yy += 2) lcd.px(lx, yy);
    TRIAGE_LANES.forEach((l) => {
      lcd.frame(l.x - 7, 31, 15, 9);
      lcd.sprite(l.x - 3, 33, ICONS[l.icon]);
      lcd.text(l.x - 1, 42, l.button);
    });

    if (g.ticket) {
      const l = TRIAGE_LANES[g.ticket.lane];
      const y = this.ticketY(g.ticket);
      lcd.rect(l.x - 7, y - 1, 15, 11, 0);
      lcd.frame(l.x - 6, y, 13, 9);
      lcd.sprite(l.x - 3, y + 2, ICONS[l.icon]);
    }

    if (g.flash) {
      const f = g.flash;
      lcd.rect(f.x - 8, f.y - 2, 17, 13, 0);
      if (f.ok) lcd.text(f.x - 3, f.y + 2, '+1');
      else lcd.text(f.x - 1, f.y + 2, 'X');
    }

    if (g.done) {
      lcd.rect(18, 14, 60, 18, 0);
      lcd.frame(19, 15, 58, 16);
      lcd.textCentered(18, g.score === TRIAGE_COUNT ? 'INBOX ZERO' : 'QUEUE CLEAR');
      lcd.textCentered(25, `${g.score} OF ${TRIAGE_COUNT}`);
    } else if (!g.ticket && g.idx === 0) {
      lcd.textCentered(20, 'ROUTE TICKETS');
    }
  }

  drawStats(lcd) {
    lcd.text(1, 1, 'STATS');
    const lvl = `LVL ${this.level + 1}`;
    lcd.text(95 - (lvl.length * 4 - 1), 1, lvl);
    const labels = { energy: 'ENERGY', morale: 'MORALE', focus: 'FOCUS', network: 'NETWRK', jack: 'JACK' };
    const rows = [...STAT_KEYS.map((k) => [k, this.state.stats[k]]), ['jack', this.state.jack]];
    rows.forEach(([k, val], i) => {
      const y = 9 + i * 7;
      const v = Math.round(val);
      lcd.text(1, y, labels[k]);
      lcd.bar(27, y, 52, 5, v / 100);
      lcd.text(81, y, String(v));
    });
    const next = this.level < LEVEL_XP.length - 1 ? `/${this.nextLevelXp}` : ' MAX';
    lcd.text(1, 42, `XP ${this.state.xp}${next}`);
    lcd.text(63, 42, 'A PROFILE');
  }

  drawProfile(lcd) {
    const p = this.profile;
    const t = this.time;
    const page = this.page;
    const title = ['PROFILE', 'CAREER', 'SKILLS', 'RECORD', 'SPECS', 'BUILD', 'CREDITS'][page];
    lcd.text(1, 1, title);
    const pg = `${page + 1}/7`;
    lcd.text(95 - (pg.length * 4 - 1), 1, pg);
    lcd.rect(0, 8, 96, 1);

    if (page === 0) {
      lcd.marquee(1, 12, 94, p.name.toUpperCase(), t);
      lcd.text(1, 20, `LVL ${this.level + 1} ${this.stage.label}`);
      lcd.marquee(1, 28, 94, p.headline.toUpperCase(), t);
      lcd.marquee(1, 36, 94, p.location.toUpperCase(), t);
    }

    if (page === 1) {
      if (p.current) {
        lcd.marquee(1, 12, 94, p.current.title.toUpperCase(), t);
        lcd.marquee(1, 20, 94, `${p.current.company} - ${formatTenure(p.current.months)}`.toUpperCase(), t);
      } else {
        lcd.text(1, 12, 'NO ROLES YET');
      }
      const roles = p.positions.length + p.priorRoles;
      lcd.text(1, 28, `${roles} ROLE${roles === 1 ? '' : 'S'}  ${p.placesWorked.length || 1} CITIES`);
      const edu = p.education[0];
      if (edu) lcd.marquee(1, 36, 94, `${edu.school} ${edu.start}-${edu.end}`.toUpperCase(), t);
    }

    if (page === 2) {
      const n = p.skills.length;
      if (n === 0) lcd.text(1, 12, 'NO SKILLS LISTED');
      const start = n ? Math.floor(t / 2.5) % n : 0;
      for (let i = 0; i < Math.min(3, n); i++) {
        const s = p.skills[(start + i) % n];
        lcd.marquee(1, 12 + i * 8, 94, `> ${s}`.toUpperCase(), t);
      }
      const e = p.endorsements + this.state.counters.endorsements;
      lcd.text(1, 36, `${n} SKILLS  ${p.followers} FOLLOWERS`);
    }

    if (page === 3) {
      const c = this.state.counters;
      lcd.text(1, 12, `COFFEE ${c.coffee}`);
      lcd.text(49, 12, `SHIPS ${c.shipped}`);
      lcd.text(1, 20, `CONNEX ${c.connections}`);
      lcd.text(49, 20, `PLAYS ${c.play}`);
      lcd.text(1, 28, `WALKS ${c.walks || 0}`);
      lcd.text(49, 28, `FETCH ${c.fetches || 0}`);
      const days = Math.max(1, Math.floor((Date.now() - this.state.born) / 8.64e7));
      lcd.text(1, 36, `AGE ${days}D`);
      lcd.text(49, 36, `BEST ${c.bestTriage || 0}/${TRIAGE_COUNT}`);
    }

    if (page === 4) {
      const m = this.meta;
      lcd.text(1, 11, `LCD ${LCD_W}X${LCD_H} 1-BIT 20FPS`);
      lcd.text(1, 18, `FONT 3X5  ME ${MARK.frames[0].w}X${MARK.frames[0].h}`);
      lcd.marquee(1, 25, 94, m.gpu ? `GPU ${m.gpu}` : 'GPU UNKNOWN', t);
      lcd.text(1, 32, `${m.fps || 0} FPS  ${m.browser || 'BROWSER'}`);
    }

    if (page === 5) {
      lcd.text(1, 11, `THREE R${String(BUILD.three).split('.')[1] || BUILD.three}  VITE ${String(BUILD.vite).split('.')[0]}`);
      lcd.text(1, 18, `${BUILD.lines} LINES ${BUILD.files} FILES`);
      lcd.text(1, 25, 'WEBGL2 + HDR + CANVAS');
      lcd.marquee(1, 32, 94, 'NO FRAMEWORK. FULL RECIPE IN THE README.', t);
    }

    if (page === 6) {
      const m = this.meta;
      lcd.marquee(1, 11, 94, m.envCredit ? `HDRI ${m.envCredit}` : 'HDRI POLY HAVEN CC0', t);
      lcd.text(1, 18, 'ART 1-BIT BY HAND');
      lcd.text(1, 25, 'BUILT WITH AN AI PAIR');
      lcd.text(1, 32, `MADE IN CORK ${BUILD.built}`);
    }

    lcd.textCentered(42, this.page > 0 ? 'A NEXT C PREV B EXIT' : 'A NEXT  B/C EXIT');
  }

  drawToast(lcd) {
    const lines = this.toast.lines.map((l) => l.toUpperCase());
    const w = Math.max(...lines.map((l) => l.length * 4 - 1)) + 8;
    const h = lines.length * 7 + 5;
    const x = Math.floor((LCD_W - w) / 2);
    const y = Math.floor((LCD_H - h) / 2) - 2;
    lcd.rect(x - 1, y - 1, w + 2, h + 2, 0);
    lcd.frame(x, y, w, h);
    lines.forEach((l, i) => lcd.textCentered(y + 3 + i * 7, l));
  }
}
