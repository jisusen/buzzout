import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// V1 Neon Ligne Claire set: Indonesian street-side "Gerobak Mie Ayam".
// +Y up, floor y = 0, front faces +Z. Footprint x [-2.6, 2.6], z [-1.23, 1.30], height 6.70.
// Human V1 actors are ~5.5 units tall; the counter top sits at y = 2.85.
// Opaque MeshStandardMaterial only (roughness 0.78..0.92, metalness 0). No textures,
// no transparent panes, no instancing, no Lines/Points/Sprites. Static geometry is batched
// per paint key inside semantic userData.objId groups 600..615 with ligneLayer 'arch'|'detail'.
//
// Landmarks (Object3D markers parented to root):
//   vendorMark  (0, 0, -1.65)      Abang Mie Ayam stands behind the cart (faces +Z)
//   counterTop  (0, 2.85, 0.35)    flat serving counter surface
//   potCenter   (-1.45, 3.90, 0)   dandang rim opening centre (steam origin)
//   signCenter  (0, 5.50, 1.30)    front face centre of the "MIE AYAM" signboard

const PI = Math.PI;
const UP = new T.Vector3(0, 1, 0);

const COUNTER_Y = 2.85;
const POT_X = -1.45;
const POT_TOP = 3.90;
const STEAM_COUNT = 7;
const STEAM_PERIOD = 3.2;

// Belgian Chaland warm street-afternoon palette (no saturated orange).
const PAL = {
  cream:      { color: 0xf4ecdc, roughness: 0.88 },
  sand:       { color: 0xe5d7be, roughness: 0.90 },
  terracotta: { color: 0xc96e52, roughness: 0.86 },
  ochre:      { color: 0xe3b353, roughness: 0.82 },
  petrol:     { color: 0x19676b, roughness: 0.84 },
  sage:       { color: 0x6e947a, roughness: 0.88 },
  ink:        { color: 0x202e3a, roughness: 0.92 },
  teak:       { color: 0x9b6239, roughness: 0.84 },
  teakLight:  { color: 0xc28652, roughness: 0.80 },
  teakDark:   { color: 0x673d22, roughness: 0.90 },
  steel:      { color: 0xb4c4cc, roughness: 0.78 },
  slate:      { color: 0x9aa7b0, roughness: 0.88 },
};

function group(parent, name) {
  const g = new T.Group();
  g.name = name;
  parent.add(g);
  return g;
}

function marker(parent, name, x, y, z) {
  const m = new T.Object3D();
  m.name = name;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Batch static opaque parts per palette key inside one semantic objId.
function kit(parent, objId, layer = 'arch') {
  const batches = new Map();

  function add(key, geo, x = 0, y = 0, z = 0) {
    const spec = PAL[key];
    if (!spec) throw new Error(`Unknown palette key: ${key}`);
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of ['uv', 'uv1', 'color', 'tangent']) if (g.attributes[name]) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (x || y || z) g.translate(x, y, z);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(g);
  }

  function box(key, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const g = new T.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    add(key, g, x, y, z);
  }

  function cyl(key, x, y, z, rb, rt, h, seg = 16, rx = 0, ry = 0, rz = 0) {
    const g = new T.CylinderGeometry(rt, rb, h, seg);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    add(key, g, x, y, z);
  }

  function rod(key, a, b, r, seg = 10) {
    const p = new T.Vector3(a[0], a[1], a[2]);
    const q = new T.Vector3(b[0], b[1], b[2]);
    const d = q.clone().sub(p);
    const len = d.length();
    if (len < 1e-6) return;
    const g = new T.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize()));
    add(key, g, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  }

  function torus(key, x, y, z, R, tube, rx = 0, ry = 0, rz = 0, radial = 10, tubular = 28) {
    const g = new T.TorusGeometry(R, tube, radial, tubular);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    add(key, g, x, y, z);
  }

  function ball(key, x, y, z, r, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, seg = 10) {
    const g = new T.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    add(key, g, x, y, z);
  }

  function finish() {
    for (const [key, parts] of batches) {
      const spec = PAL[key];
      const geom = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
      if (!geom) throw new Error(`Failed to merge geometry for ${key}`);
      const pos = geom.attributes.position;
      const nor = geom.attributes.normal;
      if (!pos || !nor) throw new Error(`Missing position/normal for ${key}`);
      for (let i = 0; i < pos.array.length; i++) {
        if (!Number.isFinite(pos.array[i]) || !Number.isFinite(nor.array[i])) {
          throw new Error(`Non-finite geometry in ${parent.name}-${key}`);
        }
      }
      geom.computeBoundingBox();
      geom.computeBoundingSphere();
      const mat = new T.MeshStandardMaterial({ color: spec.color, roughness: spec.roughness, metalness: 0 });
      const mesh = new T.Mesh(geom, mat);
      mesh.name = `${parent.name}-${key}`;
      mesh.castShadow = layer === 'arch';
      mesh.receiveShadow = true;
      mesh.userData.objId = objId;
      mesh.userData.ligneLayer = layer;
      parent.add(mesh);
    }
    batches.clear();
  }

  return { add, box, cyl, rod, torus, ball, finish };
}

function addBowl(k, x, y, z) {
  // Cream ceramic bowl with a petrol rim band; nested stacks step y by 0.055.
  k.cyl('cream', x, y + 0.0375, z, 0.105, 0.175, 0.075, 18);
  k.cyl('petrol', x, y + 0.070, z, 0.181, 0.181, 0.024, 18);
}

export function gerobakMieAyam() {
  const root = new T.Group();
  root.name = 'gerobak-mie-ayam-v1';

  // ---------- 600: spoked cart wheels, axle, stand legs & under-frame ----------
  {
    const k = kit(group(root, 'wheels-stand'), 600, 'arch');
    k.rod('ink', [-2.46, 0.92, 0], [2.46, 0.92, 0], 0.055, 12);
    for (const s of [-1, 1]) {
      k.box('teakDark', s * 2.14, 0.92, 0, 0.20, 0.28, 0.28);              // axle block
      const wx = s * 2.40;
      k.torus('ink', wx, 0.92, 0, 0.875, 0.045, 0, PI / 2, 0, 10, 32);      // iron tyre, outer r = 0.92 -> rests at y = 0
      k.torus('teak', wx, 0.92, 0, 0.80, 0.05, 0, PI / 2, 0, 10, 32);       // wooden felloe
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2 + PI / 8;
        k.box('teakLight', wx, 0.92 + Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.075, 0.62, 0.075, a, 0, 0);
      }
      k.cyl('teakLight', wx, 0.92, 0, 0.16, 0.16, 0.20, 16, 0, 0, PI / 2);  // hub
      k.cyl('ink', wx, 0.92, 0, 0.07, 0.07, 0.28, 12, 0, 0, PI / 2);        // hub cap
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * 1.82, lz = sz * 0.74;
      k.box('ink', lx, 0.025, lz, 0.24, 0.05, 0.24);                        // foot pad y 0..0.05
      k.box('teak', lx, 0.675, lz, 0.16, 1.25, 0.16);                       // leg y 0.05..1.30
      k.box('teakDark', lx, 1.25, lz, 0.24, 0.06, 0.24);                    // leg collar under chassis
    }
    k.box('teak', 0, 0.46, 0.74, 3.64, 0.10, 0.09);                         // front stretcher
    k.box('teak', 0, 0.46, -0.74, 3.64, 0.10, 0.09);                        // back stretcher
    k.box('teakDark', 0, 1.38, 0, 4.05, 0.20, 1.62);                        // chassis y 1.28..1.48
    k.finish();
  }

  // ---------- 601: cart body, vertical plank trim & counter top ----------
  {
    const k = kit(group(root, 'cart-body'), 601, 'arch');
    k.box('teakDark', 0, 2.115, 0, 4.20, 1.27, 1.58);                       // core y 1.48..2.75
    const tints = ['teak', 'teakLight', 'teak', 'teak', 'teakLight', 'teak', 'teak', 'teakLight', 'teak'];
    for (let i = 0; i < 9; i++) {
      k.box(tints[i], -2.042 + 0.21 + i * 0.458, 2.105, 0.825, 0.42, 1.05, 0.07);
    }
    k.box('teak', 0, 2.70, 0.84, 4.16, 0.12, 0.10);                         // top rail
    k.box('teak', 0, 1.54, 0.84, 4.16, 0.14, 0.10);                         // bottom rail
    for (const s of [-1, 1]) {
      k.box('teakDark', s * 2.14, 2.115, 0.845, 0.16, 1.27, 0.11);          // front corner stile
      for (const [z, key] of [[-0.47, 'teak'], [0, 'teakLight'], [0.47, 'teak']]) {
        k.box(key, s * 2.135, 2.105, z, 0.05, 1.05, 0.44);                  // side planks
      }
      k.box('teak', s * 2.14, 2.70, 0, 0.06, 0.12, 1.62);
      k.box('teak', s * 2.14, 1.54, 0, 0.06, 0.14, 1.62);
    }
    k.box('teak', 0, 2.115, -0.815, 4.20, 1.20, 0.05);                      // back panel
    k.box('teakDark', 0, 1.60, -0.845, 4.30, 0.10, 0.06);
    k.box('teakDark', 0, 2.60, -0.845, 4.30, 0.10, 0.06);
    // Push handles for the vendor behind the cart (reach back to z = -1.234).
    for (const s of [-1, 1]) {
      k.rod('teak', [s * 1.15, 2.50, -0.84], [s * 1.15, 2.585, -1.17], 0.055, 12);
      k.rod('ink', [s * 1.15, 2.5526, -1.044], [s * 1.15, 2.585, -1.17], 0.068, 12);
      k.ball('teak', s * 1.15, 2.588, -1.172, 0.062, 1, 1, 1, 0, 0, 0, 10);
    }
    k.rod('teak', [-1.15, 2.53, -1.00], [1.15, 2.53, -1.00], 0.038, 10);
    // Counter slab: dead-flat top at y = 2.85, x [-2.45, 2.45], z [-0.99, 0.99].
    k.box('teakLight', 0, 2.80, 0, 4.90, 0.10, 1.98);
    k.box('teak', 0, 2.785, 1.02, 4.96, 0.13, 0.08);
    for (const s of [-1, 1]) k.box('teak', s * 2.45, 2.785, 0, 0.08, 0.13, 1.98);
    k.finish();
  }

  // ---------- 602: stainless dandang soup boiler + ladle (x = -1.45, y 2.85..3.90) ----------
  {
    const k = kit(group(root, 'dandang'), 602, 'arch');
    k.cyl('teakDark', POT_X, 2.89, 0, 0.54, 0.54, 0.08, 28);                // base ring 2.85..2.93
    k.cyl('steel', POT_X, 3.385, 0, 0.47, 0.47, 0.91, 28);                  // body 2.93..3.84
    k.cyl('steel', POT_X, 3.36, 0, 0.49, 0.49, 0.055, 28);                  // belt band
    k.torus('steel', POT_X, 3.86, 0, 0.46, 0.04, PI / 2, 0, 0, 10, 32);     // rolled rim 3.82..3.90
    k.cyl('ochre', POT_X, 3.80, 0, 0.43, 0.43, 0.04, 24);                   // broth surface 3.78..3.82
    k.ball('cream', POT_X - 0.13, 3.835, 0.12, 0.058);
    k.ball('cream', POT_X + 0.09, 3.835, -0.06, 0.058);
    k.ball('cream', POT_X + 0.01, 3.835, 0.22, 0.058);
    // Ladle handle leaning out over the counter toward +X/+Z.
    k.rod('steel', [POT_X + 0.05, 3.79, 0.06], [-0.86, 4.08, 0.40], 0.024, 10);
    k.rod('teak', [-0.985, 4.005, 0.327], [-0.86, 4.08, 0.40], 0.042, 12);
    k.ball('steel', -0.855, 4.085, 0.404, 0.036, 1, 1, 1, 0, 0, 0, 10);
    k.finish();
  }

  // ---------- 603: rising opaque steam puffs (dynamic, detail) ----------
  const steamPuffs = [];
  {
    const g = group(root, 'steam');
    const parts = [];
    for (const [x, y, z, r] of [[0, 0, 0, 0.62], [-0.46, -0.08, 0.04, 0.42], [0.44, -0.02, -0.03, 0.48], [0.06, 0.40, 0, 0.38]]) {
      const s = new T.SphereGeometry(r, 12, 8).toNonIndexed();
      s.deleteAttribute('uv');
      s.translate(x, y, z);
      parts.push(s);
    }
    const puffGeo = mergeGeometries(parts, false);
    for (const name of ['uv', 'uv1', 'color', 'tangent']) if (puffGeo.attributes[name]) puffGeo.deleteAttribute(name);
    puffGeo.computeBoundingBox();
    puffGeo.computeBoundingSphere();
    const mat = new T.MeshStandardMaterial({ color: PAL.cream.color, roughness: 0.92, metalness: 0 });
    for (let i = 0; i < STEAM_COUNT; i++) {
      const m = new T.Mesh(puffGeo, mat);
      m.name = `steam-puff-${i}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData.objId = 603;
      m.userData.ligneLayer = 'detail';
      g.add(m);
      steamPuffs.push({ mesh: m, phase: i / STEAM_COUNT, seed: i });
    }
  }

  // ---------- 604: open wooden display frame on the right counter side ----------
  {
    const k = kit(group(root, 'display-frame'), 604, 'arch');
    const cx = 1.10;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      k.box('teak', cx + sx * 0.68, 3.86, sz * 0.38, 0.09, 2.02, 0.09);     // posts 2.85..4.87
    }
    k.box('teak', cx, 2.89, 0, 1.50, 0.08, 0.90);                           // base tray 2.85..2.93
    k.box('teakLight', cx, 3.735, 0, 1.30, 0.07, 0.80);                     // shelf 1, top 3.77
    k.box('teakLight', cx, 4.275, 0, 1.30, 0.07, 0.80);                     // shelf 2, top 4.31
    k.box('teakDark', cx, 4.84, 0, 1.62, 0.12, 1.00);                       // cornice 4.78..4.90
    k.box('ochre', cx, 4.815, 0.505, 1.62, 0.04, 0.02);                     // ochre trim strip
    k.box('teak', cx, 4.70, 0.39, 1.40, 0.09, 0.05);                        // top front apron
    k.box('teak', cx, 4.70, -0.39, 1.40, 0.09, 0.05);                       // top back apron
    k.box('teak', cx, 3.36, -0.40, 1.36, 0.07, 0.04);                       // back rails (open, no glass)
    k.box('teak', cx, 4.02, -0.40, 1.36, 0.07, 0.04);
    k.finish();
  }

  // ---------- 605: stacked ceramic bowls in the display ----------
  {
    const k = kit(group(root, 'display-bowls'), 605, 'detail');
    for (const x of [1.06, 1.52]) {
      for (let i = 0; i < 4; i++) addBowl(k, x, 3.77 + i * 0.055, 0.06);
    }
    for (const x of [0.72, 1.48]) {
      for (let i = 0; i < 3; i++) addBowl(k, x, 2.93 + i * 0.055, 0.10);
    }
    k.finish();
  }

  // ---------- 606: noodle bundles, sawi bunch & sauce bottles in the display ----------
  {
    const k = kit(group(root, 'display-goods'), 606, 'detail');
    // Yellow noodle bundles stacked on shelf 1 (left) and on the base tray.
    for (let i = 0; i < 3; i++) {
      const y = 3.77 + i * 0.058;
      k.cyl('ochre', 0.68, y + 0.0325, 0.06, 0.15, 0.14, 0.065, 16);
      k.box('cream', 0.68, y + 0.0325, 0.06, 0.30, 0.022, 0.05);
    }
    for (let i = 0; i < 2; i++) {
      const y = 2.93 + i * 0.058;
      k.cyl('ochre', 1.10, y + 0.0325, 0.10, 0.15, 0.14, 0.065, 16);
      k.box('cream', 1.10, y + 0.0325, 0.10, 0.30, 0.022, 0.05);
    }
    // Green sawi bunch on shelf 2 (left).
    const sx = 0.78, sy = 4.31, sz = 0.08;
    for (let i = 0; i < 5; i++) {
      const th = (i - 2) * 0.40;
      k.ball('sage', sx + Math.sin(th) * 0.20, sy + Math.cos(th) * 0.20, sz + (i - 2) * 0.025,
        0.20, 0.38, 1, 0.20, 0, 0, -th, 10);
    }
    for (let i = 0; i < 3; i++) {
      k.rod('cream', [sx + (i - 1) * 0.035, sy, sz - 0.04], [sx + (i - 1) * 0.06, sy + 0.16, sz - 0.02], 0.018, 8);
    }
    k.box('cream', sx, sy + 0.09, sz - 0.03, 0.16, 0.03, 0.10);
    // Sauce bottles on shelf 2 (right): kecap manis, sambal, saus.
    // Kecap (dark brown).
    k.cyl('teakDark', 1.30, 4.41, sz, 0.055, 0.055, 0.20, 16);
    k.cyl('teakDark', 1.30, 4.535, sz, 0.055, 0.026, 0.05, 16);
    k.cyl('teakDark', 1.30, 4.58, sz, 0.026, 0.026, 0.04, 12);
    k.cyl('ink', 1.30, 4.6175, sz, 0.032, 0.032, 0.035, 12);
    k.box('cream', 1.30, 4.415, sz + 0.05, 0.09, 0.085, 0.03);
    // Sambal (terracotta jar).
    k.cyl('terracotta', 1.45, 4.385, sz, 0.062, 0.062, 0.15, 16);
    k.cyl('ink', 1.45, 4.4775, sz, 0.066, 0.066, 0.035, 16);
    k.box('cream', 1.45, 4.39, sz + 0.055, 0.09, 0.06, 0.03);
    // Saus (ochre bottle).
    k.cyl('ochre', 1.60, 4.40, sz, 0.05, 0.05, 0.18, 16);
    k.cyl('ochre', 1.60, 4.515, sz, 0.05, 0.024, 0.05, 16);
    k.cyl('ochre', 1.60, 4.555, sz, 0.024, 0.024, 0.03, 12);
    k.cyl('ink', 1.60, 4.585, sz, 0.03, 0.03, 0.03, 12);
    k.box('cream', 1.60, 4.40, sz + 0.045, 0.085, 0.075, 0.03);
    k.finish();
  }

  // ---------- 607: scalloped striped awning roof (terracotta & cream, y 5.60..6.60) ----------
  {
    const k = kit(group(root, 'awning'), 607, 'arch');
    const A = Math.atan2(0.56, 1.18);
    const L = Math.hypot(1.18, 0.56);
    const N = 9, sw = 5.2 / N, hw = sw / 2, drop = 0.111;
    for (let i = 0; i < N; i++) {
      const key = i % 2 === 0 ? 'terracotta' : 'cream';
      const x = -2.6 + hw + i * sw;
      k.box(key, x, 6.265, 0.59, sw, 0.10, L + 0.014, A, 0, 0);             // front slope
      k.box(key, x, 6.265, -0.59, sw, 0.10, L + 0.014, -A, 0, 0);           // back slope
      // Scalloped valance tab: top at y = 6.0, semicircle bottom at y = 5.60.
      const shape = new T.Shape();
      shape.moveTo(-hw, 0);
      shape.lineTo(hw, 0);
      shape.lineTo(hw, -drop);
      shape.absarc(0, -drop, hw, 0, -PI, true);
      shape.lineTo(-hw, 0);
      const g = new T.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 6 });
      k.add(key, g, x, 6.0, 1.08);
    }
    for (const s of [-1, 1]) {
      k.box('terracotta', s * 2.56, 6.255, 0.59, 0.08, 0.16, L + 0.04, A, 0, 0);   // bargeboards
      k.box('terracotta', s * 2.56, 6.255, -0.59, 0.08, 0.16, L + 0.04, -A, 0, 0);
    }
    k.finish();
  }

  // ---------- 608: awning ridge cap & finials ----------
  {
    const k = kit(group(root, 'awning-ridge'), 608, 'arch');
    k.box('teakDark', 0, 6.62, 0, 5.20, 0.10, 0.22);
    for (const s of [-1, 1]) k.box('teakDark', s * 2.55, 6.60, 0, 0.10, 0.20, 0.26);
    k.finish();
  }

  // ---------- 609: ochre "MIE AYAM" signboard (board, border, end diamonds) ----------
  {
    const k = kit(group(root, 'signboard'), 609, 'arch');
    k.box('ochre', 0, 5.50, 1.21, 4.80, 0.70, 0.10);                        // board y 5.15..5.85, z 1.16..1.26
    k.box('terracotta', 0, 5.805, 1.27, 4.70, 0.035, 0.03);                 // border top
    k.box('terracotta', 0, 5.195, 1.27, 4.70, 0.035, 0.03);                 // border bottom
    for (const s of [-1, 1]) {
      k.box('terracotta', s * 2.345, 5.50, 1.27, 0.035, 0.645, 0.03);       // border sides
      k.box('terracotta', s * 2.12, 5.50, 1.27, 0.19, 0.19, 0.03, 0, 0, PI / 4);   // end diamond
      k.box('ink', s * 2.12, 5.50, 1.29, 0.075, 0.075, 0.02, 0, 0, PI / 4);        // inner ink diamond
    }
    k.finish();
  }

  // ---------- 610: geometric 3D block lettering "MIE AYAM" (dark ink) ----------
  {
    const k = kit(group(root, 'sign-letters'), 610, 'detail');
    const U = 0.09, Y0 = 5.275, Z = 1.278, D = 0.044;
    const GLYPHS = {
      M: { w: 5, r: [[0, 0, 1, 5], [4, 0, 1, 5], [1, 3, 1, 2], [3, 3, 1, 2], [2, 2, 1, 1]] },
      I: { w: 3, r: [[1, 0, 1, 5], [0, 4, 3, 1], [0, 0, 3, 1]] },
      E: { w: 4, r: [[0, 0, 1, 5], [0, 4, 4, 1], [0, 2, 3, 1], [0, 0, 4, 1]] },
      A: { w: 5, r: [[0, 0, 1, 4], [4, 0, 1, 4], [1, 4, 3, 1], [0, 2, 5, 1]] },
      Y: { w: 5, r: [[0, 3, 1, 2], [4, 3, 1, 2], [1, 2, 3, 1], [2, 0, 1, 2]] },
    };
    const text = 'MIE AYAM';
    const rects = [];
    let cur = 0;
    for (const ch of text) {
      if (ch === ' ') { cur += 3; continue; }
      const g = GLYPHS[ch];
      for (const [c, r, cw, rh] of g.r) rects.push([cur + c, r, cw, rh]);
      cur += g.w + 1;
    }
    const total = cur - 1;
    const x0 = -(total * U) / 2;
    for (const [c, r, cw, rh] of rects) {
      k.box('ink', x0 + (c + cw / 2) * U, Y0 + (r + rh / 2) * U, Z, cw * U, rh * U, D);
    }
    k.finish();
  }

  // ---------- 611: condiment caddy on the counter (kecap, sambal, saus, tissue) ----------
  {
    const k = kit(group(root, 'condiment-caddy'), 611, 'detail');
    const cx = 0.18, cz = 0.64;
    k.box('teak', cx, 2.875, cz, 0.70, 0.05, 0.34);                         // tray 2.85..2.90
    k.box('teakDark', cx, 2.925, cz + 0.155, 0.70, 0.05, 0.03);
    k.box('teakDark', cx, 2.925, cz - 0.155, 0.70, 0.05, 0.03);
    for (const s of [-1, 1]) k.box('teakDark', cx + s * 0.335, 2.925, cz, 0.03, 0.05, 0.34);
    // Kecap manis bottle (dark brown).
    k.cyl('teakDark', cx - 0.24, 3.00, 0.60, 0.058, 0.058, 0.20, 16);
    k.cyl('teakDark', cx - 0.24, 3.125, 0.60, 0.058, 0.026, 0.05, 16);
    k.cyl('teakDark', cx - 0.24, 3.17, 0.60, 0.026, 0.026, 0.04, 12);
    k.cyl('ink', cx - 0.24, 3.2075, 0.60, 0.032, 0.032, 0.035, 12);
    k.box('cream', cx - 0.24, 3.01, 0.652, 0.10, 0.09, 0.03);
    // Sambal jar (terracotta).
    k.cyl('terracotta', cx, 2.965, 0.66, 0.068, 0.068, 0.13, 16);
    k.cyl('ink', cx, 3.0475, 0.66, 0.072, 0.072, 0.035, 16);
    k.box('cream', cx, 2.975, 0.718, 0.10, 0.055, 0.03);
    // Saus bottle (ochre).
    k.cyl('ochre', cx + 0.14, 2.99, 0.60, 0.05, 0.05, 0.18, 16);
    k.cyl('ochre', cx + 0.14, 3.105, 0.60, 0.05, 0.024, 0.05, 16);
    k.cyl('ochre', cx + 0.14, 3.145, 0.60, 0.024, 0.024, 0.03, 12);
    k.cyl('ink', cx + 0.14, 3.175, 0.60, 0.03, 0.03, 0.03, 12);
    k.box('cream', cx + 0.14, 2.99, 0.648, 0.085, 0.075, 0.03);
    // Tissue box with pulled tuft.
    k.box('cream', cx + 0.32, 2.955, 0.64, 0.22, 0.11, 0.13);
    k.box('terracotta', cx + 0.32, 2.94, 0.64, 0.225, 0.03, 0.135);
    k.box('cream', cx + 0.32, 3.045, 0.64, 0.10, 0.07, 0.04, 0, 0, 0.18);
    k.finish();
  }

  // ---------- 612: counter props (noodle board, sawi, bowl stack) ----------
  {
    const k = kit(group(root, 'counter-props'), 612, 'detail');
    k.box('teak', -0.58, 2.87, 0.60, 0.56, 0.04, 0.36);                     // noodle board 2.85..2.89
    k.cyl('ochre', -0.60, 2.9325, 0.60, 0.19, 0.15, 0.085, 18);             // noodle mound 2.89..2.975
    k.cyl('ochre', -0.60, 3.0075, 0.60, 0.145, 0.10, 0.065, 18);            // top layer 2.975..3.04
    k.ball('ochre', -0.62, 3.055, 0.58, 0.055);
    k.ball('sage', -0.52, 3.06, 0.66, 0.13, 0.5, 1, 0.32, 0, 0, -0.5, 10);
    k.ball('sage', -0.67, 3.05, 0.68, 0.12, 0.5, 1, 0.32, 0, 0, 0.45, 10);
    for (let i = 0; i < 3; i++) addBowl(k, 1.62, COUNTER_Y + i * 0.055, 0.62);   // counter bowl stack
    k.finish();
  }

  // ---------- 613: under-cart crate & LPG cylinder (resting on y = 0) ----------
  {
    const k = kit(group(root, 'under-cart'), 613, 'arch');
    k.box('teak', -0.92, 0.22, 0.08, 0.68, 0.44, 0.50);                     // crate 0..0.44
    for (const y of [0.12, 0.32]) k.box('teakDark', -0.92, y, 0.335, 0.70, 0.05, 0.03);
    for (const s of [-1, 1]) k.box('teakDark', -0.92 + s * 0.315, 0.22, 0.338, 0.05, 0.44, 0.03);
    for (let i = 0; i < 3; i++) addBowl(k, -0.92, 0.44 + i * 0.055, 0.08);  // bowl refill stack
    // Petrol teal LPG cylinder.
    k.cyl('ink', 0.95, 0.02, 0.02, 0.205, 0.205, 0.04, 20);
    k.cyl('petrol', 0.95, 0.24, 0.02, 0.19, 0.19, 0.40, 20);
    k.cyl('petrol', 0.95, 0.485, 0.02, 0.19, 0.10, 0.09, 20);
    k.cyl('cream', 0.95, 0.24, 0.02, 0.193, 0.193, 0.07, 20);
    k.cyl('ink', 0.95, 0.535, 0.02, 0.032, 0.032, 0.07, 10);
    k.torus('ink', 0.95, 0.545, 0.02, 0.095, 0.022, PI / 2, 0, 0, 8, 20);
    k.finish();
  }

  // ---------- 614: awning posts, beams & sign hanger brackets ----------
  {
    const k = kit(group(root, 'awning-frame'), 614, 'arch');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      k.box('teak', sx * 2.10, 4.475, sz * 0.86, 0.13, 3.25, 0.13);         // posts 2.85..6.10
      k.box('teakDark', sx * 2.10, 2.90, sz * 0.86, 0.23, 0.10, 0.23);      // base collar 2.85..2.95
    }
    k.box('teak', 0, 6.00, 0.86, 4.33, 0.16, 0.12);                         // top beams under the roof
    k.box('teak', 0, 6.00, -0.86, 4.33, 0.16, 0.12);
    for (const s of [-1, 1]) {
      k.box('teak', s * 2.10, 6.00, 0, 0.12, 0.16, 1.85);
      k.box('teak', s * 2.10, 4.00, 0, 0.09, 0.09, 1.72);                   // side mid rails
      k.box('teakDark', s * 2.10, 5.30, 1.03, 0.10, 0.08, 0.30);            // sign hangers
      k.box('teakDark', s * 2.10, 5.70, 1.03, 0.10, 0.08, 0.30);
    }
    k.finish();
  }

  // ---------- 615: hanging lantern on the front-right post ----------
  {
    const k = kit(group(root, 'lantern'), 615, 'detail');
    const lx = 2.10, lz = 0.98;
    k.box('teak', lx, 4.98, 0.92, 0.07, 0.07, 0.24);
    k.rod('teak', [lx, 4.97, lz], [lx, 4.86, lz], 0.02, 8);
    k.cyl('ink', lx, 4.83, lz, 0.13, 0.075, 0.06, 14);
    k.cyl('cream', lx, 4.70, lz, 0.105, 0.105, 0.20, 14);
    k.cyl('ink', lx, 4.575, lz, 0.115, 0.13, 0.05, 14);
    k.ball('ink', lx, 4.54, lz, 0.03, 1, 1, 1, 0, 0, 0, 8);
    k.box('ink', lx, 4.70, lz + 0.098, 0.02, 0.20, 0.025);
    for (const s of [-1, 1]) k.box('ink', lx + s * 0.09, 4.70, lz + 0.055, 0.02, 0.20, 0.025);
    k.finish();
  }

  // ---------- Landmarks ----------
  const vendorMark = marker(root, 'vendorMark', 0, 0, -1.65);
  const counterTop = marker(root, 'counterTop', 0, COUNTER_Y, 0.35);
  const potCenter = marker(root, 'potCenter', POT_X, POT_TOP, 0);
  const signCenter = marker(root, 'signCenter', 0, 5.50, 1.30);

  // ---------- Deterministic steam animation ----------
  // Pure function of (t, steam): safe for reverse seek and independent instances.
  function sample(t, { steam = 1 } = {}) {
    if (typeof t !== 'number' || !Number.isFinite(t)) throw new TypeError('Expected finite time in seconds');
    if (typeof steam !== 'number' || !Number.isFinite(steam)) throw new TypeError('Expected finite steam amount');
    const s = Math.max(0, Math.min(1, steam));
    let active = 0;
    for (const { mesh, phase, seed } of steamPuffs) {
      const p = (((t / STEAM_PERIOD + phase) % 1) + 1) % 1;
      const k = s * 0.42 * Math.pow(Math.sin(PI * p), 0.7) * (0.6 + 0.55 * p);
      const on = k > 0.004;
      mesh.visible = on;
      if (on) active++;
      mesh.position.set(
        POT_X + Math.sin(p * 4.6 + seed * 2.3) * 0.18 * p + p * p * 0.18,
        POT_TOP + 0.06 + p * 1.0,
        Math.cos(p * 3.4 + seed * 1.7) * 0.16 * p,
      );
      mesh.rotation.set(0, seed * 1.1 + p * 1.6, 0);
      mesh.scale.setScalar(k);
    }
    return { steam: s, active };
  }

  sample(0);
  return { root, sample, counterTop, potCenter, vendorMark, signCenter };
}
