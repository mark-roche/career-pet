import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SCREEN_W = 0.96;
export const SCREEN_H = 0.48;
const SCREEN_Y = 0.16;
const FACE_FRONT_Z = 0.56;

function eggGeometry() {
  let geo = new THREE.SphereGeometry(1, 160, 120);
  geo = mergeVertices(geo);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const taper = 1 - 0.1 * y; // narrower at the top
    x *= taper;
    if (z > 0) z = 0.55 * (2 * z - z * z); // pillow-flat front
    else z = 0.64 * z;
    z *= 1 - 0.04 * y;
    y *= 1.22;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Inspect-mode cards. What each part is and how it is made.
const INSPECT = {
  shell: {
    title: 'Shell',
    body: 'A SphereGeometry with 19,000 vertices pushed into an egg by hand: tapered at the top, flattened at the front. MeshPhysicalMaterial with clearcoat and a little sheen. The reflections are the HDRI, filtered through PMREM so rough surfaces blur it.',
  },
  face: {
    title: 'Faceplate',
    body: 'RoundedBoxGeometry sunk into the shell. Dark MeshPhysicalMaterial with a high clearcoat, so it reads as glossy black plastic against the matte egg.',
  },
  lcd: {
    title: 'LCD',
    body: '96 x 48 one-bit framebuffer in a Uint8Array. Drawn to a 2D canvas at 6 px per pixel with a 1 px gap, uploaded as a CanvasTexture 20 times a second. Font is 3 x 5, drawn by hand. Mark is 24 x 34.',
  },
  glass: {
    title: 'Screen glass',
    body: 'A plane with MeshPhysicalMaterial transmission 1 and IOR 1.5. It refracts nothing you can see, but it catches the environment as a thin highlight across the screen.',
  },
  recess: {
    title: 'Screen recess',
    body: 'A matte black plane 1 mm behind the LCD. It gives the screen an edge so it does not look painted on.',
  },
  button: {
    title: 'Button',
    body: 'CylinderGeometry stem plus a squashed SphereGeometry cap. A Raycaster picks them from the pointer. Press travel is 3 cm over 260 ms, written by hand in the render loop.',
  },
  ring: {
    title: 'Keyring',
    body: 'TorusGeometry with metalness 1 and roughness 0.28. Full metal is almost all reflection, so this is the part that shows the HDRI most clearly.',
  },
  ground: {
    title: 'Ground',
    body: 'A disc with ShadowMaterial. Only the shadow renders. One DirectionalLight casts it with PCF soft shadows from a 1024 px shadow map.',
  },
  space: {
    title: 'Environment',
    body: 'An HDRI from Poly Haven, CC0. One 360° photo lights the whole scene: diffuse light, reflections and the blurred backdrop. ACES filmic tone mapping. A light bloom pass on top.',
  },
};

export function buildShell({ lcdTexture, color = 0x6f7f6a, accent = 0xd9d4c7, face: faceColor = 0x16181a }) {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.1,
  });

  const body = new THREE.Mesh(eggGeometry(), shellMat);
  body.castShadow = true;
  body.userData.inspect = INSPECT.shell;
  group.add(body);

  const faceMat = new THREE.MeshPhysicalMaterial({
    color: faceColor,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.2,
  });
  const faceDepth = 0.3;
  const face = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.76, faceDepth, 8, 0.14), faceMat);
  face.position.set(0, 0.14, FACE_FRONT_Z - faceDepth / 2);
  face.castShadow = true;
  face.userData.inspect = INSPECT.face;
  group.add(face);

  const recessMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.9, metalness: 0 });
  const recess = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06), recessMat);
  recess.position.set(0, SCREEN_Y, FACE_FRONT_Z + 0.001);
  recess.userData.inspect = INSPECT.recess;
  group.add(recess);

  const lcdMat = new THREE.MeshBasicMaterial({ map: lcdTexture, toneMapped: true });
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), lcdMat);
  lcd.position.set(0, SCREEN_Y, FACE_FRONT_Z + 0.004);
  lcd.userData.inspect = INSPECT.lcd;
  group.add(lcd);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 1,
    roughness: 0.02,
    metalness: 0,
    ior: 1.5,
    thickness: 0.01,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1,
    transparent: true,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06), glassMat);
  glass.position.set(0, SCREEN_Y, FACE_FRONT_Z + 0.014);
  glass.userData.inspect = INSPECT.glass;
  group.add(glass);

  const buttonMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.1,
  });
  const buttons = [];
  const names = ['A', 'B', 'C'];
  const bx = [-0.3, 0, 0.3];
  const by = [-0.5, -0.56, -0.5];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 48), buttonMat);
    stem.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 48, 24), buttonMat);
    cap.scale.set(1, 1, 0.35);
    cap.position.z = 0.04;
    stem.castShadow = cap.castShadow = true;
    b.add(stem, cap);
    b.position.set(bx[i], by[i], 0.5);
    b.userData.button = names[i];
    b.userData.restZ = 0.5;
    for (const m of [stem, cap]) {
      m.userData.button = names[i];
      m.userData.inspect = { ...INSPECT.button, title: `Button ${names[i]}` };
    }
    buttons.push(b);
    group.add(b);
  }

  const metal = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.28 });
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 1.2, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 20, 64), metal);
  ring.position.set(0, 0.1, 0);
  ring.castShadow = true;
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.12, 24), metal);
  stub.position.set(0, -0.02, 0);
  ring.userData.inspect = stub.userData.inspect = INSPECT.ring;
  ring.userData.ring = stub.userData.ring = true;
  ringGroup.add(ring, stub);
  group.add(ringGroup);

  return {
    group, body, buttons, lcd, glass, ring: ringGroup,
    inspectables: [body, face, recess, lcd, glass, ring, stub, ...buttons],
    materials: { shellMat, buttonMat, faceMat, glassMat, metal },
    inspect: INSPECT,
  };
}
