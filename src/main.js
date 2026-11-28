import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import GUI from 'three/examples/jsm/libs/lil-gui.module.min.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { LCD, LCD_W, LCD_H, LCD_PALETTES } from './lcd.js';
import { buildShell } from './shell.js';
import { Game } from './game.js';
import { Bleeper } from './audio.js';
import { BallChain } from './chain.js';
import { loadProfile } from './profile.js';

const app = document.getElementById('app');
const loadingEl = document.getElementById('loading');
const query = new URLSearchParams(location.search);

// ---------- themes (muted, matte-leaning)

const THEMES = {
  Sage: { shell: '#6f7f6a', buttons: '#d9d4c7', face: '#16181a', roughness: 0.45, clearcoat: 0.6 },
  Gold: { shell: '#c9a227', buttons: '#1a1a1a', face: '#0c0c0c', roughness: 0.28, clearcoat: 1, metalness: 0.9, locked: true },
  Slate: { shell: '#4a5560', buttons: '#c9c3b6', face: '#111316', roughness: 0.4, clearcoat: 0.8 },
  Sand: { shell: '#c4b396', buttons: '#3b3a36', face: '#1a1816', roughness: 0.5, clearcoat: 0.4 },
  Charcoal: { shell: '#26282b', buttons: '#b8b2a6', face: '#0c0d0f', roughness: 0.55, clearcoat: 0.3 },
  Oatmeal: { shell: '#d3cbbb', buttons: '#5a6a5a', face: '#171a17', roughness: 0.5, clearcoat: 0.5 },
  Olive: { shell: '#5b5f3f', buttons: '#d8d0b8', face: '#141510', roughness: 0.5, clearcoat: 0.5 },
  'Dusty rose': { shell: '#9c7b78', buttons: '#e8dfd6', face: '#18120f', roughness: 0.45, clearcoat: 0.6 },
  Shopify: { shell: '#2d6a4f', buttons: '#e2ddd0', face: '#111316', roughness: 0.4, clearcoat: 0.8 },
};
const THEME_NAMES = Object.keys(THEMES).filter((n) => !THEMES[n].locked);
let goldUnlocked = localStorage.getItem('career-pet-gold') === '1';

// Environments. Poly Haven HDRIs are CC0. Three ship with the repo, the rest stream from Poly Haven's CDN.
const PH = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/';
const ENVS = {
  'Studio warm': { url: '/hdr/studio_1k.hdr', credit: 'BROWN PHOTOSTUDIO 02, POLY HAVEN CC0' },
  Lounge: { url: '/hdr/fireplace.hdr', credit: 'FIREPLACE, POLY HAVEN CC0' },
  Neon: { url: '/hdr/neon_photostudio.hdr', credit: 'NEON PHOTOSTUDIO, POLY HAVEN CC0' },
  'Studio bright': { url: PH + 'studio_small_09_1k.hdr', credit: 'STUDIO SMALL 09, POLY HAVEN CC0', remote: true },
  'Living room': { url: PH + 'lebombo_1k.hdr', credit: 'LEBOMBO, POLY HAVEN CC0', remote: true },
  Pub: { url: PH + 'warm_bar_1k.hdr', credit: 'WARM BAR, POLY HAVEN CC0', remote: true },
  Outdoors: { url: PH + 'kloofendal_48d_partly_cloudy_puresky_1k.hdr', credit: 'KLOOFENDAL 48D, POLY HAVEN CC0', remote: true },
  Night: { url: PH + 'moonless_golf_1k.hdr', credit: 'MOONLESS GOLF, POLY HAVEN CC0', remote: true },
  Room: { room: true, credit: 'THREE.JS ROOMENVIRONMENT, PROCEDURAL' },
};

const DEFAULTS = {
  theme: 'Sage',
  shell: THEMES.Sage.shell,
  buttons: THEMES.Sage.buttons,
  face: THEMES.Sage.face,
  roughness: THEMES.Sage.roughness,
  clearcoat: THEMES.Sage.clearcoat,
  clearcoatRoughness: 0.12,
  metalness: 0,
  lcdPalette: 'classic',
  environment_name: 'Studio warm',
  envRotation: 0,
  inspect: false,
  chain: true,
  chainGravity: 9.8,
  fov: 28,
  autoRotate: false,
  autoRotateSpeed: 0.5,
  exposure: 0.85,
  environment: 0.75,
  background: 0.08,
  backgroundBlur: 0.9,
  keyIntensity: 1.2,
  keyX: 2.2,
  keyY: 4,
  keyZ: 3,
  shadow: 0.4,
  bloom: true,
  bloomStrength: 0.18,
  bloomRadius: 0.6,
  bloomThreshold: 0.9,
  decaySpeed: 1,
};

const SETTINGS_KEY = 'career-pet-settings-v3';
const params = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') Object.assign(params, saved);
} catch { /* ignore */ }
params.decaySpeed = 1; // never persist debug speed
params.inspect = false;

const saveSettings = () => {
  const { decaySpeed, inspect, ...rest } = params;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(rest));
};

// ---------- renderer

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = params.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0b0c);

const camera = new THREE.PerspectiveCamera(params.fov, window.innerWidth / window.innerHeight, 0.1, 50);
const CAMERA_HOME = new THREE.Vector3(0.7, 0.45, 5.4);
camera.position.copy(CAMERA_HOME);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.05, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.6;
controls.maxDistance = 8;
controls.minPolarAngle = 0.7;
controls.maxPolarAngle = 2.1;
controls.rotateSpeed = 0.6;
controls.autoRotate = params.autoRotate;
controls.autoRotateSpeed = params.autoRotateSpeed;

// ---------- lights and ground

const key = new THREE.DirectionalLight(0xffffff, params.keyIntensity);
key.position.set(params.keyX, params.keyY, params.keyZ);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 1;
key.shadow.camera.far = 12;
key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
key.shadow.camera.right = key.shadow.camera.top = 2.5;
key.shadow.bias = -0.0005;
key.shadow.radius = 6;
scene.add(key);

const groundMat = new THREE.ShadowMaterial({ opacity: params.shadow });
const ground = new THREE.Mesh(new THREE.CircleGeometry(4, 64), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.45;
ground.receiveShadow = true;
scene.add(ground);

// ---------- game + device

const profile = loadProfile();
const lcd = new LCD();
lcd.setPalette(params.lcdPalette);
const bleeper = new Bleeper();
if (query.has('noaudio')) bleeper.disabled = true;

let lcdFlash = 0;
let nudgeAmt = 0;
let shakeT = 0;
const flashLcd = (seconds) => { lcdFlash = seconds; };
const nudge = (dir) => { nudgeAmt = dir * 0.05; };

const game = new Game(profile, {
  onEvent: (type, arg) => {
    const map = {
      press: () => bleeper.press(),
      fail: () => { bleeper.fail(); nudge(-1); },
      success: () => { bleeper.success(); nudge(1); },
      ship: () => { bleeper.ship(); nudge(1); },
      levelup: () => { bleeper.levelup(); flashLcd(1.2); },
      sleep: () => bleeper.sleep(),
      action: () => bleeper.action(arg),
      hit: () => bleeper.hit(),
      miss: () => { bleeper.miss(); nudge(-0.5); },
      ping: () => { bleeper.ping(); flashLcd(0.4); },
      poke: () => bleeper.poke(),
      shake: () => { bleeper.shake(); shakeT = 0.9; },
      bark: () => bleeper.bark(),
      mute: () => toggleMute(),
    };
    map[type]?.();
  },
});

const shell = buildShell({ lcdTexture: lcd.texture });
scene.add(shell.group);

// Ball chain through the keyring.
const chain = new BallChain({ count: 110, segment: 0.04, radius: 0.019, material: shell.materials.metal });
scene.add(chain.mesh, chain.clasp);
const ringAnchorLocal = new THREE.Vector3(0, 1.3, 0); // top of the torus in group space
const ringAnchor = new THREE.Vector3();
const eggCollider = { group: shell.group, a: 1.0, b: 1.26, cFront: 0.56, cBack: 0.66 };
function chainAnchor() {
  return shell.group.localToWorld(ringAnchor.copy(ringAnchorLocal));
}
chain.reset(chainAnchor());

{
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const raw = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const m = /Apple M\d[^,)]*|NVIDIA [^,)/]*|AMD [^,)/]*|Intel[^,)/]*|Adreno[^,)]*|Mali[^,)]*/i.exec(raw || '');
  game.meta.gpu = (m ? m[0] : String(raw || '').slice(0, 18)).trim().toUpperCase();
  const ua = navigator.userAgent;
  game.meta.browser = /Arc\//.test(ua) ? 'ARC' : /Edg\//.test(ua) ? 'EDGE' : /Firefox\//.test(ua) ? 'FIREFOX' : /Chrome\//.test(ua) ? 'CHROME' : /Safari\//.test(ua) ? 'SAFARI' : 'BROWSER';
}

document.getElementById('hud-title').textContent = `${profile.name} · Career Pet`;
document.title = `${profile.name} · Career Pet`;

// ---------- apply settings

function applyShell() {
  const m = shell.materials;
  m.shellMat.color.set(params.shell);
  m.buttonMat.color.set(params.buttons);
  m.faceMat.color.set(params.face);
  m.shellMat.roughness = params.roughness;
  m.shellMat.clearcoat = params.clearcoat;
  m.shellMat.clearcoatRoughness = params.clearcoatRoughness;
  m.shellMat.metalness = params.metalness;
  m.buttonMat.roughness = Math.min(0.6, params.roughness + 0.05);
  m.buttonMat.clearcoat = params.clearcoat;
}

let applyTheme = function (name) {
  const t = THEMES[name];
  if (!t) return;
  params.theme = name;
  Object.assign(params, { shell: t.shell, buttons: t.buttons, face: t.face, roughness: t.roughness, clearcoat: t.clearcoat, metalness: t.metalness || 0 });
  applyShell();
  game.meta.theme = name;
  gui?.controllersRecursive().forEach((c) => c.updateDisplay());
  const el = document.getElementById('btn-theme');
  if (el) el.textContent = `Shell: ${name}`;
  saveSettings();
};

function applyLighting() {
  renderer.toneMappingExposure = params.exposure;
  scene.environmentIntensity = params.environment;
  scene.backgroundIntensity = params.background;
  scene.backgroundBlurriness = params.backgroundBlur;
  key.intensity = params.keyIntensity;
  key.position.set(params.keyX, params.keyY, params.keyZ);
  groundMat.opacity = params.shadow;
  const rot = THREE.MathUtils.degToRad(params.envRotation);
  scene.environmentRotation.set(0, rot, 0);
  scene.backgroundRotation.set(0, rot, 0);
}

function applyCamera() {
  camera.fov = params.fov;
  camera.updateProjectionMatrix();
  controls.autoRotate = params.autoRotate;
  controls.autoRotateSpeed = params.autoRotateSpeed;
}

function applyBloom() {
  bloom.enabled = params.bloom;
  bloom.strength = params.bloomStrength;
  bloom.radius = params.bloomRadius;
  bloom.threshold = params.bloomThreshold;
}

// ---------- environment

const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
const rgbe = new RGBELoader();
const envCache = new Map(); // name -> { envMap, background }
let envLoading = null;

function loadEnvironment(name) {
  const def = ENVS[name] || ENVS['Studio warm'];
  params.environment_name = name;
  const announce = () => {
    game.meta.env = name.toUpperCase();
    game.meta.envCredit = def.credit;
    const el = document.getElementById('hud-credit');
    if (el) el.textContent = def.room ? 'Environment: three.js RoomEnvironment' : `HDRI: ${def.credit.split(',')[0].toLowerCase()}, Poly Haven, CC0`;
  };
  const apply = ({ envMap, background }) => {
    scene.environment = envMap;
    scene.background = background || new THREE.Color(0x0b0b0c);
    applyLighting();
    announce();
    loadingEl.classList.add('hidden');
  };
  if (envCache.has(name)) { apply(envCache.get(name)); return; }
  if (def.room) {
    const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    envCache.set(name, { envMap, background: null });
    apply(envCache.get(name));
    return;
  }
  envLoading = name;
  if (def.remote) game.showToast(['FETCHING SCENE', 'FROM POLY HAVEN'], 2.5);
  rgbe.load(def.url, (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const envMap = pmrem.fromEquirectangular(hdr).texture;
    envCache.set(name, { envMap, background: hdr });
    if (envLoading === name) { if (def.remote) game.toast = null; apply(envCache.get(name)); }
  }, undefined, () => {
    if (envLoading !== name) return;
    game.showToast(['NO INTERNET', 'USING STUDIO'], 2);
    if (name !== 'Studio warm') loadEnvironment('Studio warm');
  });
}

// ---------- post

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.18, 0.6, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

applyShell();
applyCamera();
applyBloom();
loadEnvironment(params.environment_name);

// ---------- controls panel

let gui = null;
{
  gui = new GUI({ title: 'Controls', width: 270 });
  gui.close();

  const refresh = () => gui.controllersRecursive().forEach((c) => c.updateDisplay());
  const applyAll = () => { applyTheme(params.theme); applyShell(); applyLighting(); applyCamera(); applyBloom(); lcd.setPalette(params.lcdPalette); loadEnvironment(params.environment_name); setInspect(params.inspect); chain.mesh.visible = chain.clasp.visible = params.chain; chain.enabled = params.chain; chain.gravity.y = -params.chainGravity; chain.reset(chainAnchor()); refresh(); saveSettings(); };
  const resetKeys = (keys) => { for (const k of keys) params[k] = DEFAULTS[k]; applyAll(); };

  gui.add({ fn: () => { Object.assign(params, DEFAULTS); camera.position.copy(CAMERA_HOME); controls.target.set(0, 0.05, 0); applyAll(); } }, 'fn').name('Reset everything');

  const fShell = gui.addFolder('Shell');
  const themeCtl = fShell.add(params, 'theme', goldUnlocked ? [...THEME_NAMES, 'Gold'] : THEME_NAMES).name('Palette').onChange(applyTheme);
  window.__themeCtl = themeCtl;
  fShell.addColor(params, 'shell').name('Shell').onChange(applyShell);
  fShell.addColor(params, 'buttons').name('Buttons').onChange(applyShell);
  fShell.addColor(params, 'face').name('Faceplate').onChange(applyShell);
  fShell.add(params, 'roughness', 0.05, 0.9, 0.01).name('Roughness').onChange(applyShell);
  fShell.add(params, 'clearcoat', 0, 1, 0.01).name('Clearcoat').onChange(applyShell);
  fShell.add(params, 'clearcoatRoughness', 0, 0.5, 0.01).name('Coat roughness').onChange(applyShell);
  fShell.add(params, 'metalness', 0, 1, 0.01).name('Metalness').onChange(applyShell);
  fShell.add(params, 'lcdPalette', Object.keys(LCD_PALETTES)).name('LCD').onChange((v) => lcd.setPalette(v));
  fShell.add({ fn: () => resetKeys(['theme', 'shell', 'buttons', 'face', 'roughness', 'clearcoat', 'clearcoatRoughness', 'metalness', 'lcdPalette']) }, 'fn').name('Reset shell');

  const fEnv = gui.addFolder('Environment');
  fEnv.add(params, 'environment_name', Object.keys(ENVS)).name('Scene').onChange((v) => { loadEnvironment(v); game.react('env', { name: v }); });
  fEnv.add(params, 'envRotation', 0, 360, 1).name('Rotate').onChange(applyLighting);
  fEnv.add(params, 'background', 0, 1, 0.01).name('Backdrop').onChange(applyLighting);
  fEnv.add(params, 'backgroundBlur', 0, 1, 0.01).name('Backdrop blur').onChange(applyLighting);
  fEnv.add(params, 'environment', 0, 2, 0.01).name('Strength').onChange(applyLighting);
  fEnv.add({ fn: () => resetKeys(['environment_name', 'envRotation', 'background', 'backgroundBlur', 'environment']) }, 'fn').name('Reset environment');

  const fLight = gui.addFolder('Lighting').close();
  fLight.add(params, 'exposure', 0.3, 2, 0.01).name('Exposure').onChange(applyLighting);
  fLight.add(params, 'keyIntensity', 0, 4, 0.05).name('Key light').onChange(applyLighting);
  fLight.add(params, 'keyX', -5, 5, 0.1).name('Key X').onChange(applyLighting);
  fLight.add(params, 'keyY', 0.5, 8, 0.1).name('Key Y').onChange(applyLighting);
  fLight.add(params, 'keyZ', -5, 5, 0.1).name('Key Z').onChange(applyLighting);
  fLight.add(params, 'shadow', 0, 1, 0.01).name('Shadow').onChange(applyLighting);
  fLight.add({ fn: () => resetKeys(['exposure', 'keyIntensity', 'keyX', 'keyY', 'keyZ', 'shadow']) }, 'fn').name('Reset lighting');

  const fCam = gui.addFolder('Camera').close();
  fCam.add(params, 'fov', 18, 50, 1).name('FOV').onChange(applyCamera);
  fCam.add(params, 'autoRotate').name('Auto rotate').onChange(applyCamera);
  fCam.add(params, 'autoRotateSpeed', 0.1, 3, 0.1).name('Rotate speed').onChange(applyCamera);
  fCam.add({ reset: () => { camera.position.copy(CAMERA_HOME); controls.target.set(0, 0.05, 0); resetKeys(['fov', 'autoRotate', 'autoRotateSpeed']); } }, 'reset').name('Reset camera');

  const fPost = gui.addFolder('Bloom').close();
  fPost.add(params, 'bloom').name('Enabled').onChange(applyBloom);
  fPost.add(params, 'bloomStrength', 0, 1, 0.01).name('Strength').onChange(applyBloom);
  fPost.add(params, 'bloomRadius', 0, 1.5, 0.01).name('Radius').onChange(applyBloom);
  fPost.add(params, 'bloomThreshold', 0, 1, 0.01).name('Threshold').onChange(applyBloom);
  fPost.add({ fn: () => resetKeys(['bloom', 'bloomStrength', 'bloomRadius', 'bloomThreshold']) }, 'fn').name('Reset bloom');

  const fChain = gui.addFolder('Chain').close();
  fChain.add(params, 'chain').name('Show chain').onChange((v) => { chain.mesh.visible = chain.clasp.visible = v; chain.enabled = v; if (v) chain.reset(chainAnchor()); });
  fChain.add(params, 'chainGravity', 0, 20, 0.1).name('Gravity').onChange((v) => { chain.gravity.y = -v; });
  fChain.add({ fn: () => chain.reset(chainAnchor()) }, 'fn').name('Reset chain');

  const fMeta = gui.addFolder('Inspect').close();
  fMeta.add(params, 'inspect').name('Inspect mode (I)').onChange(setInspect);
  window.__inspectCtl = fMeta.controllers[0];

  const fGame = gui.addFolder('Game').close();
  fGame.add(params, 'decaySpeed', { 'Real time': 1, '1 min = 1 hr': 60, '1 sec = 1 hr': 3600 }).name('Clock').onChange((v) => { game.decayScale = Number(v); });
  fGame.add({ fn: () => { bleeper.ensure(); game.startEvent(); } }, 'fn').name('Trigger event');
  fGame.add({ fn: () => { bleeper.ensure(); game.gainXp(50); game.showToast(['+50 XP']); game.save(); } }, 'fn').name('Give 50 XP');
  fGame.add({ fn: () => { game.state.stats.energy = 15; game.state.stats.morale = 15; game.save(); } }, 'fn').name('Make it grumpy');

  chain.mesh.visible = chain.clasp.visible = params.chain; chain.enabled = params.chain; chain.gravity.y = -params.chainGravity;
  gui.onFinishChange(saveSettings);
  applyTheme(params.theme);
  if (query.has('nogui')) gui.hide();
}

// ---------- inspect mode

const inspectEl = document.getElementById('inspect');
let inspectTarget = null;
let highlighted = null;

function setInspect(on) {
  params.inspect = on;
  document.body.classList.toggle('inspecting', on);
  if (!on) { hideInspect(); }
  if (window.__inspectCtl) window.__inspectCtl.updateDisplay();
  game.react('inspect', { on });
}

function showInspect(card, x, y) {
  inspectEl.querySelector('.t').textContent = card.title;
  inspectEl.querySelector('.b').textContent = card.body;
  inspectEl.classList.add('on');
  const w = inspectEl.offsetWidth, h = inspectEl.offsetHeight;
  // Keep the card off the device: push it to the side of the screen the pointer is on.
  const left = x < window.innerWidth / 2 ? Math.max(16, x - w - 40) : Math.min(window.innerWidth - w - 16, x + 40);
  const top = Math.max(16, Math.min(window.innerHeight - h - 16, y - h / 2));
  inspectEl.style.transform = `translate(${left}px, ${top}px)`;
}

function hideInspect() {
  inspectEl.classList.remove('on');
  setHighlight(null);
  inspectTarget = null;
}

function setHighlight(mesh) {
  if (highlighted === mesh) return;
  if (highlighted) {
    const m = highlighted.material;
    if (m.emissive) m.emissive.setHex(0x000000);
    else if (highlighted === shell.lcd) m.color.setScalar(1);
  }
  highlighted = mesh;
  if (mesh) {
    const m = mesh.material;
    if (m.emissive) m.emissive.setHex(0x3a3f44);
    else if (mesh === shell.lcd) m.color.setScalar(1.25);
  }
}

// ---------- interaction

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pressAnim = new Map();
let hovered = null;

function castAt(clientX, clientY, objects) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(objects, true);
  return hits.length ? hits[0] : null;
}

function buttonAt(x, y) {
  const hit = castAt(x, y, shell.buttons);
  return hit ? hit.object.userData.button : null;
}

// LCD pixel under the pointer, or null.
function lcdPixelAt(x, y) {
  const hit = castAt(x, y, [shell.lcd]);
  if (!hit || !hit.uv) return null;
  return { x: hit.uv.x * LCD_W, y: (1 - hit.uv.y) * LCD_H };
}


// Buttons: tap, hold (600ms) and two-button chords.
const heldButtons = new Set();
let holdTimer = null;
let chordFired = false;
let holdFired = false;

function buttonDown(name) {
  bleeper.ensure();
  heldButtons.add(name);
  pressAnim.set(name, performance.now());
  if (heldButtons.size === 2) {
    chordFired = true;
    clearTimeout(holdTimer);
    const pair = [...heldButtons].sort().join('');
    game.chord(pair);
    return;
  }
  chordFired = false;
  holdFired = false;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => { if (heldButtons.has(name) && heldButtons.size === 1) { holdFired = true; game.hold(name); } }, 600);
}

function buttonUp(name) {
  if (!heldButtons.has(name)) return;
  heldButtons.delete(name);
  clearTimeout(holdTimer);
  if (!chordFired && !holdFired) game.press(name);
  if (heldButtons.size === 0) { chordFired = false; holdFired = false; }
}

// Chain grab.
const dragPlane = new THREE.Plane();
const dragPoint = new THREE.Vector3();
let chainDrag = null;

function chainBeadAt(x, y) {
  const hit = castAt(x, y, [chain.mesh]);
  return hit && hit.instanceId !== undefined ? hit.instanceId : -1;
}

let down = null; // { kind: 'button'|'lcd'|'body'|'chain', name?, x, y, t }
renderer.domElement.addEventListener('pointerdown', (e) => {
  const bead = params.chain ? chainBeadAt(e.clientX, e.clientY) : -1;
  if (bead >= 0) {
    chain.grab(bead);
    dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), chain.pos[bead]);
    chainDrag = { bead };
    down = { kind: 'chain' };
    controls.enabled = false;
    renderer.domElement.setPointerCapture(e.pointerId);
    return;
  }
  const b = buttonAt(e.clientX, e.clientY);
  if (b) { down = { kind: 'button', name: b }; controls.enabled = false; buttonDown(b); return; }
  const px = lcdPixelAt(e.clientX, e.clientY);
  if (px) { down = { kind: 'lcd', x: e.clientX, y: e.clientY }; return; }
  down = { kind: 'body', x: e.clientX, y: e.clientY, t: performance.now() };
});

let lastBodyTap = 0;
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  if (down.kind === 'chain') {
    chain.release();
    chainDrag = null;
    bleeper.jingle();
  } else if (down.kind === 'button') {
    buttonUp(down.name);
  } else if (down.kind === 'lcd') {
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
    const px = lcdPixelAt(e.clientX, e.clientY);
    if (!moved && px) {
      bleeper.ensure();
      if (game.hitJack(px.x, px.y)) game.pokeJack();
      else if (game.hitPet(px.x, px.y)) game.poke();
      else game.fetch();
    }
  } else if (down.kind === 'body') {
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
    const now = performance.now();
    const ringHit = !moved && castAt(e.clientX, e.clientY, shell.ring.children);
    if (ringHit) { bleeper.ensure(); bleeper.jingle(); ringSwing = 1; game.react('ring'); down = null; controls.enabled = true; return; }
    if (!moved && now - lastBodyTap < 350 && castAt(e.clientX, e.clientY, [shell.body])) { bleeper.ensure(); game.shake(); }
    lastBodyTap = moved ? 0 : now;
  }
  down = null;
  controls.enabled = true;
});

renderer.domElement.addEventListener('pointercancel', () => { heldButtons.clear(); clearTimeout(holdTimer); chain.release(); chainDrag = null; down = null; controls.enabled = true; });

renderer.domElement.addEventListener('pointermove', (e) => {
  if (chainDrag) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) chain.moveGrabbed(dragPoint);
    return;
  }
  hovered = buttonAt(e.clientX, e.clientY) || (params.chain && chainBeadAt(e.clientX, e.clientY) >= 0 ? 'chain' : null);
  const px = lcdPixelAt(e.clientX, e.clientY);
  game.setGaze(px);
  renderer.domElement.style.cursor = hovered === 'chain' ? 'grab' : hovered || px ? 'pointer' : 'grab';
  if (params.inspect) {
    const hit = castAt(e.clientX, e.clientY, [...shell.inspectables, chain.mesh, chain.clasp, ground]);
    let card = shell.inspect.space;
    let mesh = null;
    if (hit) {
      mesh = hit.object;
      card = mesh === ground ? shell.inspect.ground : mesh.userData.inspect || card;
      if (mesh === ground) mesh = null;
    }
    if (card === shell.inspect.space) {
      const env = ENVS[params.environment_name];
      card = { ...card, body: env.room ? 'A procedural room from three.js: a box with a few emissive panels, rendered once into a cube map. No photo involved.' : `${env.credit.split(',')[0]}: ${card.body}` };
    }
    setHighlight(mesh);
    showInspect(card, e.clientX, e.clientY);
  }
});
renderer.domElement.addEventListener('pointerleave', () => { game.setGaze(null); if (params.inspect) hideInspect(); });

const KEYMAP = {
  a: 'A', A: 'A', ArrowLeft: 'A', ArrowRight: 'A',
  b: 'B', B: 'B', Enter: 'B', ' ': 'B',
  c: 'C', C: 'C', Escape: 'C', Backspace: 'C',
};
window.addEventListener('keyup', (e) => { const b = KEYMAP[e.key]; if (b) buttonUp(b); });
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.target instanceof HTMLInputElement) return;
  const inKonami = trackKonami(e.key);
  const b = KEYMAP[e.key];
  if (b && !inKonami) { e.preventDefault(); buttonDown(b); }
  if (e.key === 't' || e.key === 'T') {
    bleeper.ensure(); bleeper.press();
    applyTheme(THEME_NAMES[(THEME_NAMES.indexOf(params.theme) + 1) % THEME_NAMES.length]);
  }
  if (e.key === 'g' || e.key === 'G') gui._hidden ? gui.show() : gui.hide();
  if (e.key === 'i' || e.key === 'I') setInspect(!params.inspect);
});

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiIdx = 0;
// Returns true while a Konami sequence is in progress past the arrows, so B and A don't leak into the menu.
function trackKonami(k) {
  const key = k.length === 1 ? k.toLowerCase() : k;
  konamiIdx = key === KONAMI[konamiIdx] ? konamiIdx + 1 : key === KONAMI[0] ? 1 : 0;
  const consumed = konamiIdx > 8;
  if (konamiIdx === KONAMI.length) {
    konamiIdx = 0;
    goldUnlocked = true;
    localStorage.setItem('career-pet-gold', '1');
    window.__themeCtl?.options([...THEME_NAMES, 'Gold']);
    bleeper.ensure();
    game.react('konami');
    applyTheme('Gold');
    return true;
  }
  return consumed;
}

// He notices when you change his shell.
const _applyTheme = applyTheme;
applyTheme = (name) => { const prev = params.theme; _applyTheme(name); if (prev !== name && game.mode !== 'boot') game.react('theme', { name }); };

// Boot jingle plays on the first user gesture.
let booted = false;
const bootOnce = () => { if (booted) return; booted = true; bleeper.ensure(); if (game.mode === 'boot') bleeper.boot(); };
window.addEventListener('pointerdown', bootOnce, { once: true });
window.addEventListener('keydown', bootOnce, { once: true });

document.getElementById('btn-theme').addEventListener('click', () => {
  bleeper.ensure(); bleeper.press();
  applyTheme(THEME_NAMES[(THEME_NAMES.indexOf(params.theme) + 1) % THEME_NAMES.length]);
});
document.getElementById('btn-controls').addEventListener('click', () => { gui._hidden ? gui.show() : gui.hide(); if (!gui._hidden) gui.open(); });
document.getElementById('btn-inspect').addEventListener('click', () => setInspect(!params.inspect));
document.getElementById('btn-reset').addEventListener('click', () => {
  if (confirm('Reset your pet? Progress and stats will be cleared.')) game.reset();
});
const muteBtn = document.getElementById('btn-mute');
function toggleMute() {
  bleeper.ensure();
  bleeper.muted = !bleeper.muted;
  muteBtn.textContent = bleeper.muted ? 'Sound off' : 'Sound on';
  game.showToast([bleeper.muted ? 'SOUND OFF' : 'SOUND ON'], 0.9);
}
muteBtn.addEventListener('click', toggleMute);

let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); game.save(); }
  else if (hiddenAt) { game.react('back', { minutes: (Date.now() - hiddenAt) / 60000 }); hiddenAt = 0; }
});
window.addEventListener('beforeunload', () => game.save());

window.addEventListener('resize', () => {
  game.react('resize');
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- loop

const clock = new THREE.Clock();
let lcdAccumulator = 0;
const LCD_FPS = 20;
let ringSwing = 0;
let spinAccum = 0;
let lastAzimuth = controls.getAzimuthalAngle();
let fpsFrames = 0;
let fpsTime = 0;

// Low-power: pause when hidden, drop to 30fps after 20s without input.
let lastInput = performance.now();
let frameAccumulator = 0;
const noteInput = () => { lastInput = performance.now(); };
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
  window.addEventListener(ev, noteInput, { passive: true }),
);

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) { clock.getDelta(); return; }
  frameAccumulator += Math.min(clock.getDelta(), 0.1);
  const idle = performance.now() - lastInput > 20000 && !controls.autoRotate;
  if (idle && frameAccumulator < 1 / 30) return;
  const dt = frameAccumulator;
  frameAccumulator = 0;
  const t = clock.elapsedTime;

  game.update(dt);

  // FPS for the SPECS page.
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) { game.meta.fps = Math.round(fpsFrames / fpsTime); fpsFrames = 0; fpsTime = 0; }

  // Spin detection: orbit him fast and he gets dizzy.
  const az = controls.getAzimuthalAngle();
  let dAz = az - lastAzimuth;
  if (dAz > Math.PI) dAz -= Math.PI * 2; else if (dAz < -Math.PI) dAz += Math.PI * 2;
  lastAzimuth = az;
  spinAccum = Math.max(0, spinAccum + Math.abs(dAz) - dt * 1.5);
  if (spinAccum > 9) { spinAccum = 0; game.react('dizzy'); shakeT = 0.9; }

  // Keyring swing after a click.
  if (ringSwing > 0) { ringSwing = Math.max(0, ringSwing - dt * 0.8); shell.ring.rotation.z = Math.sin(ringSwing * 18) * 0.5 * ringSwing; }

  // Chain follows the ring, collides with the egg and the floor.
  shell.group.updateMatrixWorld();
  if (params.chain) chain.update(dt, chainAnchor(), eggCollider, ground.position.y);

  lcdAccumulator += dt;
  if (lcdAccumulator >= 1 / LCD_FPS) {
    lcdAccumulator = 0;
    game.draw(lcd);
  }

  // Idle sway, nudge on success/fail, wobble on shake.
  nudgeAmt *= 0.9;
  let wobble = 0;
  if (shakeT > 0) { shakeT -= dt; wobble = Math.sin(shakeT * 40) * 0.08 * Math.max(0, shakeT); }
  shell.group.rotation.y = Math.sin(t * 0.35) * 0.09 + nudgeAmt + wobble;
  shell.group.rotation.z = wobble * 0.6;
  shell.group.rotation.x = Math.sin(t * 0.5) * 0.02;
  shell.group.position.y = Math.sin(t * 0.8) * 0.015 + Math.abs(wobble) * 0.3;

  // Button press travel.
  const now = performance.now();
  for (const b of shell.buttons) {
    const name = b.userData.button;
    const since = pressAnim.has(name) ? (now - pressAnim.get(name)) / 1000 : 1;
    const rest = b.userData.restZ;
    let z = rest;
    if (since < 0.08) z = rest - 0.03 * (since / 0.08);
    else if (since < 0.26) z = rest - 0.03 * (1 - (since - 0.08) / 0.18);
    b.position.z = z;
    const hoverScale = hovered === name ? 1.04 : 1;
    b.scale.setScalar(THREE.MathUtils.lerp(b.scale.x, hoverScale, 0.2));
  }

  // LCD backlight flash on level up / ping.
  if (lcdFlash > 0) {
    lcdFlash -= dt;
    const k = 1 + Math.max(0, lcdFlash) * 0.8 * (0.5 + 0.5 * Math.sin(t * 30));
    shell.lcd.material.color.setScalar(k);
  } else {
    shell.lcd.material.color.setScalar(1);
  }

  controls.update();
  composer.render();
}

animate();

if (import.meta.env.DEV) {
  window.__snap = (q = 0.85) => { composer.render(); return renderer.domElement.toDataURL('image/jpeg', q); };
  window.__game = game;
  window.__params = params;
  window.__applyTheme = (n) => applyTheme(n);
  window.__loadEnv = loadEnvironment;
  window.__chain = chain;
  window.__setInspect = setInspect;
}
