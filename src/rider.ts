import * as THREE from 'three';

export interface RiderRig {
  root: THREE.Group;
  update: (seconds: number, bank: number, boost: boolean) => void;
}

interface Palette {
  team: THREE.Color;
  teamLight: THREE.Color;
  teamDark: THREE.Color;
  teamTrim: THREE.Color;
  cream: THREE.Color;
  ink: THREE.Color;
  leather: THREE.Color;
  gold: THREE.Color;
  amber: THREE.Color;
  honeyDeep: THREE.Color;
  silver: THREE.Color;
  mossTeal: THREE.Color;
  mosqSlate: THREE.Color;
  mosqIndigo: THREE.Color;
  rubyGlow: THREE.Color;
  visorBase: THREE.Color;
  visorHighlight: THREE.Color;
  visorRim: THREE.Color;
}

interface ColoredGeo {
  geometry: THREE.BufferGeometry;
}

interface SculptRing {
  z: number;
  rx: number;
  ry: number;
  cy?: number;
  color: THREE.Color;
  bellyColor?: THREE.Color;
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

const _tmpColor = new THREE.Color();
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);

function makePalette(teamHex: number): Palette {
  const team = new THREE.Color(teamHex);
  const hsl = { h: 0, s: 0, l: 0 };
  team.getHSL(hsl);

  const teamLight = new THREE.Color().setHSL(
    hsl.h,
    Math.min(1, hsl.s * 0.95 + 0.05),
    Math.min(0.76, hsl.l + 0.18)
  );
  const teamDark = new THREE.Color().setHSL(
    hsl.h,
    Math.min(1, hsl.s * 1.05),
    Math.max(0.11, hsl.l * 0.45)
  );
  const teamTrim = new THREE.Color().setHSL(
    (hsl.h + 0.11) % 1,
    Math.min(1, Math.max(0.65, hsl.s)),
    0.66
  );

  return {
    team,
    teamLight,
    teamDark,
    teamTrim,
    cream: new THREE.Color(0xf6ecd6),
    ink: new THREE.Color(0x1c1922),
    leather: new THREE.Color(0x30262a),
    gold: new THREE.Color(0xf6b92a),
    amber: new THREE.Color(0xe68d1b),
    honeyDeep: new THREE.Color(0xb85e10),
    silver: new THREE.Color(0xeaf1f8),
    mossTeal: new THREE.Color(0x28998e),
    mosqSlate: new THREE.Color(0x222331),
    mosqIndigo: new THREE.Color(0x0c0d15),
    rubyGlow: new THREE.Color(0xc93b44),
    visorBase: new THREE.Color(0x162234),
    visorHighlight: new THREE.Color(0xd8f3ff),
    visorRim: new THREE.Color(0xffb852),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Applies baked warm-top / cool-bottom directional shading + subtle AO into vertex colors
 * so stylized surfaces pop vividly under Hemisphere + Directional light with no tonemapping.
 */
function shadeVertexColor(
  base: THREE.Color,
  ny: number,
  out: THREE.Color,
  contrast = 0.22
): void {
  const topFactor = 0.5 + 0.5 * clamp(ny, -1, 1);
  const mul = 1 - contrast * 0.65 + topFactor * contrast;
  out.setRGB(
    clamp(base.r * mul, 0, 1),
    clamp(base.g * mul, 0, 1),
    clamp(base.b * mul, 0, 1)
  );
}

/**
 * Converts a BufferGeometry to non-indexed, applies optional transform matrix,
 * ensures normals exist, strips UVs, and populates a linear RGB vertex color attribute.
 */
function preparePart(
  source: THREE.BufferGeometry,
  colorOrMapper: THREE.Color | ColorMapper,
  matrix?: THREE.Matrix4,
  shadingContrast = 0.2
): ColoredGeo {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();

  if (matrix) {
    geo.applyMatrix4(matrix);
  }
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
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
      shadeVertexColor(colorOrMapper, ny, _tmpColor, shadingContrast);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return { geometry: geo };
}

/**
 * Merges prepared vertex-colored non-indexed parts into a single BufferGeometry
 * and disposes all intermediate parts.
 */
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
  return _tmpMat.clone().compose(_tmpPos, _tmpQuat, _tmpScale);
}

/**
 * Builds an organically sculpted oval/curved body along the Z axis (rings ordered from -Z to +Z).
 * Winding order is mathematically outward-facing.
 */
function buildSculptedBody(
  rings: SculptRing[],
  radialSegs: number,
  shadingContrast = 0.22
): ColoredGeo {
  const numQuads = (rings.length - 1) * radialSegs;
  const positions = new Float32Array(numQuads * 6 * 3);
  const colors = new Float32Array(numQuads * 6 * 3);

  const ringPts: Float32Array[] = [];
  const ringCols: Float32Array[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const cy = ring.cy ?? 0;
    const pts = new Float32Array((radialSegs + 1) * 3);
    const cols = new Float32Array((radialSegs + 1) * 3);

    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts[s * 3] = ring.rx * ca;
      pts[s * 3 + 1] = cy + ring.ry * sa;
      pts[s * 3 + 2] = ring.z;

      if (ring.bellyColor) {
        const bellyMix = smoothstep(0.15, -0.55, sa);
        _tmpColor.copy(ring.color).lerp(ring.bellyColor, bellyMix);
      } else {
        _tmpColor.copy(ring.color);
      }
      shadeVertexColor(_tmpColor, sa, _tmpColor, shadingContrast);
      cols[s * 3] = _tmpColor.r;
      cols[s * 3 + 1] = _tmpColor.g;
      cols[s * 3 + 2] = _tmpColor.b;
    }

    ringPts.push(pts);
    ringCols.push(cols);
  }

  let vi = 0;
  const pushV = (pts: Float32Array, cols: Float32Array, s: number) => {
    const idx = s * 3;
    positions[vi] = pts[idx];
    positions[vi + 1] = pts[idx + 1];
    positions[vi + 2] = pts[idx + 2];
    colors[vi] = cols[idx];
    colors[vi + 1] = cols[idx + 1];
    colors[vi + 2] = cols[idx + 2];
    vi += 3;
  };

  for (let r = 0; r < rings.length - 1; r++) {
    const p0 = ringPts[r];
    const p1 = ringPts[r + 1];
    const c0 = ringCols[r];
    const c1 = ringCols[r + 1];

    for (let s = 0; s < radialSegs; s++) {
      // Outward winding for increasing z: (p00, p01, p10) and (p01, p11, p10)
      pushV(p0, c0, s);
      pushV(p0, c0, s + 1);
      pushV(p1, c1, s);

      pushV(p0, c0, s + 1);
      pushV(p1, c1, s + 1);
      pushV(p1, c1, s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return { geometry: geo };
}

/**
 * Builds a smooth tapered limb/antenna/arm/rein along a 3D polyline with per-node radius and color.
 */
function buildTaperedTube(
  points: [number, number, number][],
  radii: number[],
  nodeColors: THREE.Color[],
  radialSegs: number,
  capEnds = true
): ColoredGeo {
  const n = points.length;
  const ringPts: Float32Array[] = [];
  const ringCols: Float32Array[] = [];

  const prevNormal = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const p = _tmpVecA.set(points[i][0], points[i][1], points[i][2]);
    if (i === 0) {
      _tmpVecB.set(points[1][0], points[1][1], points[1][2]).sub(p);
    } else if (i === n - 1) {
      _tmpVecB.copy(p).sub(_tmpVecC.set(points[i - 1][0], points[i - 1][1], points[i - 1][2]));
    } else {
      _tmpVecB
        .set(points[i + 1][0], points[i + 1][1], points[i + 1][2])
        .sub(_tmpVecC.set(points[i - 1][0], points[i - 1][1], points[i - 1][2]));
    }
    if (_tmpVecB.lengthSq() < 1e-10) {
      _tmpVecB.set(0, 0, 1);
    } else {
      _tmpVecB.normalize();
    }

    if (i === 0) {
      const ref = Math.abs(_tmpVecB.y) > 0.92 ? _altUp : _up;
      prevNormal.crossVectors(_tmpVecB, ref).normalize();
      prevTangent.copy(_tmpVecB);
    } else {
      _tmpQuat.setFromUnitVectors(prevTangent, _tmpVecB);
      prevNormal.applyQuaternion(_tmpQuat).normalize();
      prevTangent.copy(_tmpVecB);
    }

    const binormal = _tmpVecC.crossVectors(_tmpVecB, prevNormal).normalize();
    // Ensure N x B = T: since B = T x N, N x B = N x (T x N) = T!
    const rad = radii[i];
    const col = nodeColors[i];

    const pts = new Float32Array((radialSegs + 1) * 3);
    const cols = new Float32Array((radialSegs + 1) * 3);

    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = prevNormal.x * ca + binormal.x * sa;
      const ny = prevNormal.y * ca + binormal.y * sa;
      const nz = prevNormal.z * ca + binormal.z * sa;

      pts[s * 3] = p.x + nx * rad;
      pts[s * 3 + 1] = p.y + ny * rad;
      pts[s * 3 + 2] = p.z + nz * rad;

      shadeVertexColor(col, ny, _tmpColor, 0.24);
      cols[s * 3] = _tmpColor.r;
      cols[s * 3 + 1] = _tmpColor.g;
      cols[s * 3 + 2] = _tmpColor.b;
    }

    ringPts.push(pts);
    ringCols.push(cols);
  }

  const sideTris = (n - 1) * radialSegs * 2;
  const capTris = capEnds ? radialSegs * 2 : 0;
  const positions = new Float32Array((sideTris + capTris) * 3 * 3);
  const colors = new Float32Array((sideTris + capTris) * 3 * 3);

  let vi = 0;
  const pushV = (pts: Float32Array, cols: Float32Array, s: number) => {
    const idx = s * 3;
    positions[vi] = pts[idx];
    positions[vi + 1] = pts[idx + 1];
    positions[vi + 2] = pts[idx + 2];
    colors[vi] = cols[idx];
    colors[vi + 1] = cols[idx + 1];
    colors[vi + 2] = cols[idx + 2];
    vi += 3;
  };
  const pushCenter = (pt: [number, number, number], col: THREE.Color) => {
    positions[vi] = pt[0];
    positions[vi + 1] = pt[1];
    positions[vi + 2] = pt[2];
    colors[vi] = col.r;
    colors[vi + 1] = col.g;
    colors[vi + 2] = col.b;
    vi += 3;
  };

  for (let i = 0; i < n - 1; i++) {
    const p0 = ringPts[i];
    const p1 = ringPts[i + 1];
    const c0 = ringCols[i];
    const c1 = ringCols[i + 1];
    for (let s = 0; s < radialSegs; s++) {
      // Outward normal is +N = B x T => (p00, p01, p10)
      pushV(p0, c0, s);
      pushV(p0, c0, s + 1);
      pushV(p1, c1, s);

      pushV(p0, c0, s + 1);
      pushV(p1, c1, s + 1);
      pushV(p1, c1, s);
    }
  }

  if (capEnds) {
    // Start cap (-T)
    for (let s = 0; s < radialSegs; s++) {
      pushCenter(points[0], nodeColors[0]);
      pushV(ringPts[0], ringCols[0], s + 1);
      pushV(ringPts[0], ringCols[0], s);
    }
    // End cap (+T)
    const last = n - 1;
    for (let s = 0; s < radialSegs; s++) {
      pushCenter(points[last], nodeColors[last]);
      pushV(ringPts[last], ringCols[last], s);
      pushV(ringPts[last], ringCols[last], s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return { geometry: geo };
}

function mirrorPointsX(pts: [number, number, number][]): [number, number, number][] {
  return pts.map(([x, y, z]) => [-x, y, z]);
}

/**
 * Builds a single wing side (side = +1 for right wing extending toward +X, -1 for left wing extending toward -X)
 * in wing-hinge local space (origin at hinge root).
 * Includes cambered translucent airfoil membrane + crisp raised 3D leading spar & wing veins.
 */
function buildWingSideGeometry(
  bee: boolean,
  side: 1 | -1,
  spanLength: number,
  hero: boolean,
  pal: Palette
): THREE.BufferGeometry {
  const parts: ColoredGeo[] = [];

  const uSegs = hero ? 10 : 6;
  const vSegs = hero ? 5 : 3;

  const addAirfoilSurface = (
    len: number,
    chordScale: number,
    zOffset: number,
    sweepBack: number,
    yLift: number,
    rootTint: THREE.Color,
    midTint: THREE.Color,
    tipTint: THREE.Color,
    isMosquito: boolean
  ) => {
    const triCount = uSegs * vSegs * 2;
    const pos = new Float32Array(triCount * 3 * 3);
    const col = new Float32Array(triCount * 3 * 3);

    const gridX = new Float32Array((uSegs + 1) * (vSegs + 1));
    const gridY = new Float32Array((uSegs + 1) * (vSegs + 1));
    const gridZ = new Float32Array((uSegs + 1) * (vSegs + 1));
    const gridR = new Float32Array((uSegs + 1) * (vSegs + 1));
    const gridG = new Float32Array((uSegs + 1) * (vSegs + 1));
    const gridB = new Float32Array((uSegs + 1) * (vSegs + 1));

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      // Airfoil chord envelope
      let leadZ: number;
      let trailZ: number;
      if (isMosquito) {
        // Sleek narrow swept dagger wing
        const widthEnv = Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.92 + 0.08 * (1 - u);
        const sweep = u * sweepBack + u * u * 0.14;
        leadZ = zOffset + sweep - 0.12 * chordScale * Math.pow(Math.max(0.001, Math.sin(u * Math.PI * 0.96)), 0.45);
        trailZ = zOffset + sweep + (0.28 * widthEnv + 0.04) * chordScale;
      } else {
        // Stylized expressive bee paddle airfoil
        const bulge = Math.sin(Math.pow(u, 0.78) * Math.PI);
        const sweep = u * sweepBack;
        leadZ = zOffset + sweep - (0.14 + 0.12 * Math.sin(u * Math.PI * 0.9)) * chordScale;
        trailZ = zOffset + sweep + (0.08 + 0.44 * Math.pow(Math.max(0, bulge), 0.72)) * chordScale;
      }

      const x = side * u * len;

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        const idx = iu * (vSegs + 1) + iv;
        const z = leadZ + (trailZ - leadZ) * v;
        // Subtle aerodynamic camber arching upward in the middle of the chord
        const camber = Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * 0.045;
        const dihedral = u * yLift;

        gridX[idx] = x;
        gridY[idx] = camber + dihedral;
        gridZ[idx] = z;

        // Iridescent wing gradient: warm root -> translucent pearlescent mid -> sparkling tip
        if (u < 0.5) {
          _tmpColor.copy(rootTint).lerp(midTint, u * 2);
        } else {
          _tmpColor.copy(midTint).lerp(tipTint, (u - 0.5) * 2);
        }
        // Darken leading edge slightly for crisp silhouette read
        if (v < 0.25) {
          _tmpColor.lerp(pal.ink, (0.25 - v) * 0.55);
        }
        gridR[idx] = _tmpColor.r;
        gridG[idx] = _tmpColor.g;
        gridB[idx] = _tmpColor.b;
      }
    }

    let k = 0;
    const pushIdx = (idx: number) => {
      pos[k] = gridX[idx];
      pos[k + 1] = gridY[idx];
      pos[k + 2] = gridZ[idx];
      col[k] = gridR[idx];
      col[k + 1] = gridG[idx];
      col[k + 2] = gridB[idx];
      k += 3;
    };

    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * (vSegs + 1) + iv;
        const b = (iu + 1) * (vSegs + 1) + iv;
        const c = (iu + 1) * (vSegs + 1) + (iv + 1);
        const d = iu * (vSegs + 1) + (iv + 1);
        if (side > 0) {
          pushIdx(a);
          pushIdx(d);
          pushIdx(b);
          pushIdx(b);
          pushIdx(d);
          pushIdx(c);
        } else {
          pushIdx(a);
          pushIdx(b);
          pushIdx(d);
          pushIdx(b);
          pushIdx(c);
          pushIdx(d);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    parts.push({ geometry: g });
  };

  if (bee) {
    const rootTint = new THREE.Color(0xfff0c2);
    const midTint = new THREE.Color(0xdcf4ff);
    const tipTint = new THREE.Color(0xffe49c);
    // Forewing reaches exact spanLength
    addAirfoilSurface(spanLength, 1.0, -0.02, 0.24, 0.06, rootTint, midTint, tipTint, false);
    // Coupled smaller hindwing trailing behind
    addAirfoilSurface(spanLength * 0.68, 0.72, 0.2, 0.26, -0.01, rootTint, midTint, tipTint, false);

    // Leading costal spar + crisp branching veins
    const sparColor = new THREE.Color(0x523b1e);
    const veinColor = new THREE.Color(0x8a6d3f);
    const veinSegs = hero ? 5 : 4;
    parts.push(
      buildTaperedTube(
        [
          [0, 0.01, -0.14],
          [side * spanLength * 0.35, 0.035, -0.15],
          [side * spanLength * 0.72, 0.055, -0.04],
          [side * spanLength * 0.96, 0.06, 0.16],
        ],
        [0.022, 0.017, 0.012, 0.005],
        [sparColor, sparColor, veinColor, veinColor],
        veinSegs,
        false
      )
    );
    parts.push(
      buildTaperedTube(
        [
          [side * spanLength * 0.12, 0.015, -0.04],
          [side * spanLength * 0.48, 0.045, 0.12],
          [side * spanLength * 0.82, 0.05, 0.28],
        ],
        [0.012, 0.009, 0.004],
        [veinColor, veinColor, veinColor],
        veinSegs,
        false
      )
    );
    if (hero) {
      parts.push(
        buildTaperedTube(
          [
            [side * spanLength * 0.38, 0.038, 0.07],
            [side * spanLength * 0.56, 0.032, 0.32],
          ],
          [0.008, 0.004],
          [veinColor, veinColor],
          4,
          false
        )
      );
    }
  } else {
    const rootTint = new THREE.Color(0xc5d8f0);
    const midTint = new THREE.Color(0x9ee8e4);
    const tipTint = new THREE.Color(0xd2c4ff);
    // Razor-sleek high-aspect mosquito wing
    addAirfoilSurface(spanLength, 0.92, -0.02, 0.34, 0.05, rootTint, midTint, tipTint, true);

    const sparColor = new THREE.Color(0x28324a);
    const veinColor = new THREE.Color(0x4b637e);
    const veinSegs = hero ? 5 : 4;
    parts.push(
      buildTaperedTube(
        [
          [0, 0.01, -0.09],
          [side * spanLength * 0.38, 0.03, -0.02],
          [side * spanLength * 0.74, 0.045, 0.14],
          [side * spanLength * 0.98, 0.05, 0.36],
        ],
        [0.018, 0.014, 0.01, 0.004],
        [sparColor, sparColor, veinColor, veinColor],
        veinSegs,
        false
      )
    );
    parts.push(
      buildTaperedTube(
        [
          [side * spanLength * 0.08, 0.015, 0.0],
          [side * spanLength * 0.52, 0.038, 0.17],
          [side * spanLength * 0.88, 0.045, 0.38],
        ],
        [0.01, 0.008, 0.004],
        [veinColor, veinColor, veinColor],
        veinSegs,
        false
      )
    );
    if (hero) {
      parts.push(
        buildTaperedTube(
          [
            [side * spanLength * 0.24, 0.024, 0.08],
            [side * spanLength * 0.66, 0.032, 0.32],
          ],
          [0.007, 0.0035],
          [veinColor, veinColor],
          4,
          false
        )
      );
    }
  }

  return mergeParts(parts);
}

/**
 * Builds the Bumble-Turbo Bee insect geometry (bodyParts + glossParts).
 * Local -Z forward, total length 2.40 (z: -1.20 antenna tips to +1.20 stinger tip).
 */
function buildBeeGeometry(
  hero: boolean,
  pal: Palette
): { bodyParts: ColoredGeo[]; glossParts: ColoredGeo[]; seatPos: [number, number, number]; wingHinge: [number, number, number] } {
  const bodyParts: ColoredGeo[] = [];
  const glossParts: ColoredGeo[] = [];
  const seg = hero ? 16 : 10;
  const limbSeg = hero ? 7 : 5;

  // 1. Plump sculpted striped abdomen (z = +0.02 to +1.06, crisp stripe boundaries)
  const gold = pal.gold;
  const honey = pal.amber;
  const ink = pal.ink;
  const bellyGold = pal.honeyDeep;
  const bellyInk = new THREE.Color(0x131118);

  const abdomenRings: SculptRing[] = [
    { z: 0.02, rx: 0.16, ry: 0.15, cy: 0.02, color: ink, bellyColor: bellyInk },
    { z: 0.12, rx: 0.33, ry: 0.3, cy: 0.03, color: gold, bellyColor: bellyGold },
    { z: 0.25, rx: 0.4, ry: 0.36, cy: 0.03, color: gold, bellyColor: bellyGold },
    { z: 0.26, rx: 0.405, ry: 0.365, cy: 0.03, color: ink, bellyColor: bellyInk },
    { z: 0.41, rx: 0.425, ry: 0.38, cy: 0.01, color: ink, bellyColor: bellyInk },
    { z: 0.42, rx: 0.422, ry: 0.378, cy: 0.01, color: gold, bellyColor: bellyGold },
    { z: 0.58, rx: 0.395, ry: 0.35, cy: -0.02, color: gold, bellyColor: bellyGold },
    { z: 0.59, rx: 0.39, ry: 0.345, cy: -0.02, color: ink, bellyColor: bellyInk },
    { z: 0.74, rx: 0.33, ry: 0.285, cy: -0.06, color: ink, bellyColor: bellyInk },
    { z: 0.75, rx: 0.325, ry: 0.28, cy: -0.06, color: honey, bellyColor: bellyGold },
    { z: 0.89, rx: 0.22, ry: 0.195, cy: -0.1, color: gold, bellyColor: bellyGold },
    { z: 0.9, rx: 0.21, ry: 0.185, cy: -0.1, color: ink, bellyColor: bellyInk },
    { z: 1.03, rx: 0.095, ry: 0.09, cy: -0.135, color: ink, bellyColor: bellyInk },
    { z: 1.07, rx: 0.03, ry: 0.03, cy: -0.145, color: ink, bellyColor: bellyInk },
  ];
  bodyParts.push(buildSculptedBody(abdomenRings, seg, 0.24));

  // Glossy metallic stinger tailcone reaching exact z = +1.20
  const stingerTip = new THREE.Color(0x52566b);
  glossParts.push(
    buildSculptedBody(
      [
        { z: 1.02, rx: 0.06, ry: 0.058, cy: -0.135, color: ink },
        { z: 1.11, rx: 0.032, ry: 0.03, cy: -0.15, color: stingerTip },
        { z: 1.2, rx: 0.002, ry: 0.002, cy: -0.165, color: pal.silver },
      ],
      hero ? 10 : 7,
      0.25
    )
  );

  // 2. Muscular fuzzy thorax (z = -0.58 to +0.08)
  const fuzzCream = new THREE.Color(0xffe082);
  const thoraxRings: SculptRing[] = [
    { z: -0.58, rx: 0.18, ry: 0.17, cy: 0.03, color: ink, bellyColor: bellyInk },
    { z: -0.5, rx: 0.32, ry: 0.28, cy: 0.06, color: fuzzCream, bellyColor: honey },
    { z: -0.37, rx: 0.385, ry: 0.34, cy: 0.08, color: gold, bellyColor: honey },
    { z: -0.35, rx: 0.388, ry: 0.342, cy: 0.08, color: ink, bellyColor: bellyInk },
    { z: -0.15, rx: 0.385, ry: 0.335, cy: 0.075, color: ink, bellyColor: bellyInk },
    { z: -0.13, rx: 0.378, ry: 0.325, cy: 0.07, color: gold, bellyColor: bellyGold },
    { z: -0.02, rx: 0.31, ry: 0.27, cy: 0.05, color: honey, bellyColor: bellyGold },
    { z: 0.07, rx: 0.17, ry: 0.15, cy: 0.025, color: ink, bellyColor: bellyInk },
  ];
  bodyParts.push(buildSculptedBody(thoraxRings, seg, 0.22));

  // Racing saddle pad + girth harness in team livery color
  bodyParts.push(
    buildSculptedBody(
      [
        { z: -0.38, rx: 0.24, ry: 0.08, cy: 0.33, color: pal.teamDark },
        { z: -0.28, rx: 0.31, ry: 0.095, cy: 0.355, color: pal.team },
        { z: -0.06, rx: 0.32, ry: 0.095, cy: 0.35, color: pal.team },
        { z: 0.06, rx: 0.25, ry: 0.085, cy: 0.325, color: pal.teamLight },
        { z: 0.13, rx: 0.14, ry: 0.05, cy: 0.285, color: pal.teamDark },
      ],
      hero ? 12 : 8,
      0.18
    )
  );
  // Leather girth strap wrapping thorax + tiny golden side buckles
  bodyParts.push(
    preparePart(
      new THREE.TorusGeometry(0.355, 0.032, 6, hero ? 18 : 12),
      pal.leather,
      makeTransform(0, 0.06, -0.22, 0, 0, 0, 1.07, 0.94, 1.0)
    )
  );
  for (const s of [-1, 1] as const) {
    glossParts.push(
      preparePart(
        new THREE.BoxGeometry(0.055, 0.085, 0.095),
        pal.gold,
        makeTransform(s * 0.39, 0.09, -0.22, 0, 0, s * 0.2)
      )
    );
  }
  // Sporty mini handlebar / rein yoke mounted on thorax brow
  bodyParts.push(
    buildTaperedTube(
      [
        [-0.24, 0.33, -0.44],
        [-0.14, 0.38, -0.41],
        [0.0, 0.39, -0.39],
        [0.14, 0.38, -0.41],
        [0.24, 0.33, -0.44],
      ],
      [0.024, 0.022, 0.024, 0.022, 0.024],
      [pal.team, pal.ink, pal.silver, pal.ink, pal.team],
      limbSeg
    )
  );

  // 3. Cute sculpted rounded head (z = -0.96 to -0.52)
  const headRings: SculptRing[] = [
    { z: -0.96, rx: 0.05, ry: 0.05, cy: -0.02, color: ink },
    { z: -0.91, rx: 0.17, ry: 0.16, cy: -0.01, color: ink },
    { z: -0.82, rx: 0.27, ry: 0.245, cy: 0.02, color: ink, bellyColor: bellyInk },
    { z: -0.7, rx: 0.295, ry: 0.26, cy: 0.04, color: fuzzCream, bellyColor: ink },
    { z: -0.59, rx: 0.24, ry: 0.22, cy: 0.04, color: ink, bellyColor: bellyInk },
    { z: -0.52, rx: 0.14, ry: 0.13, cy: 0.03, color: ink },
  ];
  bodyParts.push(buildSculptedBody(headRings, seg, 0.2));

  // Fuzzy forehead racing crest tuft
  bodyParts.push(
    preparePart(
      new THREE.SphereGeometry(0.14, hero ? 10 : 7, hero ? 8 : 6),
      fuzzCream,
      makeTransform(0, 0.21, -0.74, -0.35, 0, 0, 1.15, 0.65, 1.25)
    )
  );

  // Big glossy compound eyes with stylized bright highlight catchlight
  const eyeBase = new THREE.Color(0x1a1324);
  const eyeSpec = new THREE.Color(0xffdfa8);
  const eyeRim = new THREE.Color(0x52345e);
  for (const s of [-1, 1] as const) {
    glossParts.push(
      preparePart(
        new THREE.SphereGeometry(0.165, hero ? 14 : 8, hero ? 10 : 7),
        (_x, _y, _z, nx, ny, nz, out) => {
          const spec = smoothstep(0.68, 0.9, ny * 0.72 + (-nz) * 0.55 + s * nx * 0.35);
          const rim = smoothstep(0.2, 0.85, s * nx);
          out.copy(eyeBase).lerp(eyeRim, rim * 0.45).lerp(eyeSpec, spec * 0.92);
        },
        makeTransform(s * 0.215, 0.075, -0.78, 0.16, s * 0.38, -s * 0.2, 0.72, 1.12, 0.92)
      )
    );
  }

  // 4. Bent clubbed antennae reaching exact z = -1.20
  const antPtsR: [number, number, number][] = [
    [0.11, 0.14, -0.89],
    [0.2, 0.27, -1.03],
    [0.285, 0.275, -1.148],
    [0.305, 0.25, -1.189],
  ];
  const antRad = [0.022, 0.017, 0.021, 0.012];
  const antCols = [ink, ink, pal.gold, pal.teamLight];
  bodyParts.push(buildTaperedTube(antPtsR, antRad, antCols, limbSeg));
  bodyParts.push(buildTaperedTube(mirrorPointsX(antPtsR), antRad, antCols, limbSeg));

  // 5. Six aerodynamically tucked legs (fore, mid, chunky pollen-basket hind legs)
  const foreLegR: [number, number, number][] = [
    [0.2, -0.14, -0.44],
    [0.34, -0.28, -0.5],
    [0.26, -0.4, -0.34],
  ];
  const midLegR: [number, number, number][] = [
    [0.25, -0.16, -0.18],
    [0.42, -0.32, -0.12],
    [0.32, -0.44, 0.08],
  ];
  const hindLegR: [number, number, number][] = [
    [0.24, -0.14, 0.08],
    [0.44, -0.26, 0.26],
    [0.38, -0.43, 0.56],
    [0.3, -0.47, 0.72],
  ];
  const legCols = [ink, ink, pal.amber];
  const hindCols = [ink, pal.gold, pal.amber, ink];

  for (const flip of [false, true]) {
    bodyParts.push(
      buildTaperedTube(flip ? mirrorPointsX(foreLegR) : foreLegR, [0.03, 0.024, 0.016], legCols, limbSeg)
    );
    bodyParts.push(
      buildTaperedTube(flip ? mirrorPointsX(midLegR) : midLegR, [0.032, 0.026, 0.017], legCols, limbSeg)
    );
    bodyParts.push(
      buildTaperedTube(
        flip ? mirrorPointsX(hindLegR) : hindLegR,
        [0.036, 0.056, 0.044, 0.018],
        hindCols,
        limbSeg
      )
    );
  }

  return {
    bodyParts,
    glossParts,
    seatPos: [0, 0.34, -0.12],
    wingHinge: [0.3, 0.29, -0.24],
  };
}

/**
 * Builds the Needle-Viper Mosquito insect geometry (bodyParts + glossParts).
 * Local -Z forward, total length 2.40 (z: -1.20 proboscis tip to +1.20 tail tip).
 */
function buildMosquitoGeometry(
  hero: boolean,
  pal: Palette
): { bodyParts: ColoredGeo[]; glossParts: ColoredGeo[]; seatPos: [number, number, number]; wingHinge: [number, number, number] } {
  const bodyParts: ColoredGeo[] = [];
  const glossParts: ColoredGeo[] = [];
  const seg = hero ? 16 : 10;
  const limbSeg = hero ? 6 : 4;

  const slate = pal.mosqSlate;
  const indigo = pal.mosqIndigo;
  const silver = pal.silver;
  const teal = pal.mossTeal;
  const ruby = pal.rubyGlow;

  // 1. Sleek segmented Aedes-style tropical mosquito abdomen (z = +0.06 to +1.20)
  // Six sculpted telescoping segments with crisp silver-white tiger rings & glowing ruby belly
  const abRings: SculptRing[] = [
    { z: 0.06, rx: 0.11, ry: 0.11, cy: 0.06, color: indigo, bellyColor: indigo },
  ];

  const segDefs: [number, number, number, number, number][] = [
    // [zStart, zEnd, maxRx, maxRy, cy]
    [0.08, 0.25, 0.19, 0.2, 0.04],
    [0.25, 0.44, 0.225, 0.235, 0.015],
    [0.44, 0.63, 0.22, 0.23, -0.01],
    [0.63, 0.81, 0.19, 0.2, -0.04],
    [0.81, 0.98, 0.145, 0.15, -0.07],
    [0.98, 1.13, 0.095, 0.095, -0.1],
  ];

  for (let i = 0; i < segDefs.length; i++) {
    const [z0, z1, rx, ry, cy] = segDefs[i];
    const zBand = z0 + (z1 - z0) * 0.32;
    const zMid = z0 + (z1 - z0) * 0.62;
    const belly = i >= 1 && i <= 3 ? ruby : slate;

    // Crisp silver-white anterior band
    abRings.push({ z: z0, rx: rx * 0.88, ry: ry * 0.88, cy, color: silver, bellyColor: pal.cream });
    abRings.push({ z: zBand, rx: rx * 0.98, ry: ry * 0.98, cy, color: silver, bellyColor: pal.cream });
    // Dark iridescent chitin armor segment bulge
    abRings.push({ z: zBand + 0.006, rx: rx * 1.0, ry: ry * 1.0, cy, color: indigo, bellyColor: belly });
    abRings.push({ z: zMid, rx: rx * 1.04, ry: ry * 1.04, cy, color: slate, bellyColor: belly });
    abRings.push({ z: z1 - 0.008, rx: rx * 0.9, ry: ry * 0.9, cy: cy - 0.008, color: indigo, bellyColor: belly });
  }
  // Tapered needle tail cerci reaching exact z = +1.20
  abRings.push({ z: 1.16, rx: 0.042, ry: 0.04, cy: -0.112, color: teal });
  abRings.push({ z: 1.2, rx: 0.005, ry: 0.005, cy: -0.122, color: silver });

  bodyParts.push(buildSculptedBody(abRings, seg, 0.25));

  // 2. High-arched humpback café-racer thorax (z = -0.48 to +0.10)
  const thoraxRings: SculptRing[] = [
    { z: -0.48, rx: 0.12, ry: 0.12, cy: 0.09, color: indigo },
    { z: -0.4, rx: 0.22, ry: 0.24, cy: 0.14, color: slate, bellyColor: indigo },
    { z: -0.26, rx: 0.275, ry: 0.29, cy: 0.17, color: slate, bellyColor: teal },
    { z: -0.1, rx: 0.265, ry: 0.27, cy: 0.15, color: indigo, bellyColor: teal },
    { z: 0.02, rx: 0.2, ry: 0.2, cy: 0.1, color: slate, bellyColor: indigo },
    { z: 0.1, rx: 0.11, ry: 0.11, cy: 0.06, color: indigo },
  ];
  bodyParts.push(buildSculptedBody(thoraxRings, seg, 0.24));

  // Iconic silvery-white Aedes lyre racing stripes along the dorsal thorax
  for (const s of [-1, 1] as const) {
    bodyParts.push(
      buildTaperedTube(
        [
          [s * 0.06, 0.34, -0.39],
          [s * 0.14, 0.415, -0.25],
          [s * 0.11, 0.385, -0.07],
          [s * 0.04, 0.29, 0.03],
        ],
        [0.015, 0.02, 0.018, 0.012],
        [silver, silver, silver, silver],
        limbSeg
      )
    );
  }

  // Low-slung racing harness & saddle behind thorax hump
  bodyParts.push(
    buildSculptedBody(
      [
        { z: -0.25, rx: 0.18, ry: 0.06, cy: 0.36, color: pal.teamDark },
        { z: -0.14, rx: 0.23, ry: 0.075, cy: 0.38, color: pal.team },
        { z: 0.04, rx: 0.22, ry: 0.07, cy: 0.34, color: pal.team },
        { z: 0.14, rx: 0.14, ry: 0.05, cy: 0.26, color: pal.teamLight },
      ],
      hero ? 12 : 8,
      0.18
    )
  );
  bodyParts.push(
    preparePart(
      new THREE.TorusGeometry(0.265, 0.025, 6, hero ? 16 : 10),
      pal.leather,
      makeTransform(0, 0.14, -0.14, 0, 0, 0, 1.04, 1.05, 1.0)
    )
  );
  // Clip-on racing handlebars tucked forward over the hump
  bodyParts.push(
    buildTaperedTube(
      [
        [-0.22, 0.35, -0.36],
        [-0.12, 0.4, -0.34],
        [0.0, 0.41, -0.32],
        [0.12, 0.4, -0.34],
        [0.22, 0.35, -0.36],
      ],
      [0.02, 0.018, 0.02, 0.018, 0.02],
      [pal.team, indigo, silver, indigo, pal.team],
      limbSeg
    )
  );

  // Tiny balancing halteres behind wing roots (hero detail)
  if (hero) {
    for (const s of [-1, 1] as const) {
      glossParts.push(
        preparePart(
          new THREE.SphereGeometry(0.032, 6, 5),
          pal.gold,
          makeTransform(s * 0.24, 0.2, 0.04, 0, 0, 0, 1.2, 0.85, 0.85)
        )
      );
    }
  }

  // 3. Compact angular head + huge iridescent wrap-around compound eyes (z = -0.72 to -0.45)
  bodyParts.push(
    buildSculptedBody(
      [
        { z: -0.72, rx: 0.06, ry: 0.06, cy: 0.07, color: indigo },
        { z: -0.64, rx: 0.16, ry: 0.16, cy: 0.09, color: slate },
        { z: -0.54, rx: 0.18, ry: 0.175, cy: 0.1, color: indigo },
        { z: -0.45, rx: 0.12, ry: 0.12, cy: 0.09, color: indigo },
      ],
      seg,
      0.2
    )
  );

  const mosqEyeBase = new THREE.Color(0x0c242b);
  const mosqEyeTeal = new THREE.Color(0x28c7b8);
  const mosqEyeSpec = new THREE.Color(0xdcfffc);
  for (const s of [-1, 1] as const) {
    glossParts.push(
      preparePart(
        new THREE.SphereGeometry(0.145, hero ? 14 : 8, hero ? 10 : 7),
        (_x, _y, _z, nx, ny, nz, out) => {
          const spec = smoothstep(0.65, 0.88, ny * 0.72 + (-nz) * 0.52 + s * nx * 0.32);
          const sheen = smoothstep(-0.2, 0.8, ny * 0.6 + s * nx * 0.5);
          out.copy(mosqEyeBase).lerp(mosqEyeTeal, sheen * 0.65).lerp(mosqEyeSpec, spec * 0.92);
        },
        makeTransform(s * 0.125, 0.12, -0.61, 0.12, s * 0.25, -s * 0.15, 0.86, 1.05, 1.05)
      )
    );
  }

  // 4. Iconic razor-long needle proboscis spear reaching exact z = -1.20!
  glossParts.push(
    buildSculptedBody(
      [
        { z: -1.2, rx: 0.003, ry: 0.003, cy: -0.025, color: pal.silver },
        { z: -1.04, rx: 0.017, ry: 0.017, cy: -0.005, color: pal.teamLight },
        { z: -0.86, rx: 0.027, ry: 0.027, cy: 0.025, color: indigo },
        { z: -0.69, rx: 0.042, ry: 0.042, cy: 0.055, color: slate },
      ],
      hero ? 10 : 7,
      0.24
    )
  );
  // Twin maxillary palps with silver racing tips flanking proboscis
  for (const s of [-1, 1] as const) {
    bodyParts.push(
      buildTaperedTube(
        [
          [s * 0.05, 0.075, -0.68],
          [s * 0.08, 0.055, -0.84],
          [s * 0.065, 0.035, -0.94],
        ],
        [0.016, 0.013, 0.009],
        [indigo, indigo, silver],
        limbSeg
      )
    );
  }
  // Swept plumed antennae with stylized feather barbs
  const mosqAntR: [number, number, number][] = [
    [0.09, 0.17, -0.68],
    [0.2, 0.27, -0.82],
    [0.31, 0.3, -0.96],
  ];
  for (const flip of [false, true]) {
    const sign = flip ? -1 : 1;
    bodyParts.push(
      buildTaperedTube(
        flip ? mirrorPointsX(mosqAntR) : mosqAntR,
        [0.016, 0.013, 0.007],
        [indigo, teal, silver],
        limbSeg
      )
    );
    if (hero) {
      // Stylized plume chevrons along antenna
      for (let b = 0; b < 3; b++) {
        const t = 0.32 + b * 0.24;
        const bx = sign * (0.1 + t * 0.2);
        const by = 0.18 + t * 0.12;
        const bz = -0.69 - t * 0.25;
        bodyParts.push(
          buildTaperedTube(
            [
              [bx, by, bz],
              [bx + sign * 0.07, by + 0.06, bz + 0.04],
            ],
            [0.007, 0.002],
            [teal, silver],
            4
          )
        );
      }
    }
  }

  // 5. Iconic long, spindly, black-and-white tiger-banded swept racing legs!
  const foreLegR: [number, number, number][] = [
    [0.16, -0.05, -0.34],
    [0.36, -0.18, -0.44],
    [0.28, -0.38, -0.18],
    [0.22, -0.46, 0.02],
  ];
  const midLegR: [number, number, number][] = [
    [0.18, -0.06, -0.14],
    [0.44, -0.16, -0.04],
    [0.34, -0.4, 0.32],
    [0.28, -0.49, 0.56],
  ];
  const hindLegR: [number, number, number][] = [
    [0.17, -0.05, 0.04],
    [0.62, 0.025, 0.37],
    [0.55, -0.34, 0.93],
    [0.48, -0.54, 1.39],
  ];
  // Duplicate the ring at each colour break to keep tarsal bands crisp at speed.
  for (const flip of [false, true]) {
    for (const leg of [foreLegR, midLegR, hindLegR]) {
      const points: [number, number, number][] = [], radii: number[] = [], colors: THREE.Color[] = [];
      for(let j=0;j<3;j++){
        const a=leg[j],b=leg[j+1];
        for(const t of [0,.59,.61,.91,.93]){
          points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
          radii.push((leg===hindLegR?.032:.026)-.004*(j+t));
          colors.push(t>.6&&t<.92?silver:indigo);
        }
      }
      points.push(leg[3]);radii.push(.01);colors.push(silver);
      bodyParts.push(buildTaperedTube(flip?mirrorPointsX(points):points,radii,colors,limbSeg))
    }
  }

  return {
    bodyParts,
    glossParts,
    seatPos: [0, 0.36, -0.04],
    wingHinge: [0.22, 0.31, -0.2],
  };
}

/**
 * Builds the miniature racing pilot (big stylized aero helmet, glossy wrap-around visor,
 * tucked racing jacket, arms gripping handlebars, tucked boots) in riderPivot local space!
 */
function buildMiniRiderGeometry(
  hero: boolean,
  pal: Palette,
  handlebarLocalOffset: [number, number, number]
): { riderBodyParts: ColoredGeo[]; visorParts: ColoredGeo[]; scarfAnchor: [number, number, number] } {
  const riderBodyParts: ColoredGeo[] = [];
  const visorParts: ColoredGeo[] = [];
  const seg = hero ? 16 : 10;
  const limbSeg = hero ? 7 : 5;

  // Pilot leans forward in an aerodynamic racing tuck!
  // 1. Compact tucked torso & flight jacket
  const torsoRings: SculptRing[] = [
    { z: -0.16, rx: 0.11, ry: 0.095, cy: 0.17, color: pal.teamDark },
    { z: -0.1, rx: 0.145, ry: 0.125, cy: 0.16, color: pal.team, bellyColor: pal.leather },
    { z: 0.02, rx: 0.13, ry: 0.11, cy: 0.11, color: pal.team, bellyColor: pal.leather },
    { z: 0.12, rx: 0.115, ry: 0.09, cy: 0.05, color: pal.leather },
    { z: 0.18, rx: 0.06, ry: 0.05, cy: 0.02, color: pal.leather },
  ];
  riderBodyParts.push(buildSculptedBody(torsoRings, seg, 0.22));

  // Crisp cream racing backpack / spine aero hump on jacket back
  riderBodyParts.push(
    preparePart(
      new THREE.SphereGeometry(0.085, hero ? 10 : 7, hero ? 8 : 6),
      pal.cream,
      makeTransform(0, 0.21, 0.02, -0.45, 0, 0, 0.95, 0.55, 1.35)
    )
  );

  // 2. Oversized iconic racing helmet! (Centered around y = +0.34, z = -0.14)
  // Elongated aero teardrop dome with chin guard and sporty rear ducktail fin
  const helmetRings: SculptRing[] = [
    { z: -0.35, rx: 0.05, ry: 0.055, cy: 0.31, color: pal.ink },
    { z: -0.31, rx: 0.145, ry: 0.15, cy: 0.325, color: pal.team, bellyColor: pal.ink },
    { z: -0.22, rx: 0.205, ry: 0.21, cy: 0.35, color: pal.team, bellyColor: pal.teamDark },
    { z: -0.1, rx: 0.215, ry: 0.218, cy: 0.36, color: pal.team, bellyColor: pal.teamDark },
    { z: 0.03, rx: 0.185, ry: 0.185, cy: 0.35, color: pal.team, bellyColor: pal.teamDark },
    { z: 0.12, rx: 0.12, ry: 0.115, cy: 0.335, color: pal.teamLight, bellyColor: pal.teamDark },
    { z: 0.17, rx: 0.045, ry: 0.04, cy: 0.34, color: pal.teamLight },
  ];
  riderBodyParts.push(buildSculptedBody(helmetRings, hero ? 18 : 11, 0.2));

  // Raised crisp center cream racing stripe crest running over helmet crown + rear aero spoiler!
  riderBodyParts.push(
    buildTaperedTube(
      [
        [0, 0.45, -0.28],
        [0, 0.555, -0.18],
        [0, 0.578, -0.06],
        [0, 0.535, 0.06],
        [0, 0.43, 0.16],
      ],
      [0.032, 0.042, 0.044, 0.04, 0.028],
      [pal.cream, pal.cream, pal.cream, pal.cream, pal.teamTrim],
      hero ? 6 : 5
    )
  );

  // Sporty rear helmet aero-winglet spoiler (super readable from chase camera!)
  riderBodyParts.push(
    preparePart(
      new THREE.BoxGeometry(0.24, 0.032, 0.11),
      pal.ink,
      makeTransform(0, 0.43, 0.13, 0.28, 0, 0)
    )
  );
  riderBodyParts.push(
    preparePart(
      new THREE.BoxGeometry(0.26, 0.016, 0.032),
      pal.teamTrim,
      makeTransform(0, 0.445, 0.175, 0.28, 0, 0)
    )
  );

  // Helmet side ear-pods (aviator headset cups)
  for (const s of [-1, 1] as const) {
    riderBodyParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.068, 0.072, 0.045, hero ? 12 : 8),
        pal.ink,
        makeTransform(s * 0.21, 0.33, -0.09, 0, 0, Math.PI / 2)
      )
    );
    riderBodyParts.push(
      preparePart(
        new THREE.CylinderGeometry(0.04, 0.04, 0.052, hero ? 10 : 7),
        pal.cream,
        makeTransform(s * 0.218, 0.33, -0.09, 0, 0, Math.PI / 2)
      )
    );
  }

  const glass=new THREE.Color(0x056483),sky=new THREE.Color(0x56edef)
  for(const s of [-1,1]){
    const lens=(r:number,d:number,z:number,c:THREE.Color)=>preparePart(new THREE.SphereGeometry(1,hero?14:8,hero?9:5),c,makeTransform(s*.113,.374,z,0,-s*.31,0,r,r*.94,d))
    riderBodyParts.push(lens(.134,.081,-.323,pal.ink),lens(.121,.078,-.344,pal.gold))
    visorParts.push(lens(.102,.068,-.367,glass),lens(.086,.055,-.387,sky))
    visorParts.push(preparePart(new THREE.SphereGeometry(1,8,5),pal.cream,makeTransform(s*.109-.022,.407,-.439,0,0,-.5,.018,.033,.012)))
    riderBodyParts.push(buildTaperedTube([[s*.214,.377,-.31],[s*.228,.384,-.12],[s*.188,.39,.045],[s*.105,.38,.15],[0,.38,.174]],[.035,.042,.039,.039,.04],[pal.leather,pal.ink,pal.ink,pal.ink,pal.ink],6))
  }
  riderBodyParts.push(preparePart(new THREE.BoxGeometry(.077,.056,.041),pal.gold,makeTransform(0,.38,.21,0,0,0)))
  // 4. Tiny arms reaching forward to grip the insect's racing handlebars + gloved hands
  const [hx, hy, hz] = handlebarLocalOffset;
  for (const s of [-1, 1] as const) {
    riderBodyParts.push(
      buildTaperedTube(
        [
          [s * 0.14, 0.16, -0.09],
          [s * 0.21, 0.08, -0.19],
          [s * hx, hy, hz],
        ],
        [0.044, 0.036, 0.038],
        [pal.team, pal.teamDark, pal.cream],
        limbSeg
      )
    );
    // Tiny racing thighs & tucked boots gripping the insect flanks
    riderBodyParts.push(
      buildTaperedTube(
        [
          [s * 0.11, 0.05, 0.08],
          [s * 0.23, -0.05, -0.02],
          [s * 0.24, -0.14, 0.14],
          [s * 0.22, -0.15, 0.21],
        ],
        [0.048, 0.042, 0.038, 0.032],
        [pal.leather, pal.leather, pal.teamDark, pal.cream],
        limbSeg
      )
    );
  }

  // Scarf collar loop snug around the pilot's neck
  riderBodyParts.push(
    preparePart(
      new THREE.TorusGeometry(0.115, 0.042, 6, hero ? 14 : 9),
      pal.teamLight,
      makeTransform(0, 0.21, -0.11, Math.PI / 2 + 0.32, 0, 0, 1.05, 1.0, 0.9)
    )
  );

  return {
    riderBodyParts,
    visorParts,
    scarfAnchor: [0, 0.21, -0.03],
  };
}

/**
 * Creates a zero-allocation dynamically animated twin-tail 3D billowing racing scarf
 * (single BufferGeometry = 1 draw call!) with swallowtail notched tips & racing stripes.
 */
interface DynamicScarf {
  mesh: THREE.Mesh;
  update: (phase: number, lag: number, boostMix: number) => void;
}

function createDynamicScarf(
  hero: boolean,
  pal: Palette,
  anchor: [number, number, number]
): DynamicScarf {
  const segsMain = hero ? 24 : 7;
  const segsSub = hero ? 18 : 5;
  const colsAcross = 3; // Left edge, raised billow spine, right edge

  interface TailSpec {
    segs: number;
    length: number;
    widthStart: number;
    widthEnd: number;
    xOffset: number;
    yOffset: number;
    phaseOffset: number;
    waveScale: number;
    tint: THREE.Color;
  }

  const tails: TailSpec[] = [
    {
      segs: segsMain,
      length: hero ? 2.65 : 0.94,
      widthStart: hero ? .34 : 0.078,
      widthEnd: hero ? .5 : 0.135,
      xOffset: 0.02,
      yOffset: 0.015,
      phaseOffset: 0,
      waveScale: 1.0,
      tint: pal.team,
    },
    {
      segs: segsSub,
      length: hero ? 2.02 : 0.64,
      widthStart: hero ? .28 : 0.056,
      widthEnd: hero ? .38 : 0.095,
      xOffset: -0.045,
      yOffset: -0.015,
      phaseOffset: 1.85,
      waveScale: 1.18,
      tint: pal.teamLight,
    },
  ];

  // Calculate indexed mesh vertex/triangle counts (indexed is faster to update in-place!)
  let totalVerts = 0;
  let totalIndices = 0;
  const tailVertOffsets: number[] = [];

  for (const t of tails) {
    tailVertOffsets.push(totalVerts);
    totalVerts += (t.segs + 1) * colsAcross;
    totalIndices += t.segs * (colsAcross - 1) * 6;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint16Array(totalIndices);

  let ii = 0;
  for (let ti = 0; ti < tails.length; ti++) {
    const t = tails[ti];
    const baseV = tailVertOffsets[ti];

    for (let i = 0; i <= t.segs; i++) {
      const u = i / t.segs;
      // Crisp double cream/trim racing bands near the trailing tip
      const isStripe = (u > 0.72 && u < 0.81) || (u > 0.87 && u < 0.93);
      for (let c = 0; c < colsAcross; c++) {
        const vIdx = baseV + i * colsAcross + c;
        const edgeShade = c === 1 ? 1.08 : 0.88;
        if (hero) {
          _tmpColor.setHex(c === 0 && ti === 1 || c === 2 && ti === 0 || i===t.segs-4 ? 0xffbd32 : c===1 ? 0xff231a : 0x970829);
        } else if (isStripe) {
          _tmpColor.copy(pal.cream);
        } else {
          _tmpColor.copy(t.tint).lerp(pal.teamDark, u * 0.18);
        }
        colors[vIdx * 3] = clamp(_tmpColor.r * edgeShade, 0, 1);
        colors[vIdx * 3 + 1] = clamp(_tmpColor.g * edgeShade, 0, 1);
        colors[vIdx * 3 + 2] = clamp(_tmpColor.b * edgeShade, 0, 1);
      }
    }

    for (let i = 0; i < t.segs; i++) {
      for (let c = 0; c < colsAcross - 1; c++) {
        const a = baseV + i * colsAcross + c;
        const b = a + 1;
        const d = baseV + (i + 1) * colsAcross + c;
        const e = d + 1;
        indices[ii++] = a;
        indices[ii++] = d;
        indices[ii++] = b;
        indices[ii++] = b;
        indices[ii++] = d;
        indices[ii++] = e;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const update = (phase: number, lag: number, boostMix: number) => {
    const [ax, ay, az] = anchor;
    const stretch = 1 + boostMix * 0.16;
    const flutterAmp = (0.065 + boostMix * 0.045);

    for (let ti = 0; ti < tails.length; ti++) {
      const t = tails[ti];
      const baseV = tailVertOffsets[ti];
      const len = t.length * stretch;

      for (let i = 0; i <= t.segs; i++) {
        const u = i / t.segs;
        const uEnv = Math.pow(u, 1.32);

        const wave1 = Math.sin(u * 7.8 - phase + t.phaseOffset);
        const wave2 = Math.sin(u * 14.5 - phase * 1.85 + t.phaseOffset * 1.4);
        const sideWave = Math.cos(u * 5.6 - phase * 0.85 + t.phaseOffset);

        // Trails behind (+Z), whips opposite to bank turn (-lag), rises taut on boost
        const cx =
          ax +
          t.xOffset * (1 + u * 1.4) -
          lag * (hero ? .9 : .34) * uEnv + (hero ? (ti ? -.5 : .64)*u + sideWave*.24*uEnv : 0) +
          sideWave * (0.032 + boostMix * 0.022) * uEnv * t.waveScale;
        const cy =
          ay +
          t.yOffset -
          u * (hero ? .27 : 0.14 - boostMix * 0.085) + (hero ? .15*wave1*u + .14*Math.sin(u*3) : 0) +
          (wave1 * flutterAmp + wave2 * flutterAmp * 0.35 * (0.4 + boostMix)) * uEnv * t.waveScale;
        const cz = az + u * len;

        // Slight roll twist along the scarf ribbon so it catches light dynamically
        const twist = -lag * 0.45 * u + sideWave * 0.25 * uEnv;
        const ct = Math.cos(twist);
        const st = Math.sin(twist);

        const halfW = (t.widthStart + (t.widthEnd - t.widthStart) * u) * 0.5;
        // Swallowtail V-notch at the very last row
        const notchZ = hero ? -.39*Math.pow(u,5) : i === t.segs ? -0.085 : 0;

        for (let c = 0; c < colsAcross; c++) {
          const lat = c - 1; // -1, 0, +1
          const vIdx = baseV + i * colsAcross + c;
          const arch = c === 1 ? 0.018 * (0.4 + u) : 0;
          const dz = hero ? notchZ*(1+(ti ? -lat : lat)) : c === 1 ? notchZ : 0;

          const lx = lat * halfW;
          const ly = arch;
          positions[vIdx * 3] = cx + lx * ct - ly * st;
          positions[vIdx * 3 + 1] = cy + lx * st + ly * ct;
          positions[vIdx * 3 + 2] = cz + dz;

          // Approximate upward/tilted ribbon normal (fast, zero-alloc)
          const slopeY = -Math.cos(u * 7.8 - phase + t.phaseOffset) * 0.35 * uEnv;
          _tmpNormal.set(-st, ct, slopeY).normalize();
          normals[vIdx * 3] = _tmpNormal.x;
          normals[vIdx * 3 + 1] = _tmpNormal.y;
          normals[vIdx * 3 + 2] = _tmpNormal.z;
        }
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  // Initialize neutral resting pose
  update(0, 0, 0);

  return { mesh, update };
}

/**
 * Creates Rival's single-draw-call animated dual-wing mesh (left + right wings in 1 BufferGeometry).
 * Vertices are smoothly rotated around ±hingeX in-place with zero allocations!
 */
interface RivalWings {
  mesh: THREE.Mesh;
  update: (flapAngle: number, featherAngle: number, sweepAngle: number) => void;
}

function newInsect(dragon:boolean,hero:boolean,pal:Palette):ReturnType<typeof buildBeeGeometry>{
 const bodyParts:ColoredGeo[]=[],glossParts:ColoredGeo[]=[],n=hero?14:8
 const dark=new THREE.Color(dragon?0x102853:0x301824),main=new THREE.Color(dragon?0x0ac4bb:0xff7418),edge=new THREE.Color(dragon?0xa0fff0:0xffcc38)
 function oval(c:THREE.Color,x:number,y:number,z:number,a:number,b:number,d:number,gloss=false){
  ;(gloss?glossParts:bodyParts).push(preparePart(new THREE.SphereGeometry(1,n,hero?8:5),c,makeTransform(x,y,z,0,0,0,a,b,d)))
 }
 oval(dark,0,.07,-.21,.32,.29,.42);oval(main,0,.06,-.68,dragon?.32:.38,.27,.29)
 const rings:SculptRing[]=[]
 function ring(z:number,r:number,c:THREE.Color){rings.push({z,rx:r,ry:r*.94,cy:dragon?.07-z*.095:.07-z*.18,color:c})}
 ring(-.08,.17,dark);ring(.18,dragon?.115:.072,dark)
 if(dragon){
  for(let j=0;j<9;j++){
   const z=.19+j*.17,r=.098-j*.004
   ring(z,r,main);ring(z+.11,r,main);ring(z+.12,r,dark);ring(z+.163,r*.94,dark)
  }
  ring(1.73,.082,edge);ring(1.83,.018,dark)
 }else{
  ring(.3,.19,main);ring(.44,.28,edge);ring(.45,.28,dark);ring(.65,.32,dark);ring(.66,.32,main);ring(.81,.28,edge);ring(.82,.28,dark);ring(.97,.19,dark);ring(.98,.19,main);ring(1.09,.10,main);ring(1.1,.1,dark);ring(1.43,.002,dark)
 }
 bodyParts.push(buildSculptedBody(rings,n,.22))
 for(const side of [-1,1]){
  oval(dragon?main:dark,side*.235,.155,-.756,dragon?.233:.16,dragon?.25:.185,.202,true)
  oval(edge,side*.29,.221,-.905,.083,.109,.063,true);oval(pal.cream,side*.313,.27,-.932,.036,.044,.027,true)
  oval(main,side*.246,.09,-.23,.095,.211,.31)
  if(!dragon){
   bodyParts.push(buildTaperedTube([[side*.1,.23,-.8],[side*.21,.51,-.98],[side*.39,.54,-1.17]],[.032,.023,.009],[dark,dark,main],5))
   bodyParts.push(buildTaperedTube([[side*.18,-.04,-.82],[side*.18,-.12,-1],[side*.065,-.07,-1.12]],[.086,.055,.003],[dark,dark,edge],6))
  }
  for(let j=0;j<3;j++)bodyParts.push(buildTaperedTube([[side*.15,-.04,-.39+.19*j],[side*(.39+j*.062),-.19,-.48+.29*j],[side*.34,-.48,-.25+.4*j],[side*.29,-.52,-.16+.48*j]],[.043,.035,.023,.005],[dark,main,dark,dark],5))
 }
 return {bodyParts,glossParts,seatPos:[0,.34,-.06],wingHinge:[.24,.26,-.25]}
}
function wing(bee:boolean,side:1|-1,length:number,hero:boolean,pal:Palette,dragon:boolean){
 const a=buildWingSideGeometry(bee,side,length,hero,pal)
 if(!dragon)return a
 const rear=a.clone().scale(1.05,1,.85).rotateY(-side*.32).translate(0,-.04,.22)
 a.scale(1.18,1,.82).rotateY(side*.35)
 return mergeParts([{geometry:a},{geometry:rear}])
}
function createRivalCombinedWings(
  bee: boolean,dragon:boolean,
  hinge: [number, number, number],
  pal: Palette
): RivalWings {
  const spanLen = 1.7 - hinge[0];
  const rightGeo = wing(bee, 1, spanLen, false, pal,dragon);
  const leftGeo = wing(bee, -1, spanLen, false, pal,dragon);

  const rPos = rightGeo.getAttribute('position');
  const rNorm = rightGeo.getAttribute('normal');
  const rCol = rightGeo.getAttribute('color');
  const lPos = leftGeo.getAttribute('position');
  const lNorm = leftGeo.getAttribute('normal');
  const lCol = leftGeo.getAttribute('color');

  const rCount = rPos.count;
  const totalCount = rCount + lPos.count;

  const basePos = new Float32Array(totalCount * 3);
  const baseNorm = new Float32Array(totalCount * 3);
  const animPos = new Float32Array(totalCount * 3);
  const animNorm = new Float32Array(totalCount * 3);
  const colors = new Float32Array(totalCount * 3);

  basePos.set(rPos.array as Float32Array, 0);
  basePos.set(lPos.array as Float32Array, rCount * 3);
  baseNorm.set(rNorm.array as Float32Array, 0);
  baseNorm.set(lNorm.array as Float32Array, rCount * 3);
  colors.set(rCol.array as Float32Array, 0);
  colors.set(lCol.array as Float32Array, rCount * 3);

  rightGeo.dispose();
  leftGeo.dispose();

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(animPos, 3);
  const normAttr = new THREE.BufferAttribute(animNorm, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: bee ? 0.52 : 0.46,
    roughness: 0.18,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const [hx, hy, hz] = hinge;

  const update = (flapAngle: number, featherAngle: number, sweepAngle: number) => {
    const cf = Math.cos(flapAngle);
    const sf = Math.sin(flapAngle);
    const cx = Math.cos(featherAngle);
    const sx = Math.sin(featherAngle);
    const cy = Math.cos(sweepAngle);
    const sy = Math.sin(sweepAngle);

    // Right half (indices 0..rCount-1): hinge at (+hx, hy, hz), rotZ = +flap, rotX = +feather, rotY = -sweep
    for (let i = 0; i < rCount; i++) {
      const i3 = i * 3;
      const bx = basePos[i3];
      const by = basePos[i3 + 1];
      const bz = basePos[i3 + 2];

      // 1. Feather around X
      const y1 = by * cx - bz * sx;
      const z1 = by * sx + bz * cx;
      // 2. Flap around Z (+flap)
      const x2 = bx * cf - y1 * sf;
      const y2 = bx * sf + y1 * cf;
      // 3. Sweep around Y (-sweep)
      const x3 = x2 * cy - z1 * sy;
      const z3 = x2 * sy + z1 * cy;

      animPos[i3] = x3 + hx;
      animPos[i3 + 1] = y2 + hy;
      animPos[i3 + 2] = z3 + hz;

      const nx0 = baseNorm[i3];
      const ny0 = baseNorm[i3 + 1];
      const nz0 = baseNorm[i3 + 2];
      const ny1 = ny0 * cx - nz0 * sx;
      const nz1 = ny0 * sx + nz0 * cx;
      const nx2 = nx0 * cf - ny1 * sf;
      const ny2 = nx0 * sf + ny1 * cf;
      animNorm[i3] = nx2 * cy - nz1 * sy;
      animNorm[i3 + 1] = ny2;
      animNorm[i3 + 2] = nx2 * sy + nz1 * cy;
    }

    // Left half (indices rCount..totalCount-1): hinge at (-hx, hy, hz), rotZ = -flap, rotX = +feather, rotY = +sweep
    for (let i = rCount; i < totalCount; i++) {
      const i3 = i * 3;
      const bx = basePos[i3];
      const by = basePos[i3 + 1];
      const bz = basePos[i3 + 2];

      // 1. Feather around X
      const y1 = by * cx - bz * sx;
      const z1 = by * sx + bz * cx;
      // 2. Flap around Z (-flap)
      const x2 = bx * cf + y1 * sf;
      const y2 = -bx * sf + y1 * cf;
      // 3. Sweep around Y (+sweep)
      const x3 = x2 * cy + z1 * sy;
      const z3 = -x2 * sy + z1 * cy;

      animPos[i3] = x3 - hx;
      animPos[i3 + 1] = y2 + hy;
      animPos[i3 + 2] = z3 + hz;

      const nx0 = baseNorm[i3];
      const ny0 = baseNorm[i3 + 1];
      const nz0 = baseNorm[i3 + 2];
      const ny1 = ny0 * cx - nz0 * sx;
      const nz1 = ny0 * sx + nz0 * cx;
      const nx2 = nx0 * cf + ny1 * sf;
      const ny2 = -nx0 * sf + ny1 * cf;
      animNorm[i3] = nx2 * cy + nz1 * sy;
      animNorm[i3 + 1] = ny2;
      animNorm[i3 + 2] = -nx2 * sy + nz1 * cy;
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  // Neutral spread pose (exact 3.4 wingspan)
  update(0, 0, 0);

  return { mesh, update };
}

/**
 * Builds Hero's comic boost exhaust cone + speed-chevron shock rings (1 draw call, hidden when not boosting).
 */
function createComicBoostVfx(pal: Palette): THREE.Mesh {
  const parts: ColoredGeo[] = [];

  const coreCol = new THREE.Color(0xfff4c2);
  const outerCol = pal.teamLight.clone().lerp(new THREE.Color(0x4ef2ff), 0.45);
  const ringCol = pal.teamTrim;

  // Inner tapered comic thruster plume
  parts.push(
    preparePart(
      new THREE.ConeGeometry(0.18, 0.82, 10, 1, true),
      (_x, y, _z, _nx, _ny, _nz, out) => {
        const t = smoothstep(-0.41, 0.41, y);
        out.copy(coreCol).lerp(outerCol, 1 - t);
      },
      makeTransform(0, -0.1, 1.38, Math.PI / 2, 0, 0)
    )
  );

  // Two crisp stylized shock-cone rings expanding behind the racer
  parts.push(
    preparePart(
      new THREE.TorusGeometry(0.27, 0.022, 6, 14),
      ringCol,
      makeTransform(0, -0.06, 1.26, 0, 0, 0, 1.0, 0.9, 1.0)
    )
  );
  parts.push(
    preparePart(
      new THREE.TorusGeometry(0.38, 0.016, 6, 14),
      outerCol,
      makeTransform(0, -0.09, 1.54, 0, 0, 0, 1.05, 0.9, 1.0)
    )
  );

  // Twin side speed-line streaks flanking the wings
  for (const s of [-1, 1] as const) {
    parts.push(
      preparePart(
        new THREE.ConeGeometry(0.036, 0.72, 5, 1, true),
        outerCol,
        makeTransform(s * 0.56, 0.1, 0.95, Math.PI / 2, 0, 0)
      )
    );
  }

  const geo = mergeParts(parts);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  return mesh;
}

/**
 * Creates a stylized 3D insect racer (Bee or Mosquito) with a miniature helmeted pilot
 * and animated flowing racing scarf.
 *
 * Orientation: Local -Z forward, +X right, +Y up.
 * Dimensions: Total wingspan 3.40, total length 2.40, centered around origin.
 * Draw calls: Hero = 8 (<10), Rival = 4 (<5).
 */
export function makeRider(bee:boolean,color:number,hero:boolean,species=bee?'bee':'mosquito'): RiderRig {
  const dragon=species==='dragonfly',hornet=species==='hornet';
  const pal = makePalette(color);
  const root = new THREE.Group();
  root.name = `${species}_${hero ? 'hero' : 'rival'}`;

  // Offset whole rig slightly down so full vertical bounding box (legs to helmet) centers cleanly on Y=0
  const centerYOffset = -0.235;

  const insectPivot = new THREE.Group();
  insectPivot.position.y = centerYOffset;
  root.add(insectPivot);

  const built = dragon||hornet ? newInsect(dragon,hero,pal) : bee ? buildBeeGeometry(hero, pal) : buildMosquitoGeometry(hero, pal);
  const [seatX, seatY, seatZ] = built.seatPos;
  const [hingeX, hingeY, hingeZ] = built.wingHinge;

  const handlebarLocal: [number, number, number] = bee
    ? [0.22, 0.34 - seatY, -0.43 - seatZ]
    : [0.2, 0.36 - seatY, -0.35 - seatZ];

  const riderBuilt = buildMiniRiderGeometry(hero, pal, handlebarLocal);

  // Rider pivot seated on the insect's thorax saddle so the rider leans independently!
  const riderPivot = new THREE.Group();
  riderPivot.position.set(seatX, seatY, seatZ);
  riderPivot.scale.setScalar(hero?.84:.73);
  insectPivot.add(riderPivot);

  // Dynamic twin-tail scarf (1 draw call for both hero and rival)
  const scarf = createDynamicScarf(hero, pal, riderBuilt.scarfAnchor);
  riderPivot.add(scarf.mesh);

  // Material refs & wing handles for animation
  let leftWingPivot: THREE.Group | null = null;
  let rightWingPivot: THREE.Group | null = null;
  let rivalWings: RivalWings | null = null;
  let boostVfx: THREE.Mesh | null = null;
  let boostMat: THREE.MeshBasicMaterial | null = null;
  let rivalBodyMat: THREE.MeshStandardMaterial | null = null;

  if (hero) {
    // HERO: 8 total meshes (<10 draw calls)
    // 1. Insect matte/satin body
    const insectBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.06,
    });
    insectPivot.add(new THREE.Mesh(mergeParts(built.bodyParts), insectBodyMat));

    // 2. Insect glossy compound eyes, metallic stinger/proboscis & buckles
    const insectGlossMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.14,
      metalness: 0.28,
    });
    insectPivot.add(new THREE.Mesh(mergeParts(built.glossParts), insectGlossMat));

    // 3 & 4. Separate left & right articulated translucent veined wings (total span = 3.40)
    const wingSpanLen = 1.7 - hingeX;
    const wingMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: bee ? 0.5 : 0.44,
      roughness: 0.14,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(hingeX, hingeY, hingeZ);
    rightWingPivot.add(new THREE.Mesh(wing(bee, 1, wingSpanLen, true, pal,dragon), wingMat));
    insectPivot.add(rightWingPivot);

    leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-hingeX, hingeY, hingeZ);
    leftWingPivot.add(new THREE.Mesh(wing(bee, -1, wingSpanLen, true, pal,dragon), wingMat));
    insectPivot.add(leftWingPivot);

    // 5. Miniature rider body & big aero helmet
    const riderBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.08,
    });
    riderPivot.add(new THREE.Mesh(mergeParts(riderBuilt.riderBodyParts), riderBodyMat));

    // 6. Big glossy wrap-around helmet visor
    const visorMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.08,
      metalness: 0.62,
    });
    riderPivot.add(new THREE.Mesh(mergeParts(riderBuilt.visorParts), visorMat));

    // 7. Scarf already added above

    // 8. Comic boost jet & shock-ring VFX
    boostVfx = createComicBoostVfx(pal);
    boostMat = boostVfx.material as THREE.MeshBasicMaterial;
    insectPivot.add(boostVfx);
  } else {
    // RIVAL: 4 total meshes (<5 draw calls)
    // 1. Merged insect body + eyes + metallic trim
    rivalBodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.12,
    });
    insectPivot.add(
      new THREE.Mesh(mergeParts([...built.bodyParts, ...built.glossParts]), rivalBodyMat)
    );

    // 2. Single-draw animated dual translucent wings (total span = 3.40)
    rivalWings = createRivalCombinedWings(bee, dragon, built.wingHinge, pal);
    insectPivot.add(rivalWings.mesh);

    // 3. Merged miniature rider + big helmet + visor (with baked comic highlights)
    const rivalRiderMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.18,
    });
    riderPivot.add(
      new THREE.Mesh(
        mergeParts([...riderBuilt.riderBodyParts, ...riderBuilt.visorParts]),
        rivalRiderMat
      )
    );

    // 4. Dynamic twin-tail scarf already added above
  }

  // Secondary-motion animation state (insect banks first, rider leans into turn, scarf trails behind)
  const baseWingFreq = dragon?36:hornet?48:bee ? 52 : 66;
  const boostWingExtra = bee ? 38 : 44;

  let initialized = false;
  let prevSeconds = 0;
  let insectBank = 0;
  let riderLean = 0;
  let scarfLag = 0;
  let boostMix = 0;
  let wingPhase = 0;
  let scarfPhase = 0;

  const update = (seconds: number, bank: number, boost: boolean): void => {
    const safeSec = Number.isFinite(seconds) ? seconds : 0;
    const targetBank = Number.isFinite(bank) ? clamp(bank, -1.25, 1.25) : 0;
    const targetBoost = boost ? 1 : 0;

    const dt = safeSec - prevSeconds;
    if (!initialized || dt <= 0 || dt > 0.5) {
      // Snap cleanly on initial frame or non-monotonic scrub/snapshot
      initialized = true;
      insectBank = targetBank;
      riderLean = targetBank;
      scarfLag = targetBank;
      boostMix = targetBoost;
      wingPhase = safeSec * (baseWingFreq + boostMix * boostWingExtra);
      scarfPhase = safeSec * (15 + boostMix * 15);
    } else {
      // Staggered spring damping: insect banks first -> rider leans -> scarf trails
      const kInsect = 1 - Math.exp(-18 * dt);
      const kRider = 1 - Math.exp(-9.5 * dt);
      const kScarf = 1 - Math.exp(-5.5 * dt);
      const kBoost = 1 - Math.exp(-12 * dt);

      insectBank += (targetBank - insectBank) * kInsect;
      riderLean += (targetBank - riderLean) * kRider;
      scarfLag += (targetBank - scarfLag) * kScarf;
      boostMix += (targetBoost - boostMix) * kBoost;

      wingPhase += dt * (baseWingFreq + boostMix * boostWingExtra);
      scarfPhase += dt * (15 + boostMix * 16);
    }
    prevSeconds = safeSec;

    // 1. Insect dynamic flight pose (local -Z forward: right bank > 0 rolls negative around Z)
    const flapSin = Math.sin(wingPhase);
    const flapCos = Math.cos(wingPhase);

    insectPivot.rotation.z = -insectBank * 0.5;
    insectPivot.rotation.y = -insectBank * 0.08;
    insectPivot.rotation.x = -boostMix * 0.14 + Math.sin(safeSec * 5.2) * 0.025;
    insectPivot.position.y =
      centerYOffset +
      Math.sin(safeSec * 7.4) * 0.035 +
      flapSin * (0.008 + boostMix * 0.007);
    insectPivot.scale.set(
      1 - boostMix * 0.045,
      1 - boostMix * 0.03,
      1 + boostMix * 0.085
    );

    // 2. Wing flapping (realistic stroke + aerodynamic feathering + speed sweep)
    const strokeAmp = bee ? 0.52 + boostMix * 0.16 : 0.44 + boostMix * 0.15;
    const flapAngle = flapSin * strokeAmp + 0.12;
    const featherAngle = flapCos * 0.32;
    const sweepAngle = flapSin * 0.1 + boostMix * 0.18;

    if (leftWingPivot && rightWingPivot) {
      rightWingPivot.rotation.set(featherAngle, -sweepAngle, flapAngle, 'ZYX');
      leftWingPivot.rotation.set(featherAngle, sweepAngle, -flapAngle, 'ZYX');
    } else if (rivalWings) {
      rivalWings.update(flapAngle, featherAngle, sweepAngle);
    }

    // 3. Rider leans into turn behind insect's initial bank + tucks aggressively on boost
    const leadLag = insectBank - riderLean;
    riderPivot.rotation.z = leadLag * 0.38 - riderLean * 0.26;
    riderPivot.rotation.y = -riderLean * 0.2;
    riderPivot.rotation.x = -boostMix * 0.24 + Math.sin(safeSec * 7.4 - 0.55) * 0.02;
    riderPivot.position.x = seatX + riderLean * 0.085;
    riderPivot.position.y = seatY - boostMix * 0.045 + Math.sin(safeSec * 7.4 - 0.6) * 0.012;

    // 4. Flowing racing scarf ripples & whips in the slipstream
    scarf.update(scarfPhase, scarfLag, boostMix);

    // 5. Boost comic accents
    if (boostVfx && boostMat) {
      if (boostMix > 0.02) {
        boostVfx.visible = true;
        const pulse = 1 + Math.sin(safeSec * 42) * 0.12;
        boostVfx.scale.set(
          (0.65 + boostMix * 0.45) * pulse,
          (0.65 + boostMix * 0.45) * pulse,
          (0.4 + boostMix * 0.85) * pulse
        );
        boostVfx.rotation.z = safeSec * 7.5;
        boostMat.opacity = clamp(boostMix * 0.88, 0, 0.92);
      } else {
        boostVfx.visible = false;
      }
    } else if (rivalBodyMat) {
      // Zero-extra-draw boost glow cue for rivals
      const glow = boostMix * 0.22;
      rivalBodyMat.emissive.setRGB(pal.teamTrim.r * glow, pal.teamTrim.g * glow, pal.teamTrim.b * glow);
    }
  };

  return { root, update };
}