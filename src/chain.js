import * as THREE from 'three';

// A ball chain loop threaded through the keyring. Verlet beads with distance constraints,
// gravity, damping, a collision ellipsoid for the egg and a floor. One bead is pinned to the ring.
// You can grab any bead with the pointer and drop it.

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);

export class BallChain {
  constructor({ count = 64, segment = 0.042, radius = 0.02, material }) {
    this.count = count;
    this.segment = segment;
    this.radius = radius;
    this.pos = Array.from({ length: count }, () => new THREE.Vector3());
    this.prev = Array.from({ length: count }, () => new THREE.Vector3());
    this.pinned = 0;
    this.grabbed = -1;
    this.gravity = new THREE.Vector3(0, -9.8, 0);
    this.damping = 0.985;
    this.iterations = 6;
    this.enabled = true;

    const geo = new THREE.SphereGeometry(radius, 12, 10);
    this.mesh = new THREE.InstancedMesh(geo, material, count);
    this.mesh.castShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.userData.chain = true;
    this.mesh.userData.inspect = {
      title: 'Ball chain',
      body: `${count} beads in an InstancedMesh. Verlet integration: each bead remembers where it was last frame, so velocity is implicit. ${this.iterations} passes of distance constraints hold the links together, then an ellipsoid pushes beads off the egg. Grab one.`,
    };

    // Clasp: a short cylinder somewhere on the loop, opposite the pin.
    this.claspIndex = Math.floor(count / 2);
    this.clasp = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.25, radius * 1.25, segment * 2.2, 16), material);
    this.clasp.castShadow = true;
    this.clasp.userData.chain = true;
    this.clasp.userData.inspect = this.mesh.userData.inspect;
  }

  // Lay the loop out as two strands hanging from the anchor, biased to +x so it drapes down the side.
  reset(anchor) {
    const half = this.count / 2;
    for (let i = 0; i < this.count; i++) {
      const k = i < half ? i : this.count - i; // 0..half..0
      const side = i < half ? 1 : -1;
      this.pos[i].set(anchor.x + 0.9 + side * 0.03 + k * 0.012, anchor.y - k * this.segment * 0.9, anchor.z + side * 0.03);
      this.prev[i].copy(this.pos[i]);
    }
    this.pos[this.pinned].copy(anchor);
    this.prev[this.pinned].copy(anchor);
  }

  grab(index) {
    this.grabbed = index;
  }

  release() {
    this.grabbed = -1;
  }

  moveGrabbed(target) {
    if (this.grabbed < 0) return;
    this.pos[this.grabbed].copy(target);
    this.prev[this.grabbed].lerp(target, 0.6); // keep a little throw velocity
  }

  // collider: { group, a, b, cFront, cBack } egg ellipsoid in group space. floorY: world.
  update(dt, anchor, collider, floorY) {
    if (!this.enabled) return;
    const steps = 2;
    const h = Math.min(dt, 1 / 30) / steps;
    for (let s = 0; s < steps; s++) {
      this.integrate(h);
      this.pos[this.pinned].copy(anchor);
      for (let it = 0; it < this.iterations; it++) {
        this.constrain();
        this.pos[this.pinned].copy(anchor);
        if (this.grabbed >= 0) this.pos[this.grabbed].copy(this.pos[this.grabbed]);
      }
      this.collide(collider, floorY);
    }
    this.writeInstances();
  }

  integrate(h) {
    const g = this.gravity;
    for (let i = 0; i < this.count; i++) {
      if (i === this.pinned || i === this.grabbed) continue;
      const p = this.pos[i];
      const q = this.prev[i];
      _v.subVectors(p, q).multiplyScalar(this.damping);
      q.copy(p);
      p.add(_v).addScaledVector(g, h * h);
    }
  }

  constrain() {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = this.pos[i];
      const b = this.pos[j];
      _v.subVectors(b, a);
      const d = _v.length();
      if (d < 1e-6) continue;
      const diff = (d - this.segment) / d;
      const aFixed = i === this.pinned || i === this.grabbed;
      const bFixed = j === this.pinned || j === this.grabbed;
      if (aFixed && bFixed) continue;
      if (aFixed) b.addScaledVector(_v, -diff);
      else if (bFixed) a.addScaledVector(_v, diff);
      else { a.addScaledVector(_v, diff * 0.5); b.addScaledVector(_v, -diff * 0.5); }
    }
  }

  collide(c, floorY) {
    const r = this.radius;
    for (let i = 0; i < this.count; i++) {
      if (i === this.pinned) continue;
      const p = this.pos[i];
      // Egg ellipsoid in group space.
      _w.copy(p);
      c.group.worldToLocal(_w);
      const cz = _w.z > 0 ? c.cFront : c.cBack;
      const a = c.a + r, b = c.b + r, cc = cz + r;
      const f = (_w.x * _w.x) / (a * a) + (_w.y * _w.y) / (b * b) + (_w.z * _w.z) / (cc * cc);
      if (f < 1 && f > 1e-6) {
        const k = 1 / Math.sqrt(f);
        _w.multiplyScalar(k);
        c.group.localToWorld(_w);
        p.copy(_w);
        // kill the inward velocity component a little
        this.prev[i].lerp(p, 0.3);
      }
      if (p.y < floorY + r) { p.y = floorY + r; this.prev[i].x = THREE.MathUtils.lerp(this.prev[i].x, p.x, 0.2); this.prev[i].z = THREE.MathUtils.lerp(this.prev[i].z, p.z, 0.2); }
    }
  }

  writeInstances() {
    for (let i = 0; i < this.count; i++) {
      _m.compose(this.pos[i], _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    // clasp aligned along the chain
    const i = this.claspIndex;
    const a = this.pos[(i - 1 + this.count) % this.count];
    const b = this.pos[(i + 1) % this.count];
    this.clasp.position.copy(this.pos[i]);
    _v.subVectors(b, a).normalize();
    this.clasp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v);
  }
}
