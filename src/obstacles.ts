import * as THREE from 'three';
import { hazards, hazardAt } from './race';
import { frame } from './track';

type Hazard = (typeof hazards)[number];


// Sector culling window: 204 units (< min 5-hazard span of 210), guaranteeing <= 4 active obstacles
// and <= 18 active draw calls at any point on the track while emerging smoothly from golden fog.
const CULL_BEHIND = -24;
const CULL_AHEAD = 180;

interface ColoredGeo {
  geometry: THREE.BufferGeometry;
}

interface LoftRing {
  x?: number;
  y?: number;
  z: number;
  rx: number;
  ry: number;
  color: THREE.Color;
  bottomColor?: THREE.Color;
  angleOffset?: number;
}

type ColorMapper = (
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  out: THREE.Color
) => void;

interface ObstacleController {
  hazard: Hazard;
  root: THREE.Group;
  update: (time: number) => void;
}

// ============================================================================
// 1. SCRATCH MATH & COLOR UTILITIES (ZERO PER-FRAME ALLOCATIONS)
// ============================================================================

const _tmpColor = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
const _tmpMat = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vF = new THREE.Vector3();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function signedTrackDelta(targetD: number, playerD: number): number {
  const diff = targetD - playerD;
  return diff;
}

/**
 * Computes exact local Y where local (lx, ly, lz) sits flush on world ground y = 0.
 */
function groundLocalY(
  p: THREE.Vector3,
  q: THREE.Quaternion,
  lx: number,
  lz: number
): number {
  _tmpMat.makeRotationFromQuaternion(q);
  const e = _tmpMat.elements;
  // World Y = p.y + e[1]*lx + e[5]*ly + e[9]*lz = 0
  const uy = Math.abs(e[5]) > 0.2 ? e[5] : 1;
  return -(p.y + e[1] * lx + e[9] * lz) / uy;
}

/**
 * Warm-top / cool-bottom baked directional shading in linear vertex colors,
 * keeping surfaces crisp and vivid under bright Hemisphere + Directional lighting (no tonemapping).
 */
function shadeColor(
  base: THREE.Color,
  ny: number,
  out: THREE.Color,
  contrast = 0.22
): void {
  const top = 0.5 + 0.5 * clamp(ny, -1, 1);
  const mul = 1 - contrast * 0.62 + top * contrast;
  out.setRGB(
    clamp(base.r * mul, 0, 1),
    clamp(base.g * mul, 0, 1),
    clamp(base.b * mul, 0, 1)
  );
}

function makeTransform(
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Matrix4 {
  _tmpPos.set(px, py, pz);
  _tmpEuler.set(rx, ry, rz, 'YXZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale);
}

function preparePart(
  source: THREE.BufferGeometry,
  colorOrMapper: THREE.Color | ColorMapper,
  matrix?: THREE.Matrix4,
  shadingContrast = 0.22
): ColoredGeo {
  if (matrix) {
    source.applyMatrix4(matrix);
  }
  if (!source.getAttribute('normal')) {
    source.computeVertexNormals();
  }
  const geo = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();

  if (geo.getAttribute('uv')) {
    geo.deleteAttribute('uv');
  }

  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const isFn = typeof colorOrMapper === 'function';

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    if (isFn) {
      colorOrMapper(x, y, z, nx, ny, nz, _tmpColor);
    } else {
      shadeColor(colorOrMapper, ny, _tmpColor, shadingContrast);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return { geometry: geo };
}

function mergeParts(parts: ColoredGeo[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    totalVerts += parts[i].geometry.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i].geometry;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const c = g.getAttribute('color');
    const len = p.count * 3;

    positions.set(p.array as Float32Array, offset);
    normals.set(n.array as Float32Array, offset);
    colors.set(c.array as Float32Array, offset);
    offset += len;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a smooth organically lofted mesh along Z (ordered from -Z to +Z),
 * with outward winding and smooth averaged vertex normals.
 */
function buildLoftZ(
  rings: LoftRing[],
  radialSegs: number,
  capEnds = true,
  shadingContrast = 0.22
): ColoredGeo {
  const ringCount = rings.length;
  const vertCount = ringCount * radialSegs + (capEnds ? 2 : 0);
  const positions = new Float32Array(vertCount * 3);
  const rawColors = new Float32Array(vertCount * 3);

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const cx = ring.x ?? 0;
    const cy = ring.y ?? 0;
    const aOff = ring.angleOffset ?? 0;
    const bot = ring.bottomColor ?? ring.color;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2 + aOff;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const idx = (r * radialSegs + s) * 3;

      positions[idx] = cx + ca * ring.rx;
      positions[idx + 1] = cy + sa * ring.ry;
      positions[idx + 2] = ring.z;

      const t = 0.5 + 0.5 * sa;
      _tmpColor.copy(bot).lerp(ring.color, t);
      rawColors[idx] = _tmpColor.r;
      rawColors[idx + 1] = _tmpColor.g;
      rawColors[idx + 2] = _tmpColor.b;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < ringCount - 1; r++) {
    const rowA = r * radialSegs;
    const rowB = (r + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      const a0 = rowA + s;
      const a1 = rowA + sn;
      const b0 = rowB + s;
      const b1 = rowB + sn;
      // Rings progress toward +Z; outward winding for CCW around +Z
      indices.push(a0, a1, b1, a0, b1, b0);
    }
  }

  if (capEnds) {
    const startCenter = ringCount * radialSegs;
    const endCenter = startCenter + 1;
    const first = rings[0];
    const last = rings[ringCount - 1];

    positions[startCenter * 3] = first.x ?? 0;
    positions[startCenter * 3 + 1] = first.y ?? 0;
    positions[startCenter * 3 + 2] = first.z;
    rawColors[startCenter * 3] = first.color.r;
    rawColors[startCenter * 3 + 1] = first.color.g;
    rawColors[startCenter * 3 + 2] = first.color.b;

    positions[endCenter * 3] = last.x ?? 0;
    positions[endCenter * 3 + 1] = last.y ?? 0;
    positions[endCenter * 3 + 2] = last.z;
    rawColors[endCenter * 3] = last.color.r;
    rawColors[endCenter * 3 + 1] = last.color.g;
    rawColors[endCenter * 3 + 2] = last.color.b;

    const lastRow = (ringCount - 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      indices.push(startCenter, sn, s);
      indices.push(endCenter, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.BufferAttribute(rawColors, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();

  // Apply warm/cool vertical shading onto smooth vertex normals
  const norm = indexed.getAttribute('normal');
  const col = indexed.getAttribute('color');
  for (let i = 0; i < vertCount; i++) {
    _tmpColorB.setRGB(col.getX(i), col.getY(i), col.getZ(i));
    shadeColor(_tmpColorB, norm.getY(i), _tmpColor, shadingContrast);
    col.setXYZ(i, _tmpColor.r, _tmpColor.g, _tmpColor.b);
  }

  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return { geometry: nonIndexed };
}

/**
 * Builds a smooth tube along arbitrary 3D waypoints with per-point radius.
 */
function buildTube(
  points: THREE.Vector3[],
  radii: number[],
  radialSegs: number,
  colorOrMapper: THREE.Color | ColorMapper,
  capEnds = true,
  shadingContrast = 0.22
): ColoredGeo {
  const nPts = points.length;
  const vertCount = nPts * radialSegs + (capEnds ? 2 : 0);
  const positions = new Float32Array(vertCount * 3);

  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const prevNormal = new THREE.Vector3();

  for (let i = 0; i < nPts; i++) {
    if (i === 0) {
      tangent.subVectors(points[1], points[0]).normalize();
    } else if (i === nPts - 1) {
      tangent.subVectors(points[nPts - 1], points[nPts - 2]).normalize();
    } else {
      tangent.subVectors(points[i + 1], points[i - 1]).normalize();
    }

    if (i === 0) {
      const ref = Math.abs(tangent.dot(_up)) > 0.92 ? _altUp : _up;
      normal.crossVectors(tangent, ref).normalize();
    } else {
      normal.copy(prevNormal).addScaledVector(tangent, -prevNormal.dot(tangent));
      if (normal.lengthSq() < 1e-6) {
        const ref = Math.abs(tangent.dot(_up)) > 0.92 ? _altUp : _up;
        normal.crossVectors(tangent, ref);
      }
      normal.normalize();
    }
    prevNormal.copy(normal);
    binormal.crossVectors(tangent, normal).normalize();

    const r = radii[i];
    const p = points[i];
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      const idx = (i * radialSegs + s) * 3;
      positions[idx] = p.x + normal.x * ca + binormal.x * sa;
      positions[idx + 1] = p.y + normal.y * ca + binormal.y * sa;
      positions[idx + 2] = p.z + normal.z * ca + binormal.z * sa;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * radialSegs;
    const rowB = (i + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      indices.push(rowA + s, rowB + s, rowB + sn, rowA + s, rowB + sn, rowA + sn);
    }
  }

  if (capEnds) {
    const startIdx = nPts * radialSegs;
    const endIdx = startIdx + 1;
    positions[startIdx * 3] = points[0].x;
    positions[startIdx * 3 + 1] = points[0].y;
    positions[startIdx * 3 + 2] = points[0].z;
    positions[endIdx * 3] = points[nPts - 1].x;
    positions[endIdx * 3 + 1] = points[nPts - 1].y;
    positions[endIdx * 3 + 2] = points[nPts - 1].z;
    const lastRow = (nPts - 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      indices.push(startIdx, s, sn);
      indices.push(endIdx, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  return preparePart(indexed, colorOrMapper, undefined, shadingContrast);
}

/**
 * Builds a thick double-sided sculpted cloth panel hanging from y = 0 down to y = -height,
 * spanning x in [-width/2, +width/2], with organic fabric folds, optional tailored silhouette,
 * and rich per-vertex woven/batik color mapping.
 */
function buildSculptedGarment(
  width: number,
  height: number,
  segX: number,
  segY: number,
  thickness: number,
  pleatFreq: number,
  pleatAmp: number,
  profileX: (u: number, v: number) => number,
  colorAtUV: (u: number, v: number, ny: number, out: THREE.Color) => void
): ColoredGeo {
  // u in [-1, 1] across width; v in [0, 1] from top rope (0) down to bottom hem (1)
  const cols = segX + 1;
  const rows = segY + 1;
  const sideVerts = cols * rows;
  const positions = new Float32Array(sideVerts * 2 * 3);
  const uvs = new Float32Array(sideVerts * 2 * 2);

  for (let j = 0; j < rows; j++) {
    const v = j / segY;
    const y = -v * height;
    // Slight wind billow curve peaking around lower-middle
    const billow = Math.sin(v * Math.PI) * 0.14;
    const pleatScale = 0.25 + 0.75 * Math.pow(v, 0.8);

    for (let i = 0; i < cols; i++) {
      const u = (i / segX) * 2 - 1;
      const x = profileX(u, v) * (width * 0.5);
      const pleat =
        Math.sin(u * pleatFreq * Math.PI + v * 0.8) * pleatAmp * pleatScale +
        Math.cos(u * pleatFreq * 1.9 * Math.PI) * pleatAmp * 0.28 * pleatScale;
      const zCenter = billow + pleat;

      const idxFront = j * cols + i;
      const idxBack = sideVerts + idxFront;

      positions[idxFront * 3] = x;
      positions[idxFront * 3 + 1] = y;
      positions[idxFront * 3 + 2] = zCenter + thickness * 0.5;
      uvs[idxFront * 2] = u;
      uvs[idxFront * 2 + 1] = v;

      positions[idxBack * 3] = x;
      positions[idxBack * 3 + 1] = y;
      positions[idxBack * 3 + 2] = zCenter - thickness * 0.5;
      uvs[idxBack * 2] = u;
      uvs[idxBack * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  // Front face (+Z outward) and Back face (-Z outward)
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Front (+Z)
      indices.push(a, c, d, a, d, b);
      // Back (-Z)
      const ba = sideVerts + a;
      const bb = sideVerts + b;
      const bc = sideVerts + c;
      const bd = sideVerts + d;
      indices.push(ba, bd, bc, ba, bb, bd);
    }
  }
  // Stitch perimeter edges so garment has crisp cloth thickness along hems & sides
  for (let i = 0; i < segX; i++) {
    // Top edge
    const t0 = i;
    const t1 = i + 1;
    indices.push(t0, t1, sideVerts + t1, t0, sideVerts + t1, sideVerts + t0);
    // Bottom hem edge
    const b0 = segY * cols + i;
    const b1 = b0 + 1;
    indices.push(b0, sideVerts + b1, b1, b0, sideVerts + b0, sideVerts + b1);
  }
  for (let j = 0; j < segY; j++) {
    // Left edge
    const l0 = j * cols;
    const l1 = l0 + cols;
    indices.push(l0, sideVerts + l1, l1, l0, sideVerts + l0, sideVerts + l1);
    // Right edge
    const r0 = j * cols + segX;
    const r1 = r0 + cols;
    indices.push(r0, r1, sideVerts + r1, r0, sideVerts + r1, sideVerts + r0);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();

  const norm = indexed.getAttribute('normal');
  const totalV = sideVerts * 2;
  const colors = new Float32Array(totalV * 3);
  for (let i = 0; i < totalV; i++) {
    colorAtUV(uvs[i * 2], uvs[i * 2 + 1], norm.getY(i), _tmpColor);
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }
  indexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return { geometry: nonIndexed };
}

// ============================================================================
// 2. OBSTACLE A — TROPICAL LAUNDRY ROPE & CLOTHES (4 DRAWS PER OBSTACLE)
// ============================================================================

const CLOTH_THEMES = [
  // Variant 0 (d=66): Batik sarong + Coral hibiscus shirt + Turquoise striped towel
  {
    garments: ['sarong', 'shirt', 'towel'] as const,
    c1: new THREE.Color(0x1f4e8c), // Deep batik indigo
    c1b: new THREE.Color(0xf4b63d), // Batik soga gold
    c2: new THREE.Color(0xe9503d), // Hibiscus coral
    c2b: new THREE.Color(0xfdf2d5), // Tropical cream floral
    c3: new THREE.Color(0x1da89c), // Tropical turquoise
    c3b: new THREE.Color(0xf8ca46), // Mango stripe
  },
  // Variant 1 (d=295): Saffron kebaya tunic + Emerald batik sarong + Magenta beach towel
  {
    garments: ['shirt', 'towel', 'sarong'] as const,
    c1: new THREE.Color(0x1c7d63), // Kampung emerald batik
    c1b: new THREE.Color(0xf8cf57), // Gold diamond motif
    c2: new THREE.Color(0xf29f24), // Marigold saffron shirt
    c2b: new THREE.Color(0x1e5c78), // Teal trim
    c3: new THREE.Color(0xd93f7a), // Bougainvillea magenta
    c3b: new THREE.Color(0xfef1d0), // Warm cream stripe
  },
  // Variant 2 (d=457): Turquoise island tunic + Crimson batik kain + Sunshine towel
  {
    garments: ['towel', 'sarong', 'shirt'] as const,
    c1: new THREE.Color(0xb8293d), // Royal crimson batik
    c1b: new THREE.Color(0xf5c451), // Gold motif
    c2: new THREE.Color(0x2198a6), // Lagoon teal shirt
    c2b: new THREE.Color(0xffdf78), // Sunburst print
    c3: new THREE.Color(0xf07a2c), // Papaya orange towel
    c3b: new THREE.Color(0xfef3d8), // Cream stripe
  },
];

import {windMaterial} from './breeze'
function buildClothObstacle(
  h: Hazard,
  variantIdx: number,
  matteMat: THREE.MeshStandardMaterial
): ObstacleController {
  const { p, q } = frame(h.d);
  const root = new THREE.Group();
  root.position.copy(p);
  root.quaternion.copy(q);

  const theme = CLOTH_THEMES[variantIdx % CLOTH_THEMES.length];
  const ropeY = h.y + h.h; // Top edge of hitbox where clothes clip onto rope
  const fullW = h.w * 2;
  const fullH = h.h * 2;
  const poleX = 8.7; // Outside corridor (±6)

  // ---- DRAW 1: Static Bamboo Poles, Rattan Wraps, Clothesline Rope & Clothespins ----
  const staticParts: ColoredGeo[] = [];
  const bambooMain = new THREE.Color(0x8fa349);
  const bambooGold = new THREE.Color(0xb9ab52);
  const bambooNode = new THREE.Color(0x5d6e2e);
  const bambooLeaf = new THREE.Color(0x3f8f43);
  const ropeCol = new THREE.Color(0xd9c293);
  const pinWood = new THREE.Color(0xc98a4b);
  const pinMetal = new THREE.Color(0xaab5bd);
  const tieRattan = new THREE.Color(0x7c4f28);

  const poleTopY = ropeY + 1.55;

  for (const side of [-1, 1] as const) {
    const px = side * poleX;
    const gY = groundLocalY(p, q, px, 0) - 0.9;
    const poleH = poleTopY - gY;

    // Slightly curved segmented bamboo pole
    const segs = 10;
    const pts: THREE.Vector3[] = [];
    const rads: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = lerp(gY, poleTopY, t);
      const bow = Math.sin(t * Math.PI) * 0.22 * -side;
      pts.push(new THREE.Vector3(px + bow, y, 0));
      rads.push(lerp(0.24, 0.15, t));
    }
    staticParts.push(
      buildTube(
        pts,
        rads,
        8,
        (_x, y, _z, _nx, ny, _nz, out) => {
          const t = clamp((y - gY) / poleH, 0, 1);
          _tmpColorB.copy(bambooMain).lerp(bambooGold, t * 0.55);
          shadeColor(_tmpColorB, ny, out, 0.26);
        },
        true
      )
    );

    // Bamboo culm node rings along the pole
    for (let n = 1; n < 7; n++) {
      const t = n / 7;
      const nyPos = lerp(gY + 1.2, poleTopY - 0.3, t);
      const bow = Math.sin(t * Math.PI) * 0.22 * -side;
      const r = lerp(0.25, 0.17, t);
      staticParts.push(
        preparePart(
          new THREE.TorusGeometry(r, 0.045, 5, 10),
          bambooNode,
          makeTransform(px + bow, nyPos, 0, Math.PI * 0.5, 0, 0)
        )
      );
    }

    // Rattan rope-tie wrap near pole top where line attaches
    const tieY = ropeY + 0.82;
    const tTie = clamp((tieY - gY) / poleH, 0, 1);
    const bowTie = Math.sin(tTie * Math.PI) * 0.22 * -side;
    staticParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.21, 0.22, 0.34, 8),
        tieRattan,
        makeTransform(px + bowTie, tieY, 0)
      )
    );

    // Decorative bamboo leaves sprouting from the very top (well above corridor)
    for (let lf = 0; lf < 3; lf++) {
      const ang = (lf - 1) * 0.55 + side * 0.3;
      staticParts.push(
        preparePart(
          new THREE.ConeGeometry(0.18, 1.05, 5),
          bambooLeaf,
          makeTransform(
            px - side * 0.32 * (lf + 0.4),
            poleTopY + 0.28 + lf * 0.12,
            (lf - 1) * 0.18,
            0.2 * (lf - 1),
            0,
            side * (0.75 + lf * 0.22) + ang * 0.25,
            1.2,
            1,
            0.25
          )
        )
      );
    }
  }

  // Clothesline rope: smoothly sags from pole tie points down to exact ropeY across garment span
  const ropePts: THREE.Vector3[] = [];
  const ropeRads: number[] = [];
  const ropeSteps = 22;
  const gMinX = h.x - h.w;
  const gMaxX = h.x + h.w;
  const tieY = ropeY + 0.82;

  const ropeYAtX = (rx: number): number => {
    if (rx >= gMinX && rx <= gMaxX) {
      // Gentle micro-sag across garment span, anchored right at ropeY
      const u = (rx - h.x) / h.w;
      return ropeY - (1 - u * u) * 0.08;
    }
    if (rx < gMinX) {
      const t = clamp((gMinX - rx) / (gMinX - -poleX), 0, 1);
      return lerp(ropeY, tieY, t * t * 0.65 + t * 0.35);
    }
    const t = clamp((rx - gMaxX) / (poleX - gMaxX), 0, 1);
    return lerp(ropeY, tieY, t * t * 0.65 + t * 0.35);
  };

  for (let i = 0; i <= ropeSteps; i++) {
    const t = i / ropeSteps;
    const rx = lerp(-poleX, poleX, t);
    ropePts.push(new THREE.Vector3(rx, ropeYAtX(rx), 0));
    ropeRads.push(0.055);
  }
  staticParts.push(buildTube(ropePts, ropeRads, 6, ropeCol, true, 0.18));

  // ---- DRAWS 2, 3, 4: Three Independent Swaying Tropical Garments ----
  // Width allocation tightly covers [-h.w, +h.w] centered at h.x
  const gap = 0.07;
  const weights = [0.35, 0.34, 0.31];
  const usableW = fullW - gap * 2;
  const garmentPivots: { pivot: THREE.Group; phase: number; amp: number }[] = [];

  let cursorX = h.x - h.w;
  for (let gIdx = 0; gIdx < 3; gIdx++) {
    const gw = usableW * weights[gIdx];
    const centerX = cursorX + gw * 0.5;
    const topY = ropeYAtX(centerX);
    // Exact hang height down to bottom of hitbox (h.y - h.h)
    const gh = topY - (h.y - h.h);
    cursorX += gw + gap;

    // Add 2 wooden clothespins to static mesh right where garment clips to the rope
    for (const ps of [-1, 1]) {
      const pinX = centerX + ps * gw * 0.34;
      const pinY = ropeYAtX(pinX);
      staticParts.push(
        preparePart(
          new THREE.BoxGeometry(0.11, 0.34, 0.16),
          pinWood,
          makeTransform(pinX, pinY + 0.07, 0, 0, 0, ps * 0.08)
        ),
        preparePart(
          new THREE.BoxGeometry(0.13, 0.07, 0.18),
          pinMetal,
          makeTransform(pinX, pinY + 0.06, 0)
        )
      );
    }

    const kind = theme.garments[gIdx];
    const garmentParts: ColoredGeo[] = [];

    if (kind === 'sarong') {
      // Southeast Asian Batik Sarong / Kain Panjang with diamond kawung motif & bright gold border hem
      garmentParts.push(
        buildSculptedGarment(
          gw,
          gh,
          12,
          14,
          0.09,
          2.6,
          0.14,
          (u, v) => u * (0.98 + 0.03 * v),
          (u, v, ny, out) => {
            const border = v > 0.87 || v < 0.07;
            const stripe = Math.abs(v - 0.83) < 0.025 || Math.abs(v - 0.11) < 0.02;
            const d1 = Math.abs(((u * 3.5 + v * 4.5 + 8) % 1) - 0.5);
            const d2 = Math.abs(((u * 3.5 - v * 4.5 + 8) % 1) - 0.5);
            const diamond = Math.abs(d1 + d2 - 0.5) < 0.12;
            const dot = d1 < 0.14 && d2 < 0.14;

            if (border || stripe) {
              _tmpColorB.copy(theme.c1b);
            } else if (diamond || dot) {
              _tmpColorB.copy(theme.c1b).lerp(theme.c2b, dot ? 0.65 : 0.25);
            } else {
              _tmpColorB.copy(theme.c1);
            }
            shadeColor(_tmpColorB, ny, out, 0.24);
          }
        )
      );
    } else if (kind === 'shirt') {
      // Vibrant Tropical Batik/Aloha Shirt with sculpted flared shoulders/sleeves, collar & button placket
      garmentParts.push(
        buildSculptedGarment(
          gw,
          gh,
          14,
          14,
          0.11,
          2.2,
          0.12,
          (u, v) => {
            // Wider across shoulders/short-sleeves (v in 0.08..0.44), crisp tailored body below
            const sleeveFlare = v > 0.06 && v < 0.44 ? 1.03 : 0.94 + 0.04 * v;
            return u * sleeveFlare;
          },
          (u, v, ny, out) => {
            const isPlacket = Math.abs(u) < 0.085 && v > 0.12;
            const isCollar = v < 0.13 && Math.abs(u) < 0.34;
            const isHem = v > 0.9;
            // Tropical floral / hibiscus polka-blossom pattern
            const fx = ((u * 2.8 + 4) % 1) - 0.5;
            const fy = ((v * 3.4 + 4) % 1) - 0.5;
            const dist = Math.hypot(fx, fy);
            const ang = Math.atan2(fy, fx);
            const petal = 0.26 + 0.09 * Math.sin(ang * 5);
            const isFlower = dist < petal && v > 0.15 && v < 0.88;

            if (isCollar || isPlacket) {
              _tmpColorB.copy(theme.c2b);
            } else if (isHem) {
              _tmpColorB.copy(theme.c2b).lerp(theme.c2, 0.3);
            } else if (isFlower) {
              _tmpColorB.copy(dist < 0.09 ? theme.c1b : theme.c2b);
            } else {
              _tmpColorB.copy(theme.c2);
            }
            shadeColor(_tmpColorB, ny, out, 0.24);
          }
        )
      );
    } else {
      // Plush Striped Tropical Towel with bright color-block bands & high-contrast cream/gold hem
      garmentParts.push(
        buildSculptedGarment(
          gw,
          gh,
          10,
          14,
          0.1,
          3.1,
          0.15,
          (u, v) => u * (0.99 + 0.02 * Math.sin(v * Math.PI)),
          (u, v, ny, out) => {
            const band = Math.floor(v * 8);
            const isHem = v > 0.89 || v < 0.06;
            const isAccent = band === 1 || band === 4 || band === 6;
            const isPinstripe = Math.abs((v * 8) % 1 - 0.5) > 0.42;
            const edgeTrim = Math.abs(u) > 0.9;

            if (isHem || edgeTrim) {
              _tmpColorB.copy(theme.c3b);
            } else if (isPinstripe) {
              _tmpColorB.copy(theme.c2b);
            } else if (isAccent) {
              _tmpColorB.copy(theme.c3b).lerp(theme.c2, 0.28);
            } else {
              _tmpColorB.copy(theme.c3);
            }
            shadeColor(_tmpColorB, ny, out, 0.24);
          }
        )
      );
    }

    const pivot = new THREE.Group();
    pivot.position.set(centerX, topY, 0);
    const mesh = new THREE.Mesh(mergeParts(garmentParts), windMaterial(matteMat,true));
    pivot.add(mesh);
    root.add(pivot);

    garmentPivots.push({
      pivot,
      phase: h.d * 0.13 + gIdx * 1.45,
      amp: 0.11 + (gIdx % 2) * 0.035,
    });
  }

  root.add(new THREE.Mesh(mergeParts(staticParts), matteMat));

  return {
    hazard: h,
    root,
    update(time: number) {
      for (let i = 0; i < garmentPivots.length; i++) {
        const g = garmentPivots[i];
        const w = time * 2.4 + g.phase;
        // Billow gently in Z around rope pivot — preserves exact X/Y hitbox silhouette!
        g.pivot.rotation.x = Math.sin(w) * g.amp + Math.sin(w * 2.1) * 0.035;
        g.pivot.rotation.y = Math.cos(w * 0.85) * 0.045;
      }
    },
  };
}

// ============================================================================
// 3. OBSTACLE B — GIANT STYLIZED HUMAN WITH SWATTING HAND (6 DRAWS)
// ============================================================================

const HUMAN_THEMES = [
  // Variant 0 (d=127, right side): Pak Budi — tropical turquoise/gold striped tee, straw hat, mustache
  {
    skin: new THREE.Color(0xd89368),
    skinBlush: new THREE.Color(0xe37c62),
    skinShadow: new THREE.Color(0xa96544),
    shirtA: new THREE.Color(0x1a968e),
    shirtB: new THREE.Color(0xf6c445),
    bottoms: new THREE.Color(0x283e63),
    hair: new THREE.Color(0x231d21),
    accent: new THREE.Color(0xe34b3b),
    hatStraw: new THREE.Color(0xe8c474),
    hasHat: true,
    hasMustache: true,
  },
  // Variant 1 (d=404, left side): Bu Sari — coral hibiscus floral blouse, emerald apron, hair bun + marigold pin
  {
    skin: new THREE.Color(0xdc996f),
    skinBlush: new THREE.Color(0xe67c6a),
    skinShadow: new THREE.Color(0xae6c4a),
    shirtA: new THREE.Color(0xe65143),
    shirtB: new THREE.Color(0xfde8c2),
    bottoms: new THREE.Color(0x1f7b5e),
    hair: new THREE.Color(0x1f1a1f),
    accent: new THREE.Color(0xf8be2a),
    hatStraw: new THREE.Color(0xf8be2a),
    hasHat: false,
    hasMustache: false,
  },
];

/**
 * Builds an expressive sculpted stylized giant hand centered at (0, 0, 0),
 * accurately spanning [-w, +w] in X and [-h, +h] in Y, palm facing +Z toward approaching racer.
 * Wrist attaches on the +side*w edge; fingers extend toward -side*w; thumb rises toward +Y.
 */
function buildSwattingHandGeo(
  w: number,
  h: number,
  side: number,
  theme: (typeof HUMAN_THEMES)[number]
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];
  const depth = Math.min(w, h) * 0.34;
  const nailCol = new THREE.Color(0xf6d8c4);
  const slapGlow = new THREE.Color(0xf3986e);
  const wristBand = theme.skin;

  // 1. Sculpted rounded palm centered slightly toward wrist (+side * 0.22 * w)
  const palmCenterX = side * w * 0.26;
  const palmW = w * 0.49;
  const palmH = h * 0.66;
  parts.push(
    preparePart(
      new THREE.SphereGeometry(1, 14, 10),
      (x, y, z, _nx, ny, nz, out) => {
        // Warm rosy palm center facing +Z so oncoming players immediately read the open hand
        const palmFace = clamp(nz, 0, 1);
        const distC = Math.hypot((x - palmCenterX) / palmW, y / palmH);
        const blush = palmFace * clamp(1 - distC * 0.9, 0, 1);
        _tmpColorB.copy(theme.skin).lerp(theme.skinBlush, blush * 0.65);
        shadeColor(_tmpColorB, ny, out, 0.24);
      },
      makeTransform(palmCenterX, -h * 0.08, 0, 0, 0, 0, palmW, palmH, depth * 0.72)
    )
  );

  // The heel overlaps the wrist through the full range of wrist flexion.
  parts.push(preparePart(new THREE.SphereGeometry(1,12,8),wristBand,
    makeTransform(side*w*.67,-h*.085,-depth*.08,0,0,0,.35*w,.38*h,.84*depth)))
  parts.push(preparePart(new THREE.SphereGeometry(1,10,7),theme.skin,
    makeTransform(side*w*.43,h*.19,depth*.23,0,0,side*.4,.22*w,.385*h,.71*depth)))

  // 2. Four articulated sculpted fingers spreading toward -side * w, filling [-w, +w] x [-h, +h]
  const fingerSpecs = [
    // [rootY, tipX, tipY, radBase, radTip] (normalized to w, h)
    { ry: 0.42, tx: -0.88, ty: 0.61, rb: 0.184, rt: 0.134 }, // Index
    { ry: 0.14, tx: -1.04, ty: 0.19, rb: 0.192, rt: 0.14 }, // Middle (longest)
    { ry: -0.18, tx: -0.87, ty: -0.25, rb: 0.178, rt: 0.127 }, // Ring
    { ry: -0.48, tx: -0.59, ty: -0.65, rb: 0.153, rt: 0.112 }, // Pinky
  ];

  for (let i = 0; i < fingerSpecs.length; i++) {
    const f = fingerSpecs[i];
    const p0 = new THREE.Vector3(side * w * .09, f.ry * h, .03);
    const p1 = new THREE.Vector3(
      side * lerp(0.02, f.tx, 0.52) * w,
      lerp(f.ry, f.ty, 0.52) * h,
      depth * (.16+i*.1)
    );
    const p2 = new THREE.Vector3(side * f.tx * w*.94, f.ty * h*1.08, depth * (.45+i*.29));
    const r0 = f.rb * h;
    const r1 = lerp(f.rb, f.rt, 0.5) * h;
    const r2 = f.rt * h;

    parts.push(
      buildTube(
        [p0, p1, p2],
        [r0, r1, r2],
        8,
        (_x, _y, z, _nx, ny, nz, out) => {
          const tipWarm = clamp(nz * 0.5 + 0.5, 0, 1);
          _tmpColorB.copy(theme.skin).lerp(slapGlow, tipWarm * 0.35 + (z > 0 ? 0.1 : 0));
          shadeColor(_tmpColorB, ny, out, 0.24);
        },
        true
      )
    );

    parts.push(preparePart(new THREE.SphereGeometry(r2,9,6),theme.skin,makeTransform(p2.x,p2.y,p2.z,0,0,0)))
    parts.push(
      preparePart(
        new THREE.SphereGeometry(r2 * 0.72, 6, 5),
        nailCol,
        makeTransform(p2.x, p2.y, p2.z - r2 * 0.62, 0, 0, 0, 1.1, 0.85, 0.4)
      )
    );
  }

  // 3. Expressive sculpted thumb extending upward (+Y) to touch +h accurately!
  const thumbPts = [
    new THREE.Vector3(side * w * 0.36, h * 0.22, depth * 0.12),
    new THREE.Vector3(side * w * 0.40, h * 0.68, depth * 0.56),
    new THREE.Vector3(side * w * 0.18, h * 1.04, depth * 1.02),
  ];
  parts.push(
    buildTube(
      thumbPts,
      [h * 0.24, h * 0.2, h * 0.16],
      8,
      (_x, _y, _z, _nx, ny, _nz, out) => {
        shadeColor(theme.skin, ny, out, 0.24);
      },
      true
    )
  );
  parts.push(preparePart(new THREE.SphereGeometry(.16*h,9,6),theme.skin,makeTransform(thumbPts[2].x,thumbPts[2].y,thumbPts[2].z,0,0,0)))
  // Thumb nail
  parts.push(
    preparePart(
      new THREE.SphereGeometry(h * 0.12, 6, 5),
      nailCol,
      makeTransform(
        thumbPts[2].x,
        thumbPts[2].y + h * 0.04,
        thumbPts[2].z - h * 0.11,
        0,
        0,
        0,
        1.1,
        0.9,
        0.45
      )
    )
  );

  // Subtle palm crease lines for cartoon expressiveness
  parts.push(
    preparePart(
      new THREE.TorusGeometry(palmH * 0.45, 0.045, 4, 8, Math.PI * 0.75),
      theme.skinShadow,
      makeTransform(
        palmCenterX - side * w * 0.06,
        -h * 0.05,
        depth * 0.68,
        0,
        0,
        side > 0 ? 0.5 : 2.1
      )
    )
  );

  const merged = mergeParts(parts);
  merged.computeBoundingBox();
  if (merged.boundingBox) {
    const bb = merged.boundingBox;
    const cx = (bb.min.x + bb.max.x) * 0.5;
    const cy = (bb.min.y + bb.max.y) * 0.5;
    const hx = (bb.max.x - bb.min.x) * 0.5;
    const hy = (bb.max.y - bb.min.y) * 0.5;
    const sx = hx > 1e-4 ? w / hx : 1;
    const sy = hy > 1e-4 ? h / hy : 1;
    merged.translate(-cx, -cy, 0);
    merged.scale(sx, sy, 1);
    merged.computeBoundingSphere();
  }
  return merged;
}

/**
 * Builds a single unit-height (y in [0, 1]) sculpted arm segment with rounded joint balls at y=0 and y=1.
 */
function buildArmSegmentGeo(
  rStart: number,
  rEnd: number,
  colorStart: THREE.Color,
  colorEnd: THREE.Color,
  sleeveRatio: number
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.35, 0),
    new THREE.Vector3(0, 0.7, 0),
    new THREE.Vector3(0, 1, 0),
  ];
  parts.push(
    buildTube(
      pts,
      [rStart, lerp(rStart, rEnd, 0.32), lerp(rStart, rEnd, 0.68), rEnd],
      10,
      (_x, y, _z, _nx, ny, _nz, out) => {
        const c = y < sleeveRatio ? colorStart : colorEnd;
        shadeColor(c, ny, out, 0.24);
      },
      true
    )
  );
  // Rounded joint caps at y=0 and y=1 so elbow/shoulder never show gaps
  parts.push(
    preparePart(
      new THREE.SphereGeometry(rStart * 1.04, 8, 6),
      sleeveRatio > 0.05 ? colorStart : colorEnd,
      makeTransform(0, 0, 0, 0, 0, 0, 1, 0.22, 1)
    ),
    preparePart(
      new THREE.SphereGeometry(rEnd * 1.02, 8, 6),
      colorEnd,
      makeTransform(0, 1, 0, 0, 0, 0, 1, 0.22, 1)
    )
  );
  return mergeParts(parts);
}

/**
 * Builds the giant stylized human's expressive head (face facing +Z).
 */
function buildHumanHeadGeo(theme: (typeof HUMAN_THEMES)[number]): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];
  const sclera = new THREE.Color(0xf7f1e3);
  const pupil = new THREE.Color(0x1b1720);
  const catchlight = new THREE.Color(0xffffff);
  const mouthDark = new THREE.Color(0x5a1c22);
  const teeth = new THREE.Color(0xf6eedb);

  // Cranium + sculpted cheeks & chin
  parts.push(
    preparePart(
      new THREE.SphereGeometry(1.55, 14, 12),
      (x, y, z, _nx, ny, _nz, out) => {
        const cheek =
          Math.exp(-((Math.abs(x) - 0.78) ** 2 + (y + 0.15) ** 2 + (z - 1.05) ** 2) * 2.2);
        _tmpColorB.copy(theme.skin).lerp(theme.skinBlush, cheek * 0.55);
        shadeColor(_tmpColorB, ny, out, 0.24);
      },
      makeTransform(0, 1.45, 0, 0, 0, 0, 0.96, 1.08, 0.98)
    )
  );

  // Neck cylinder connecting cleanly into collar
  parts.push(
    preparePart(
      new THREE.CylinderGeometry(0.68, 0.82, 1.1, 10),
      theme.skinShadow,
      makeTransform(0, 0.18, -0.05)
    )
  );

  // Sculpted ears
  for (const s of [-1, 1]) {
    parts.push(
      preparePart(
        new THREE.SphereGeometry(0.42, 8, 6),
        theme.skin,
        makeTransform(s * 1.46, 1.38, -0.08, 0, 0, s * -0.15, 0.55, 1.15, 0.75)
      )
    );
  }

  for (const side of [-1,1]) {
    parts.push(preparePart(new THREE.SphereGeometry(.145,8,6),pupil,makeTransform(side*.54,1.64,1.405,0,side*.35,0,1,1.18,.6)),
      preparePart(new THREE.BoxGeometry(.61,.095,.1),theme.hair,makeTransform(side*.55,2.05,1.31,0,side*.38,side*.21)));
  }
  parts.push(preparePart(new THREE.SphereGeometry(.18,8,6),theme.skinBlush,makeTransform(0,1.29,1.49)),
    preparePart(new THREE.SphereGeometry(.28,10,8),mouthDark,makeTransform(0,.78,1.38,0,0,0,1.18,.85,.44)),
    preparePart(new THREE.BoxGeometry(.43,.083,.09),teeth,makeTransform(0,.91,1.46)));

  // Optional thick handlebar mustache for Uncle
  if (theme.hasMustache) {
    for (const s of [-1, 1]) {
      parts.push(
        preparePart(
          new THREE.SphereGeometry(0.28, 8, 6),
          theme.hair,
          makeTransform(s * 0.32, 1.02, 1.42, 0, 0, s * -0.28, 1.55, 0.65, 0.65)
        )
      );
    }
  }

  // Thick stylized hair cap
  parts.push(
    preparePart(
      new THREE.SphereGeometry(1.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      theme.hair,
      makeTransform(0, 1.58, -0.1, -0.25, 0, 0, 1.01, 1.02, 1.04)
    )
  );

  if (theme.hasHat) {
    // Wide woven Southeast Asian tropical straw sun hat + red batik band!
    parts.push(
      preparePart(
        new THREE.CylinderGeometry(2.65, 3.05, 0.28, 18),
        theme.hatStraw,
        makeTransform(0, 2.52, -0.05, -0.14, 0, 0)
      ),
      preparePart(
        new THREE.CylinderGeometry(1.45, 1.72, 1.1, 14),
        theme.hatStraw,
        makeTransform(0, 3.12, -0.14, -0.14, 0, 0)
      ),
      preparePart(
        new THREE.CylinderGeometry(1.74, 1.78, 0.34, 14),
        theme.accent,
        makeTransform(0, 2.74, -0.09, -0.14, 0, 0)
      )
    );
  } else {
    // Neat hair bun + bright marigold hibiscus hair ornament!
    parts.push(
      preparePart(
        new THREE.SphereGeometry(0.92, 10, 8),
        theme.hair,
        makeTransform(0, 2.92, -0.65, 0, 0, 0, 1.05, 0.92, 0.95)
      ),
      preparePart(
        new THREE.TorusGeometry(0.75, 0.16, 6, 12),
        theme.accent,
        makeTransform(0, 2.56, -0.42, 1.15, 0, 0)
      ),
      // Bright hibiscus flower tucked by ear
      preparePart(
        new THREE.DodecahedronGeometry(0.45, 0),
        theme.shirtA,
        makeTransform(1.25, 2.25, 0.45, 0.2, 0.3, 0, 1, 1, 0.5)
      ),
      preparePart(
        new THREE.SphereGeometry(0.18, 6, 5),
        theme.accent,
        makeTransform(1.36, 2.25, 0.62)
      )
    );
  }

  return mergeParts(parts);
}

/**
 * Builds the giant human's torso, legs, tropical clothing, sandals & off-arm (1 merged Mesh).
 */
function buildHumanBodyGeo(
  humanX: number,
  humanZ: number,
  groundY: number,
  side: number,
  facingYaw: number,
  theme: (typeof HUMAN_THEMES)[number]
): { geometry: THREE.BufferGeometry; neckPos: THREE.Vector3; shoulderPos: THREE.Vector3 } {
  const parts: ColoredGeo[] = [];
  const waistY = groundY + 5.2;
  const chestTopY = waistY + 4.4;
  const neckY = chestTopY + 0.35;
  const sandalCol = new THREE.Color(0x3a2d27);
  const sandalStrap = theme.accent;

  // Build body in local character space centered at (0, 0, 0) then rotate by facingYaw & translate to (humanX, 0, humanZ)
  const bodyMatrix = makeTransform(humanX, 0, humanZ, 0, facingYaw, 0);

  // 1. Sturdy sculpted torso (tropical striped shirt or hibiscus daster + collar)
  const torsoRings: LoftRing[] = [
    { z: 0, x: 0, y: waistY - 0.2, rx: 1.78, ry: 1.38, color: theme.shirtA },
    { z: 0, x: 0, y: waistY + 1.4, rx: 1.92, ry: 1.5, color: theme.shirtA },
    { z: 0, x: 0, y: waistY + 3.0, rx: 2.22, ry: 1.56, color: theme.shirtA },
    { z: 0, x: 0, y: chestTopY, rx: 2.08, ry: 1.34, color: theme.shirtA },
    { z: 0, x: 0, y: chestTopY + 0.35, rx: 0.95, ry: 0.85, color: theme.shirtB },
  ];
  // Build torso as vertical loft via tube/lathe-like stacked profile
  const torsoPts = torsoRings.map((r) => new THREE.Vector3(0, r.y ?? 0, 0));
  const torsoRads = [1.82, 1.98, 2.26, 2.12, 1.05];
  parts.push(
    buildTube(
      torsoPts,
      torsoRads,
      14,
      (x, y, z, _nx, ny, _nz, out) => {
        const v = clamp((y - waistY) / (chestTopY - waistY), 0, 1);
        if (v > 0.9) {
          _tmpColorB.copy(theme.shirtB);
        } else if (theme.hasHat) {
          // Bold horizontal tropical stripes for Uncle's polo
          const stripe = Math.floor(v * 7) % 2 === 1;
          _tmpColorB.copy(stripe ? theme.shirtB : theme.shirtA);
        } else {
          // Coral hibiscus floral top + emerald garden apron front for Auntie
          const isApron = z > 0.35 && Math.abs(x) < 1.35 && v < 0.72;
          const dot = Math.sin(x * 3.1) * Math.cos(y * 3.1) > 0.55;
          _tmpColorB.copy(isApron ? theme.bottoms : dot ? theme.shirtB : theme.shirtA);
        }
        shadeColor(_tmpColorB, ny, out, 0.24);
      },
      true
    )
  );

  // Sculpted shoulder caps
  for (const s of [-1, 1]) {
    parts.push(
      preparePart(
        new THREE.SphereGeometry(0.95, 10, 8),
        theme.shirtA,
        makeTransform(s * 2.12, chestTopY - 0.55, 0, 0, 0, 0, 1.05, 0.95, 0.95)
      )
    );
  }

  // 2. Sarong / Shorts & Sturdy Legs planted solidly onto groundY
  const kneeY = lerp(groundY, waistY, 0.48);
  // Hip / sarong skirt or shorts block
  parts.push(
    preparePart(
      new THREE.CylinderGeometry(1.9, 2.15, 2.35, 14),
      theme.bottoms,
      makeTransform(0, waistY - 1.05, 0)
    )
  );
  // Waist sash belt
  parts.push(
    preparePart(
      new THREE.TorusGeometry(1.88, 0.22, 6, 16),
      theme.accent,
      makeTransform(0, waistY + 0.02, 0, Math.PI * 0.5, 0, 0)
    )
  );

  for (const s of [-1, 1]) {
    const legX = s * 0.95;
    // Lower leg (calf)
    parts.push(
      buildTube(
        [
          new THREE.Vector3(legX, waistY - 1.8, 0),
          new THREE.Vector3(legX * 1.04, kneeY, 0.12),
          new THREE.Vector3(legX * 1.08, groundY + 0.45, 0),
        ],
        [0.72, 0.62, 0.52],
        10,
        theme.skin,
        true
      )
    );
    // Foot & flip-flop sandal planted flush on groundY
    parts.push(
      preparePart(
        new THREE.BoxGeometry(1.02, 0.34, 1.85),
        sandalCol,
        makeTransform(legX * 1.08, groundY + 0.17, 0.38)
      ),
      preparePart(
        new THREE.SphereGeometry(0.5, 8, 6),
        theme.skin,
        makeTransform(legX * 1.08, groundY + 0.42, 0.32, 0, 0, 0, 0.95, 0.65, 1.55)
      ),
      preparePart(
        new THREE.TorusGeometry(0.42, 0.09, 5, 10, Math.PI),
        sandalStrap,
        makeTransform(legX * 1.08, groundY + 0.44, 0.62, 0.3, 0, 0)
      )
    );
  }

  // 3. Relaxed off-arm (on the OUTER side away from track, i.e., +side in character local space)
  // Remember character local X: facingYaw rotates local +Z toward corridor, so outer shoulder is +side!
  const outerS = side;
  const offArmPts = [
    new THREE.Vector3(outerS * 2.18, chestTopY - 0.55, 0),
    new THREE.Vector3(outerS * 3.15, waistY + 1.65, 0.15),
    new THREE.Vector3(outerS * 2.15, waistY + 0.25, 0.55),
  ];
  parts.push(
    buildTube(
      offArmPts,
      [0.64, 0.56, 0.48],
      10,
      (_x, y, _z, _nx, ny, _nz, out) => {
        const c = y > chestTopY - 1.6 ? theme.shirtA : theme.skin;
        shadeColor(c, ny, out, 0.24);
      },
      true
    ),
    // Off-hand resting firmly on hip
    preparePart(
      new THREE.SphereGeometry(0.55, 8, 6),
      theme.skin,
      makeTransform(outerS * 2.02, waistY + 0.18, 0.68, 0, 0, 0, 1.05, 0.85, 1.1)
    )
  );

  // Transform all static body parts into obstacle-local coordinates
  const rawBody = mergeParts(parts);
  rawBody.applyMatrix4(bodyMatrix);
  rawBody.computeBoundingSphere();

  const neckPos = new THREE.Vector3(0, neckY, 0).applyMatrix4(bodyMatrix);
  // Swatting shoulder is on the INNER side (-side in character local space)
  const shoulderPos = new THREE.Vector3(-side * 2.18, chestTopY - 0.55, 0.15).applyMatrix4(bodyMatrix);

  return { geometry: rawBody, neckPos, shoulderPos };
}

function buildHandObstacle(
  h: Hazard,
  variantIdx: number,
  matteMat: THREE.MeshStandardMaterial
): ObstacleController {
  const { p, q } = frame(h.d);
  const root = new THREE.Group();
  root.position.copy(p);
  root.quaternion.copy(q);

  const side = Math.sign(h.x) || 1;
  const theme = HUMAN_THEMES[variantIdx % HUMAN_THEMES.length];

  // Giant human stands safely OUTSIDE corridor (±6) at |x| = 11.4, slightly down-track (z = -2.6),
  // turned slightly inward toward oncoming racers (+Z) so face & torso read unmistakably!
  const humanX = side * 11.5;
  const humanZ = -2.6;
  const facingYaw = -side * 0.46;
  const gY = groundLocalY(p, q, humanX, humanZ);

  // ---- DRAW 1: Static Torso, Legs, Clothing & Off-Arm ----
  const builtBody = buildHumanBodyGeo(humanX, humanZ, gY, side, facingYaw, theme);
  root.add(new THREE.Mesh(builtBody.geometry, matteMat));

  // ---- DRAW 2: Animated Expressive Head ----
  const headPivot = new THREE.Group();
  headPivot.position.copy(builtBody.neckPos);
  headPivot.rotation.y = facingYaw;
  headPivot.add(new THREE.Mesh(buildHumanHeadGeo(theme), matteMat));
  root.add(headPivot);

  // ---- DRAWS 3 & 4: Two-Bone IK Swatting Arm (Upper Arm + Forearm) ----
  const upperArmMesh = new THREE.Mesh(
    buildArmSegmentGeo(0.68, 0.56, theme.shirtA, theme.skin, 0.38),
    matteMat
  );
  upperArmMesh.position.copy(builtBody.shoulderPos);
  root.add(upperArmMesh);

  const forearmMesh = new THREE.Mesh(
    buildArmSegmentGeo(0.54, 0.44, theme.skin, theme.skin, 0),
    matteMat
  );
  root.add(forearmMesh);

  // ---- DRAW 5: Giant Swatting Hand (Accurately Centered at hazardAt(h, time)) ----
  const handMesh = new THREE.Mesh(buildSwattingHandGeo(h.w, h.h, side, theme), matteMat);
  root.add(handMesh);

  // Precompute arm lengths so 2-bone IK spans full reach range smoothly without hyperextending
  const shoulderPos = builtBody.shoulderPos;
  const poleDir = new THREE.Vector3(side * 0.72, 0.42, -0.55).normalize();

  // Compute max shoulder-to-wrist distance over the swat arc to size L1, L2 accurately
  const wristNearX = h.x + side * 2.3 + side * h.w * 0.78;
  const wristNearY = h.y + 2.4 - h.h * 0.08;
  const wristFarX = h.x - side * 2.3 + side * h.w * 0.78;
  const wristFarY = h.y - h.h * 0.08;
  const dNear = shoulderPos.distanceTo(new THREE.Vector3(wristNearX, wristNearY, -0.22));
  const dFar = shoulderPos.distanceTo(new THREE.Vector3(wristFarX, wristFarY, -0.22));
  const maxReach = Math.max(dNear, dFar) * 1.08;
  const L1 = maxReach * 0.52;
  const L2 = maxReach * 0.48;

  return {
    hazard: h,
    root,
    update(time: number) {
      const pos = hazardAt(h, time);
      const phase = time * 1.65 + h.d;
      const reach = Math.cos(phase);
      const speed = Math.abs(Math.sin(phase));

      // 1. Place giant swatting hand dead-center on exact hitbox (pos.x, pos.y, 0)
      handMesh.position.set(pos.x, pos.y, 0);
      // Dynamic wrist flick: cocks back slightly at apex, snaps through swat!
      handMesh.rotation.set(
        -.24 + .18 * speed,
        -side * (.29 - .19 * reach),
        side * (.33 - .42 * reach)
      );

      // 2. Two-bone analytical IK from shoulder -> elbow -> wrist
      _vA.set(side*h.w*.8,-h.h*.08,-.08).applyQuaternion(handMesh.quaternion).add(handMesh.position); // Wrist W
      _vB.subVectors(_vA, shoulderPos); // S -> W
      const dist = _vB.length();
      const dClamp = clamp(dist, Math.abs(L1 - L2) + 0.15, L1 + L2 - 0.04);
      _vC.copy(_vB).divideScalar(dist > 1e-4 ? dist : 1); // unit axis

      // Orthogonal pole projection
      _vD.copy(poleDir).addScaledVector(_vC, -poleDir.dot(_vC));
      if (_vD.lengthSq() < 1e-5) _vD.set(0, 1, 0);
      _vD.normalize();

      const along = (L1 * L1 - L2 * L2 + dClamp * dClamp) / (2 * dClamp);
      const perpLen = Math.sqrt(Math.max(0, L1 * L1 - along * along));

      // Elbow E = S + axis * along + perp * perpLen
      _vE.copy(shoulderPos).addScaledVector(_vC, along).addScaledVector(_vD, perpLen);

      // Orient upper arm S -> E
      _vF.subVectors(_vE, shoulderPos);
      const len1 = _vF.length();
      _vF.divideScalar(len1 > 1e-4 ? len1 : 1);
      upperArmMesh.quaternion.setFromUnitVectors(_up, _vF);
      upperArmMesh.scale.set(1, len1, 1);

      // Orient forearm E -> W
      forearmMesh.position.copy(_vE);
      _vF.subVectors(_vA, _vE);
      const len2 = _vF.length();
      _vF.divideScalar(len2 > 1e-4 ? len2 : 1);
      forearmMesh.quaternion.setFromUnitVectors(_up, _vF);
      forearmMesh.scale.set(1, len2, 1);

      // 3. Expressive head tracks the swatting hand!
      headPivot.rotation.set(
        -0.12 * reach + 0.04 * speed,
        facingYaw - side * (0.28 + 0.24 * reach),
        side * 0.09 * reach
      );

    },
  };
}

// ============================================================================
// 4. OBSTACLE C — COLORFUL TROPICAL FANS (3–4 DRAWS PER OBSTACLE)
// ============================================================================

const FAN_THEMES = [
  // Variant 0 (d=184, wide dual-rotor): Retro Hibiscus Coral & Cream veranda housing, mango + turquoise blades
  {
    body: new THREE.Color(0xe65345),
    trim: new THREE.Color(0xf8edd3),
    bladeA: new THREE.Color(0xf8b62a),
    bladeB: new THREE.Color(0x1db4a6),
    cage: new THREE.Color(0xdce5ec),
    base: new THREE.Color(0xc93b32),
  },
  // Variant 1 (d=346, round pedestal): Mint-Turquoise retro cage & body, vibrant Coral-Red blades
  {
    body: new THREE.Color(0x20a89b),
    trim: new THREE.Color(0xf7ecd0),
    bladeA: new THREE.Color(0xf04d3a),
    bladeB: new THREE.Color(0xffb538),
    cage: new THREE.Color(0xe6f0ef),
    base: new THREE.Color(0x167a73),
  },
  // Variant 2 (d=505, round pedestal): Mango-Gold & Cobalt retro fan, electric Lagoon-Teal blades
  {
    body: new THREE.Color(0xf2a524),
    trim: new THREE.Color(0x1d4e89),
    bladeA: new THREE.Color(0x17b0c2),
    bladeB: new THREE.Color(0xfcf0d2),
    cage: new THREE.Color(0xedf2f5),
    base: new THREE.Color(0x1d4e89),
  },
];

/**
 * Builds a lush 4-blade retro broad-paddle propeller centered at (0, 0, 0) of radius R.
 */
function buildFanRotorGeo(
  radius: number,
  bladeColor: THREE.Color,
  tipColor: THREE.Color,
  hubColor: THREE.Color
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];

  // Rounded spinner hub
  parts.push(
    preparePart(
      new THREE.CylinderGeometry(radius * 0.16, radius * 0.21, radius * 0.28, 12),
      hubColor,
      makeTransform(0, 0, 0.04, Math.PI * 0.5, 0, 0)
    ),
    preparePart(
      new THREE.SphereGeometry(radius * 0.16, 10, 8),
      tipColor,
      makeTransform(0, 0, radius * 0.14, 0, 0, 0, 1, 1, 0.65)
    )
  );

  // 4 broad kidney-shaped retro tropical plastic fan blades pitched at 24°
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, radius * 0.15);
  bladeShape.bezierCurveTo(
    radius * 0.34,
    radius * 0.24,
    radius * 0.46,
    radius * 0.68,
    radius * 0.16,
    radius * 0.94
  );
  bladeShape.bezierCurveTo(
    -radius * 0.04,
    radius * 0.99,
    -radius * 0.32,
    radius * 0.86,
    -radius * 0.28,
    radius * 0.54
  );
  bladeShape.bezierCurveTo(
    -radius * 0.24,
    radius * 0.34,
    -radius * 0.1,
    radius * 0.2,
    0,
    radius * 0.15
  );

  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2;
    const extrude = new THREE.ExtrudeGeometry(bladeShape, {
      depth: radius * 0.045,
      bevelEnabled: false,
      curveSegments: 8,
    });
    // Pitch each blade around its radial axis, then rotate into slot
    const mPitch = makeTransform(0, 0, -radius * 0.02, 0, 0.42, 0);
    const mRot = makeTransform(0, 0, 0, 0, 0, ang);
    mRot.multiply(mPitch);

    parts.push(
      preparePart(
        extrude,
        (x, y, _z, _nx, ny, _nz, out) => {
          const rNorm = clamp(Math.hypot(x, y) / radius, 0, 1);
          _tmpColorB.copy(bladeColor).lerp(tipColor, rNorm > 0.78 ? (rNorm - 0.78) * 3.2 : 0);
          shadeColor(_tmpColorB, ny, out, 0.22);
        },
        mRot
      )
    );
  }

  return mergeParts(parts);
}

/**
 * Adds a circular wire guard cage + center medallion badge to `parts` centered at (cx, cy, 0).
 */
function appendFanCage(
  parts: ColoredGeo[],
  cx: number,
  cy: number,
  radius: number,
  rimColor: THREE.Color,
  cageColor: THREE.Color,
  badgeColor: THREE.Color,
  accentColor: THREE.Color
): void {
  // Bold outer colored bezel ring matching exact radius!
  parts.push(
    preparePart(
      new THREE.TorusGeometry(radius - 0.075, 0.085, 8, 28),
      rimColor,
      makeTransform(cx, cy, 0.04)
    )
  );

  // Concentric wire guard rings (domed forward slightly in +Z)
  const ringSpecs = [
    { frac: 0.78, z: 0.24, tube: 0.032 },
    { frac: 0.54, z: 0.34, tube: 0.028 },
    { frac: 0.3, z: 0.4, tube: 0.028 },
  ];
  for (const rs of ringSpecs) {
    parts.push(
      preparePart(
        new THREE.TorusGeometry(radius * rs.frac, rs.tube, 5, 22),
        cageColor,
        makeTransform(cx, cy, rs.z)
      )
    );
  }

  // 12 radial wire guard spokes curving from outer rim to front badge
  const spokes = 12;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    parts.push(
      buildTube(
        [
          new THREE.Vector3(cx + ca * (radius - 0.08), cy + sa * (radius - 0.08), 0.05),
          new THREE.Vector3(cx + ca * radius * 0.68, cy + sa * radius * 0.68, 0.29),
          new THREE.Vector3(cx + ca * radius * 0.22, cy + sa * radius * 0.22, 0.42),
        ],
        [0.026, 0.024, 0.024],
        4,
        cageColor,
        false,
        0.18
      )
    );
  }

  // Front center logo medallion badge
  parts.push(
    preparePart(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.24, 0.1, 14),
      badgeColor,
      makeTransform(cx, cy, 0.42, Math.PI * 0.5, 0, 0)
    ),
    preparePart(
      new THREE.TorusGeometry(radius * 0.16, 0.032, 5, 14),
      accentColor,
      makeTransform(cx, cy, 0.48)
    )
  );

  // Rear protective cage dome + sculpted teardrop motor housing
  parts.push(
    preparePart(
      new THREE.TorusGeometry(radius * 0.72, 0.03, 5, 18),
      cageColor,
      makeTransform(cx, cy, -0.22)
    ),
    preparePart(
      new THREE.CylinderGeometry(radius * 0.32, radius * 0.22, radius * 0.68, 12),
      rimColor,
      makeTransform(cx, cy, -radius * 0.42, Math.PI * 0.5, 0, 0)
    ),
    preparePart(
      new THREE.SphereGeometry(radius * 0.22, 10, 8),
      accentColor,
      makeTransform(cx, cy, -radius * 0.76, 0, 0, 0, 1, 1, 0.8)
    )
  );
}

/**
 * Builds translucent swirling wind-gust ribbons projecting forward (+Z) from a fan rotor.
 */
function buildWindStreaksGeo(
  centers: { x: number; y: number; r: number }[]
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];
  const windLight = new THREE.Color(0xffffff);
  const windWarm = new THREE.Color(0xdaf7ff);

  for (const c of centers) {
    for (let s = 0; s < 3; s++) {
      const baseA = (s / 3) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const rads: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const a = baseA + t * 1.45;
        const rr = c.r * (0.48 + 0.34 * t);
        pts.push(
          new THREE.Vector3(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr, 0.45 + t * 1.65)
        );
        rads.push(Math.sin(t * Math.PI) * 0.065 + 0.012);
      }
      parts.push(
        buildTube(
          pts,
          rads,
          4,
          (_x, _y, z, _nx, _ny, _nz, out) => {
            out.copy(windLight).lerp(windWarm, clamp(z * 0.45, 0, 1));
          },
          false,
          0
        )
      );
    }
  }
  return mergeParts(parts);
}

function buildFanObstacle(
  h: Hazard,
  variantIdx: number,
  satinMat: THREE.MeshStandardMaterial
): ObstacleController {
  const { p, q } = frame(h.d);
  const root = new THREE.Group();
  root.position.copy(p);
  root.quaternion.copy(q);

  const theme = FAN_THEMES[variantIdx % FAN_THEMES.length];
  const headCenter = new THREE.Group();
  headCenter.position.set(h.x, h.y, 0);
  root.add(headCenter);

  const gY = groundLocalY(p, q, h.x, 0) - h.y;
  const staticParts: ColoredGeo[] = [];
  const rotors: { mesh: THREE.Mesh; speed: number; phase: number }[] = [];
  const windCenters: { x: number; y: number; r: number }[] = [];

  const isWideDual = h.w / h.h > 1.2;

  if (isWideDual) {
    // Wide Retro Dual-Rotor Tropical Veranda Fan (d=184: w=2.5, h=1.6 => exact 5.0 x 3.2 frame!)
    const fw = h.w;
    const fh = h.h;
    const frameDepth = 0.72;
    const borderT = 0.24;

    // Outer retro rounded box housing matching [-w, +w] x [-h, +h] accurately
    staticParts.push(
      // Top & bottom bars
      preparePart(
        new THREE.BoxGeometry(fw * 2 - 0.2, borderT, frameDepth),
        theme.body,
        makeTransform(0, fh - borderT * 0.5, -0.05)
      ),
      preparePart(
        new THREE.BoxGeometry(fw * 2 - 0.2, borderT, frameDepth),
        theme.body,
        makeTransform(0, -fh + borderT * 0.5, -0.05)
      ),
      // Left & right side bars
      preparePart(
        new THREE.BoxGeometry(borderT, fh * 2 - 0.2, frameDepth),
        theme.body,
        makeTransform(-fw + borderT * 0.5, 0, -0.05)
      ),
      preparePart(
        new THREE.BoxGeometry(borderT, fh * 2 - 0.2, frameDepth),
        theme.body,
        makeTransform(fw - borderT * 0.5, 0, -0.05)
      ),
      // Cream retro center divider & speed-dial panel
      preparePart(
        new THREE.BoxGeometry(0.36, fh * 2 - borderT * 1.6, frameDepth * 0.92),
        theme.trim,
        makeTransform(0, 0, -0.04)
      )
    );
    // 4 rounded corner bosses & 3 retro speed-dial buttons on center strip
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        staticParts.push(
          preparePart(
            new THREE.CylinderGeometry(borderT * 0.6, borderT * 0.6, frameDepth, 8),
            theme.trim,
            makeTransform(sx * (fw - borderT * 0.55), sy * (fh - borderT * 0.55), -0.05, Math.PI * 0.5, 0, 0)
          )
        );
      }
    }
    const dialCols = [theme.bladeA, theme.bladeB, theme.body];
    for (let d = 0; d < 3; d++) {
      staticParts.push(
        preparePart(
          new THREE.CylinderGeometry(0.11, 0.12, 0.14, 10),
          dialCols[d],
          makeTransform(0, (d - 1) * 0.45, frameDepth * 0.44, Math.PI * 0.5, 0, 0)
        )
      );
    }

    // Twin circular cages & counter-rotating colorful rotors inside the wide housing
    const rDual = Math.min(fh - borderT * 0.95, fw * 0.46);
    const offsetX = fw * 0.48;
    for (const side of [-1, 1] as const) {
      const cx = side * offsetX;
      appendFanCage(
        staticParts,
        cx,
        0,
        rDual,
        theme.body,
        theme.cage,
        theme.trim,
        side < 0 ? theme.bladeA : theme.bladeB
      );
      const bladeCol = side < 0 ? theme.bladeA : theme.bladeB;
      const tipCol = theme.trim;
      const rotorMesh = new THREE.Mesh(
        buildFanRotorGeo(rDual * 0.88, bladeCol, tipCol, theme.base),
        satinMat
      );
      rotorMesh.position.set(cx, 0, 0.04);
      headCenter.add(rotorMesh);
      rotors.push({ mesh: rotorMesh, speed: side * 14.2, phase: h.d + side });
      windCenters.push({ x: cx, y: 0, r: rDual * 0.85 });
    }

    // Sturdy retro tubular veranda stand legs dropping straight from bottom (-fh) to ground (gY)
    const legH = Math.max(0.4, -fh - gY);
    for (const sx of [-1, 1]) {
      const lx = sx * (fw * 0.62);
      staticParts.push(
        preparePart(
          new THREE.CylinderGeometry(0.12, 0.14, legH + 0.3, 8),
          theme.cage,
          makeTransform(lx, -fh - legH * 0.5, -0.1)
        ),
        preparePart(
          new THREE.BoxGeometry(0.55, 0.24, 1.85),
          theme.base,
          makeTransform(lx, gY + 0.12, -0.1)
        )
      );
    }
    // Cross-brace bar on ground
    staticParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.1, 0.1, fw * 1.24, 8),
        theme.base,
        makeTransform(0, gY + 0.18, -0.1, 0, 0, Math.PI * 0.5)
      )
    );
  } else {
    // Classic Round Southeast Asian Retro Pedestal Fan (d=346 & d=505: exact radius = h.w = h.h!)
    const radius = (h.w + h.h) * 0.5;
    appendFanCage(
      staticParts,
      0,
      0,
      radius,
      theme.body,
      theme.cage,
      theme.trim,
      theme.bladeA
    );

    // Oscillation pull-knob on rear motor housing
    staticParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.08, 0.06, 0.32, 8),
        theme.trim,
        makeTransform(0, radius * 0.36, -radius * 0.52)
      )
    );

    // Neck pivot + chrome telescopic pole dropping from bottom (-radius) straight to ground (gY)
    const poleTop = -radius + 0.08;
    const poleLen = Math.max(0.5, poleTop - gY);
    staticParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.24, 0.28, 0.5, 10),
        theme.body,
        makeTransform(0, -radius * 0.58, -radius * 0.38)
      ),
      // Upper chrome inner tube
      preparePart(
        new THREE.CylinderGeometry(0.13, 0.13, poleLen * 0.55 + 0.4, 10),
        theme.cage,
        makeTransform(0, poleTop - poleLen * 0.25, -radius * 0.32)
      ),
      // Lower painted outer sleeve
      preparePart(
        new THREE.CylinderGeometry(0.22, 0.27, poleLen * 0.58 + 0.3, 10),
        theme.body,
        makeTransform(0, gY + poleLen * 0.29, -radius * 0.32)
      ),
      // Weighted sculpted retro pedestal base flush on ground
      preparePart(
        new THREE.CylinderGeometry(radius * 0.48, radius * 0.68, 0.38, 16),
        theme.base,
        makeTransform(0, gY + 0.19, -radius * 0.22)
      ),
      preparePart(
        new THREE.CylinderGeometry(radius * 0.36, radius * 0.46, 0.22, 14),
        theme.trim,
        makeTransform(0, gY + 0.42, -radius * 0.22)
      )
    );

    // 4 colorful retro speed push-buttons on the front apron of the base
    const btnColors = [
      new THREE.Color(0xf4efe2),
      new THREE.Color(0x52c7d8),
      new THREE.Color(0xf8c338),
      new THREE.Color(0xe84d3c),
    ];
    for (let b = 0; b < 4; b++) {
      staticParts.push(
        preparePart(
          new THREE.BoxGeometry(0.18, 0.12, 0.24),
          btnColors[b],
          makeTransform((b - 1.5) * 0.26, gY + 0.39, -radius * 0.22 + radius * 0.36)
        )
      );
    }

    // Spinning 4-blade propeller
    const rotorMesh = new THREE.Mesh(
      buildFanRotorGeo(radius * 0.9, theme.bladeA, theme.bladeB, theme.trim),
      satinMat
    );
    rotorMesh.position.set(0, 0, 0.04);
    headCenter.add(rotorMesh);
    rotors.push({ mesh: rotorMesh, speed: -13.8, phase: h.d });
    windCenters.push({ x: 0, y: 0, r: radius * 0.88 });
  }

  headCenter.add(new THREE.Mesh(mergeParts(staticParts), satinMat));

  // ---- DRAW 3 (or 4): Translucent Swirling Airflow Streaks ----
  const windMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windMesh = new THREE.Mesh(buildWindStreaksGeo(windCenters), windMat);
  headCenter.add(windMesh);

  return {
    hazard: h,
    root,
    update(time: number) {
      for (let i = 0; i < rotors.length; i++) {
        const r = rotors[i];
        r.mesh.rotation.z = time * r.speed + r.phase;
      }
      // Subtle swirling & pulsing airflow streaks in front of fan
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + h.d);
      windMesh.position.z = pulse * 0.32;
      if (!isWideDual) {
        windMesh.rotation.z = -time * 3.8 + h.d;
      }
      windMat.opacity = 0.18 + 0.2 * (1 - pulse * 0.45);
    },
  };
}

// ============================================================================
// 5. OBSTACLE D — SWOOPING TROPICAL BIRDS (4 DRAWS PER OBSTACLE)
// ============================================================================

const BIRD_THEMES = [
  // Variant 0 (d=240): Vibrant Tropical Collared Kingfisher (electric cobalt/turquoise, coral chest, white collar, crimson beak)
  {
    back: new THREE.Color(0x1388b8),
    crown: new THREE.Color(0x125e9c),
    chest: new THREE.Color(0xf27132),
    collar: new THREE.Color(0xfaf2df),
    wingPrimary: new THREE.Color(0x13386b),
    wingCovert: new THREE.Color(0x1db4ba),
    wingTip: new THREE.Color(0xf8cf4f),
    beak: new THREE.Color(0xe63d2e),
    tail: new THREE.Color(0x124d85),
  },
  // Variant 1 (d=556): Tropical Golden Oriole / Sun-Toucanet (sun-gold body, emerald wings, ruby tips, bold amber beak)
  {
    back: new THREE.Color(0xf4b626),
    crown: new THREE.Color(0xe3841b),
    chest: new THREE.Color(0xfce05d),
    collar: new THREE.Color(0x1f8c68),
    wingPrimary: new THREE.Color(0x185c4b),
    wingCovert: new THREE.Color(0x27a876),
    wingTip: new THREE.Color(0xe64539),
    beak: new THREE.Color(0xf06526),
    tail: new THREE.Color(0x154d40),
  },
];

/**
 * Builds sculpted bird body, head, crest, eyes, dagger beak, tucked claws & fanned tail.
 * Bird faces +Z (toward oncoming player) so wide wingspan sits cleanly along X matching [-w, +w]!
 */
function buildBirdBodyGeo(
  w: number,
  h: number,
  theme: (typeof BIRD_THEMES)[number]
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];
  const bodyRx = w * 0.24;
  const bodyRy = h * 0.56;
  const bodyLen = h * 2.15;

  // 1. Sleek aerodynamic lofted torso along Z (-tail to +chest), centered around (0, 0, 0)
  const rings: LoftRing[] = [
    { z: -bodyLen * 0.52, rx: bodyRx * 0.24, ry: bodyRy * 0.22, y: 0, color: theme.tail },
    { z: -bodyLen * 0.28, rx: bodyRx * 0.68, ry: bodyRy * 0.62, y: -h * 0.02, color: theme.back, bottomColor: theme.chest },
    { z: 0, rx: bodyRx * 1.0, ry: bodyRy * 1.04, y: -h * 0.06, color: theme.back, bottomColor: theme.chest },
    { z: bodyLen * 0.24, rx: bodyRx * 0.92, ry: bodyRy * 0.96, y: -h * 0.04, color: theme.collar, bottomColor: theme.chest },
    { z: bodyLen * 0.42, rx: bodyRx * 0.62, ry: bodyRy * 0.64, y: h * 0.06, color: theme.collar, bottomColor: theme.collar },
  ];
  parts.push(buildLoftZ(rings, 14, true, 0.24));

  // 2. Sculpted head + sleek crest tuft facing +Z
  const headY = h * 0.14;
  const headZ = bodyLen * 0.48;
  const headR = h * 0.44;
  parts.push(
    preparePart(
      new THREE.SphereGeometry(headR, 12, 10),
      (_x, y, _z, _nx, ny, _nz, out) => {
        _tmpColorB.copy(y > headY - headR * 0.15 ? theme.crown : theme.collar);
        shadeColor(_tmpColorB, ny, out, 0.22);
      },
      makeTransform(0, headY, headZ, 0, 0, 0, 0.95, 0.95, 1.12)
    )
  );
  // Swept-back crest feathers
  for (let c = 0; c < 3; c++) {
    parts.push(
      preparePart(
        new THREE.ConeGeometry(headR * 0.22, headR * 0.95, 5),
        c === 1 ? theme.wingTip : theme.crown,
        makeTransform(
          (c - 1) * headR * 0.24,
          headY + headR * 0.82,
          headZ - headR * 0.35,
          -1.05,
          0,
          (c - 1) * -0.18
        )
      )
    );
  }

  // 3. Bold sculpted tropical curved beak pointing forward (+Z)
  const beakBaseZ = headZ + headR * 0.82;
  const beakLen = h * 0.98;
  parts.push(
    preparePart(
      new THREE.ConeGeometry(headR * 0.36, beakLen, 8),
      theme.beak,
      makeTransform(0, headY + 0.02, beakBaseZ + beakLen * 0.42, Math.PI * 0.52, 0, 0, 0.82, 1, 0.95)
    ),
    preparePart(
      new THREE.ConeGeometry(headR * 0.25, beakLen * 0.72, 6),
      theme.wingTip,
      makeTransform(0, headY - headR * 0.16, beakBaseZ + beakLen * 0.3, Math.PI * 0.46, 0, 0, 0.8, 1, 0.65)
    )
  );

  // 4. Expressive bright-ringed eyes on both sides of head
  const eyeRing = new THREE.Color(0xfcf6e8);
  const eyePupil = new THREE.Color(0x16141c);
  for (const s of [-1, 1]) {
    parts.push(
      preparePart(
        new THREE.SphereGeometry(headR * 0.27, 8, 6),
        eyeRing,
        makeTransform(s * headR * 0.76, headY + headR * 0.12, headZ + headR * 0.34),
        0.08
      ),
      preparePart(
        new THREE.SphereGeometry(headR * 0.17, 8, 6),
        eyePupil,
        makeTransform(s * headR * 0.88, headY + headR * 0.13, headZ + headR * 0.44),
        0.04
      )
    );
  }

  // 5. Wide fanned tropical tail feathers trailing behind (-Z)
  const tailBaseZ = -bodyLen * 0.52;
  const tailLen = h * 1.18;
  for (let f = -2; f <= 2; f++) {
    const yaw = f * 0.19;
    const fCol = Math.abs(f) === 2 ? theme.wingCovert : f === 0 ? theme.wingTip : theme.tail;
    parts.push(
      preparePart(
        new THREE.BoxGeometry(h * 0.24, h * 0.055, tailLen),
        fCol,
        makeTransform(
          f * h * 0.16,
          h * 0.08 - Math.abs(f) * 0.03,
          tailBaseZ - tailLen * 0.45,
          0.14,
          yaw,
          f * -0.06
        )
      )
    );
  }

  // 6. Tucked orange claws under belly
  for (const s of [-1, 1]) {
    parts.push(
      preparePart(
        new THREE.SphereGeometry(h * 0.14, 6, 5),
        theme.beak,
        makeTransform(s * bodyRx * 0.42, -bodyRy * 0.82, -bodyLen * 0.12, 0, 0, 0, 0.8, 0.65, 1.35)
      )
    );
  }

  return mergeParts(parts);
}

/**
 * Builds one articulated feathered wing (side = +1 right, -1 left) pivoting at shoulder (0, 0, 0),
 * extending out to |x| = spanLen so both wings + shoulders span exact [-w, +w]!
 */
function buildBirdWingGeo(
  spanLen: number,
  h: number,
  side: 1 | -1,
  theme: (typeof BIRD_THEMES)[number]
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];

  // 1. Sculpted aerodynamic leading-edge wing covert deck
  const deckPts: THREE.Vector3[] = [];
  const deckRads: number[] = [];
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = side * t * spanLen * 0.94;
    const y = Math.sin(t * Math.PI * 0.82) * h * 0.22;
    const z = (0.28 - 0.52 * t * t) * h;
    deckPts.push(new THREE.Vector3(x, y, z));
    deckRads.push(lerp(h * 0.26, h * 0.075, Math.pow(t, 0.85)));
  }
  parts.push(
    buildTube(
      deckPts,
      deckRads,
      8,
      (x, _y, _z, _nx, ny, _nz, out) => {
        const t = clamp(Math.abs(x) / spanLen, 0, 1);
        _tmpColorB.copy(theme.wingCovert).lerp(theme.back, t * 0.45);
        shadeColor(_tmpColorB, ny, out, 0.22);
      },
      true
    )
  );

  // 2. Layered fanned primary & secondary flight feathers creating unmistakable bird wing silhouette!
  const featherCount = 8;
  for (let i = 0; i < featherCount; i++) {
    const t = (i + 0.5) / featherCount; // 0 (inner) -> 1 (outer tip)
    const rootX = side * lerp(0.08, 0.86, t) * spanLen;
    const rootY = Math.sin(t * Math.PI * 0.82) * h * 0.18;
    const rootZ = (0.14 - 0.36 * t * t) * h;
    const isOuter = i >= 5;
    const fLen = h * (isOuter ? lerp(0.95, 0.72, (i - 5) / 2.5) : lerp(0.88, 1.04, t));
    const fWidth = (spanLen / featherCount) * 1.18;
    const sweepYaw = side * (isOuter ? -0.42 - (i - 5) * 0.22 : -0.14 * t);

    parts.push(
      preparePart(
        new THREE.BoxGeometry(fWidth, h * 0.06, fLen),
        (_x, _y, z, _nx, ny, _nz, out) => {
          const tip = z < rootZ - fLen * 0.48;
          _tmpColorB.copy(
            tip && isOuter ? theme.wingTip : i < 3 ? theme.wingCovert : theme.wingPrimary
          );
          shadeColor(_tmpColorB, ny, out, 0.24);
        },
        makeTransform(
          rootX + side * (isOuter ? fLen * 0.18 : 0),
          rootY - h * 0.04,
          rootZ - fLen * 0.44,
          0.08,
          sweepYaw,
          side * (0.06 - t * 0.14)
        )
      )
    );
  }

  return mergeParts(parts);
}

function buildBirdObstacle(
  h: Hazard,
  variantIdx: number,
  satinMat: THREE.MeshStandardMaterial
): ObstacleController {
  const { p, q } = frame(h.d);
  const root = new THREE.Group();
  root.position.copy(p);
  root.quaternion.copy(q);

  const theme = BIRD_THEMES[variantIdx % BIRD_THEMES.length];

  const birdRig = new THREE.Group();
  root.add(birdRig);

  // ---- DRAW 1: Sculpted Bird Body, Head, Beak & Tail ----
  birdRig.add(new THREE.Mesh(buildBirdBodyGeo(h.w, h.h, theme), satinMat));

  // ---- DRAWS 2 & 3: Left & Right Articulated Feathered Wings ----
  const shoulderX = h.w * 0.21;
  const wingSpan = h.w - shoulderX;

  const rightWing = new THREE.Group();
  rightWing.position.set(shoulderX, h.h * 0.04, 0);
  rightWing.add(new THREE.Mesh(buildBirdWingGeo(wingSpan, h.h, 1, theme), satinMat));
  birdRig.add(rightWing);

  const leftWing = new THREE.Group();
  leftWing.position.set(-shoulderX, h.h * 0.04, 0);
  leftWing.add(new THREE.Mesh(buildBirdWingGeo(wingSpan, h.h, -1, theme), satinMat));
  birdRig.add(leftWing);

  // ---- DRAW 4: Translucent Wingtip Swoop-Trail Ribbons ----
  const trailParts: ColoredGeo[] = [];
  const trailCol = new THREE.Color(0xfff7dc);
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    const rads: number[] = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      pts.push(
        new THREE.Vector3(
          s * (h.w * 0.92 + t * 0.22),
          h.h * 0.1 - t * 0.18,
          -h.h * 0.35 - t * 2.1
        )
      );
      rads.push((1 - t) * 0.075 + 0.01);
    }
    trailParts.push(buildTube(pts, rads, 4, trailCol, false, 0));
  }
  const trailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trailMesh = new THREE.Mesh(mergeParts(trailParts), trailMat);
  birdRig.add(trailMesh);

  return {
    hazard: h,
    root,
    update(time: number) {
      const pos = hazardAt(h, time);
      const phase = time * 1.65 + h.d;
      const vx = 4.4 * 1.65 * Math.cos(phase);
      const vy = -0.7 * 2 * 1.65 * Math.sin(2 * phase);

      // Center bird accurately on exact hitbox (pos.x, pos.y, 0)
      birdRig.position.set(pos.x, pos.y, 0);

      // Dynamic banking swoop facing diagonally toward oncoming player while preserving full wingspan width
      birdRig.rotation.set(
        clamp(-vy * 0.065, -0.18, 0.18),
        clamp(vx * 0.036, -0.26, 0.26),
        clamp(-vx * 0.036, -0.28, 0.28)
      );

      // Energetic flapping wingbeats synced with swoop
      const flap = Math.sin(time * 11.2 + h.d) * 0.36;
      const sweep = Math.cos(time * 11.2 + h.d) * 0.07;
      rightWing.rotation.set(sweep, 0, flap);
      leftWing.rotation.set(sweep, 0, -flap);

      const speedNorm = clamp(Math.hypot(vx, vy) / 7.5, 0, 1);
      trailMat.opacity = 0.14 + 0.26 * speedNorm;
    },
  };
}

// ============================================================================
// 6. PUBLIC ENTRYPOINT — BUILD ALL OBSTACLES & SECTOR-CULLED UPDATER
// ============================================================================

export function roamingBird(scene:THREE.Scene){
 const bird=buildBirdObstacle({d:0,x:0,y:0,w:2,h:.95,kind:'bird'},1,new THREE.MeshStandardMaterial({vertexColors:true}))
 scene.add(bird.root);return bird
}
export function makeObstacles(scene: THREE.Scene): (time: number, d: number) => void {
  const container = new THREE.Group();
  container.name = 'buzzout-obstacles';
  scene.add(container);

  // Shared materials across all obstacles for minimal state/shader switches
  const matteMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.04,
  });

  const satinMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.16,
  });

  const controllers: ObstacleController[] = [];
  const counts = { cloth: 0, hand: 0, fan: 0, bird: 0 };

  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    const variant = counts[h.kind]++;
    let ctrl: ObstacleController;

    if (h.kind === 'cloth') {
      ctrl = buildClothObstacle(h, variant, matteMat);
    } else if (h.kind === 'hand') {
      ctrl = buildHandObstacle(h, variant, matteMat);
    } else if (h.kind === 'fan') {
      ctrl = buildFanObstacle(h, variant, satinMat);
    } else {
      ctrl = buildBirdObstacle(h, variant, satinMat);
    }

    container.add(ctrl.root);
    controllers.push(ctrl);
  }

  const update = (time: number, d: number): void => {
    for (let i = 0; i < controllers.length; i++) {
      const ctrl = controllers[i];
      const delta = signedTrackDelta(ctrl.hazard.d, d);
      const active = delta >= Math.max(CULL_BEHIND, -1.3) && delta <= CULL_AHEAD;
      ctrl.root.visible = active;
      if (active) {
        ctrl.update(time);
      }
    }
  };

  // Initialize poses and sector culling for start of track
  update(0, 0);
  return update;
}