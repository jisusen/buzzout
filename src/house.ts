import * as THREE from 'three';
import { frame } from './track';

/**
 * BuzzOut V2 — Oversized Indonesian Tropical House (d = 300..560, z = -300..-560)
 *
 * Visual Target — Yono Explainer (Bimo Final + Explore Pasar Senja):
 *   - Primary visual lock: `qa-output/yono-reference.jpg` (Yono Bimo final) — flat graphic
 *     color-blocked Indonesian interior/warung aesthetic, clean cream plaster walls (#EDE8DC),
 *     pale square floor tiles with crisp grout, warm honey-teak timber (#A34B27 / #EB903F),
 *     punchy jade-teal accents (#146061 / #326A66), terracotta-red & cream striped scalloped
 *     awnings (#D42E30 / #D97859 + #FFEFC2), mustard-gold trim (#FFC65C), and chunky ink-friendly
 *     graphic silhouettes tuned for `src/ink.ts` (`flatPaint` 1-step shadow + depth-edge ink pass).
 *   - 3D Architectural references: Pabrik Cerita `pasar-senja-lane-v1.js`, `pasar-senja-kiosk-v1.js`,
 *     `pasar-senja-festoon-v1.js`, `characters/human-v1/motion/WORLD.id.md` & `out/senja03/Review.png`
 *     (rounded terracotta pantile ribs, teal louvered shutters, cream fascia & plinth moldings,
 *     scalloped awnings, catenary festoon string lights with #FFF1AF bulbs, pedestal tables with
 *     gold trim rings, jade/wine/gold jars, steel soup pot & stacked ceramic bowls, terracotta/teal
 *     potted tropical foliage).
 *   - Household spatial layout adapted from `rumah-oyen-tropis-v1` (living room, under-table dive,
 *     kitchen, wash alcove, rear teras) re-skinned and re-proportioned into Yono Explainer's bold
 *     graphic world.
 *
 * Spatial & Performance Contract (docs/sprint.md):
 *   - Spans d = 300..560 (z = -300..-560), outer walls x = ±48, two-tier terracotta roof peak y = 44.
 *   - Front open shuttered window at d = 300 & rear exit doorway at d = 560: centered at x = 0, y = 14,
 *     clear opening ±10.6 x, ±7.2 y (>= ±10 x ±7 y).
 *   - Flight corridor strictly clear >= ±8.5 x, >= ±5.0 y around `frame(d)` everywhere (no track inside),
 *     surrounding flight on ALL sides (below, left, right, above).
 *   - Entire house culled cleanly when outside d = 105..590 (0 active draw calls).
 *   - Budget: 12 active draw calls (< 16), < 35,000 triangles via merged vertex-colored BufferGeometry.
 */

// ============================================================================
// 1. YONO EXPLAINER × PASAR SENJA COLOR PALETTE
// ============================================================================

const PAL = {
  // Walls, plaster & moldings (yono-reference.jpg + pasar-senja-lane-v1.js)
  wallCream: 0xede8dc,      // clean off-white Yono interior plaster
  wallWarm: 0xf4e4c8,       // sunlit front facade plaster
  wallPeach: 0xecc7a3,      // warm tropical gable plaster
  trimCream: 0xffefc2,      // crisp cream fascia, window mullions & plinth collars
  plinthInk: 0x3b4850,      // deep slate-ink base plinth for crisp ground contact
  bathWall: 0xcfe2da,       // clean pale jade-mint service alcove wall

  // Terracotta pantile roof (pasar-senja-lane-v1.js lines 158-169)
  roofTerraA: 0xb9563a,
  roofTerraB: 0xc26947,
  roofTerraC: 0xd37750,
  roofRidge: 0x963e30,
  roofDark: 0x9b4934,

  // Scalloped awnings & warm accents (yono-reference.jpg + pasar-senja-kiosk-v1.js)
  awningRed: 0xd42e30,
  awningCoral: 0xd97859,
  awningWine: 0x922134,
  awningTeal: 0x358787,
  mustardGold: 0xffc65c,
  ochreGold: 0xe69931,

  // Timber & dark ink wood (pasar-senja-kiosk-v1.js lines 10-12)
  teak: 0xa34b27,           // warm mid-brown Indonesian timber
  honey: 0xeb903f,          // bright honey tabletops, counters & shelves
  timberDeep: 0x794336,     // heavy ceiling trusses, rafters & posts
  woodInk: 0x452431,        // rich brown-black trim, shadows & table aprons
  woodLight: 0xd68b54,      // slatted trim & warm rattan ribs

  // Shutters, cabinets & textiles (yono-reference.jpg + senja03/Review.png)
  jade: 0x146061,           // deep signature Yono teal-jade
  shutterTeal: 0x326a66,    // louvered shutter frame & cabinet doors
  shutterSlat: 0x265450,    // darker recessed shutter louvers
  sageTeal: 0x4b8a82,       // bright teal accent pillows & jars
  rugRed: 0xc9523b,         // bold terracotta-red living room woven rug
  matTaupe: 0x8a725e,       // rear verandah doormat
  tupperBlue: 0x6ec3de,     // light sky-blue Tupperware accent (yono-reference.jpg nod!)

  // Square floor tiles (yono-reference.jpg pale gray-cream tiles + cool jade kitchen tiles)
  tileLiving: [0xede6d8, 0xe4dccb, 0xddd3bf, 0xe9e1d0] as const,
  tileKitchen: [0xc7ded7, 0xb8d4cb, 0xd2e5df, 0xaecbc2] as const,
  groutWarm: 0x9b8e7e,
  groutCool: 0x5c7c79,

  // Jars, bowls & books (pasar-senja-kiosk-v1.js)
  jarPalette: [0x146061, 0x922134, 0x358787, 0xe69931] as const,
  bookPalette: [0xd42e30, 0x146061, 0xffc65c, 0x358787, 0xa34b27, 0x305b91] as const,
  brothGold: 0xd98231,

  // Metals & cable (pasar-senja-kiosk-v1.js + pasar-senja-festoon-v1.js)
  steel: 0x91b4b8,
  steelBright: 0xe3f6ea,
  ironDark: 0x374653,
  cordDark: 0x392f39,

  // Potted tropical foliage (pasar-senja-lane-v1.js lines 53, 83)
  soil: 0x56392f,
  stem: 0x456e43,
  greens: [0x367c61, 0x739944, 0x4b925b, 0xa2b947] as const,
  pots: [0xc46647, 0x427c78, 0xdd934f] as const,

  // Animated curtain & sunbeams
  curtainA: 0xffefc2,
  curtainB: 0x78b2a6,
  sunbeam: 0xfff1af,
  puddle: 0x68858a,
} as const;

function rand(n: number): number {
  const a = Math.sin(n * 12.9899 + 3.23) * 43758.545;
  return a - Math.floor(a);
}

// ============================================================================
// 2. FAST FLAT-SHADED MERGED GEOMETRY BUILDER
// ============================================================================

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _t = new THREE.Vector3();
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

class GeoBatch {
  private pos: number[] = [];
  private norm: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  triCount = 0;

  pushTri(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    hex: number,
    ua = 0, va = 0, ub = 1, vb = 0, uc = 1, vc = 1,
  ): void {
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    _c.setHex(hex);
    const r = _c.r, g = _c.g, b = _c.b;

    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    this.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.uv.push(ua, va, ub, vb, uc, vc);
    this.col.push(r, g, b, r, g, b, r, g, b);
    this.triCount += 1;
  }

  pushQuad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    hex: number,
    u0 = 0, v0 = 0, u1 = 1, v1 = 1,
  ): void {
    this.pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, hex, u0, v0, u1, v0, u1, v1);
    this.pushTri(ax, ay, az, cx, cy, cz, dx, dy, dz, hex, u0, v0, u1, v1, u0, v1);
  }

  addBox(
    cx: number, cy: number, cz: number,
    sx: number, sy: number, sz: number,
    hex: number,
    rx = 0, ry = 0, rz = 0,
  ): void {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _m.compose(_t.set(cx, cy, cz), _q, _s.set(1, 1, 1));

    const pts = [
      new THREE.Vector3(-hx, -hy,  hz).applyMatrix4(_m),
      new THREE.Vector3( hx, -hy,  hz).applyMatrix4(_m),
      new THREE.Vector3( hx,  hy,  hz).applyMatrix4(_m),
      new THREE.Vector3(-hx,  hy,  hz).applyMatrix4(_m),
      new THREE.Vector3(-hx, -hy, -hz).applyMatrix4(_m),
      new THREE.Vector3( hx, -hy, -hz).applyMatrix4(_m),
      new THREE.Vector3( hx,  hy, -hz).applyMatrix4(_m),
      new THREE.Vector3(-hx,  hy, -hz).applyMatrix4(_m),
    ];
    const q = (i: number, j: number, k: number, l: number) => {
      const a = pts[i], b = pts[j], c = pts[k], d = pts[l];
      this.pushQuad(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z, hex);
    };
    q(0, 1, 2, 3);
    q(5, 4, 7, 6);
    q(1, 5, 6, 2);
    q(4, 0, 3, 7);
    q(3, 2, 6, 7);
    q(4, 5, 1, 0);
  }

  addRoofSlab(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    th: number,
    topHex: number,
    edgeHex = topHex,
  ): void {
    this.pushQuad(
      a[0], a[1] + th, a[2],
      b[0], b[1] + th, b[2],
      c[0], c[1] + th, c[2],
      d[0], d[1] + th, d[2],
      topHex,
    );
    this.pushQuad(
      d[0], d[1], d[2],
      c[0], c[1], c[2],
      b[0], b[1], b[2],
      a[0], a[1], a[2],
      edgeHex,
    );
    const ring: [number, number, number][] = [a, b, c, d];
    for (let i = 0; i < 4; i++) {
      const p0 = ring[i];
      const p1 = ring[(i + 1) % 4];
      this.pushQuad(
        p0[0], p0[1], p0[2],
        p1[0], p1[1], p1[2],
        p1[0], p1[1] + th, p1[2],
        p0[0], p0[1] + th, p0[2],
        edgeHex,
      );
    }
  }

  addCylinder(
    cx: number, cy: number, cz: number,
    rTop: number, rBot: number, h: number,
    segs: number,
    hex: number,
    rx = 0, ry = 0, rz = 0,
    capTop = true, capBot = true,
  ): void {
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _m.compose(_t.set(cx, cy, cz), _q, _s.set(1, 1, 1));
    const hh = h * 0.5;
    const topCenter = new THREE.Vector3(0, hh, 0).applyMatrix4(_m);
    const botCenter = new THREE.Vector3(0, -hh, 0).applyMatrix4(_m);

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = -Math.sin(a0);
      const c1 = Math.cos(a1), s1 = -Math.sin(a1);

      _v0.set(rBot * c0, -hh, rBot * s0).applyMatrix4(_m);
      _v1.set(rBot * c1, -hh, rBot * s1).applyMatrix4(_m);
      _v2.set(rTop * c1,  hh, rTop * s1).applyMatrix4(_m);
      _v3.set(rTop * c0,  hh, rTop * s0).applyMatrix4(_m);

      this.pushQuad(_v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, _v2.x, _v2.y, _v2.z, _v3.x, _v3.y, _v3.z, hex);
      if (capTop && rTop > 1e-4) {
        this.pushTri(topCenter.x, topCenter.y, topCenter.z, _v3.x, _v3.y, _v3.z, _v2.x, _v2.y, _v2.z, hex);
      }
      if (capBot && rBot > 1e-4) {
        this.pushTri(botCenter.x, botCenter.y, botCenter.z, _v1.x, _v1.y, _v1.z, _v0.x, _v0.y, _v0.z, hex);
      }
    }
  }

  addSpoke(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    radius: number,
    segs: number,
    hex: number,
    capped = true,
  ): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    _n.set(dx / len, dy / len, dz / len);
    _q.setFromUnitVectors(_up, _n);
    _e.setFromQuaternion(_q, 'XYZ');
    this.addCylinder(
      (ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5,
      radius, radius, len,
      segs, hex, _e.x, _e.y, _e.z,
      capped, capped,
    );
  }

  addRing(
    cx: number, cy: number, cz: number,
    majorR: number, tubeR: number,
    radialSegs: number, tubularSegs: number,
    hex: number,
    flat = true,
    rx = 0, ry = 0, rz = 0,
  ): void {
    _e.set(rx + (flat ? Math.PI * 0.5 : 0), ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _m.compose(_t.set(cx, cy, cz), _q, _s.set(1, 1, 1));

    const pt = (u: number, v: number, out: THREE.Vector3) => {
      const cu = Math.cos(u), su = Math.sin(u);
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = majorR + tubeR * cv;
      out.set(r * cu, r * su, tubeR * sv).applyMatrix4(_m);
    };

    for (let i = 0; i < tubularSegs; i++) {
      const u0 = (i / tubularSegs) * Math.PI * 2;
      const u1 = ((i + 1) / tubularSegs) * Math.PI * 2;
      for (let j = 0; j < radialSegs; j++) {
        const v0 = (j / radialSegs) * Math.PI * 2;
        const v1 = ((j + 1) / radialSegs) * Math.PI * 2;
        pt(u0, v0, _v0);
        pt(u1, v0, _v1);
        pt(u1, v1, _v2);
        pt(u0, v1, _v3);
        this.pushQuad(_v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, _v2.x, _v2.y, _v2.z, _v3.x, _v3.y, _v3.z, hex);
      }
    }
  }

  addEllipsoid(
    cx: number, cy: number, cz: number,
    sx: number, sy: number, sz: number,
    segsU: number, segsV: number,
    hex: number,
    rx = 0, ry = 0, rz = 0,
  ): void {
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _m.compose(_t.set(cx, cy, cz), _q, _s.set(sx, sy, sz));

    const pt = (phi: number, th: number, out: THREE.Vector3) => {
      const sp = Math.sin(phi);
      out.set(sp * Math.cos(th), Math.cos(phi), -sp * Math.sin(th)).applyMatrix4(_m);
    };

    for (let iv = 0; iv < segsV; iv++) {
      const phi0 = (iv / segsV) * Math.PI;
      const phi1 = ((iv + 1) / segsV) * Math.PI;
      for (let iu = 0; iu < segsU; iu++) {
        const th0 = (iu / segsU) * Math.PI * 2;
        const th1 = ((iu + 1) / segsU) * Math.PI * 2;
        pt(phi1, th0, _v0);
        pt(phi1, th1, _v1);
        pt(phi0, th1, _v2);
        pt(phi0, th0, _v3);
        if (iv === 0) {
          this.pushTri(_v3.x, _v3.y, _v3.z, _v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, hex);
        } else if (iv === segsV - 1) {
          this.pushTri(_v3.x, _v3.y, _v3.z, _v0.x, _v0.y, _v0.z, _v2.x, _v2.y, _v2.z, hex);
        } else {
          this.pushQuad(_v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, _v2.x, _v2.y, _v2.z, _v3.x, _v3.y, _v3.z, hex);
        }
      }
    }
  }

  /** Glowing warm bulb octahedron mapped to the `#FFF1AF` bulb swatch in the shared art atlas. */
  addGlowingBulb(cx: number, cy: number, cz: number, rx: number, ry: number): void {
    const topP: [number, number, number] = [cx, cy + ry, cz];
    const botP: [number, number, number] = [cx, cy - ry, cz];
    const ringP: [number, number, number][] = [
      [cx + rx, cy, cz], [cx, cy, cz - rx], [cx - rx, cy, cz], [cx, cy, cz + rx],
    ];
    for (let i = 0; i < 4; i++) {
      const a = ringP[i], b = ringP[(i + 1) % 4];
      this.pushTri(topP[0], topP[1], topP[2], a[0], a[1], a[2], b[0], b[1], b[2], 0xffffff, 0.87, 0.37, 0.82, 0.32, 0.92, 0.32);
      this.pushTri(botP[0], botP[1], botP[2], b[0], b[1], b[2], a[0], a[1], a[2], 0xffffff, 0.87, 0.37, 0.92, 0.32, 0.82, 0.32);
    }
  }

  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ============================================================================
// 3. PROCEDURAL YONO EXPLAINER GRAPHIC ART, SIGNAGE, WINDOW & CLOCK ATLAS
// ============================================================================

function makeYonoArtAtlas(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const ink = '#2A1D22'; // deep brown-black outline from yono-reference.jpg

  // --- Quadrant (0,0) [0..256, 0..256]: Yono Explainer Botanical & Terracotta Still-Life Print ---
  g.fillStyle = '#EDE8DC';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#FFEFC2';
  g.fillRect(14, 14, 228, 152);
  g.fillStyle = '#EB903F';
  g.fillRect(14, 166, 228, 76);
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.strokeRect(14, 14, 228, 228);
  // Bold flat-vector tropical fronds
  const leaves: [number, number, number, number, number, string][] = [
    [94, 106, 44, 22, -0.55, '#367C61'],
    [160, 96, 46, 22, 0.45, '#4B925B'],
    [128, 68, 28, 44, -0.08, '#146061'],
    [82, 142, 34, 17, -0.82, '#739944'],
    [174, 138, 34, 17, 0.78, '#367C61'],
  ];
  for (const [x, y, rx, ry, rot, fill] of leaves) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = fill;
    g.strokeStyle = ink;
    g.lineWidth = 3.5;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-rx * 0.7, 0);
    g.lineTo(rx * 0.7, 0);
    g.stroke();
    g.restore();
  }
  // Bold graphic terracotta & mustard jug
  g.fillStyle = '#D42E30';
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(128, 186, 38, 42, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#FFC65C';
  g.fillRect(96, 176, 64, 18);
  g.strokeRect(96, 176, 64, 18);
  g.fillStyle = '#A34B27';
  g.fillRect(108, 132, 40, 22);
  g.strokeRect(108, 132, 40, 22);

  // --- Quadrant (1,0) [256..512, 0..256]: Yono Explainer Iconic Warm Soup & Nusantara Roof Print ---
  g.save();
  g.translate(256, 0);
  g.fillStyle = '#FFD9A0'; // warm golden-hour Pasar Senja sky
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#FFF1AF';
  g.beginPath();
  g.arc(192, 62, 30, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 3.5;
  g.stroke();
  // Distant tropical mountain & kampung skyline in bold flat shapes
  g.fillStyle = '#4B8A82';
  g.beginPath();
  g.moveTo(0, 162);
  g.lineTo(68, 96);
  g.lineTo(148, 152);
  g.lineTo(208, 108);
  g.lineTo(256, 146);
  g.lineTo(256, 256);
  g.lineTo(0, 256);
  g.closePath();
  g.fill();
  g.stroke();
  // Foreground stylized Indonesian house silhouette with striped awning
  g.fillStyle = '#B9563A';
  g.beginPath();
  g.moveTo(28, 178);
  g.lineTo(128, 124);
  g.lineTo(228, 178);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#FFEFC2';
  g.fillRect(46, 178, 164, 68);
  g.strokeRect(46, 178, 164, 68);
  // Mini striped red/cream awning on print
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#FFEFC2' : '#D42E30';
    g.fillRect(58 + i * 23, 188, 23, 18);
    g.strokeRect(58 + i * 23, 188, 23, 18);
  }
  g.fillStyle = '#146061';
  g.fillRect(106, 206, 44, 40);
  g.strokeRect(106, 206, 44, 40);
  g.restore();

  // --- Quadrant (0,1) [0..256, 256..512]: Sunlit Tropical Window Glass Backdrop ---
  g.save();
  g.translate(0, 256);
  g.fillStyle = '#BCE2DD'; // crisp bright tropical morning window sky
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#E6F5EE';
  g.fillRect(0, 0, 256, 102);
  // Stylized flat Yono palm fronds visible outside window
  for (let j = 0; j < 9; j++) {
    const cx = 18 + j * 28;
    const cy = 204 - (j % 3) * 28;
    const rx = 26 + rand(j + 10) * 16;
    const ry = 46 + rand(j + 44) * 32;
    g.fillStyle = j % 2 ? '#4B925B' : '#739944';
    g.strokeStyle = '#326A66';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, j % 2 ? 0.22 : -0.22, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // Bold diagonal comic glass shine bars
  g.strokeStyle = 'rgba(255, 248, 230, 0.7)';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(28, 120);
  g.lineTo(122, 26);
  g.moveTo(68, 124);
  g.lineTo(142, 50);
  g.stroke();
  g.restore();

  // --- Quadrant (1,1) [256..512, 256..512]: Wall Clock (left) + Bulb/Kitchen Plaque (right) ---
  // Left half [256..384, 256..512]: Bold Yono Graphic Wall Clock
  g.save();
  g.translate(256, 256);
  g.fillStyle = '#A34B27';
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#FFEFC2';
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(64, 128, 54, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
    const r0 = h % 3 === 0 ? 36 : 44;
    g.lineWidth = h % 3 === 0 ? 4.5 : 2.5;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    g.lineTo(64 + Math.cos(a) * 50, 128 + Math.sin(a) * 50);
    g.stroke();
  }
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(64, 128);
  g.lineTo(64 - 24, 128 + 14);
  g.stroke();
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(64, 128);
  g.lineTo(64 + 34, 128 + 18);
  g.stroke();
  g.fillStyle = '#D42E30';
  g.beginPath();
  g.arc(64, 128, 6, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Top-right [384..512, 256..384]: Warm glowing festoon/pendant bulb swatch (#FFF1AF)
  g.fillStyle = '#FFF1AF';
  g.fillRect(384, 256, 128, 128);
  g.fillStyle = '#FFFBE0';
  g.beginPath();
  g.arc(448, 320, 46, 0, Math.PI * 2);
  g.fill();

  // Bottom-right [384..512, 384..512]: Bold Yellow/Red Yono Kitchen Graphic Plaque ("DAPUR") & Striped Runner
  g.save();
  g.translate(384, 384);
  g.fillStyle = '#FFC65C';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#D42E30';
  g.lineWidth = 8;
  g.strokeRect(8, 8, 112, 112);
  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.strokeRect(14, 14, 100, 100);
  // Bold geometric Nusantara diamond motif inside mustard/red plaque
  g.fillStyle = '#D42E30';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const cx = 42 + col * 44;
      const cy = 42 + row * 44;
      g.beginPath();
      g.moveTo(cx, cy - 14);
      g.lineTo(cx + 14, cy);
      g.lineTo(cx, cy + 14);
      g.lineTo(cx - 14, cy);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// 4. CORRIDOR CLEARANCE SAMPLER (BASED ON ACTUAL `src/track.ts`)
// ============================================================================

interface TrackSlice {
  d: number;
  x: number;
  y: number;
}

function sampleCorridor(): TrackSlice[] {
  const out: TrackSlice[] = [];
  for (let d = 270; d <= 590; d += 2) {
    const { p } = frame(d);
    out.push({ d, x: p.x, y: p.y });
  }
  return out;
}

function isBoxClear(
  slices: TrackSlice[],
  cx: number, cy: number, cz: number,
  hx: number, hy: number, hz: number,
  padX = 8.8, padY = 5.2,
): boolean {
  const dMin = -(cz + hz) - 1.5;
  const dMax = -(cz - hz) + 1.5;
  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    if (s.d < dMin || s.d > dMax) continue;
    if (Math.abs(cx - s.x) < hx + padX && Math.abs(cy - s.y) < hy + padY) {
      return false;
    }
  }
  return true;
}

// ============================================================================
// 5. MAIN HOUSE BUILDER — `makeHouse(scene)`
// ============================================================================

export function makeHouse(scene: THREE.Scene): (time: number, d: number) => void {
  const root = new THREE.Group();
  root.name = 'tropical-house-yono-v2';

  const corridor = sampleCorridor();

  // Merged geometry buckets (12 active draw calls total — well under < 16 budget!)
  const plaster = new GeoBatch();     // 1. Cream walls, gables, plinths, interior archway, bath tiles, soffits
  const roof = new GeoBatch();        // 2. Two-tier terracotta pantile roof, tile ribs, ridge, scalloped awnings
  const timber = new GeoBatch();      // 3. Teak trusses, rafters, cream fascia, posts, teal louvered shutters
  const floor = new GeoBatch();       // 4. Crisp square pale-cream tiles, jade kitchen tiles, rug, doormat
  const furniture = new GeoBatch();   // 5. Giant honey-teak table + bowls/Tupperware, sofa, bookshelf, stools, kitchen
  const metals = new GeoBatch();      // 6. Soup pot, utensils, faucet, clock bezel, festoon cables & pendant shades
  const pots = new GeoBatch();        // 7. Terracotta/teal/ochre planters, rims, soil & stems
  const leavesA = new GeoBatch();     // 8. Animated vivid tropical foliage A
  const leavesB = new GeoBatch();     // 9. Animated vivid tropical foliage B (phase-shifted)
  const curtain = new GeoBatch();     // 10. Animated striped wash-bay curtain (pivoted at hanging rod)
  const art = new GeoBatch();         // 11. Yono graphic wall art, clock dial, window panes, glowing festoon bulbs
  const sunbeams = new GeoBatch();    // 12. Soft angled morning sunbeams & rear damp sheen (depthWrite: false)

  // Architectural bounds matching docs/sprint.md
  const Z_FRONT = -300;
  const Z_BACK = -560;
  const Z_MID = (Z_FRONT + Z_BACK) * 0.5; // -430
  const LEN = Z_FRONT - Z_BACK;           // 260
  const X_IN = 46;
  const X_OUT = 48;
  const WALL_T = X_OUT - X_IN;            // 2.0
  const WALL_H = 27.5;

  // Clear entrance & rear exit openings: center x=0, y=14, ±10.6 x, ±7.2 y (>= ±10 x ±7 y)
  const OPEN_HX = 10.6;
  const OPEN_Y0 = 6.8;
  const OPEN_Y1 = 21.2;

  // --------------------------------------------------------------------------
  // A. ARCHITECTURAL SHELL (FRONT/REAR FACADES, SIDE WALLS, ARCHWAY, SHUTTERS)
  // --------------------------------------------------------------------------

  // Deep ink-slate foundation skirt below y=0 so house sits firmly on terrain
  plaster.addBox(0, -1.2, Z_MID, X_OUT * 2 + 2.4, 2.4, LEN + 32, PAL.plinthInk);

  /**
   * Helper: Scalloped striped awning (iconic Yono Explainer / Pasar Senja motif!)
   * Builds alternating red/cream or teal/cream sloped panels with scalloped valance drops.
   */
  function addStripedAwningZ(
    cx: number, yTop: number, zWall: number,
    width: number, projZ: number, dropY: number,
    dirZ: 1 | -1, stripes: number, stripeHex: number,
  ): void {
    const sw = width / stripes;
    const zMidA = zWall + dirZ * projZ * 0.5;
    const zEdge = zWall + dirZ * projZ;
    const slopeLen = Math.hypot(projZ, dropY);
    const tiltX = dirZ * Math.atan2(dropY, projZ);
    for (let i = 0; i < stripes; i++) {
      const sx = cx - width * 0.5 + sw * (i + 0.5);
      const col = i % 2 ? PAL.trimCream : stripeHex;
      roof.addBox(sx, yTop - dropY * 0.5, zMidA, sw - 0.06, 0.45, slopeLen, col, tiltX, 0, 0);
      // Vertical scalloped valance drop + bold graphic lobe at bottom edge
      roof.addBox(sx, yTop - dropY - 0.72, zEdge, sw - 0.06, 1.35, 0.36, col);
      roof.addBox(sx, yTop - dropY - 1.48, zEdge, sw * 0.66, 0.56, 0.32, col, 0, 0, Math.PI * 0.25);
    }
    // Mustard-gold trim rod along front valance seam (pasar-senja-kiosk-v1.js detail)
    roof.addBox(cx, yTop - dropY + 0.05, zEdge + dirZ * 0.2, width + 0.4, 0.28, 0.24, PAL.mustardGold);
  }

  function addStripedAwningX(
    xWall: number, yTop: number, cz: number,
    lenZ: number, projX: number, dropY: number,
    dirX: 1 | -1, stripes: number, stripeHex: number,
  ): void {
    const sw = lenZ / stripes;
    const xMidA = xWall + dirX * projX * 0.5;
    const xEdge = xWall + dirX * projX;
    const slopeLen = Math.hypot(projX, dropY);
    const tiltZ = -dirX * Math.atan2(dropY, projX);
    for (let i = 0; i < stripes; i++) {
      const sz = cz - lenZ * 0.5 + sw * (i + 0.5);
      const col = i % 2 ? PAL.trimCream : stripeHex;
      roof.addBox(xMidA, yTop - dropY * 0.5, sz, slopeLen, 0.42, sw - 0.06, col, 0, 0, tiltZ);
      roof.addBox(xEdge, yTop - dropY - 0.65, sz, 0.32, 1.15, sw - 0.06, col);
      roof.addBox(xEdge, yTop - dropY - 1.32, sz, 0.28, 0.5, sw * 0.64, col, Math.PI * 0.25, 0, 0);
    }
  }

  function buildPortalFacade(zFace: number, isFront: boolean): void {
    const wallTone = isFront ? PAL.wallWarm : PAL.wallCream;
    const zCenter = zFace + (isFront ? -WALL_T * 0.5 : WALL_T * 0.5);
    const sideW = X_OUT - OPEN_HX; // 37.4
    const dirZ: 1 | -1 = isFront ? 1 : -1;

    // Flank walls, spandrel below opening, header above opening
    plaster.addBox(-(OPEN_HX + sideW * 0.5), WALL_H * 0.5, zCenter, sideW, WALL_H, WALL_T, wallTone);
    plaster.addBox(+(OPEN_HX + sideW * 0.5), WALL_H * 0.5, zCenter, sideW, WALL_H, WALL_T, wallTone);
    plaster.addBox(0, OPEN_Y0 * 0.5, zCenter, OPEN_HX * 2, OPEN_Y0, WALL_T, wallTone);
    const headH = WALL_H - OPEN_Y1;
    plaster.addBox(0, OPEN_Y1 + headH * 0.5, zCenter, OPEN_HX * 2, headH, WALL_T, wallTone);

    // Bold Yono teal dado base band on exterior & crisp plinth interior (pasar-senja-lane-v1.js line 98)
    const zExt = zFace + dirZ * 0.35;
    const zInt = zFace - dirZ * (WALL_T + 0.25);
    plaster.addBox(-(OPEN_HX + sideW * 0.5), 2.1, zExt, sideW, 4.2, 0.7, PAL.shutterTeal);
    plaster.addBox(+(OPEN_HX + sideW * 0.5), 2.1, zExt, sideW, 4.2, 0.7, PAL.shutterTeal);
    plaster.addBox(0, 2.1, zExt, OPEN_HX * 2 + 0.8, 4.2, 0.7, PAL.shutterTeal);
    plaster.addBox(0, 4.35, zExt, X_OUT * 2 + 0.6, 0.55, 0.9, PAL.trimCream);
    plaster.addBox(-(OPEN_HX + sideW * 0.5), 1.0, zInt, sideW - 1.5, 2.0, 0.5, PAL.plinthInk);
    plaster.addBox(+(OPEN_HX + sideW * 0.5), 1.0, zInt, sideW - 1.5, 2.0, 0.5, PAL.plinthInk);

    // Gable wall fill above WALL_H (y = 27.5..43.4)
    const zGableOut = isFront ? zFace : zFace - WALL_T;
    const zGableIn = isFront ? zFace - WALL_T : zFace;
    const gQuad = (
      x0: number, y0: number, x1: number, y1: number,
      x2: number, y2: number, x3: number, y3: number,
      zPos: number, flip: boolean, hex: number,
    ) => {
      if (!flip) {
        plaster.pushQuad(x0, y0, zPos, x1, y1, zPos, x2, y2, zPos, x3, y3, zPos, hex);
      } else {
        plaster.pushQuad(x3, y3, zPos, x2, y2, zPos, x1, y1, zPos, x0, y0, zPos, hex);
      }
    };
    gQuad(-X_OUT, WALL_H, X_OUT, WALL_H, 24, 36.2, -24, 36.2, zGableOut, !isFront, PAL.wallPeach);
    gQuad(-X_IN, WALL_H, X_IN, WALL_H, 24, 36.2, -24, 36.2, zGableIn, isFront, PAL.wallCream);
    const gTri = (zPos: number, flip: boolean, hex: number) => {
      if (!flip) {
        plaster.pushTri(-24, 36.2, zPos, 24, 36.2, zPos, 0, 43.2, zPos, hex);
      } else {
        plaster.pushTri(0, 43.2, zPos, 24, 36.2, zPos, -24, 36.2, zPos, hex);
      }
    };
    gTri(zGableOut, !isFront, PAL.wallWarm);
    gTri(zGableIn, isFront, PAL.wallCream);

    // Crisp cream cornice moldings & teal attic vent louvers on gable exterior
    timber.addBox(0, WALL_H + 0.35, zFace + dirZ * 0.45, X_OUT * 2 + 1.0, 1.25, 1.0, PAL.trimCream);
    timber.addBox(0, 36.2, zFace + dirZ * 0.45, 49.5, 1.15, 0.95, PAL.trimCream);
    for (let i = 0; i < 4; i++) {
      const vy = 37.5 + i * 0.92;
      const vw = 12.6 - i * 2.2;
      timber.addBox(0, vy, zFace + dirZ * 0.52, vw, 0.48, 0.7, PAL.jade);
    }

    // HERO OPENING FRAME (chunky ink-friendly teak/jade casing outside ±10.6 x, [6.8..21.2] y)
    const jambHex = isFront ? PAL.teak : PAL.jade;
    const frameW = 1.5;
    const frameD = WALL_T + 1.3;
    timber.addBox(-(OPEN_HX + frameW * 0.5), 14, zCenter, frameW, (OPEN_Y1 - OPEN_Y0) + frameW * 2, frameD, jambHex);
    timber.addBox(+(OPEN_HX + frameW * 0.5), 14, zCenter, frameW, (OPEN_Y1 - OPEN_Y0) + frameW * 2, frameD, jambHex);
    // Bold cream sill ledge below OPEN_Y0 = 6.8 + header lintel above OPEN_Y1 = 21.2
    timber.addBox(0, OPEN_Y0 - 0.7, zCenter, (OPEN_HX + frameW) * 2 + 2.0, 1.4, frameD + 1.5, PAL.trimCream);
    timber.addBox(0, OPEN_Y1 + 0.8, zCenter, (OPEN_HX + frameW) * 2 + 2.0, 1.6, frameD + 1.0, jambHex);
    // Mustard-gold accent strip along lintel (signature Yono Explainer color-block pop!)
    timber.addBox(0, OPEN_Y1 + 1.65, zCenter + dirZ * 0.6, (OPEN_HX + frameW) * 2 + 1.2, 0.42, 0.55, PAL.mustardGold);

    // Carved Indonesian `bovenlicht` transom grille (y = 22.1..25.4)
    timber.addBox(0, 25.4, zCenter, (OPEN_HX + frameW) * 2 + 1.0, 0.95, frameD, jambHex);
    for (let i = -8; i <= 8; i++) {
      timber.addBox(i * 1.25, 23.75, zCenter, 0.36, 2.65, 0.72, PAL.trimCream);
    }

    // MASSIVE TEAL LOUVERED SHUTTERS swung WIDE OUTWARD (>125°) — never intruding into ±10.6 x!
    const shutterW = 9.4;
    const shutterH = OPEN_Y1 - OPEN_Y0 - 0.3;
    const shutterY = (OPEN_Y0 + OPEN_Y1) * 0.5;
    const hingeZ = zFace + dirZ * 0.65;
    const slatCount = 8;
    const openAngle = 0.95; // 54° outward from wall (126° from closed), exact match for center & rotY

    for (const side of [-1, 1] as const) {
      const hingeX = side * (OPEN_HX + 0.65);
      const rotY = -side * dirZ * openAngle;
      const cosR = Math.cos(openAngle), sinR = Math.sin(openAngle);
      const shCx = hingeX + side * (shutterW * 0.5) * cosR;
      const shCz = hingeZ + dirZ * (shutterW * 0.5) * sinR;

      const leafLocal = (lx: number, ly: number, sx: number, sy: number, sz: number, hex: number, rx = 0) => {
        const wx = shCx + lx * Math.cos(rotY);
        const wz = shCz - lx * Math.sin(rotY);
        timber.addBox(wx, shutterY + ly, wz, sx, sy, sz, hex, rx, rotY, 0);
      };
      const leafHex = isFront ? PAL.shutterTeal : PAL.teak;
      const slatHex = isFront ? PAL.shutterSlat : PAL.honey;
      leafLocal(-shutterW * 0.5 + 0.55, 0, 1.15, shutterH, 0.8, leafHex);
      leafLocal(+shutterW * 0.5 - 0.55, 0, 1.15, shutterH, 0.8, leafHex);
      leafLocal(0, +shutterH * 0.5 - 0.55, shutterW, 1.15, 0.8, leafHex);
      leafLocal(0, -shutterH * 0.5 + 0.55, shutterW, 1.15, 0.8, leafHex);
      leafLocal(0, 0, shutterW - 1.4, 0.95, 0.78, leafHex);
      for (let k = 0; k < slatCount; k++) {
        const sy = -shutterH * 0.41 + (k / (slatCount - 1)) * shutterH * 0.82;
        if (Math.abs(sy) < 0.75) continue;
        leafLocal(0, sy, shutterW - 2.0, 0.58, 0.38, slatHex, 0.36);
      }
    }

    // Flanking Exterior Windows with Teal Shutters + Scalloped Striped Yono Awnings!
    for (const side of [-1, 1] as const) {
      const wx = side * 31.5;
      const wy = 14.4;
      const wz = zFace + dirZ * 0.28;
      const fw = 10.2, fh = 9.4;
      timber.addBox(wx, wy, wz, fw + 1.5, fh + 1.5, 0.9, PAL.timberDeep);
      timber.addBox(wx, wy - fh * 0.5 - 0.4, wz + dirZ * 0.6, fw + 2.4, 0.85, 1.8, PAL.trimCream);
      // Cream muntin crossbars (pasar-senja-lane-v1.js lines 137-138)
      timber.addBox(wx, wy, wz + dirZ * 0.45, 0.45, fh, 0.48, PAL.trimCream);
      timber.addBox(wx, wy + 1.2, wz + dirZ * 0.45, fw, 0.48, 0.48, PAL.trimCream);
      // Closed flanking decorative shutters beside facade window
      for (const s2 of [-1, 1] as const) {
        const sx = wx + s2 * (fw * 0.5 + 2.2);
        timber.addBox(sx, wy, wz + dirZ * 0.3, 3.2, fh + 0.6, 0.65, PAL.shutterTeal);
        for (let l = -2; l <= 2; l++) {
          timber.addBox(sx, wy + l * 1.65, wz + dirZ * 0.62, 2.4, 0.48, 0.26, PAL.shutterSlat, 0.32);
        }
      }
      // Sunlit window glass backdrop
      const gz = wz + dirZ * 0.36;
      const hfw = fw * 0.5, hfh = fh * 0.5;
      if (isFront) {
        art.pushQuad(wx - hfw, wy - hfh, gz, wx + hfw, wy - hfh, gz, wx + hfw, wy + hfh, gz, wx - hfw, wy + hfh, gz, 0xffffff, 0.01, 0.01, 0.49, 0.49);
      } else {
        art.pushQuad(wx + hfw, wy - hfh, gz, wx - hfw, wy - hfh, gz, wx - hfw, wy + hfh, gz, wx + hfw, wy + hfh, gz, 0xffffff, 0.01, 0.01, 0.49, 0.49);
      }
      // Signature scalloped red-and-cream (front) or teal-and-cream (rear) striped awning!
      addStripedAwningZ(wx, wy + hfh + 2.6, zFace, 16.4, 4.4, 1.9, dirZ, 7, isFront ? PAL.awningRed : PAL.awningTeal);
    }
  }

  buildPortalFacade(Z_FRONT, true);
  buildPortalFacade(Z_BACK, false);

  // Main Side Walls (x = ±47, z = -300..-560)
  plaster.addBox(-(X_IN + WALL_T * 0.5), WALL_H * 0.5, Z_MID, WALL_T, WALL_H, LEN, PAL.wallCream);
  plaster.addBox(+(X_IN + WALL_T * 0.5), WALL_H * 0.5, Z_MID, WALL_T, WALL_H, LEN, PAL.wallCream);
  // Crisp interior plinths & exterior teal dado bands
  plaster.addBox(-(X_IN - 0.3), 1.1, Z_MID, 0.6, 2.2, LEN - 4, PAL.plinthInk);
  plaster.addBox(+(X_IN - 0.3), 1.1, Z_MID, 0.6, 2.2, LEN - 4, PAL.plinthInk);
  plaster.addBox(-(X_OUT + 0.35), 2.1, Z_MID, 0.7, 4.2, LEN + 1, PAL.shutterTeal);
  plaster.addBox(+(X_OUT + 0.35), 2.1, Z_MID, 0.7, 4.2, LEN + 1, PAL.shutterTeal);
  plaster.addBox(-(X_OUT + 0.4), 4.35, Z_MID, 0.85, 0.55, LEN + 1, PAL.trimCream);
  plaster.addBox(+(X_OUT + 0.4), 4.35, Z_MID, 0.85, 0.55, LEN + 1, PAL.trimCream);

  // Structural interior teak pilasters & cream top frieze band
  for (let z = -318; z >= -542; z -= 28) {
    timber.addBox(-(X_IN - 0.75), WALL_H * 0.5, z, 1.5, WALL_H, 1.9, PAL.teak);
    timber.addBox(+(X_IN - 0.75), WALL_H * 0.5, z, 1.5, WALL_H, 1.9, PAL.teak);
  }
  timber.addBox(-(X_IN - 0.5), WALL_H - 0.6, Z_MID, 1.0, 1.2, LEN - 2, PAL.trimCream);
  timber.addBox(+(X_IN - 0.5), WALL_H - 0.6, Z_MID, 1.0, 1.2, LEN - 2, PAL.trimCream);

  // Recessed Side Windows (4 per side) with cream mullions & exterior striped awnings
  const sideWinZs = [-332, -388, -444, -500];
  for (let wi = 0; wi < sideWinZs.length; wi++) {
    const wz = sideWinZs[wi];
    for (const side of [-1, 1] as const) {
      const ix = side * (X_IN - 0.25);
      const ex = side * (X_OUT + 0.25);
      const wy = wz < -460 ? 18.8 : 16.5;
      const wLen = wz < -460 ? 16 : 18;
      const wH = wz < -460 ? 7.8 : 10.2;
      const inDir = -side;

      // Interior dark-teak window casing, cream sill & muntin bars
      timber.addBox(ix, wy, wz, 0.85, wH + 1.4, wLen + 1.5, PAL.woodInk);
      timber.addBox(ix + inDir * 0.65, wy - wH * 0.5 - 0.4, wz, 1.9, 0.85, wLen + 2.5, PAL.trimCream);
      for (const f of [-0.25, 0, 0.25]) {
        timber.addBox(ix + inDir * 0.42, wy, wz + wLen * f, 0.38, wH, 0.44, PAL.trimCream);
      }
      timber.addBox(ix + inDir * 0.42, wy + 0.8, wz, 0.38, 0.44, wLen, PAL.trimCream);

      // Sunlit window glass art quad
      const gx = ix + inDir * 0.32;
      const hLen = wLen * 0.5, hH = wH * 0.5;
      if (side === -1) {
        art.pushQuad(gx, wy - hH, wz + hLen, gx, wy - hH, wz - hLen, gx, wy + hH, wz - hLen, gx, wy + hH, wz + hLen, 0xffffff, 0.01, 0.01, 0.49, 0.49);
      } else {
        art.pushQuad(gx, wy - hH, wz - hLen, gx, wy - hH, wz + hLen, gx, wy + hH, wz + hLen, gx, wy + hH, wz - hLen, 0xffffff, 0.01, 0.01, 0.49, 0.49);
      }

      // Exterior frame + striped scalloped side window awning
      timber.addBox(ex, wy, wz, 0.75, wH + 1.3, wLen + 1.3, PAL.timberDeep);
      addStripedAwningX(
        side * X_OUT, wy + hH + 2.2, wz, wLen + 3.0, 3.8, 1.6,
        side, 7, wi % 2 === 0 ? PAL.awningCoral : PAL.awningTeal,
      );
    }
  }

  // Interior Living-to-Kitchen Partition Wall & Bold Teak/Gold Archway at z = -416
  // Opening spans x ∈ [-24, +14] (38 wide!), y ∈ [0, 27.2] — generous margin around track (x≈-7.8, y≈18.2)!
  const Z_ARCH = -416;
  const ARCH_L = -24;
  const ARCH_R = 14;
  plaster.addBox((ARCH_L - X_IN) * 0.5, WALL_H * 0.5, Z_ARCH, X_IN + ARCH_L, WALL_H, 1.8, PAL.wallCream);
  plaster.addBox((ARCH_R + X_IN) * 0.5, WALL_H * 0.5, Z_ARCH, X_IN - ARCH_R, WALL_H, 1.8, PAL.wallCream);
  timber.addBox(ARCH_L - 0.85, WALL_H * 0.5, Z_ARCH, 1.7, WALL_H + 1.0, 2.5, PAL.teak);
  timber.addBox(ARCH_R + 0.85, WALL_H * 0.5, Z_ARCH, 1.7, WALL_H + 1.0, 2.5, PAL.teak);
  timber.addBox((ARCH_L + ARCH_R) * 0.5, 28.4, Z_ARCH, ARCH_R - ARCH_L + 3.4, 1.7, 2.6, PAL.teak);
  timber.addBox((ARCH_L + ARCH_R) * 0.5, 27.45, Z_ARCH, ARCH_R - ARCH_L + 2.4, 0.45, 2.75, PAL.mustardGold);
  // Decorative vertical cream/honey `kisi-kisi` lattice above lintel
  for (let x = ARCH_L + 1.5; x <= ARCH_R - 1.5; x += 2.4) {
    const roofYAtX = 36.2 + (1 - Math.min(1, Math.abs(x) / 24)) * 5.2;
    const h = Math.max(2, Math.min(roofYAtX, 39.2) - 29.2);
    timber.addBox(x, 29.2 + h * 0.5, Z_ARCH, 0.48, h, 0.82, PAL.honey);
  }

  // --------------------------------------------------------------------------
  // B. DETAILED TWO-TIER TERRACOTTA PANTILE ROOF (`y = 24.6..44`)
  //    Adapted from pasar-senja-lane-v1.js (rounded clay pantile ribs + horizontal
  //    battens + thick dark-terracotta ridge cap + cream fascia + mustard finials!)
  // --------------------------------------------------------------------------

  const Z_ROOF_F = Z_FRONT + 14; // -286
  const Z_ROOF_B = Z_BACK - 14;  // -574
  const X_EAVE = 54.5;
  const Y_EAVE = 24.6;
  const X_BREAK = 24.0;
  const Y_BREAK = 36.2;
  const Y_CLERESTORY = 37.8;
  const Y_RIDGE = 43.3;

  // Lower main roof slopes
  roof.addRoofSlab(
    [-X_EAVE, Y_EAVE, Z_ROOF_F], [-X_BREAK, Y_BREAK, Z_ROOF_F],
    [-X_BREAK, Y_BREAK, Z_ROOF_B], [-X_EAVE, Y_EAVE, Z_ROOF_B],
    0.95, PAL.roofTerraA, PAL.timberDeep,
  );
  roof.addRoofSlab(
    [X_BREAK, Y_BREAK, Z_ROOF_F], [X_EAVE, Y_EAVE, Z_ROOF_F],
    [X_EAVE, Y_EAVE, Z_ROOF_B], [X_BREAK, Y_BREAK, Z_ROOF_B],
    0.95, PAL.roofTerraA, PAL.timberDeep,
  );

  // Clerestory teal louvered ventilation band between tiers
  timber.addBox(-X_BREAK + 0.6, (Y_BREAK + Y_CLERESTORY) * 0.5, Z_MID, 1.2, 1.7, LEN + 16, PAL.jade);
  timber.addBox(+X_BREAK - 0.6, (Y_BREAK + Y_CLERESTORY) * 0.5, Z_MID, 1.2, 1.7, LEN + 16, PAL.jade);

  // Upper crown tier overhanging clerestory
  const X_UP_EAVE = 27.2;
  const Y_UP_EAVE = 37.0;
  roof.addRoofSlab(
    [-X_UP_EAVE, Y_UP_EAVE, Z_ROOF_F - 4], [0, Y_RIDGE, Z_ROOF_F - 4],
    [0, Y_RIDGE, Z_ROOF_B + 4], [-X_UP_EAVE, Y_UP_EAVE, Z_ROOF_B + 4],
    0.85, PAL.roofTerraB, PAL.timberDeep,
  );
  roof.addRoofSlab(
    [0, Y_RIDGE, Z_ROOF_F - 4], [X_UP_EAVE, Y_UP_EAVE, Z_ROOF_F - 4],
    [X_UP_EAVE, Y_UP_EAVE, Z_ROOF_B + 4], [0, Y_RIDGE, Z_ROOF_B + 4],
    0.85, PAL.roofTerraB, PAL.timberDeep,
  );

  // Horizontal overlapping terracotta tile course battens (pasar-senja-lane-v1.js line 167!)
  const lowerAng = Math.atan2(Y_BREAK - Y_EAVE, X_EAVE - X_BREAK);
  for (let i = 0; i < 8; i++) {
    const f = (i + 0.5) / 8;
    const rx = X_EAVE + (X_BREAK - X_EAVE) * f;
    const ry = Y_EAVE + (Y_BREAK - Y_EAVE) * f + 0.98;
    const hex = i % 3 === 0 ? PAL.roofTerraC : i % 3 === 1 ? PAL.roofTerraB : PAL.roofDark;
    roof.addBox(-rx, ry, Z_MID, 3.1, 0.58, LEN + 27.6, hex, 0, 0, lowerAng);
    roof.addBox(+rx, ry, Z_MID, 3.1, 0.58, LEN + 27.6, hex, 0, 0, -lowerAng);
  }
  const upAng = Math.atan2(Y_RIDGE - Y_UP_EAVE, X_UP_EAVE);
  for (let i = 0; i < 5; i++) {
    const f = (i + 0.5) / 5;
    const rx = X_UP_EAVE * (1 - f);
    const ry = Y_UP_EAVE + (Y_RIDGE - Y_UP_EAVE) * f + 0.9;
    const hex = i % 2 === 0 ? PAL.roofTerraC : PAL.roofDark;
    roof.addBox(-rx, ry, Z_MID, 3.4, 0.52, LEN + 19.6, hex, 0, 0, upAng);
    roof.addBox(+rx, ry, Z_MID, 3.4, 0.52, LEN + 19.6, hex, 0, 0, -upAng);
  }

  // Rounded clay pantile slope ribs (`rod` motif from pasar-senja-lane-v1.js lines 163-166!)
  const ribColors = [PAL.roofTerraA, PAL.roofTerraC, PAL.roofDark];
  for (let z = Z_ROOF_F - 6, idx = 0; z >= Z_ROOF_B + 6; z -= 16, idx++) {
    const c = ribColors[idx % 3];
    roof.addSpoke(-X_BREAK, Y_BREAK + 1.05, z, -X_EAVE, Y_EAVE + 1.05, z, 0.52, 4, c, false);
    roof.addSpoke(+X_BREAK, Y_BREAK + 1.05, z, +X_EAVE, Y_EAVE + 1.05, z, 0.52, 4, c, false);
    if (z <= Z_ROOF_F - 8 && z >= Z_ROOF_B + 8) {
      roof.addSpoke(0, Y_RIDGE + 0.95, z, -X_UP_EAVE, Y_UP_EAVE + 0.95, z, 0.46, 4, c, false);
      roof.addSpoke(0, Y_RIDGE + 0.95, z, +X_UP_EAVE, Y_UP_EAVE + 0.95, z, 0.46, 4, c, false);
    }
  }

  // Thick rounded terracotta ridge cap (`wuwungan`) at y = 44.0 + mustard-gold Javanese finials
  roof.addCylinder(0, Y_RIDGE + 0.8, Z_MID, 1.35, 1.35, LEN + 22, 8, PAL.roofRidge, Math.PI * 0.5, 0, 0);
  roof.addBox(0, Y_RIDGE + 1.65, Z_MID, 0.85, 0.45, LEN + 21, PAL.mustardGold);
  for (const fz of [Z_ROOF_F - 4.2, Z_ROOF_B + 4.2]) {
    roof.addBox(0, Y_RIDGE + 1.3, fz, 2.3, 2.1, 2.3, PAL.roofRidge);
    roof.addCylinder(0, Y_RIDGE + 2.85, fz, 0.25, 1.05, 1.7, 6, PAL.mustardGold);
    // Crisp cream-white bargeboard fascia (`lisplang`, signature Pasar Senja roof trim!)
    const bLen = Math.hypot(X_EAVE - X_BREAK, Y_BREAK - Y_EAVE);
    const uLen = Math.hypot(X_UP_EAVE, Y_RIDGE - Y_UP_EAVE);
    const gZ = fz === Z_ROOF_F - 4.2 ? Z_ROOF_F + 0.25 : Z_ROOF_B - 0.25;
    timber.addBox(-(X_EAVE + X_BREAK) * 0.5, (Y_EAVE + Y_BREAK) * 0.5 + 0.2, gZ, bLen + 1.4, 1.55, 0.82, PAL.trimCream, 0, 0, lowerAng);
    timber.addBox(+(X_EAVE + X_BREAK) * 0.5, (Y_EAVE + Y_BREAK) * 0.5 + 0.2, gZ, bLen + 1.4, 1.55, 0.82, PAL.trimCream, 0, 0, -lowerAng);
    timber.addBox(-X_UP_EAVE * 0.5, (Y_UP_EAVE + Y_RIDGE) * 0.5 + 0.2, fz, uLen + 1.2, 1.4, 0.82, PAL.trimCream, 0, 0, upAng);
    timber.addBox(+X_UP_EAVE * 0.5, (Y_UP_EAVE + Y_RIDGE) * 0.5 + 0.2, fz, uLen + 1.2, 1.4, 0.82, PAL.trimCream, 0, 0, -upAng);
  }

  // Side cream fascia boards + exposed teak rafter tails (`usuk`) + steel rain gutters
  timber.addBox(-X_EAVE - 0.1, Y_EAVE - 0.05, Z_MID, 0.72, 1.7, LEN + 28.4, PAL.trimCream);
  timber.addBox(+X_EAVE + 0.1, Y_EAVE - 0.05, Z_MID, 0.72, 1.7, LEN + 28.4, PAL.trimCream);
  metals.addBox(-X_EAVE - 0.8, Y_EAVE - 0.55, Z_MID, 0.82, 0.65, LEN + 28.6, PAL.steel);
  metals.addBox(+X_EAVE + 0.8, Y_EAVE - 0.55, Z_MID, 0.82, 0.65, LEN + 28.6, PAL.steel);
  for (const dz of [Z_FRONT + 1, Z_BACK - 1]) {
    metals.addCylinder(-X_OUT - 0.9, 12.2, dz, 0.44, 0.44, 24.4, 6, PAL.steel);
    metals.addCylinder(+X_OUT + 0.9, 12.2, dz, 0.44, 0.44, 24.4, 6, PAL.steel);
  }
  for (let z = Z_ROOF_F - 6; z >= Z_ROOF_B + 6; z -= 12) {
    timber.addBox(-X_OUT - 3.2, Y_EAVE + 0.8, z, 6.8, 0.78, 0.68, PAL.teak, 0, 0, 0.35);
    timber.addBox(+X_OUT + 3.2, Y_EAVE + 0.8, z, 6.8, 0.78, 0.68, PAL.teak, 0, 0, -0.35);
  }

  // Interior Exposed Teak Roof Trusses (`Kuda-Kuda`) — tie beams at y = 29.4 (>= 4.0 clear above padded track!)
  const TIE_Y = 29.4;
  for (let z = -318; z >= -542; z -= 28) {
    timber.addBox(0, TIE_Y, z, X_IN * 2, 1.35, 1.25, PAL.timberDeep);
    timber.addBox(0, (TIE_Y + 42.1) * 0.5, z, 1.2, 42.1 - TIE_Y, 1.2, PAL.timberDeep);
    timber.addSpoke(0, TIE_Y + 0.4, z, -17, 36.4, z, 0.54, 6, PAL.teak);
    timber.addSpoke(0, TIE_Y + 0.4, z, +17, 36.4, z, 0.54, 6, PAL.teak);
    timber.addSpoke(-X_IN, WALL_H - 0.3, z, -X_BREAK, Y_BREAK - 0.6, z, 0.58, 6, PAL.timberDeep);
    timber.addSpoke(+X_IN, WALL_H - 0.3, z, +X_BREAK, Y_BREAK - 0.6, z, 0.58, 6, PAL.timberDeep);
    timber.addSpoke(-X_BREAK, Y_CLERESTORY - 0.4, z, 0, Y_RIDGE - 0.8, z, 0.52, 6, PAL.timberDeep);
    timber.addSpoke(+X_BREAK, Y_CLERESTORY - 0.4, z, 0, Y_RIDGE - 0.8, z, 0.52, 6, PAL.timberDeep);
  }
  timber.addBox(0, Y_RIDGE - 0.9, Z_MID, 1.25, 1.35, LEN, PAL.timberDeep);
  for (const side of [-1, 1] as const) {
    timber.addBox(side * 35, 31.2, Z_MID, 0.95, 1.0, LEN, PAL.teak);
    timber.addBox(side * 12, 39.8, Z_MID, 0.88, 0.95, LEN, PAL.teak);
    // Warm cream interior ceiling soffits enclosing the flight above
    plaster.pushQuad(
      side === -1 ? -X_IN : X_BREAK, side === -1 ? WALL_H : Y_BREAK - 0.1, Z_FRONT,
      side === -1 ? -X_BREAK : X_IN, side === -1 ? Y_BREAK - 0.1 : WALL_H, Z_FRONT,
      side === -1 ? -X_BREAK : X_IN, side === -1 ? Y_BREAK - 0.1 : WALL_H, Z_BACK,
      side === -1 ? -X_IN : X_BREAK, side === -1 ? WALL_H : Y_BREAK - 0.1, Z_BACK,
      PAL.wallCream,
    );
  }

  // --------------------------------------------------------------------------
  // C. FRONT & REAR VERANDAHS + WARM FESTOON STRING LIGHTS (`pasar-senja-festoon-v1.js`)
  // --------------------------------------------------------------------------

  /**
   * Catenary festoon string-light swag with dark sockets & bright glowing `#FFF1AF` bulbs.
   * Placed safely high above the flight corridor (`y >= 24.0` on verandah, `y >= 27.6` inside!).
   */
  function addFestoonSwag(x0: number, x1: number, yAnchor: number, z: number, sag: number, bulbs: number): void {
    const segs = bulbs + 1;
    let px = x0, py = yAnchor;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const nx = x0 + (x1 - x0) * t;
      const ny = yAnchor - 4 * t * (1 - t) * sag;
      metals.addSpoke(px, py, z, nx, ny, z, 0.14, 4, PAL.cordDark, false);
      if (i < segs) {
        const drop = i % 2 ? 0.42 : 0.62;
        metals.addCylinder(nx, ny - drop * 0.5 - 0.18, z, 0.2, 0.32, drop + 0.36, 5, PAL.cordDark, 0, 0, 0, false, false);
        art.addGlowingBulb(nx, ny - drop - 0.78, z, 0.52, 0.66);
      }
      px = nx;
      py = ny;
    }
  }

  function buildVerandah(zBase: number, dirZ: 1 | -1): void {
    const zOuter = zBase + dirZ * 13.5;
    const zMidV = (zBase + zOuter) * 0.5;
    const zPost = zOuter - dirZ * 1.1;

    // Raised verandah deck & crisp cream-edged steps
    plaster.addBox(0, 0.15, zMidV, X_OUT * 2, 0.6, 13.5, PAL.wallCream);
    plaster.addBox(0, -0.35, zOuter + dirZ * 1.4, 34, 0.6, 3.0, PAL.plinthInk);

    // Teak verandah posts with cream bases & mustard-gold collars (pasar-senja-lane-v1 + kiosk!)
    const postXs = [-46, -32, -16, 16, 32, 46];
    for (const px of postXs) {
      plaster.addBox(px, 1.8, zPost, 2.5, 3.6, 2.5, PAL.trimCream);
      plaster.addBox(px, 0.45, zPost, 2.9, 0.9, 2.9, PAL.plinthInk);
      timber.addBox(px, 14.1, zPost, 1.6, 21.0, 1.6, PAL.teak);
      timber.addBox(px, 22.8, zPost, 2.2, 0.75, 2.2, PAL.mustardGold);
      timber.addBox(px, 23.75, zPost, 3.6, 1.0, 2.2, PAL.timberDeep);
    }
    // Verandah eave beam at y = 24.4 + cream trim lip
    timber.addBox(0, 24.45, zPost, X_OUT * 2 + 1.4, 1.35, 1.7, PAL.timberDeep);
    timber.addBox(0, 25.2, zPost + dirZ * 0.2, X_OUT * 2 + 1.6, 0.55, 1.8, PAL.trimCream);

    // Side balustrades on |x| = 16.5..46 (center ±16 stays completely open!)
    for (const side of [-1, 1] as const) {
      const rxMid = side * 31.0;
      const rLen = 28.5;
      timber.addBox(rxMid, 4.4, zPost, rLen, 0.7, 0.9, PAL.teak);
      timber.addBox(rxMid, 1.2, zPost, rLen, 0.6, 0.8, PAL.teak);
      for (let bx = 18; bx <= 44; bx += 2.6) {
        timber.addBox(side * bx, 2.8, zPost, 0.48, 2.9, 0.48, PAL.shutterTeal);
      }
    }

    // Festive warm string lights strung between the outer verandah posts (y = 23.8..22.2 — well above y=14+5.2!)
    addFestoonSwag(-45.5, -16.5, 23.8, zPost, 1.6, 5);
    addFestoonSwag(-15.5, +15.5, 24.4, zPost, 1.0, 6);
    addFestoonSwag(+16.5, +45.5, 23.8, zPost, 1.6, 5);
  }

  buildVerandah(Z_FRONT, +1);
  buildVerandah(Z_BACK, -1);

  // Interior overhead festoon string lights draped cleanly between ceiling trusses (y = 28.8..27.4)
  addFestoonSwag(-44, 44, 28.8, -332, 1.6, 10);
  addFestoonSwag(-44, 44, 28.8, -486, 1.6, 10);

  // --------------------------------------------------------------------------
  // D. SQUARE GRAPHIC FLOOR TILES, WOVEN RUG, DOORMAT & SERVICE DRAIN
  //    (Clean square pale gray-cream tiles matching yono-reference.jpg!)
  // --------------------------------------------------------------------------

  floor.addBox(0, -0.06, -376, X_IN * 2, 0.14, 152, PAL.groutWarm);
  floor.addBox(0, -0.06, -506, X_IN * 2, 0.14, 108, PAL.groutCool);
  floor.addBox(0, 0.46, Z_FRONT + 6.75, X_OUT * 2 - 1, 0.08, 13.0, PAL.groutWarm);
  floor.addBox(0, 0.46, Z_BACK - 6.75, X_OUT * 2 - 1, 0.08, 13.0, PAL.groutCool);

  const tileSize = 6.5;
  const tileGap = 0.24;
  const halfT = (tileSize - tileGap) * 0.5;
  let tileIdx = 0;
  for (let z = Z_FRONT - 3.25; z > Z_BACK + 1; z -= tileSize) {
    const isKitchenZone = z < -452;
    const palette = isKitchenZone ? PAL.tileKitchen : PAL.tileLiving;
    for (let x = -X_IN + 3.25; x < X_IN - 1; x += tileSize) {
      const hex = palette[Math.floor(rand(tileIdx * 1.37 + 451) * 4) % 4];
      floor.pushQuad(
        x - halfT, 0.03, z + halfT,
        x + halfT, 0.03, z + halfT,
        x + halfT, 0.03, z - halfT,
        x - halfT, 0.03, z - halfT,
        hex,
      );
      tileIdx++;
    }
  }

  for (const isFront of [true, false]) {
    const zStart = isFront ? Z_FRONT + 3.2 : Z_BACK - 3.2;
    const stepZ = isFront ? 6.4 : -6.4;
    const pal = isFront ? PAL.tileLiving : PAL.tileKitchen;
    for (let row = 0; row < 2; row++) {
      const tz = zStart + row * stepZ;
      for (let x = -44; x <= 44; x += 6.8) {
        const hex = pal[Math.floor(rand((tileIdx++) + 77) * 4) % 4];
        floor.pushQuad(
          x - 3.2, 0.52, tz + 3.0,
          x + 3.2, 0.52, tz + 3.0,
          x + 3.2, 0.52, tz - 3.0,
          x - 3.2, 0.52, tz - 3.0,
          hex,
        );
      }
    }
  }

  // Bold Terracotta-Red & Mustard-Gold Woven Living Room Rug (under giant table!)
  const rugCx = -3, rugCz = -352, rugW = 48, rugL = 72;
  floor.addBox(rugCx, 0.14, rugCz, rugW, 0.22, rugL, PAL.rugRed);
  for (const s of [-1, 1] as const) {
    floor.addBox(rugCx, 0.28, rugCz + s * (rugL * 0.42), rugW - 1.6, 0.07, 1.8, PAL.mustardGold);
    floor.addBox(rugCx, 0.28, rugCz + s * (rugL * 0.46), rugW - 3.2, 0.07, 1.0, PAL.trimCream);
    floor.addBox(rugCx + s * (rugW * 0.44), 0.28, rugCz, 1.3, 0.07, rugL - 2.2, PAL.mustardGold);
    for (let i = 0; i < 16; i++) {
      const fx = rugCx - rugW * 0.46 + (i / 15) * rugW * 0.92;
      floor.addBox(fx, 0.12, rugCz + s * (rugL * 0.5 + 1.2), 0.5, 0.12, 2.4, PAL.trimCream);
    }
  }

  // Archway timber threshold, rear doormat & circular metal service drain
  timber.addBox(0, 0.24, Z_ARCH, ARCH_R - ARCH_L + 1, 0.42, 2.0, PAL.teak);
  timber.addBox(0, 0.34, Z_BACK - 0.8, 22, 0.45, 1.8, PAL.teak);
  floor.addBox(0, 0.62, Z_BACK - 6.6, 16, 0.28, 9.5, PAL.matTaupe);
  floor.addBox(0, 0.78, Z_BACK - 6.6, 13.6, 0.08, 7.4, PAL.woodInk);
  metals.addCylinder(20, 0.12, -544, 2.0, 2.0, 0.24, 12, PAL.steel);
  for (let j = -2; j <= 2; j++) {
    metals.addBox(20 + j * 0.58, 0.26, -544, 0.24, 0.08, 2.8, PAL.ironDark);
  }

  // --------------------------------------------------------------------------
  // E. ZONE 1: LIVING ROOM HERO FURNITURE (`RUANG TENGAH`, z = -304..-408)
  // --------------------------------------------------------------------------

  // 1) HERO MOMENT: GIANT HONEY-TEAK TABLE (`d = 362..382`) — RACERS FLY RIGHT UNDER IT!
  //    Track dips to y = 7.6..9.2, x = +7.9..+2.2. Underside y = 17.8 (>= 3.5 above padded y+5.2!).
  //    Four sturdy legs at x = -11.5 and x = +21.5 (>= 4.5 clear of padded x±8.8!).
  {
    const tx = 5.0;
    const tz = -372.0;
    const tw = 37.0;
    const td = 21.0;
    const topY0 = 17.8;
    const topThick = 2.0;
    const topSurfaceY = topY0 + topThick; // 19.8

    // Chunky honey-wood tabletop + deep ink-brown apron + mustard edge accent (pasar-senja-kiosk-v1.js!)
    furniture.addBox(tx, topY0 + topThick * 0.5, tz, tw, topThick, td, PAL.honey);
    furniture.addBox(tx, topY0 - 0.4, tz, tw - 1.6, 0.8, td - 1.6, PAL.woodInk);
    furniture.addBox(tx, topY0 + topThick - 0.25, tz + td * 0.5 + 0.1, tw - 0.4, 0.42, 0.28, PAL.mustardGold);

    const legXs = [-11.5, 21.5];
    const legZs = [-363.2, -380.8];
    for (const lx of legXs) {
      for (const lz of legZs) {
        const footX = lx + (lx < tx ? -1.4 : 1.4);
        const footZ = lz + (lz > tz ? 0.9 : -0.9);
        furniture.addSpoke(footX, 0.1, footZ, lx, topY0, lz, 1.2, 8, PAL.teak);
        furniture.addCylinder(footX, 1.3, footZ, 1.45, 1.5, 1.0, 8, PAL.woodInk);
        furniture.addCylinder(footX, 2.2, footZ, 1.35, 1.35, 0.45, 8, PAL.mustardGold);
      }
      furniture.addBox(lx + (lx < tx ? -0.9 : 0.9), 4.8, tz, 1.05, 1.25, td - 4.0, PAL.teak);
    }

    // PROPS ON TOP OF THE GIANT TABLE (y = 19.8..26 — bold Yono Explainer dining vignette!)
    // Graphic red/gold table runner
    furniture.addBox(tx, topSurfaceY + 0.08, tz, tw - 4.0, 0.16, 7.6, PAL.awningRed);
    furniture.addBox(tx, topSurfaceY + 0.17, tz, tw - 4.4, 0.06, 5.4, PAL.mustardGold);

    // Oversized Indonesian Soup Bowl (`Mangkok Soto/Bakso`, adapted from pasar-senja-kiosk-v1.js lines 84-92!)
    const bX = tx + 6.5, bZ = tz + 2.0;
    furniture.addCylinder(bX, topSurfaceY + 1.55, bZ, 3.4, 1.65, 2.9, 12, PAL.trimCream);
    furniture.addRing(bX, topSurfaceY + 2.95, bZ, 3.35, 0.3, 4, 10, PAL.jade, true);
    furniture.addCylinder(bX, topSurfaceY + 2.85, bZ, 3.05, 3.05, 0.25, 10, PAL.brothGold);
    metals.addSpoke(bX + 1.2, topSurfaceY + 2.9, bZ, bX + 3.8, topSurfaceY + 4.9, bZ + 1.0, 0.24, 6, PAL.steel);

    // Chunky Light Sky-Blue Ice-Cube Tupperware Box (direct cheeky nod to yono-reference.jpg!)
    const tpX = tx - 2.4, tpZ = tz + 3.2;
    furniture.addBox(tpX, topSurfaceY + 1.25, tpZ, 4.6, 2.3, 3.6, PAL.tupperBlue, 0, 0.18, 0);
    furniture.addBox(tpX, topSurfaceY + 2.55, tpZ, 4.9, 0.45, 3.9, PAL.jade, 0, 0.18, 0);

    // Oversized Red & Gold Enamel Thermos Flask
    const flX = tx - 7.8, flZ = tz - 2.4;
    furniture.addCylinder(flX, topSurfaceY + 2.8, flZ, 1.75, 1.85, 5.4, 10, PAL.awningRed);
    furniture.addCylinder(flX, topSurfaceY + 3.2, flZ, 1.84, 1.84, 1.35, 10, PAL.mustardGold);
    furniture.addCylinder(flX, topSurfaceY + 6.0, flZ, 1.28, 1.55, 1.2, 8, PAL.trimCream);

    // Chunky Stack of Graphic Explainer Books on left end
    furniture.addBox(tx - 13.0, topSurfaceY + 0.5, tz + 3.2, 5.4, 0.9, 6.8, PAL.jade, 0, 0.14, 0);
    furniture.addBox(tx - 12.7, topSurfaceY + 1.32, tz + 3.0, 4.9, 0.76, 6.2, PAL.mustardGold, 0, -0.09, 0);
  }

  // 2) CHUNKY YONO-STYLE LIVING ROOM SOFA (`Bangku Rotan` re-skinned in Teak, Jade & Mustard-Gold!)
  //    Along LEFT wall (x = -43..-27, z = -318..-366)
  {
    const sx = -35.5, sz = -342, sLen = 46, sDep = 13.5;
    furniture.addBox(sx, 5.2, sz, sDep, 1.7, sLen, PAL.teak);
    furniture.addBox(sx + 0.6, 7.0, sz, sDep - 1.4, 2.3, sLen - 3.6, PAL.shutterTeal);
    furniture.addBox(sx - 5.1, 13.5, sz, 2.5, 10.6, sLen - 2.6, PAL.jade);
    for (let j = 0; j < 13; j++) {
      const bz = sz - sLen * 0.46 + (j / 12) * sLen * 0.92;
      furniture.addSpoke(sx - 6.4, 5.2, bz, sx - 6.0, 19.6, bz, 0.44, 6, PAL.honey);
    }
    furniture.addBox(sx - 6.0, 19.8, sz, 1.2, 1.2, sLen, PAL.teak);
    for (const end of [-1, 1] as const) {
      const ez = sz + end * (sLen * 0.48);
      furniture.addSpoke(sx - 6.0, 0.2, ez, sx - 6.0, 16.5, ez, 0.9, 8, PAL.teak);
      furniture.addSpoke(sx + 5.8, 0.2, ez, sx + 5.8, 11.4, ez, 0.88, 8, PAL.teak);
      furniture.addSpoke(sx + 5.8, 11.4, ez, sx - 6.0, 14.2, ez, 0.82, 8, PAL.honey);
    }
    // 3 bold graphic throw pillows (mustard-gold, coral-red, bright teal)
    const pillowCols = [PAL.mustardGold, PAL.awningCoral, PAL.sageTeal];
    for (let j = 0; j < 3; j++) {
      const pz = sz - 13.5 + j * 13.5;
      furniture.addEllipsoid(sx - 2.3, 10.9, pz, 2.2, 4.1, 5.2, 8, 6, pillowCols[j], j % 2 ? 0.21 : -0.22, 0, -0.15);
    }
  }

  // 3) CHUNKY OPEN TIMBER BOOKSHELF (LEFT wall x = -45..-36, z = -376..-402)
  {
    const bx = -40.8, bz = -389, bDep = 8.4, bLen = 22.0, bH = 23.6;
    furniture.addBox(bx, bH * 0.5, bz - bLen * 0.48, bDep, bH, 1.15, PAL.teak);
    furniture.addBox(bx, bH * 0.5, bz + bLen * 0.48, bDep, bH, 1.15, PAL.teak);
    furniture.addBox(bx - bDep * 0.46, bH * 0.5, bz, 0.65, bH, bLen, PAL.woodInk);
    const shelfYs = [3.0, 8.8, 14.6, 20.4];
    for (const sy of shelfYs) {
      furniture.addBox(bx, sy, bz, bDep + 0.45, 0.9, bLen, PAL.honey);
    }
    furniture.addBox(bx, bH, bz, bDep + 0.6, 0.95, bLen + 0.6, PAL.teak);
    for (let j = 0; j < 18; j++) {
      const row = Math.floor(j / 6);
      const col = j % 6;
      const sy = shelfYs[row] + 0.48;
      const bh = 2.7 + rand(j + 42) * 2.1;
      const bzz = bz - 8.2 + col * 3.15;
      const tilt = (rand(j + 50) - 0.5) * 0.18;
      const colHex = PAL.bookPalette[j % PAL.bookPalette.length];
      furniture.addBox(bx + 1.0, sy + bh * 0.5, bzz, 4.5, bh, 1.95, colHex, tilt, 0, 0);
      furniture.addBox(bx + 3.3, sy + bh * 0.68, bzz, 0.2, 0.58, 1.7, PAL.trimCream, tilt, 0, 0);
    }
  }

  // 4) CHUNKY YONO PEDESTAL STOOLS / SIDE TABLES (direct from senja03/Review.png: teal column, dark top, gold ring!)
  function addYonoPedestalStool(cx: number, cz: number, scale = 1.0): void {
    const h = 9.6 * scale;
    const r = 5.4 * scale;
    // Wide teal base foot + sturdy teal center pedestal + mustard-gold collar ring
    furniture.addCylinder(cx, 0.65 * scale, cz, r * 0.58, r * 0.72, 1.2 * scale, 10, PAL.shutterTeal);
    furniture.addCylinder(cx, h * 0.5, cz, r * 0.24, r * 0.28, h - 1.4 * scale, 10, PAL.jade);
    furniture.addRing(cx, h * 0.52, cz, r * 0.28, 0.34 * scale, 4, 10, PAL.mustardGold, true);
    // Chunky dark tabletop with signature mustard-gold outer rim!
    furniture.addCylinder(cx, h, cz, r, r * 0.96, 1.45 * scale, 12, PAL.woodInk);
    furniture.addRing(cx, h + 0.1 * scale, cz, r + 0.05, 0.36 * scale, 4, 12, PAL.mustardGold, true);
  }
  addYonoPedestalStool(33.5, -326, 1.0);
  addYonoPedestalStool(34.0, -396, 1.05);

  // --------------------------------------------------------------------------
  // F. ZONE 2: ARCHWAY GALLERY, CREDENZA, GRAPHIC WALL ART & CLOCK
  // --------------------------------------------------------------------------

  // Low Teak & Teal Credenza on RIGHT wall (x = +32..+44, z = -434)
  {
    const cx = 38.0, cz = -434;
    furniture.addBox(cx, 5.4, cz, 11.0, 9.2, 24.0, PAL.teak);
    furniture.addBox(cx, 10.4, cz, 12.2, 0.95, 25.4, PAL.honey);
    for (const lz of [-10.5, 10.5]) {
      for (const lx of [-4.4, 4.4]) {
        furniture.addCylinder(cx + lx, 0.5, cz + lz, 0.58, 0.48, 1.0, 6, PAL.woodInk);
      }
    }
    for (let j = 0; j < 3; j++) {
      const dz = cz - 7.5 + j * 7.5;
      furniture.addBox(cx - 5.65, 5.4, dz, 0.48, 7.2, 6.8, j === 1 ? PAL.jade : PAL.shutterTeal);
      furniture.addBox(cx - 5.98, 6.8, dz, 0.38, 0.48, 2.3, PAL.mustardGold);
    }
    // Retro tabletop radio & bold red-gold vase
    furniture.addBox(cx - 0.6, 12.6, cz - 5.5, 4.5, 3.7, 7.8, PAL.woodInk);
    furniture.addBox(cx - 2.95, 12.6, cz - 6.8, 0.28, 2.5, 3.8, PAL.mustardGold);
    metals.addCylinder(cx - 3.0, 12.0, cz - 3.2, 0.55, 0.55, 0.38, 8, PAL.trimCream, 0, 0, Math.PI * 0.5);
    furniture.addCylinder(cx, 13.0, cz + 5.8, 1.45, 2.15, 4.4, 10, PAL.awningRed);
    furniture.addRing(cx, 15.2, cz + 5.8, 1.42, 0.28, 4, 10, PAL.mustardGold, true);
  }

  // Floor woven teal/gold floor cushion down under the high climb (d = 424, track y = 19, safe bottom 13.8!)
  {
    const cx = -9.0, cz = -424;
    furniture.addCylinder(cx, 1.05, cz, 5.4, 5.8, 1.9, 12, PAL.shutterTeal);
    furniture.addRing(cx, 1.9, cz, 5.3, 0.34, 4, 10, PAL.mustardGold, true);
  }

  // Bold Ink-Outlined Yono Explainer Framed Wall Art (4 frames)
  function addFramedArt(
    wx: number, wy: number, wz: number,
    w: number, h: number,
    facingRight: boolean,
    kind: 0 | 1 | 2,
  ): void {
    const dir = facingRight ? 1 : -1;
    furniture.addBox(wx + dir * 0.38, wy, wz, 0.76, h + 1.4, w + 1.4, PAL.woodInk);
    const px = wx + dir * 0.8;
    const hw = w * 0.5, hh = h * 0.5;
    let u0 = 0.02, u1 = 0.48, v0 = 0.52, v1 = 0.98;
    if (kind === 1) { u0 = 0.52; u1 = 0.98; v0 = 0.52; v1 = 0.98; }
    else if (kind === 2) { u0 = 0.76; u1 = 0.99; v0 = 0.01; v1 = 0.24; }
    if (facingRight) {
      art.pushQuad(px, wy - hh, wz + hw, px, wy - hh, wz - hw, px, wy + hh, wz - hw, px, wy + hh, wz + hw, 0xffffff, u0, v0, u1, v1);
    } else {
      art.pushQuad(px, wy - hh, wz - hw, px, wy - hh, wz + hw, px, wy + hh, wz + hw, px, wy + hh, wz - hw, 0xffffff, u0, v0, u1, v1);
    }
  }
  addFramedArt(-X_IN, 22.0, -334, 8.8, 10.2, true, 0);
  addFramedArt(-X_IN, 22.0, -356, 9.2, 10.6, true, 1);
  addFramedArt(+X_IN, 20.5, -358, 9.4, 10.6, false, 1);
  addFramedArt(+X_IN, 20.5, -432, 8.8, 10.0, false, 2);

  // Retro Indonesian Graphic Wall Clock on RIGHT Archway Wall (facing +Z at z = -415)
  {
    const clX = 28.5, clY = 19.5, clZ = Z_ARCH + 1.05;
    metals.addCylinder(clX, clY, clZ, 4.3, 4.3, 0.95, 14, PAL.teak, Math.PI * 0.5, 0, 0);
    metals.addRing(clX, clY, clZ + 0.48, 4.15, 0.38, 4, 12, PAL.mustardGold, false);
    const r = 3.75;
    art.pushQuad(
      clX - r, clY - r, clZ + 0.5,
      clX + r, clY - r, clZ + 0.5,
      clX + r, clY + r, clZ + 0.5,
      clX - r, clY + r, clZ + 0.5,
      0xffffff, 0.52, 0.14, 0.73, 0.36,
    );
  }

  // --------------------------------------------------------------------------
  // G. ZONE 3: OVERSIZED YONO-STYLE INDONESIAN KITCHEN & WASH ALCOVE (z = -466..-536)
  //    Left wall z = -444..-465 stays clean/open for `hand 460` visual clearance!
  // --------------------------------------------------------------------------

  // 1) MAIN KITCHEN COUNTER, STEEL SOUP POT, STACKED BOWLS & SPICE SHELVES (LEFT wall)
  {
    const kx = -38.2, kz = -500, kDep = 14.5, kLen = 64.0, cH = 11.4;
    furniture.addBox(kx, cH * 0.5, kz, kDep, cH, kLen, PAL.teak);
    furniture.addBox(kx + 0.7, cH + 0.55, kz, kDep + 1.8, 1.15, kLen + 1.6, PAL.honey);
    furniture.addBox(kx + kDep * 0.5 + 1.6, cH + 0.9, kz, 0.35, 0.35, kLen + 1.2, PAL.mustardGold);

    // 8 alternating jade & shutter-teal cabinet doors with mustard-gold handles
    for (let j = 0; j < 8; j++) {
      const dz = kz - kLen * 0.5 + 4.2 + j * 7.95;
      furniture.addBox(kx + kDep * 0.5 + 0.3, cH * 0.5, dz, 0.58, cH - 1.8, 7.2, j % 2 ? PAL.shutterTeal : PAL.jade);
      furniture.addBox(kx + kDep * 0.5 + 0.8, cH * 0.72, dz, 0.48, 0.45, 2.4, PAL.mustardGold);
    }

    const topY = cH + 1.15; // 12.55
    // Giant Steel Soup Pot (`Dandang Soto/Bakso`, adapted from pasar-senja-kiosk-v1.js lines 71-83!)
    const pX = kx + 1.4, pZ = -486;
    metals.addCylinder(pX, topY + 0.65, pZ, 3.8, 3.4, 1.3, 12, PAL.ironDark);
    metals.addCylinder(pX, topY + 3.2, pZ, 3.9, 3.4, 4.2, 12, PAL.steel);
    metals.addRing(pX, topY + 5.2, pZ, 3.85, 0.34, 4, 12, PAL.steelBright, true);
    furniture.addCylinder(pX, topY + 5.22, pZ, 3.55, 3.55, 0.2, 10, PAL.brothGold);
    // Long steel soup ladle leaning out of pot
    metals.addSpoke(pX + 1.2, topY + 4.8, pZ - 1.0, pX + 3.8, topY + 8.6, pZ - 1.2, 0.3, 6, PAL.ironDark);
    furniture.addBox(pX + 4.3, topY + 9.4, pZ - 1.2, 1.4, 1.8, 0.7, PAL.teak, 0, 0, -0.52);

    // Stacked cream & jade ceramic soup bowls beside pot (pasar-senja-kiosk-v1.js lines 84-90!)
    for (let i = 0; i < 4; i++) {
      const by = topY + 0.9 + i * 0.92;
      furniture.addCylinder(kx + 1.8, by, -509, 2.4, 1.25, 1.65, 10, PAL.trimCream);
      furniture.addRing(kx + 1.8, by + 0.78, -509, 2.35, 0.2, 4, 8, PAL.jade, true);
    }

    // Two-tier open timber shelves with jade/wine/gold lidded jars (pasar-senja-kiosk-v1.js lines 40-44!)
    const shelfRuns = [
      { z0: -471, count: 5 },
      { z0: -511, count: 5 },
    ];
    for (const run of shelfRuns) {
      const sLen = run.count * 3.8 + 2.0;
      const szMid = run.z0 - sLen * 0.5;
      for (let tier = 0; tier < 2; tier++) {
        const sy = tier === 0 ? 17.6 : 22.0;
        furniture.addBox(-X_IN + 3.4, sy, szMid, 6.2, 0.88, sLen, PAL.honey);
        for (let k = 0; k < run.count; k++) {
          const idx = tier * 7 + k;
          const jz = run.z0 - 2.6 - k * 3.8;
          const jh = 2.1 + rand(idx + 86) * 1.4;
          const jr = 1.08 + rand(idx + 12) * 0.34;
          furniture.addCylinder(-X_IN + 3.8, sy + 0.45 + jh * 0.5, jz, jr, jr * 0.9, jh, 8, PAL.jarPalette[idx % 4]);
          furniture.addCylinder(-X_IN + 3.8, sy + 0.55 + jh, jz, jr * 1.08, jr * 1.08, 0.45, 8, PAL.mustardGold);
        }
      }
    }

    // Hanging steel kitchen utensils rack
    metals.addSpoke(-X_IN + 1.4, 16.0, -472, -X_IN + 1.4, 16.0, -490, 0.26, 6, PAL.steel);
    for (let j = 0; j < 5; j++) {
      const uz = -474.5 - j * 3.4;
      metals.addSpoke(-X_IN + 1.6, 15.9, uz, -X_IN + 1.8, 13.4, uz, 0.2, 6, PAL.steel);
      metals.addEllipsoid(-X_IN + 1.85, 13.1, uz, 0.26, 0.98, 0.76, 6, 4, PAL.steelBright);
    }
  }

  // 2) RIGHT WALL PANTRY CUPBOARD & SERVICE WASH ALCOVE (x = +32..+45.5, z = -466..-534)
  {
    const px = 39.2, pz = -478;
    furniture.addBox(px, 11.4, pz, 11.2, 22.4, 19.5, PAL.teak);
    furniture.addBox(px - 0.5, 22.9, pz, 12.6, 0.95, 20.8, PAL.woodInk);
    for (const s of [-1, 1] as const) {
      furniture.addBox(px - 5.8, 5.4, pz + s * 4.5, 0.52, 9.6, 8.2, PAL.shutterTeal);
      furniture.addBox(px - 6.15, 7.6, pz + s * 2.2, 0.38, 1.5, 0.48, PAL.mustardGold);
    }
    furniture.addBox(px - 5.7, 11.0, pz, 1.0, 0.88, 18.6, PAL.honey);
    furniture.addBox(px - 5.7, 16.6, pz, 0.88, 0.78, 18.2, PAL.honey);
    for (let k = 0; k < 4; k++) {
      const pzPlate = pz - 6.0 + k * 4.0;
      furniture.addCylinder(px - 3.6, 12.0 + (k % 2) * 5.6, pzPlate, 1.8, 1.5, 0.58, 8, PAL.trimCream);
      furniture.addCylinder(px - 3.6, 12.6 + (k % 2) * 5.6, pzPlate, 1.7, 1.4, 0.5, 8, PAL.jarPalette[k % 4]);
    }

    // Service Wash Alcove (z = -498..-534) with crisp jade-cream wall tiles & animated curtain
    const wzMid = -516;
    plaster.addBox(X_IN - 0.4, 13.0, wzMid, 0.7, 25.5, 34.0, PAL.bathWall);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 7; col++) {
        const ty = 2.6 + row * 3.8;
        const tz = -501 - col * 4.4;
        plaster.addBox(X_IN - 0.85, ty, tz, 0.35, 3.55, 4.15, PAL.tileKitchen[(row + col) % 4]);
      }
    }
    timber.addBox(34.5, 12.2, -499, 1.45, 24.4, 1.65, PAL.jade);
    timber.addBox(34.5, 12.2, -533, 1.45, 24.4, 1.65, PAL.jade);
    timber.addBox(34.5, 24.4, wzMid, 1.65, 1.55, 35.6, PAL.jade);

    const sx = 39.2, sz = -512;
    furniture.addBox(sx, 8.6, sz, 10.6, 1.65, 11.4, PAL.teak);
    furniture.addSpoke(sx - 4.4, 0.1, sz - 4.8, sx - 4.4, 8.0, sz - 4.8, 0.68, 6, PAL.woodInk);
    furniture.addSpoke(sx - 4.4, 0.1, sz + 4.8, sx - 4.4, 8.0, sz + 4.8, 0.68, 6, PAL.woodInk);
    furniture.addCylinder(sx - 0.4, 10.9, sz, 3.9, 2.5, 3.2, 12, PAL.trimCream);
    furniture.addRing(sx - 0.4, 12.5, sz, 3.7, 0.38, 4, 10, PAL.jade, true);
    metals.addSpoke(X_IN - 1.4, 13.0, sz, X_IN - 1.4, 16.4, sz, 0.44, 6, PAL.steel);
    metals.addSpoke(X_IN - 1.4, 16.4, sz, sx - 0.4, 16.4, sz, 0.42, 6, PAL.steel);
    metals.addSpoke(sx - 0.4, 16.4, sz, sx - 0.4, 15.1, sz, 0.38, 6, PAL.steel);
    metals.addSpoke(X_IN - 2.0, 15.2, -522, X_IN - 2.0, 15.2, -530, 0.26, 6, PAL.steel);
    furniture.addBox(X_IN - 2.1, 12.4, -526, 0.88, 5.4, 5.2, PAL.awningCoral);
    furniture.addBox(X_IN - 2.6, 10.3, -526, 0.16, 0.65, 4.8, PAL.mustardGold);

    // Animated Striped Wash-Bay Curtain pivoted at (34.5, 23.6, -516)
    for (let i = 0; i < 13; i++) {
      const czLocal = -14.4 + i * 2.4;
      curtain.addBox(0, -4.4, czLocal, 0.38, 8.8, 2.25, i % 2 ? PAL.curtainA : PAL.curtainB);
    }
  }

  // --------------------------------------------------------------------------
  // H. TWO CHUNKY YONO HANGING PENDANT LAMPS (suspended safely above corridor!)
  // --------------------------------------------------------------------------

  function addPendantLamp(cx: number, cz: number, shadeBottomY: number): void {
    if (!isBoxClear(corridor, cx, shadeBottomY + 2.5, cz, 4.5, 3.0, 4.5, 6.0, 4.5)) {
      return;
    }
    const rodTopY = Y_RIDGE - 1.2;
    const shadeTopY = shadeBottomY + 5.2;
    const rTop = 2.8;
    const rBot = 5.4;

    metals.addSpoke(cx, shadeTopY, cz, cx, rodTopY, cz, 0.3, 6, PAL.cordDark);
    metals.addCylinder(cx, rodTopY - 0.5, cz, 1.45, 0.95, 0.95, 8, PAL.cordDark);
    // Bold teal/gold graphic Indonesian pendant shade with warm honey rattan ribs
    metals.addCylinder(cx, (shadeTopY + shadeBottomY) * 0.5, cz, rTop, rBot, 5.1, 14, PAL.shutterTeal, 0, 0, 0, true, false);
    metals.addRing(cx, shadeTopY, cz, rTop + 0.12, 0.28, 4, 12, PAL.mustardGold, true);
    metals.addRing(cx, shadeBottomY, cz, rBot + 0.12, 0.34, 4, 12, PAL.mustardGold, true);
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      metals.addSpoke(
        cx + (rTop + 0.14) * ca, shadeTopY, cz + (rTop + 0.14) * sa,
        cx + (rBot + 0.14) * ca, shadeBottomY, cz + (rBot + 0.14) * sa,
        0.2, 4, PAL.honey, false,
      );
    }
    // Glowing warm bulb (`#FFF1AF`)
    art.addGlowingBulb(cx, shadeBottomY + 0.9, cz, 1.45, 1.6);
  }
  addPendantLamp(-7, -336, 26.5);
  addPendantLamp(3, -476, 26.5);

  // --------------------------------------------------------------------------
  // I. BOLD CHUNKY POTTED TROPICAL PLANTS (`pasar-senja-lane-v1.js` `pot()` palette!)
  // --------------------------------------------------------------------------

  interface PlantSpec {
    x: number; y: number; z: number; h: number; seed: number; potIdx: number; groupB: boolean;
  }

  const plantSpecs: PlantSpec[] = [
    { x: -21, y: 0.5, z: -292, h: 14.5, seed: 22, potIdx: 0, groupB: false },
    { x: +21, y: 0.5, z: -292, h: 15.2, seed: 9,  potIdx: 1, groupB: true  },
    { x: -37, y: 0.0, z: -310, h: 16.0, seed: 3,  potIdx: 2, groupB: true  },
    { x: +37, y: 0.0, z: -310, h: 15.0, seed: 12, potIdx: 0, groupB: false },
    { x: +24, y: 0.0, z: -406, h: 17.5, seed: 25, potIdx: 1, groupB: false },
    { x: -36, y: 0.0, z: -544, h: 15.5, seed: 15, potIdx: 2, groupB: true  },
    { x: -22, y: 0.5, z: -568, h: 16.5, seed: 31, potIdx: 1, groupB: false },
    { x: +22, y: 0.5, z: -568, h: 15.8, seed: 44, potIdx: 0, groupB: true  },
  ];

  for (const pl of plantSpecs) {
    if (!isBoxClear(corridor, pl.x, pl.y + pl.h * 0.5, pl.z, pl.h * 0.35, pl.h * 0.5, pl.h * 0.35)) {
      continue;
    }
    const h = pl.h;
    const potHex = PAL.pots[pl.potIdx % PAL.pots.length];
    const leafBatch = pl.groupB ? leavesB : leavesA;

    pots.addCylinder(pl.x, pl.y + h * 0.16, pl.z, h * 0.21, h * 0.15, h * 0.32, 10, potHex);
    pots.addRing(pl.x, pl.y + h * 0.322, pl.z, h * 0.212, h * 0.025, 4, 8, potHex, true);
    pots.addCylinder(pl.x, pl.y + h * 0.325, pl.z, h * 0.19, h * 0.19, 0.25, 8, PAL.soil);

    for (let j = 0; j < 8; j++) {
      const a = j * 2.4 + pl.seed;
      const spread = 0.15 + rand(j + pl.seed) * 0.23;
      const tx = pl.x + h * spread * Math.cos(a);
      const ty = pl.y + h * (0.50 + rand(j + pl.seed + 44) * 0.48);
      const tz = pl.z + h * spread * Math.sin(a);
      pots.addSpoke(pl.x, pl.y + h * 0.32, pl.z, tx, ty, tz, h * 0.015, 4, PAL.stem, false);
      leafBatch.addEllipsoid(
        tx, ty, tz,
        h * 0.12, h * 0.215, h * 0.032,
        5, 3,
        PAL.greens[j % 4],
        0.52 * Math.sin(a), a, 0.48 * Math.cos(a),
      );
    }
  }

  // --------------------------------------------------------------------------
  // J. SOFT WARM SUNBEAMS & REAR VERANDAH DAMP SHEEN (depthWrite: false)
  // --------------------------------------------------------------------------

  for (let i = 0; i < 3; i++) {
    const bx = -4.5 + i * 4.5;
    sunbeams.pushQuad(
      bx - 2.6, 20.8, Z_FRONT - 0.5,
      bx + 2.6, 20.8, Z_FRONT - 0.5,
      bx + 8.5, 0.4,  Z_FRONT - 26.0,
      bx + 2.2, 0.4,  Z_FRONT - 26.0,
      PAL.sunbeam,
    );
  }
  for (const wz of [-332, -388, -500]) {
    sunbeams.pushQuad(
      X_IN - 0.6, 21.0, wz - 6.5,
      X_IN - 0.6, 21.0, wz + 6.5,
      X_IN - 22.0, 0.5, wz + 4.5,
      X_IN - 22.0, 0.5, wz - 8.5,
      PAL.sunbeam,
    );
  }
  sunbeams.addEllipsoid(-2.2, 0.82, Z_BACK - 6.2, 5.4, 0.08, 3.0, 10, 4, PAL.puddle);

  // --------------------------------------------------------------------------
  // K. ASSEMBLE MERGED MESHES (EXACTLY 12 ACTIVE DRAW CALLS, < 35K TRIS)
  // --------------------------------------------------------------------------

  const stdMat = (roughness: number, metalness = 0): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
    });

  const addBatchMesh = (name: string, batch: GeoBatch, mat: THREE.Material, parent: THREE.Object3D = root): THREE.Mesh => {
    const m = new THREE.Mesh(batch.toGeometry(), mat);
    m.name = name;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  addBatchMesh('house-shell-plaster', plaster, stdMat(0.92));
  addBatchMesh('house-roof-terracotta', roof, stdMat(0.84));
  addBatchMesh('house-timber-structure', timber, stdMat(0.82));
  addBatchMesh('house-floor-tiles', floor, stdMat(0.78));
  addBatchMesh('house-furniture-hero', furniture, stdMat(0.80));
  addBatchMesh('house-metals-lamps', metals, stdMat(0.46, 0.18));
  addBatchMesh('house-plants-pots', pots, stdMat(0.85));

  const leafMat = stdMat(0.72);
  const leavesMeshA = addBatchMesh('house-plants-leaves-a', leavesA, leafMat);
  const leavesMeshB = addBatchMesh('house-plants-leaves-b', leavesB, leafMat);

  const curtainPivot = new THREE.Group();
  curtainPivot.name = 'house-curtain-pivot';
  curtainPivot.position.set(34.5, 23.6, -516);
  root.add(curtainPivot);
  addBatchMesh('house-curtain-animated', curtain, stdMat(0.90), curtainPivot);

  const artMat = new THREE.MeshBasicMaterial({
    map: typeof document !== 'undefined' ? makeYonoArtAtlas() : null,
  });
  addBatchMesh('house-art-emissive', art, artMat);

  const sunbeamMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  addBatchMesh('house-sunbeams', sunbeams, sunbeamMat);

  root.visible = false;
  scene.add(root);

  // --------------------------------------------------------------------------
  // L. PER-FRAME CULLING (d ∈ [105, 590]) & SUBTLE TROPICAL LIFE
  // --------------------------------------------------------------------------

  return (time: number, d: number): void => {
    const inRange = d >= 95 && (d <= 595 || (d>700 && d<=1065));
    root.visible = inRange;
    if (!inRange) return;

    leavesMeshA.position.x = 0.16 * Math.sin(time * 1.14);
    leavesMeshA.position.z = 0.10 * Math.cos(time * 0.79);
    leavesMeshB.position.x = 0.16 * Math.sin(time * 1.06 + 1.9);
    leavesMeshB.position.z = 0.10 * Math.cos(time * 0.85 + 1.2);

    curtainPivot.rotation.z = 0.085 * Math.sin(time * 1.18);
    sunbeamMat.opacity = 0.125 + 0.02 * Math.sin(time * 0.65);
  };
}
