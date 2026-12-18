// Mangkuk mie ayam — ceramic "mangkuk ayam jago" street bowl hero prop.
// Neon Ligne Claire v1: opaque MeshStandardMaterial aplat fills only, no alpha,
// finite normals on every vertex, compact objId groups 510..517, layer 'arch' | 'detail'.
//
// Contract
//   const { root, sample, center, rim, iceLanding } = mangkukMieAyam(opts)
//   sample(t, { melt, iceIn, drop, steam })  // t in absolute seconds, controls 0..1
//   * root is unattached (parent === null), base rests on y = 0, +Z faces camera.
//   * sample() only writes child transforms/materials/visibility; it never touches
//     root.position / root.rotation / root.scale and is a pure function of (t, controls)
//     so reverse seeking reproduces the exact same pose.
//   * melt  0..1: broth lightens (#C87A2E -> #DEC088), rises +0.035, ice shrinks 1.0 -> 0.28.
//   * drop  0..1: 3 ice cubes fall from y = +1.1 into the broth; splash droplets pop at 0.65..0.95.
//   * iceIn 0..1: ice floats and bobs on the broth (also implies the cubes have landed).
//   * steam 0..1: 5 stylised opaque steam puffs loop upward and shrink to nothing at 0.
//   * opts.chopsticks === false omits the resting chopsticks + porcelain spoon.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const lerp = (a, b, t) => a + (b - a) * t;
const frac = v => v - Math.floor(v);

const C = {
  ceramic: 0xf7f1e3,
  red: 0xc94b38,
  teal: 0x19676b,
  broth: 0xc87a2e,
  brothMelt: 0xdec088,
  noodle: 0xe8b84b,
  chicken: 0x8c4b2b,
  sawi: 0x4f8a5b,
  ice: 0xd8f0fa,
  steam: 0xfaf5e8,
  wood: 0xa9713a,
  porcelain: 0xfffdf5,
};

// Compact, non-overlapping objId groups for this prop (8 max).
const ID = {
  bowl: 510,
  red: 511,
  teal: 512,
  broth: 513,
  topping: 514,
  cutlery: 515,
  ice: 516,
  steam: 517,
};

const BOWL_R = 0.40;
const BOWL_H = 0.34;
const BROTH_CENTER_Y = 0.245; // broth cylinder centre; top surface sits at 0.270
const BROTH_TOP = 0.270;
const MELT_RISE = 0.035;
const ICE_START_Y = 1.10;
const ICE_SIZE = 0.12;

const BROTH_BASE = new T.Color(C.broth);
const BROTH_LIGHT = new T.Color(C.brothMelt);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Non-indexed, position/normal/uv only — the shape mergeGeometries() accepts.
function prep(raw) {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
  }
  // LatheGeometry leaves the closing meridian un-normalised; the ink hull needs unit normals.
  const nrm = g.attributes.normal;
  for (let i = 0; i < nrm.count; i++) {
    const x = nrm.getX(i), y = nrm.getY(i), z = nrm.getZ(i);
    const len = Math.hypot(x, y, z);
    if (len > 1e-9) nrm.setXYZ(i, x / len, y / len, z / len);
  }
  nrm.needsUpdate = true;
  g.clearGroups();
  return g;
}

// Non-indexed + recomputed normals => crisp faceted aplat shading.
function flat(raw) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  g.computeVertexNormals();
  return g;
}

function build(name, parts, color, { objId, layer = 'detail', roughness = 0.84 }) {
  const list = parts.map(g => prep(g));
  const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
  geo.computeBoundingSphere();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness, metalness: 0 }));
  mesh.name = name;
  mesh.userData.objId = objId;
  mesh.userData.ligneLayer = layer;
  mesh.castShadow = layer === 'arch';
  mesh.receiveShadow = true;
  return mesh;
}

// Rounded box built by projecting a subdivided cube onto an inner core.
function roundedCube(size, radius, seg = 2) {
  const g = new T.BoxGeometry(size, size, size, seg, seg, seg).toNonIndexed();
  const pos = g.attributes.position;
  const core = size / 2 - radius;
  const cl = (v, m) => Math.max(-m, Math.min(m, v));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const cx = cl(x, core), cy = cl(y, core), cz = cl(z, core);
    let dx = x - cx, dy = y - cy, dz = z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-9) { dx /= len; dy /= len; dz /= len; }
    pos.setXYZ(i, cx + dx * radius, cy + dy * radius, cz + dz * radius);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// Outer wall radius of the bowl at height y (mirrors the lathe profile below).
const outerR = y => {
  const u = clamp((y - 0.014) / (BOWL_H - 0.014));
  return 0.176 + (BOWL_R - 0.176) * Math.pow(Math.sin(u * PI / 2), 0.78);
};

function bowlProfile() {
  const pts = [];
  const push = (r, y) => pts.push(new T.Vector2(r, y));
  push(0.0, 0.0);
  push(0.148, 0.0);
  push(0.170, 0.010);
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const y = lerp(0.014, BOWL_H, u);
    push(0.176 + (BOWL_R - 0.176) * Math.pow(Math.sin(u * PI / 2), 0.78), y);
  }
  push(0.400, 0.346); // rim lip
  push(0.386, 0.346);
  push(0.374, 0.338);
  for (let i = 1; i <= 12; i++) {
    const u = i / 12;
    const y = lerp(0.338, 0.074, u);
    push(0.374 - 0.274 * Math.pow(u, 0.62), y);
  }
  push(0.0, 0.068);
  return pts;
}

function bowlMesh() {
  const geo = new T.LatheGeometry(bowlProfile(), 44);
  return build('bowl', [geo], C.ceramic, { objId: ID.bowl, layer: 'arch', roughness: 0.86 });
}

// Red band + band + rooster comb on the front (+Z) wall.
function redDecor() {
  const parts = [];
  for (const [y, tube] of [[0.300, 0.011], [0.256, 0.007]]) {
    const ring = new T.TorusGeometry(outerR(y) + 0.002, tube, 7, 44);
    ring.rotateX(PI / 2);
    ring.translate(0, y, 0);
    parts.push(ring);
  }
  // Ayam jago comb: three lobes riding the front wall.
  for (const [x, y, r] of [[-0.046, 0.200, 0.029], [0.0, 0.214, 0.036], [0.046, 0.202, 0.028]]) {
    const lobe = new T.SphereGeometry(r, 12, 8);
    const rr = outerR(y);
    lobe.translate(x, y, Math.sqrt(Math.max(0, rr * rr - x * x)) - 0.008);
    parts.push(lobe);
  }
  return build('rooster-comb', parts, C.red, { objId: ID.red, layer: 'detail', roughness: 0.82 });
}

function tealDecor() {
  const parts = [];
  const ring = new T.TorusGeometry(outerR(0.278) + 0.002, 0.009, 7, 44);
  ring.rotateX(PI / 2);
  ring.translate(0, 0.278, 0);
  parts.push(ring);
  const eye = new T.SphereGeometry(0.013, 10, 7);
  const rr = outerR(0.218);
  eye.translate(0.058, 0.218, Math.sqrt(Math.max(0, rr * rr - 0.058 * 0.058)) - 0.003);
  parts.push(eye);
  return build('teal-trim', parts, C.teal, { objId: ID.teal, layer: 'detail', roughness: 0.82 });
}

function brothMesh() {
  // Slight cone follows the inner wall so no gap opens between broth and ceramic.
  // Built around its own centre; sample() owns position.y (BROTH_CENTER_Y + melt rise).
  const geo = new T.CylinderGeometry(0.326, 0.286, 0.05, 40, 1, false);
  const mesh = build('broth', [geo], C.broth, { objId: ID.broth, layer: 'arch', roughness: 0.78 });
  mesh.position.y = BROTH_CENTER_Y;
  return mesh;
}

function noodleHeap() {
  const rand = rng(9041);
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const R = 0.055 + rand() * 0.055;
    const arc = PI * (0.9 + rand() * 0.7);
    const tube = 0.014 + rand() * 0.004;
    const g = new T.TorusGeometry(R, tube, 6, 18, arc);
    g.rotateX(PI / 2 + (rand() - 0.5) * 0.4);
    g.rotateY(rand() * TAU);
    const a = rand() * TAU;
    const rad = rand() * 0.075;
    g.translate(Math.cos(a) * rad, 0.286 + rand() * 0.022, Math.sin(a) * rad);
    parts.push(g);
  }
  // A second, higher tier curls over the centre of the nest.
  for (let i = 0; i < 4; i++) {
    const g = new T.TorusGeometry(0.048 + rand() * 0.03, 0.014, 6, 16, PI * 1.2);
    g.rotateX(PI / 2 + (rand() - 0.5) * 0.5);
    g.rotateY(rand() * TAU);
    const a = rand() * TAU;
    g.translate(Math.cos(a) * 0.04, 0.312 + rand() * 0.016, Math.sin(a) * 0.04);
    parts.push(g);
  }
  return build('noodles', parts, C.noodle, { objId: ID.topping, layer: 'detail', roughness: 0.80 });
}

function chickenBits() {
  const rand = rng(3377);
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const s = 0.05 + rand() * 0.02;
    const g = flat(new T.BoxGeometry(s, s * 0.72, s * 0.9));
    g.rotateX((rand() - 0.5) * 0.9);
    g.rotateY(rand() * TAU);
    const a = (i / 6) * TAU + rand() * 0.5;
    const rad = 0.035 + rand() * 0.06;
    g.translate(Math.cos(a) * rad, 0.308 + rand() * 0.02, Math.sin(a) * rad);
    parts.push(g);
  }
  return build('chicken', parts, C.chicken, { objId: ID.topping, layer: 'detail', roughness: 0.84 });
}

function sawiLeaves() {
  const rand = rng(5521);
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new T.SphereGeometry(0.06, 10, 7);
    g.scale(1.15 + rand() * 0.35, 0.34, 0.72 + rand() * 0.2);
    g.rotateY(rand() * TAU);
    g.rotateZ((rand() - 0.5) * 0.5);
    const a = (i / 5) * TAU + 0.6 + rand() * 0.4;
    const rad = 0.05 + rand() * 0.05;
    g.translate(Math.cos(a) * rad, 0.322 + rand() * 0.014, Math.sin(a) * rad);
    parts.push(g);
  }
  return build('sawi', parts, C.sawi, { objId: ID.topping, layer: 'detail', roughness: 0.86 });
}

// Wooden chopsticks resting across the rim (built along local Z, then yawed).
function chopsticksMesh() {
  const parts = [];
  for (const [r0, r1, len, off, yaw] of [[0.0085, 0.0115, 0.78, 0, 0], [0.008, 0.011, 0.75, 0.032, 0.055]]) {
    const g = new T.CylinderGeometry(r0, r1, len, 8, 1);
    g.rotateX(PI / 2);
    g.rotateY(yaw);
    g.translate(off, off * 0.15, 0);
    parts.push(g);
  }
  const mesh = build('chopsticks', parts, C.wood, { objId: ID.cutlery, layer: 'detail', roughness: 0.80 });
  mesh.position.set(0.0, 0.352, 0.0);
  mesh.rotation.y = 1.15;
  return mesh;
}

// Porcelain soup spoon: shallow bowl hanging inside, handle resting on the rim.
function spoonGroup() {
  const group = new T.Group();
  group.name = 'spoon';
  const parts = [];
  const bowl = new T.SphereGeometry(1, 14, 9);
  bowl.scale(0.066, 0.028, 0.086);
  parts.push(bowl);
  const neck = new T.CylinderGeometry(0.013, 0.019, 0.10, 8);
  neck.rotateX(PI / 2);
  neck.translate(0, 0.012, -0.085);
  parts.push(neck);
  const handle = new T.CylinderGeometry(0.016, 0.012, 0.22, 8);
  handle.rotateX(PI / 2);
  handle.translate(0, 0.020, -0.215);
  parts.push(handle);
  const knob = new T.SphereGeometry(0.022, 10, 7);
  knob.scale(1.35, 0.55, 1.0);
  knob.translate(0, 0.022, -0.325);
  parts.push(knob);
  const mesh = build('spoon-porcelain', parts, C.porcelain, { objId: ID.cutlery, layer: 'detail', roughness: 0.80 });
  mesh.rotation.x = 0.20;
  group.add(mesh);
  group.position.set(-0.17, 0.292, 0.19);
  group.rotation.y = 0.85;
  return group;
}

function iceCubes() {
  const geos = [
    roundedCube(ICE_SIZE, ICE_SIZE * 0.20, 2).rotateX(0.30).rotateY(0.50).rotateZ(0.18),
    roundedCube(ICE_SIZE * 0.94, ICE_SIZE * 0.18, 2).rotateX(-0.22).rotateY(1.15).rotateZ(0.36),
    roundedCube(ICE_SIZE * 1.06, ICE_SIZE * 0.22, 2).rotateX(0.14).rotateY(-0.60).rotateZ(-0.26),
  ];
  const slots = [
    { x: -0.215, z: 0.060, y: 0.282, rx: 0.30, ry: 0.50, rz: 0.20, phase: 0.0 },
    { x: 0.170, z: 0.150, y: 0.288, rx: -0.20, ry: 1.10, rz: 0.40, phase: 2.1 },
    { x: 0.020, z: -0.235, y: 0.278, rx: 0.15, ry: -0.60, rz: -0.25, phase: 4.2 },
  ];
  return geos.map((geo, i) => {
    const mesh = build(`ice-${i}`, [geo], C.ice, { objId: ID.ice, layer: 'detail', roughness: 0.78 });
    mesh.userData.index = i;
    mesh.userData.slot = slots[i];
    return mesh;
  });
}

function splashDroplets() {
  const geo = new T.SphereGeometry(1, 8, 6);
  const drops = [];
  for (let k = 0; k < 7; k++) {
    const mesh = build(`splash-${k}`, [geo], C.ice, { objId: ID.ice, layer: 'detail', roughness: 0.78 });
    mesh.userData.angle = (k / 7) * TAU + 0.35;
    mesh.userData.reach = 0.72 + 0.28 * ((k % 3) / 2);
    mesh.userData.size = 0.8 + 0.3 * (k % 2);
    drops.push(mesh);
  }
  return drops;
}

// Three merged spheres per puff so the bead reads as a curled puff, not a ball.
function puffGeometry() {
  const parts = [
    prep(new T.SphereGeometry(0.055, 10, 7)),
    prep(new T.SphereGeometry(0.040, 10, 7).translate(0.046, 0.022, 0.010)),
    prep(new T.SphereGeometry(0.033, 10, 7).translate(-0.040, 0.017, -0.012)),
  ];
  return mergeGeometries(parts, false);
}

function steamBeads() {
  const geo = puffGeometry();
  const beads = [];
  for (let i = 0; i < 5; i++) {
    const mesh = build(`steam-${i}`, [geo], C.steam, { objId: ID.steam, layer: 'detail', roughness: 0.90 });
    mesh.userData.index = i;
    beads.push(mesh);
  }
  return beads;
}

export function mangkukMieAyam(opts = {}) {
  const root = new T.Group();
  root.name = 'mangkuk-mie-ayam-v1';

  const bowl = bowlMesh();
  const red = redDecor();
  const teal = tealDecor();
  const broth = brothMesh();
  const noodles = noodleHeap();
  const chicken = chickenBits();
  const sawi = sawiLeaves();
  const cubes = iceCubes();
  const drops = splashDroplets();
  const beads = steamBeads();

  root.add(bowl, red, teal, broth, noodles, chicken, sawi);

  if (opts.chopsticks !== false) {
    const cutlery = new T.Group();
    cutlery.name = 'cutlery';
    cutlery.add(chopsticksMesh(), spoonGroup());
    root.add(cutlery);
  }
  for (const c of cubes) root.add(c);
  for (const d of drops) root.add(d);
  for (const b of beads) root.add(b);

  // Landmarks (Object3D markers only, never meshes).
  const center = new T.Object3D();
  center.name = 'center';
  center.position.set(0, 0.19, 0);

  const rim = new T.Object3D();
  rim.name = 'rim';
  rim.position.set(0, 0.345, BOWL_R);

  const iceLanding = new T.Object3D();
  iceLanding.name = 'iceLanding';
  iceLanding.position.set(0, 0.281, 0);

  root.add(center, rim, iceLanding);

  function sample(t, controls = {}) {
    const time = Number.isFinite(t) ? t : 0;
    const o = controls || {};
    const melt = clamp(o.melt ?? 0);
    const iceIn = clamp(o.iceIn ?? 0);
    const drop = clamp(o.drop ?? 0);
    const steam = clamp(o.steam ?? 1);

    // Broth: lighter colour, higher level, widening with the bowl wall.
    const rise = MELT_RISE * melt;
    const brothTop = BROTH_TOP + rise;
    broth.position.y = BROTH_CENTER_Y + rise;
    const widen = 1 + 0.075 * melt;
    broth.scale.set(widen, 1, widen);
    broth.material.color.copy(BROTH_BASE).lerp(BROTH_LIGHT, melt);

    // Ice: drop wins while it is running, otherwise iceIn means "already landed".
    const fall = drop > 0 ? drop : iceIn;
    const iceVisible = iceIn > 0 || drop > 0;
    const iceScale = lerp(1.0, 0.28, melt);
    for (const cube of cubes) {
      const { x, y, z, rx, ry, rz, phase } = cube.userData.slot;
      const i = cube.userData.index ?? cubes.indexOf(cube);
      const start = i * 0.07;
      // Parked cubes sit at their landing slot so the idle bounding box stays tight.
      const u = iceVisible ? clamp((fall - start) / (1 - start)) : 1;
      const e = u * u;
      const bobY = 0.012 * Math.sin(time * 2.3 + phase) * iceIn;
      const bobX = 0.10 * Math.sin(time * 1.9 + phase * 1.3) * iceIn;
      const bobZ = 0.08 * Math.cos(time * 2.7 + phase) * iceIn;
      const k = (1 - u) * (1 - u);
      cube.visible = iceVisible;
      // Rides the rising broth; sinks only slightly as it melts so the shrinking cube
      // still breaks the surface at melt = 1 instead of drowning under it.
      cube.position.set(x, lerp(ICE_START_Y, y + rise, e) + bobY - 0.008 * melt, z);
      cube.rotation.set(
        rx + (0.9 + i * 0.3) * k + bobX,
        ry + (1.6 + i * 0.4) * k,
        rz + (1.1 + i * 0.2) * k + bobZ,
      );
      cube.scale.setScalar(iceVisible ? iceScale : 0);
    }

    // Splash droplets pop between drop 0.65 and 0.95 and vanish cleanly outside.
    const sq = clamp((drop - 0.65) / 0.30);
    const splash = drop > 0.65 && drop < 0.95;
    for (const d of drops) {
      const { angle, reach, size } = d.userData;
      d.visible = splash;
      if (splash) {
        const rr = 0.09 + 0.17 * sq;
        const lift = 0.26 * Math.sin(PI * sq) * reach;
        d.position.set(Math.cos(angle) * rr, brothTop + lift, Math.sin(angle) * rr);
        d.scale.setScalar(0.024 * Math.sin(PI * sq) * size);
      } else {
        d.position.set(0, BROTH_TOP, 0);
        d.scale.setScalar(0);
      }
    }

    // Steam: 5 puffs looping upward; scale fades with `steam`.
    for (const bead of beads) {
      const i = bead.userData.index;
      const phase = frac(time * 0.27 + i / 5 + 0.04);
      const s = steam * Math.sin(PI * phase) * (0.72 + 0.55 * phase);
      const on = s > 0.004;
      const sway = TAU * (phase * 0.9 + i * 0.37);
      bead.visible = on;
      bead.position.set(
        on ? Math.sin(sway) * 0.075 * phase + 0.02 * (i - 2) : 0.02 * (i - 2),
        on ? 0.30 + phase * 0.60 : 0.30,
        on ? Math.cos(sway * 0.8) * 0.055 * phase : 0,
      );
      bead.scale.setScalar(on ? s : 0);
    }
  }

  sample(0);
  return { root, sample, center, rim, iceLanding };
}

export const MANGKUK_OBJ_IDS = Object.values(ID);
export default mangkukMieAyam;
