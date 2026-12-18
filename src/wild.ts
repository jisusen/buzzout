import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { frame } from './track'

type V3 = [number, number, number]
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))
const smooth = (n: number, a = 0, b = 1) => {
  const k = clamp((n - a) / (b - a), 0, 1)
  return k * k * (3 - 2 * k)
}

/** Small vertex-colour geometry batcher (own batching, independent of macro.ts). */
class Kit {
  private parts: T.BufferGeometry[] = []
  private push(g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const geo = g.index ? g.toNonIndexed() : g
    geo.deleteAttribute('uv')
    if (rx) geo.rotateX(rx)
    if (ry) geo.rotateY(ry)
    if (rz) geo.rotateZ(rz)
    if (x || y || z) geo.translate(x, y, z)
    const col = new T.Color(c)
    const n = geo.attributes.position.count
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.toArray(rgb, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    this.parts.push(geo)
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    this.push(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
  }
  ball(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0, seg = 9) {
    const g = new T.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.68))).scale(w, h, d)
    this.push(g, c, x, y, z, rx, ry, rz)
  }
  cone(c: number, x: number, y: number, z: number, r: number, h: number, rz = 0, ry = 0, rx = 0, seg = 7) {
    this.push(new T.ConeGeometry(r, h, seg), c, x, y, z, rx, ry, rz)
  }
  rod(c: number, a: V3, b: V3, r: number, r2 = r, seg = 6) {
    const va = new T.Vector3(a[0], a[1], a[2])
    const vb = new T.Vector3(b[0], b[1], b[2])
    const dir = vb.clone().sub(va)
    const len = dir.length()
    if (len < 1e-6) return
    const g = new T.CylinderGeometry(r2, r, len, seg)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    const m = va.add(vb).multiplyScalar(0.5)
    this.push(g, c, m.x, m.y, m.z)
  }
  tube(c: number, pts: V3[], r: number, seg = 18, rad = 6, rEnd = r) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])))
    // tapered tube: stack two halves for a soft tail / stalk silhouette
    if (rEnd === r) {
      this.push(new T.TubeGeometry(curve, seg, r, rad, false), c)
    } else {
      // tapered tube: fat base half + slim tip half
      const cut = Math.floor(pts.length / 2)
      const a = new T.CatmullRomCurve3(pts.slice(0, cut + 1).map(p => new T.Vector3(p[0], p[1], p[2])))
      const b = new T.CatmullRomCurve3(pts.slice(cut).map(p => new T.Vector3(p[0], p[1], p[2])))
      this.push(new T.TubeGeometry(a, Math.ceil(seg / 2), (r * 0.72 + rEnd * 0.28), rad, false), c)
      this.push(new T.TubeGeometry(b, Math.ceil(seg / 2), (r * 0.3 + rEnd * 0.7), rad, false), c)
    }
  }
  ring(c: number, x: number, y: number, z: number, R: number, tube: number, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, tSeg = 14) {
    this.push(new T.TorusGeometry(R, tube, 5, tSeg, arc), c, x, y, z, rx, ry, rz)
  }
  geo(): T.BufferGeometry {
    const g = mergeGeometries(this.parts, false)
    if (!g) throw new Error('wild geometry merge failed')
    return g
  }
  mesh(parent: T.Object3D, mat: T.Material, name: string): T.Mesh {
    const m = new T.Mesh(this.geo(), mat)
    m.name = name
    parent.add(m)
    return m
  }
}

/** Local Y of the world ground plane (y=0) inside a station frame. */
function groundAt(D: number, x: number, z: number) {
  const { p, q } = frame(D)
  const up = new T.Vector3(0, 1, 0).applyQuaternion(q)
  const off = new T.Vector3(x, 0, z).applyQuaternion(q)
  return -(p.y + off.y) / up.y
}

function station(root: T.Object3D, D: number) {
  const { p, q } = frame(D)
  root.position.copy(p)
  root.quaternion.copy(q)
}

const PAL = {
  ink: 0x2b2331, cream: 0xfff2d8, white: 0xfff8ec, pink: 0xf59a92, rose: 0xe8697a,
  orange: 0xf28e35, deep: 0xc65a1d, belly: 0xffe3bd, gold: 0xffc247, teak: 0xa9572c,
  wood: 0x7c3e22, plank: 0xc97a3f, dark: 0x5d3524, frame: 0x6a3820, teal: 0x1d7370,
  cushion: 0xd9533b, plaster: 0xf2e0bd, cap: 0xc05a3a, capDark: 0xa8492f, capLight: 0xd87752,
  stone: 0x8a7765, jade: 0x3e9a66, jadeDark: 0x2f8458, lime: 0x9bd166, geckoBelly: 0xf2e4c4,
  eyeGold: 0xffc94f, tongue: 0xff6f86, tongueTip: 0xff9aa9, leaf: 0x63a83f, leafDark: 0x4b9450,
  leafLight: 0x86c04a, bark: 0x8a5630, barkDark: 0x6e4224, bamboo: 0xbf9a52, rope: 0xf2e0bd,
  red: 0xd9462e, blossom: 0xf27a8c, wing: 0xcdeffc, web: 0xfff4dc, crumbGold: 0xffc56a,
  crumbCream: 0xfff0cf, crumbRed: 0xe0583f, crumbGreen: 0x7cb342, crumbBrown: 0xa8672f,
  antDark: 0x40241b, antMid: 0x5a3324, antHead: 0x33201a,
}

export function wildlife(scene: T.Scene) {
  const body = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const clear = (op: number) => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false })
  const wingMat = clear(0.72)
  const silkMat = new T.MeshBasicMaterial({ vertexColors: true })

  const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

  // ------------------------------------------------------------------ CAT (d=395)
  // Teak lemari rising from the living-room floor, red cushion, sleeping orange kampung cat.
  const catD = 395
  const catRoot = new T.Group(); catRoot.name = 'wild-cat'; station(catRoot, catD); scene.add(catRoot)
  const floorY = -12.7
  const topY = -0.66
  {
    const k = new Kit()
    const cx = -3.15, cz = -1.15, cw = 2.8, cd = 3.2
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      k.box(PAL.dark, cx + sx * 1.18, floorY + 0.25, cz + sz * 1.36, 0.42, 0.5, 0.42)
    k.box(PAL.dark, cx, floorY + 0.55, cz, cw + 0.14, 0.5, cd + 0.14)
    const yb = floorY + 0.8
    const hb = topY - 0.24 - yb
    const yc = yb + hb / 2
    k.box(PAL.teak, cx, yc, cz, cw, hb, cd)
    // crown + cloth
    k.box(PAL.wood, cx, topY - 0.12, cz, cw + 0.2, 0.24, cd + 0.2)
    k.box(0xcaa06e, cx, topY - 0.32, cz, cw + 0.06, 0.16, cd + 0.06)
    k.box(PAL.cream, cx, topY + 0.035, cz, cw + 0.06, 0.07, cd + 0.06)
    for (const sz of [-1, 1])
      k.box(PAL.gold, cx, topY + 0.07, cz + sz * 1.08, cw + 0.06, 0.035, 0.2)
    // right (+X, corridor-facing) doors
    const fx = cx + cw / 2
    for (const zc of [cz - 0.76, cz + 0.76]) {
      k.box(PAL.frame, fx + 0.015, yc, zc, 0.07, hb - 0.7, 1.42)
      k.box(PAL.plank, fx + 0.04, yc, zc, 0.07, hb - 1.1, 1.2)
      k.box(PAL.teal, fx + 0.075, yc + 3.1, zc, 0.05, 2.0, 0.94)
      k.box(0xb56a36, fx + 0.075, yc - 2.7, zc, 0.05, 2.4, 0.94)
      k.box(PAL.gold, fx + 0.085, yc + 3.1, zc, 0.04, 0.16, 0.94)
      k.box(PAL.gold, fx + 0.085, yc - 1.42, zc, 0.04, 0.14, 0.94)
      k.ball(PAL.gold, fx + 0.1, yc, zc + (zc < cz ? 0.46 : -0.46), 0.13, 0.13, 0.1, 0, 0, 0, 8)
    }
    k.box(PAL.teal, fx + 0.02, topY - 1.0, cz, 0.08, 0.86, cw + 0.06)
    for (const zc of [cz - 0.7, cz + 0.7]) k.ball(PAL.gold, fx + 0.08, topY - 1.0, zc, 0.11, 0.11, 0.08, 0, 0, 0, 8)
    k.box(PAL.teal, fx + 0.03, floorY + 1.85, cz, 0.05, 0.95, cw * 0.94)
    // front (+Z, approach-facing) doors
    const fz = cz + cd / 2
    for (const xc of [cx - 0.68, cx + 0.72]) {
      k.box(PAL.frame, xc, yc, fz + 0.015, 1.3, hb - 0.7, 0.07)
      k.box(PAL.plank, xc, yc, fz + 0.04, 1.08, hb - 1.1, 0.07)
      k.box(PAL.teal, xc, yc + 3.1, fz + 0.075, 0.82, 2.0, 0.05)
      k.box(0xb56a36, xc, yc - 2.7, fz + 0.075, 0.82, 2.4, 0.05)
      k.box(PAL.gold, xc, yc - 1.42, fz + 0.085, 0.82, 0.14, 0.04)
      k.ball(PAL.gold, xc + (xc < cx ? 0.4 : -0.4), yc, fz + 0.1, 0.13, 0.13, 0.1, 0, 0, 0, 8)
    }
    k.box(PAL.teal, cx, topY - 1.0, fz + 0.02, cw + 0.06, 0.86, 0.08)
    k.box(PAL.teal, cx, floorY + 1.85, fz + 0.03, cw * 0.94, 0.95, 0.05)
    for (const xc of [cx - 0.62, cx + 0.62]) k.ball(PAL.gold, xc, topY - 1.0, fz + 0.08, 0.11, 0.11, 0.08, 0, 0, 0, 8)
    // cushion
    const kx = cx + 0.4, kz = cz + 0.12
    k.ball(PAL.cushion, kx, topY + 0.25, kz, 1.28, 0.2, 1.56, 0, 0, 0, 12)
    k.ball(0xc2422d, kx, topY + 0.19, kz, 1.33, 0.12, 1.6, 0, 0, 0, 12)
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      k.ball(PAL.gold, kx + sx * 1.16, topY + 0.2, kz + sz * 1.42, 0.11, 0.11, 0.11, 0, 0, 0, 7)
    k.mesh(catRoot, body, 'wild-cat-cabinet')
  }
  const catBody = new T.Group(); catBody.name = 'wild-cat-body'
  catBody.position.set(-2.3, topY + 0.42, -1.1)
  catBody.rotation.y = 0.12
  catRoot.add(catBody)
  {
    const k = new Kit()
    // torso + haunch (sphinx loaf)
    k.ball(PAL.orange, 0, 0.55, -0.15, 0.66, 0.56, 1.25, 0, 0, 0, 12)
    k.ball(PAL.orange, 0, 0.52, -0.82, 0.68, 0.58, 0.64, 0, 0, 0, 12)
    k.ball(PAL.belly, 0, 0.38, 1.04, 0.35, 0.37, 0.24, 0, 0, 0, 10)
    // saddle stripes
    for (const z of [-0.9, -0.5, -0.1, 0.3]) k.ball(PAL.deep, 0, 1.0, z, 0.46, 0.13, 0.14, 0, 0, 0, 9)
    for (const s of [-1, 1]) for (const z of [-0.62, -0.18, 0.26])
      k.ball(PAL.deep, s * 0.59, 0.68, z, 0.1, 0.28, 0.13, s * 0.25, 0, 0, 8)
    // folded hind legs + cream toe tips
    for (const s of [-1, 1]) {
      k.ball(PAL.orange, s * 0.5, 0.34, -0.72, 0.34, 0.32, 0.5, 0, 0, 0, 9)
      k.ball(PAL.belly, s * 0.56, 0.16, -0.28, 0.24, 0.17, 0.44, 0, 0, 0, 8)
      for (const t of [-1, 1]) k.ball(PAL.cream, s * 0.56 + t * 0.11, 0.16, 0.11, 0.085, 0.08, 0.1, 0, 0, 0, 6)
    }
    // tucked left front paw (non-striking)
    k.ball(PAL.orange, -0.44, 0.27, 0.86, 0.29, 0.27, 0.44, 0, 0, 0, 9)
    k.ball(PAL.belly, -0.38, 0.13, 1.24, 0.28, 0.21, 0.35, 0, 0, 0, 9)
    for (const t of [-1, 1]) k.ball(PAL.cream, -0.38 + t * 0.14, 0.12, 1.52, 0.11, 0.1, 0.11, 0, 0, 0, 6)
    k.ball(PAL.cream, -0.38, 0.12, 1.56, 0.12, 0.1, 0.1, 0, 0, 0, 6)
    k.mesh(catBody, body, 'wild-cat-base')
  }
  // tail
  const catTail = new T.Group(); catTail.name = 'wild-cat-tail'; catTail.position.set(0, 0.45, -1.25); catBody.add(catTail)
  {
    const k = new Kit()
    const pts: V3[] = [[0, -0.03, -0.05], [-0.5, -0.17, 0], [-0.86, -0.25, 0.5], [-0.93, -0.29, 1.1], [-0.76, -0.3, 1.6], [-0.56, -0.25, 1.88]]
    k.tube(PAL.orange, pts, 0.15, 22, 6)
    for (const p of [[-0.7, -0.25, 0.3], [-0.93, -0.31, 0.95], [-0.84, -0.32, 1.42]] as V3[])
      k.ball(PAL.deep, p[0], p[1], p[2], 0.16, 0.1, 0.13, 0, 0, 0, 7)
    k.ball(PAL.cream, -0.56, -0.25, 1.9, 0.17, 0.16, 0.19, 0, 0, 0, 8)
    k.mesh(catTail, body, 'wild-cat-tail-mesh')
  }
  // head
  const catHead = new T.Group(); catHead.name = 'wild-cat-head'; catHead.position.set(0, 0.78, 1.0); catBody.add(catHead)
  {
    const k = new Kit()
    k.ball(PAL.orange, 0, 0.16, 0.18, 0.68, 0.6, 0.62, 0, 0, 0, 12)
    k.ball(PAL.deep, 0, 0.69, 0.12, 0.15, 0.1, 0.46, 0, 0, 0, 8)
    for (const s of [-1, 1]) {
      k.ball(PAL.deep, s * 0.53, 0.38, 0.06, 0.12, 0.22, 0.34, 0, 0, 0, 8)
      k.ball(PAL.cream, s * 0.43, -0.03, 0.47, 0.34, 0.3, 0.3, 0, 0, 0, 9)
      // ears
      k.cone(PAL.orange, s * 0.47, 0.78, 0.0, 0.27, 0.52, -s * 0.26, 0, -0.1, 6)
      k.cone(PAL.pink, s * 0.46, 0.76, 0.11, 0.15, 0.33, -s * 0.26, 0, -0.1, 6)
      k.ball(PAL.cream, s * 0.58, 0.98, 0.0, 0.06, 0.07, 0.06, 0, 0, 0, 6)
      for (const w of [-1, 0, 1]) k.box(PAL.white, s * 0.98, 0.03 + w * 0.075, 0.6 + w * 0.02, 0.6, 0.03, 0.03, s * w * 0.1, -s * 0.22)
    }
    k.ball(PAL.cream, 0, 0.0, 0.64, 0.31, 0.23, 0.25, 0, 0, 0, 9)
    k.ball(PAL.rose, 0, 0.115, 0.86, 0.115, 0.085, 0.085, 0, 0, 0, 8)
    k.ball(PAL.deep, 0, -0.035, 0.855, 0.04, 0.032, 0.03, 0, 0, 0, 6)
    for (const s of [-1, 1]) k.ball(PAL.deep, s * 0.07, -0.075, 0.845, 0.055, 0.028, 0.03, s * 0.3, 0, 0, 6)
    k.mesh(catHead, body, 'wild-cat-head-mesh')
  }
  const catEyesOpen = new T.Group(); catEyesOpen.name = 'wild-cat-eyes-open'; catHead.add(catEyesOpen)
  {
    const k = new Kit()
    for (const s of [-1, 1]) {
      k.ball(0xffecb0, s * 0.3, 0.3, 0.7, 0.16, 0.155, 0.1, 0, 0, 0, 9)
      k.ball(0x9fc95a, s * 0.3, 0.3, 0.77, 0.108, 0.118, 0.06, 0, 0, 0, 8)
      k.ball(PAL.ink, s * 0.3, 0.3, 0.82, 0.034, 0.098, 0.04, 0, 0, 0, 7)
      k.ball(PAL.white, s * 0.3 - 0.04, 0.36, 0.845, 0.03, 0.03, 0.02, 0, 0, 0, 6)
    }
    const m = k.mesh(catEyesOpen, body, 'wild-cat-eyes-open-mesh')
    m.frustumCulled = false
  }
  const catEyesClosed = new T.Group(); catEyesClosed.name = 'wild-cat-eyes-closed'; catHead.add(catEyesClosed)
  {
    const k = new Kit()
    for (const s of [-1, 1]) {
      k.ball(PAL.orange, s * 0.3, 0.31, 0.7, 0.18, 0.13, 0.095, 0, 0, 0, 8)
      k.ring(PAL.ink, s * 0.3, 0.45, 0.795, 0.15, 0.032, 0, 0, Math.PI, Math.PI, 12)
    }
    k.mesh(catEyesClosed, body, 'wild-cat-eyes-closed-mesh')
  }
  // striking paw (arm extends along +X from shoulder pivot)
  const catArm = new T.Mesh(new T.BufferGeometry(), body)
  {
    const k = new Kit()
    k.ball(PAL.orange, 0.42, 0, 0, 0.55, 0.3, 0.33, 0, 0, 0, 9)
    k.ball(PAL.orange, 0.76, 0.02, 0, 0.34, 0.3, 0.32, 0, 0, 0, 8)
    k.ball(PAL.orange, 1.1, 0, 0, 0.56, 0.27, 0.31, 0, 0, 0, 9)
    k.ball(PAL.cream, 1.5, 0, 0, 0.21, 0.28, 0.3, 0, 0, 0, 8)
    k.ball(PAL.cream, 1.9, 0, 0.02, 0.5, 0.4, 0.5, 0, 0, 0, 11)
    k.ball(PAL.orange, 1.82, 0.27, -0.02, 0.36, 0.16, 0.36, 0, 0, 0, 9)
    for (const z of [-0.25, 0, 0.25]) {
      k.ball(PAL.pink, 2.22, -0.14, z, 0.14, 0.14, 0.125, 0, 0, 0, 7)
      k.ball(0xffe9dc, 2.2, -0.13, z, 0.085, 0.085, 0.06, 0, 0, 0, 6)
      k.cone(PAL.white, 2.74, -0.07, z, 0.08, 0.42, -Math.PI / 2, 0, 0, 6)
    }
    k.ball(PAL.pink, 2.08, -0.33, 0, 0.24, 0.13, 0.29, 0, 0, 0, 8)
    k.ball(0xffe9dc, 2.08, -0.36, 0, 0.13, 0.06, 0.16, 0, 0, 0, 7)
    const g = k.geo()
    catArm.geometry = g
    catArm.name = 'wild-cat-arm'
    catArm.position.set(0.48, 0.5, 0.92)
    catArm.rotation.order = 'ZYX'
    catBody.add(catArm)
  }

  // ------------------------------------------------------------------ GECKO (d=962)
  const gekD = 962
  const gekRoot = new T.Group(); gekRoot.name = 'wild-gecko'; station(gekRoot, gekD); scene.add(gekRoot)
  const wallFace = -3.88, wallCx = -4.05, wallCz = -1.4, wallLen = 8.4
  const geckoGy = groundAt(gekD, wallFace, wallCz)
  const wallTop = 3.15
  {
    const k = new Kit()
    const fx = wallFace, yBot = geckoGy - 0.3, h = wallTop - yBot, ym = (wallTop + yBot) / 2
    k.box(PAL.plaster, wallCx, ym, wallCz, 0.34, h, wallLen)
    k.box(PAL.teal, fx + 0.012, geckoGy + 1.5, wallCz, 0.05, 2.2, wallLen)
    k.box(PAL.cream, fx + 0.02, geckoGy + 2.66, wallCz, 0.06, 0.14, wallLen + 0.02)
    k.box(PAL.gold, fx + 0.02, geckoGy + 2.77, wallCz, 0.06, 0.07, wallLen + 0.02)
    k.box(PAL.stone, -4.03, geckoGy + 0.22, wallCz, 0.5, 0.55, wallLen + 0.14)
    // plaster patches
    k.box(0xe9d3aa, fx + 0.005, 0.35, 0.4, 0.04, 1.3, 1.1)
    k.box(0xe6cea2, fx + 0.005, -1.9, -3.2, 0.04, 1.0, 1.4)
    // coping
    k.box(PAL.capDark, -4.02, wallTop - 0.05, wallCz, 0.7, 0.14, wallLen + 0.18)
    k.box(PAL.cap, -4.02, wallTop + 0.14, wallCz, 0.56, 0.24, wallLen + 0.08)
    k.box(PAL.capLight, -4.02, wallTop + 0.32, wallCz, 0.32, 0.14, wallLen - 0.1)
    // pilasters
    for (const z of [-5.1, 2.3]) k.box(0xf8ead0, fx + 0.03, ym - 0.2, z, 0.08, h - 0.9, 0.55)
    // cascading bougainvillea + leaves over the far end of the wall
    const leafCols = [PAL.leafDark, PAL.leaf, 0x3b7d47, PAL.leafLight]
    const lv: V3[] = [
      [-3.76, 3.28, -4.9], [-3.72, 3.1, -4.45], [-3.68, 2.86, -4.0], [-3.72, 3.38, -3.65], [-3.76, 2.62, -3.95],
      [-3.68, 3.02, -3.2], [-3.72, 3.34, -2.9], [-3.78, 3.2, 2.2], [-3.74, 2.9, 2.45], [-3.92, 3.62, -4.6],
      [-3.92, 3.66, -3.9], [-3.9, 3.6, -3.1], [-3.92, 3.62, 2.0], [-3.72, 3.3, -5.2],
    ]
    lv.forEach((p, i) => {
      const a = 0.5 + (i * 37 % 11) / 11 * 2.2
      k.ball(leafCols[i % 4], p[0], p[1], p[2], 0.055, 0.2 + (i % 3) * 0.03, 0.32 + (i % 2) * 0.06, a, (i % 5) * 0.6, 0.3, 6)
    })
    const bl: V3[] = [[-3.66, 3.25, -4.7], [-3.62, 2.95, -4.1], [-3.66, 3.3, -3.4], [-3.64, 2.75, -3.9], [-3.68, 3.12, 2.1], [-3.86, 3.72, -4.2], [-3.64, 2.95, -2.95]]
    bl.forEach((p, i) => k.ball(i % 2 ? PAL.red : PAL.blossom, p[0], p[1], p[2], 0.11, 0.11, 0.11, 0, 0, 0, 6))
    k.mesh(gekRoot, body, 'wild-gecko-wall')
  }
  const gekBody = new T.Group(); gekBody.name = 'wild-gecko-body'
  const GSC = 1.18
  gekBody.position.set(wallFace + 0.01, 0.72, -1.6)
  gekBody.scale.setScalar(GSC)
  gekRoot.add(gekBody)
  {
    const k = new Kit()
    k.ball(PAL.jade, 0.1, -0.12, 0, 0.16, 0.44, 0.27, 0, 0, 0, 10)
    k.ball(PAL.lime, 0.215, -0.1, 0, 0.07, 0.36, 0.13, 0, 0, 0, 8)
    k.ball(PAL.jade, 0.1, -0.45, 0, 0.14, 0.22, 0.22, 0, 0, 0, 9)
    k.ball(PAL.jade, 0.1, 0.27, 0, 0.13, 0.17, 0.17, 0, 0, 0, 9)
    k.ball(PAL.cream, 0.02, -0.12, 0, 0.06, 0.36, 0.18, 0, 0, 0, 8)
    for (const [sy, sz] of [[-0.32, 0.06], [-0.14, -0.06], [0.04, 0.07], [0.18, -0.05], [-0.42, -0.03]] as [number, number][])
      k.ball(0xffa63d, 0.262, sy, sz, 0.035, 0.065, 0.065, 0, 0, 0, 6)
    for (const s of [-1, 1]) {
      // front leg
      k.ball(PAL.jadeDark, 0.11, 0.2, s * 0.17, 0.085, 0.085, 0.1, 0, 0, 0, 7)
      k.rod(PAL.jadeDark, [0.11, 0.2, s * 0.18], [0.13, 0.35, s * 0.44], 0.07, 0.06)
      k.ball(PAL.jadeDark, 0.13, 0.35, s * 0.44, 0.07, 0.07, 0.07, 0, 0, 0, 6)
      k.rod(PAL.jade, [0.13, 0.35, s * 0.44], [0.15, 0.14, s * 0.57], 0.058, 0.05)
      for (const [dy, dz] of [[0.12, 0.02], [0.01, -0.06], [-0.11, -0.01]] as [number, number][]) {
        k.ball(0xc6e08a, 0.15, 0.08 + dy, s * (0.71 + dz), 0.055, 0.05, 0.105, s * 0.4, 0, 0, 6)
        k.ball(0xd7eaa4, 0.16, 0.09 + dy * 1.25, s * (0.82 + dz), 0.042, 0.04, 0.045, 0, 0, 0, 6)
      }
      // hind leg
      k.ball(PAL.jadeDark, 0.11, -0.42, s * 0.16, 0.085, 0.085, 0.1, 0, 0, 0, 7)
      k.rod(PAL.jadeDark, [0.11, -0.42, s * 0.17], [0.13, -0.25, s * 0.43], 0.07, 0.06)
      k.ball(PAL.jadeDark, 0.13, -0.25, s * 0.43, 0.07, 0.07, 0.07, 0, 0, 0, 6)
      k.rod(PAL.jade, [0.13, -0.25, s * 0.43], [0.15, -0.55, s * 0.54], 0.058, 0.05)
      for (const [dy, dz] of [[0.1, 0.03], [0.0, -0.05], [-0.1, 0]] as [number, number][]) {
        k.ball(0xc6e08a, 0.15, -0.62 + dy, s * (0.68 + dz), 0.055, 0.05, 0.105, -s * 0.3, 0, 0, 6)
        k.ball(0xd7eaa4, 0.16, -0.63 + dy * 1.2, s * (0.79 + dz), 0.042, 0.04, 0.045, 0, 0, 0, 6)
      }
    }
    k.mesh(gekBody, body, 'wild-gecko-base')
  }
  const gekTail = new T.Group(); gekTail.name = 'wild-gecko-tail'; gekTail.position.set(0.1, -0.6, 0); gekBody.add(gekTail)
  {
    const k = new Kit()
    k.tube(PAL.jade, [[0, 0.02, 0], [0, -0.18, 0.1], [0, -0.38, 0.3], [0, -0.46, 0.58], [0, -0.36, 0.82]], 0.085, 14, 6, 0.04)
    k.ball(PAL.lime, 0, -0.3, 0.94, 0.055, 0.055, 0.075, 0, 0.5, 0, 6)
    for (const p of [[0.06, -0.22, 0.14], [0.05, -0.42, 0.42], [0.045, -0.42, 0.68]] as V3[])
      k.ball(0xffa63d, p[0], p[1], p[2], 0.035, 0.06, 0.05, 0, 0, 0, 6)
    k.mesh(gekTail, body, 'wild-gecko-tail-mesh')
  }
  const gekHead = new T.Group(); gekHead.name = 'wild-gecko-head'; gekHead.position.set(0.1, 0.38, 0); gekBody.add(gekHead)
  let gekMouthX = 0.31
  {
    const k = new Kit()
    k.ball(0x449f6a, 0.06, 0.14, 0, 0.2, 0.21, 0.26, 0, 0, 0, 10)
    k.ball(0x59b37a, 0.14, 0.19, 0, 0.15, 0.15, 0.17, 0, 0, 0, 9)
    k.ball(0x4aa371, 0.03, 0.13, 0, 0.16, 0.17, 0.15, 0, 0, 0, 8)
    k.ball(PAL.geckoBelly, 0.13, 0.065, 0, 0.12, 0.075, 0.13, 0, 0, 0, 8)
    k.ball(0xd9586a, gekMouthX - 0.02, 0.13, 0, 0.045, 0.055, 0.095, 0, 0, 0, 7)
    for (const s of [-1, 1]) {
      k.ball(0x2f8458, 0.1, 0.32, s * 0.17, 0.1, 0.05, 0.11, 0, 0, 0, 7)
      k.ball(PAL.eyeGold, 0.14, 0.26, s * 0.205, 0.105, 0.105, 0.1, 0, 0, 0, 9)
      k.ball(PAL.ink, 0.225, 0.265, s * 0.205, 0.028, 0.075, 0.042, 0, 0, 0, 7)
      k.ball(PAL.white, 0.243, 0.302, s * 0.23, 0.02, 0.02, 0.015, 0, 0, 0, 5)
      k.ball(PAL.ink, 0.272, 0.205, s * 0.05, 0.018, 0.016, 0.018, 0, 0, 0, 5)
    }
    k.ball(0xffa63d, 0.02, 0.345, 0, 0.05, 0.03, 0.08, 0, 0, 0, 6)
    k.ball(0xffa63d, 0.01, 0.3, 0.09, 0.04, 0.03, 0.05, 0, 0, 0, 5)
    k.mesh(gekHead, body, 'wild-gecko-head-mesh')
  }
  const gekTongue = new T.Mesh(new T.BufferGeometry(), body)
  {
    const k = new Kit()
    k.rod(PAL.tongue, [-0.02, 0, 0], [1.0, 0, 0], 0.115, 0.075, 7)
    k.ball(PAL.tongue, 0.25, 0, 0, 0.135, 0.13, 0.13, 0, 0, 0, 7)
    k.ball(PAL.tongueTip, 1.04, 0, 0, 0.2, 0.19, 0.19, 0, 0, 0, 9)
    k.ball(0xffc2cc, 1.12, 0.03, 0.03, 0.09, 0.09, 0.09, 0, 0, 0, 6)
    gekTongue.geometry = k.geo()
    gekTongue.name = 'wild-gecko-tongue'
    gekTongue.position.set(gekMouthX, 0.13, 0)
    gekTongue.visible = false
    gekHead.add(gekTongue)
  }

  // ------------------------------------------------------------------ SPIDER (d=705)
  const spiD = 705
  const spiRoot = new T.Group(); spiRoot.name = 'wild-spider'; station(spiRoot, spiD); scene.add(spiRoot)
  const spiGy = groundAt(spiD, 5.55, 0.45)
  const poleX = 5.55, poleZ = 0.45, armY = 3.62, webZ = 0.72
  {
    const k = new Kit()
    k.rod(PAL.bamboo, [poleX, spiGy - 0.6, poleZ], [poleX, 3.86, poleZ], 0.3, 0.26, 9)
    for (let i = 0; i < 6; i++) {
      const y = spiGy + 1.6 + i * 2.75
      if (y < 3.5) k.ring(0x8f6f34, poleX, y, poleZ, 0.3, 0.045, Math.PI / 2, 0, 0, Math.PI * 2, 12)
    }
    k.ball(0x6f4a28, poleX, 3.92, poleZ, 0.2, 0.16, 0.2, 0, 0, 0, 8)
    // crossarm + lashings + brace
    k.box(PAL.wood, 4.3, armY, poleZ, 2.5, 0.24, 0.26)
    k.box(PAL.gold, 3.1, armY, poleZ, 0.12, 0.3, 0.32)
    for (const y of [armY - 0.02, armY + 0.14]) k.ring(PAL.rope, poleX, y, poleZ, 0.36, 0.055, Math.PI / 2, 0, 0, Math.PI * 2, 12)
    k.rod(PAL.wood, [poleX, 2.5, poleZ], [4.3, armY - 0.14, poleZ], 0.09, 0.08)
    k.ball(PAL.dark, 4.3, armY - 0.16, poleZ, 0.12, 0.12, 0.12, 0, 0, 0, 6)
    // friendly foliage at the pole head
    for (const [x, y, z, a] of [[5.95, 3.72, 0.5, 0.7], [5.9, 3.45, 0.75, 2.1], [5.2, 3.95, 0.4, -0.5]] as [number, number, number, number][])
      k.ball(PAL.leafDark, x, y, z, 0.05, 0.2, 0.34, a, a * 0.4, 0.2, 6)
    k.ball(PAL.blossom, 5.98, 3.82, 0.58, 0.1, 0.1, 0.1, 0, 0, 0, 6)
    k.mesh(spiRoot, body, 'wild-spider-frame')
  }
  const web = new T.Group(); web.name = 'wild-spider-web'
  web.position.set(poleX, armY, webZ)
  spiRoot.add(web)
  {
    const k = new Kit()
    const spokes = 6, a0 = Math.PI, da = Math.PI / 2 / (spokes - 1)
    const rings = [0.45, 0.78, 1.1, 1.42, 1.74, 2.06, 2.38]
    const pt = (ang: number, r: number): [number, number] => [Math.cos(ang) * r, Math.sin(ang) * r]
    for (let i = 0; i < spokes; i++) {
      const a = a0 + i * da, p = pt(a, 2.52)
      k.rod(PAL.web, [0.14 * Math.cos(a), 0.14 * Math.sin(a), 0], [p[0], p[1], 0], 0.018, 0.014, 4)
    }
    for (let j = 0; j < rings.length; j++) {
      const r = rings[j]
      for (let i = 0; i < spokes - 1; i++) {
        const p1 = pt(a0 + i * da, r), p2 = pt(a0 + (i + 1) * da, r)
        const am = a0 + (i + 0.5) * da, m = pt(am, r * 0.965)
        k.rod(PAL.web, [p1[0], p1[1], 0], [m[0], m[1], 0], 0.015, 0.015, 4)
        k.rod(PAL.web, [m[0], m[1], 0], [p2[0], p2[1], 0], 0.015, 0.015, 4)
      }
    }
    // anchor threads tying the two straight edges back to beam and pole
    for (const q of [0.5, 1.0, 1.5, 2.0, 2.4]) {
      k.rod(PAL.web, [-q, 0.02, 0], [-q, 0.2, 0], 0.014, 0.014, 4)
      k.rod(PAL.web, [0.02, -q, 0], [0.2, -q, 0], 0.014, 0.014, 4)
    }
    k.mesh(web, silkMat, 'wild-spider-web-silk')
  }
  const spider = new T.Group(); spider.name = 'wild-spider-bug'
  spider.position.set(-0.74, -0.74, 0.09)
  web.add(spider)
  {
    const k = new Kit()
    k.ball(PAL.gold, 0, 0.3, -0.08, 0.27, 0.3, 0.19, 0, 0, 0, 10)
    k.ball(0xffd97a, 0, 0.36, 0.04, 0.16, 0.19, 0.09, 0, 0, 0, 8)
    for (const s of [-1, 1]) {
      k.ball(PAL.ink, s * 0.095, 0.32, 0.095, 0.045, 0.2, 0.035, 0, 0, 0, 7)
      k.ball(PAL.white, s * 0.085, 0.52, 0.12, 0.032, 0.032, 0.02, 0, 0, 0, 5)
    }
    k.ball(0x35272c, 0, 0.0, 0.02, 0.15, 0.14, 0.12, 0, 0, 0, 8)
    for (const s of [-1, 1]) {
      k.ball(PAL.white, s * 0.06, 0.06, 0.13, 0.027, 0.027, 0.02, 0, 0, 0, 5)
      k.ball(PAL.white, s * 0.115, 0.02, 0.105, 0.022, 0.022, 0.018, 0, 0, 0, 5)
      k.ball(PAL.pink, s * 0.042, -0.085, 0.125, 0.034, 0.045, 0.03, 0, 0, 0, 5)
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.5 + 0.08
        const bx = s * 0.12, by = -0.01 - i * 0.012
        const kx = s * (0.14 + 0.4 * Math.cos(a)), ky = 0.06 + 0.42 * Math.sin(a) + (i - 1.5) * 0.03
        const fxp = s * (0.14 + 0.8 * Math.cos(a * 0.82 + 0.12 * s)), fyp = 0.04 + 0.82 * Math.sin(a * 0.82 + 0.12 * s) + (i - 1.5) * 0.05
        k.rod(0x33262a, [bx, by, 0.02], [kx, ky, 0], 0.036, 0.03, 5)
        k.rod(0x33262a, [kx, ky, 0], [fxp, fyp, 0.02], 0.03, 0.022, 5)
        k.ball(PAL.gold, kx, ky, 0, 0.052, 0.052, 0.045, 0, 0, 0, 6)
      }
    }
    k.mesh(spider, body, 'wild-spider-bug-mesh')
  }

  // ------------------------------------------------------------------ ANTS (d=112)
  const antD = 112
  const antRoot = new T.Group(); antRoot.name = 'wild-antplant'; station(antRoot, antD); scene.add(antRoot)
  const antGy = groundAt(antD, 6.75, 0.85)
  const branchPts: V3[] = [
    [6.35, 0.5, 0.8], [5.55, 1.0, 0.66], [4.55, 1.32, 0.5], [3.5, 1.44, 0.38],
    [2.45, 1.56, 0.3], [1.55, 1.84, 0.24], [1.0, 2.1, 0.2],
  ]
  const branch = new T.CatmullRomCurve3(branchPts.map(p => v(p[0], p[1], p[2])))
  {
    const k = new Kit()
    k.tube(PAL.bark, branchPts, 0.13, 26, 7)
    k.rod(PAL.bark, [6.55, antGy - 0.6, 0.85], [6.37, 0.52, 0.8], 0.26, 0.2, 8)
    for (const f of [0.22, 0.48, 0.74]) {
      const y = antGy + (0.52 - antGy) * f
      k.ball(0xead9b0, 6.54 + (6.37 - 6.54) * f, y, 0.85 + (0.8 - 0.85) * f, 0.235, 0.09, 0.235, 0, 0, 0, 8)
    }
    for (const [x, y, z, w] of [[5.7, 0.94, 0.7, 0.85], [4.25, 1.38, 0.46, 0.75], [3.05, 1.48, 0.34, 0.6], [2.05, 1.66, 0.27, 0.62], [1.42, 1.94, 0.22, 0.5]])
      k.ball(PAL.barkDark, x, y, z, 0.14 * w + 0.06, 0.14 * w + 0.05, 0.14 * w + 0.05, 0, 0, 0, 6)
    // lush leaves at the tip + sprigs
    for (const [x, y, z, w, h, d, rz, ry, c] of [
      [0.4, 2.36, 0.2, 0.95, 0.055, 0.36, 0.38, 0.18, PAL.leaf],
      [0.58, 2.68, 0.14, 0.86, 0.05, 0.31, -0.28, -0.12, PAL.leafDark],
      [1.4, 2.44, 0.16, 0.66, 0.045, 0.26, 0.95, 0.35, PAL.leafLight],
      [4.2, 1.54, 0.34, 0.56, 0.045, 0.22, -0.55, 0.55, PAL.leafDark],
      [5.65, 1.0, 0.58, 0.52, 0.04, 0.2, -0.85, -0.5, PAL.leafLight],
      [6.35, 0.72, 0.72, 0.55, 0.045, 0.21, 0.35, 0.9, PAL.leafDark],
    ] as [number, number, number, number, number, number, number, number, number][])
      k.ball(c, x, y, z, w, h, d, rz, ry, 0, 8)
    // leaf midribs
    k.box(0xa5d16d, 0.4, 2.385, 0.2, 1.1, 0.02, 0.045, 0.38, 0.18)
    k.box(0xa5d16d, 0.58, 2.695, 0.14, 1.0, 0.02, 0.04, -0.28, -0.12)
    k.mesh(antRoot, body, 'wild-ant-branch')
  }
  const ANT_N = 8
  const antMat = new T.MeshLambertMaterial({ vertexColors: true })
  let ants: T.InstancedMesh
  let crumbs: T.InstancedMesh
  {
    const k = new Kit()
    k.ball(PAL.antDark, 0, 0.07, -0.12, 0.078, 0.07, 0.1, 0, 0, 0, 6)
    k.ball(PAL.antMid, 0, 0.075, 0.01, 0.055, 0.055, 0.072, 0, 0, 0, 6)
    k.ball(PAL.antHead, 0, 0.082, 0.118, 0.064, 0.06, 0.062, 0, 0, 0, 6)
    k.ball(PAL.antMid, 0, 0.045, -0.02, 0.05, 0.035, 0.09, 0, 0, 0, 5)
    for (const s of [-1, 1]) {
      k.ball(PAL.gold, s * 0.045, 0.1, 0.145, 0.018, 0.018, 0.018, 0, 0, 0, 4)
      k.box(PAL.antDark, s * 0.045, 0.17, 0.17, 0.018, 0.16, 0.018, 0, 0, -s * 0.42)
      k.box(PAL.antDark, s * 0.055, 0.15, 0.19, 0.016, 0.13, 0.016, 0, 0, -s * 0.78)
      for (let i = 0; i < 3; i++) {
        k.box(PAL.antDark, s * 0.095, 0.048, -0.05 + i * 0.06, 0.17, 0.018, 0.018, 0, 0, s * 0.5)
        k.box(PAL.antDark, s * 0.155, 0.02, -0.05 + i * 0.06, 0.018, 0.075, 0.018, 0, 0, 0)
      }
    }
    ants = new T.InstancedMesh(k.geo(), antMat, ANT_N)
    ants.name = 'wild-ants'
    ants.frustumCulled = false
    antRoot.add(ants)
    const cg = new T.SphereGeometry(0.115, 6, 4).scale(1.05, 0.86, 1.15)
    crumbs = new T.InstancedMesh(cg, new T.MeshLambertMaterial({ color: 0xffffff }), ANT_N)
    crumbs.name = 'wild-ant-crumbs'
    crumbs.frustumCulled = false
    const crumbCols = [PAL.crumbGold, PAL.crumbCream, PAL.crumbRed, PAL.crumbGreen, PAL.crumbBrown, PAL.crumbCream, PAL.crumbGold, PAL.crumbGreen, PAL.crumbRed]
    for (let i = 0; i < ANT_N; i++) crumbs.setColorAt(i, new T.Color(crumbCols[i]))
    if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true
    antRoot.add(crumbs)
  }

  // ------------------------------------------------------------------ DRAGONFLY (front yard, d≈134..164)
  const flyRoot = new T.Group(); flyRoot.name = 'wild-dragonfly'; scene.add(flyRoot)
  const flyBody = new T.Group(); flyBody.name = 'wild-dragonfly-body'; flyRoot.add(flyBody)
  {
    const k = new Kit()
    k.ball(0xf05a35, 0, 0.02, 0.1, 0.15, 0.15, 0.27, 0, 0, 0, 9)
    k.ball(PAL.gold, 0, 0.04, 0.0, 0.12, 0.12, 0.07, 0, 0, 0, 8)
    for (let i = 0; i < 6; i++) {
      const z = -0.17 - i * 0.145, r = 0.105 - i * 0.009
      k.ball(0x0f8790, 0, 0.02 - i * 0.006, z, r * 1.06, r * 1.02, 0.09, 0, 0, 0, 7)
      if (i < 5) k.ball(PAL.gold, 0, 0.02 - i * 0.006, z - 0.07, r * 0.92, r * 0.9, 0.035, 0, 0, 0, 6)
    }
    k.ball(0x163c44, 0, -0.02, -1.06, 0.055, 0.055, 0.13, 0, 0, 0, 6)
    k.ball(0x1a6e74, 0, 0, 0.52, 0.1, 0.1, 0.085, 0, 0, 0, 8)
    for (const s of [-1, 1]) {
      k.ball(0x2fb3b8, s * 0.115, 0.035, 0.46, 0.135, 0.14, 0.13, 0, 0, 0, 9)
      k.ball(0xd9ffff, s * 0.15, 0.085, 0.555, 0.04, 0.04, 0.03, 0, 0, 0, 6)
      k.ball(0x155c62, s * 0.07, 0.03, 0.53, 0.03, 0.03, 0.03, 0, 0, 0, 5)
      for (let i = 0; i < 3; i++)
        k.rod(PAL.ink, [s * 0.08, -0.09, 0.04 + i * 0.09], [s * 0.23, -0.24, 0.1 + i * 0.09], 0.02, 0.016, 5)
    }
    k.mesh(flyBody, body, 'wild-dragonfly-body-mesh')
  }
  const flyWings = new T.Mesh(new T.BufferGeometry(), wingMat)
  {
    const k = new Kit()
    for (const s of [-1, 1]) {
      k.ball(0xd8f4ff, s * 0.6, 0.06, 0.32, 0.62, 0.014, 0.235, 0, -s * 0.26, 0, 10)
      k.ball(0xb9ebfa, s * 0.5, 0.045, 0.02, 0.54, 0.014, 0.26, 0, -s * 0.1, 0, 10)
      k.box(0x1f7b7d, s * 0.6, 0.08, 0.46, 1.1, 0.022, 0.04, 0, -s * 0.26)
      k.box(0x1f7b7d, s * 0.5, 0.065, 0.16, 0.95, 0.022, 0.036, 0, -s * 0.1)
    }
    flyWings.geometry = k.geo()
    flyWings.name = 'wild-dragonfly-wings'
    flyWings.position.set(0, 0.1, 0.02)
    flyBody.add(flyWings)
  }
  flyRoot.scale.setScalar(1.55)

  // ------------------------------------------------------------------ culling windows
  const win = {
    ant: [74, 150] as [number, number],
    fly: [104, 196] as [number, number],
    cat: [346, 432] as [number, number],
    spi: [656, 752] as [number, number],
    gek: [908, 1012] as [number, number],
  }
  const inWin = (d: number, w: [number, number]) => d > w[0] && d < w[1]

  // ------------------------------------------------------------------ pose helpers
  type ArmPose = { rx: number; ry: number; rz: number; sx: number }
  const armRest: ArmPose = { rx: 0.02, ry: 0.16, rz: -1.14, sx: 0.42 }
  const armWind: ArmPose = { rx: -0.42, ry: 0.2, rz: 1.02, sx: 0.82 }
  // Keep solid scenery outside the steering envelope. Only the animated strikes cross it.
  antRoot.translateX(2.8);antRoot.translateY(-6.9)
  spiRoot.translateX(4.35)
  gekRoot.translateX(-4.15);gekRoot.translateZ(1.6)
  catRoot.translateX(-6.35)
  const armStrike: ArmPose = { rx: -1.0, ry: -0.1, rz: -0.083, sx: 3.65 }
  const mix = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({
    rx: a.rx + (b.rx - a.rx) * k, ry: a.ry + (b.ry - a.ry) * k,
    rz: a.rz + (b.rz - a.rz) * k, sx: a.sx + (b.sx - a.sx) * k,
  })
  const setArm = (p: ArmPose) => {
    catArm.rotation.set(p.rx, p.ry, p.rz)
    catArm.scale.set(p.sx, 1, 1)
  }
  setArm(armRest)

  const dummy = new T.Object3D()
  const tmpA = v(0, 0, 0), tmpB = v(0, 0, 0), tmpC = v(0, 0, 0)
  const antSpan = 0.86
  const antScale = 1.42
  const crumbOff = v(0.055 * antScale, 0.2 * antScale, 0.155 * antScale)
  const crumbScale = [1.0, 1.15, 0.9, 1.05, 0.95, 1.1, 0.92, 1.02]

  // ------------------------------------------------------------------ dragonfly flight state
  const hash = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const flyTarget = (k: number) => ({
    s: 133 + 23 * hash(k * 1.13 + 3.2),
    x: -2.6 + 5.2 * hash(k * 2.71 + 11.4),
    y: 0.0 + 1.9 * hash(k * 1.87 + 27.9),
  })
  function flyState(tt: number, d: number) {
    const s = clamp(d + 4.6 + 1.9 * Math.sin(tt * 0.62), 126, 170)
    const dart = 0.95 * Math.tanh(4.5 * Math.sin(tt * 2.35))
    const x = clamp(1.25 * Math.sin(tt * 1.05) + dart + 0.22 * Math.sin(tt * 4.7), -2.6, 2.6)
    const y = clamp(1.0 + 0.45 * Math.sin(tt * 1.55 + 0.4) + 0.14 * Math.sin(tt * 4.1), 0.35, 1.9)
    return { s, x, y }
  }
  function flyWorld(tt: number, d: number, out: T.Vector3) {
    const st = flyState(tt, d)
    const f = frame(st.s)
    out.set(st.x, st.y, 0).applyQuaternion(f.q).add(f.p)
    return out
  }

  // ------------------------------------------------------------------ per-frame update
  return (d: number, t: number, x: number, y: number, paw?:{d:number,x:number}) => {
    const px = Number.isFinite(x) ? x : 0, py = Number.isFinite(y) ? y : 0, tt = Number.isFinite(t) ? t : 0

    // ---- ants -------------------------------------------------------
    antRoot.visible = inWin(d, win.ant)
    if (antRoot.visible) {
      const span = antSpan, base = (tt * 0.03) % span
      for (let i = 0; i < ANT_N; i++) {
        const u = clamp(0.035 + ((base + i * 0.09) % span), 0, 1)
        branch.getPointAt(u, tmpA)
        branch.getTangentAt(u, tmpB)
        tmpA.y += 0.012 * Math.abs(Math.sin(tt * 13 + i * 1.9))
        dummy.position.copy(tmpA)
        dummy.lookAt(tmpB.add(tmpA))
        dummy.rotateY(0.13 * Math.sin(tt * 8.4 + i * 2.3))
        dummy.scale.setScalar(antScale)
        dummy.updateMatrix()
        ants.setMatrixAt(i, dummy.matrix)
        tmpC.copy(crumbOff).applyQuaternion(dummy.quaternion).add(tmpA)
        tmpC.y += 0.012 * Math.sin(tt * 11 + i * 1.3)
        dummy.position.copy(tmpC)
        dummy.scale.setScalar(crumbScale[i] * antScale)
        dummy.updateMatrix()
        crumbs.setMatrixAt(i, dummy.matrix)
      }
      ants.instanceMatrix.needsUpdate = true
      crumbs.instanceMatrix.needsUpdate = true
    }

    // ---- dragonfly --------------------------------------------------
    flyRoot.visible = inWin(d, win.fly)
    if (flyRoot.visible) {
      flyWorld(tt, d, tmpA)
      flyWorld(tt + 0.05, d + 1.5, tmpB)
      flyWorld(tt - 0.05, d - 1.5, tmpC)
      flyRoot.position.copy(tmpA)
      tmpB.sub(tmpC)
      if (tmpB.lengthSq() > 1e-6) {
        tmpB.normalize().add(tmpA)
        flyRoot.lookAt(tmpB)
        flyRoot.rotateZ(0.22 * Math.sin(tt * 2.7))
      }
      const flap = Math.sin(tt * 128)
      flyWings.rotation.z = 0.24 * flap
      flyWings.rotation.x = 0.34 + 0.1 * Math.sin(tt * 64)
      flyWings.scale.x = 1 + 0.05 * Math.cos(tt * 128)
      flyBody.position.y = 0.03 * Math.sin(tt * 9)
    }

    // ---- cat --------------------------------------------------------
    catRoot.visible = !!paw || inWin(d, win.cat)
    if(catRoot.visible){
      const catD=paw?.d??395,side=Math.sign(paw?.x??2)
      station(catRoot,catD);catRoot.translateX(-6.35*side);catRoot.scale.x=side
      const s = clamp((d - (catD - 30)) / 30, 0, 1)
      const r = clamp((d - catD) / 4, 0, 1)
      const settle = clamp((d - (catD + 10)) / 14, 0, 1)
      const awake = d <= catD ? smooth(s, 0.015, 0.22) : 1 - smooth(settle, 0.25, 0.9)
      const alert = d <= catD ? smooth(s, 0.02, 0.26) : 1 - smooth(settle, 0.1, 0.8)
      const w = smooth(clamp((s - 0.24) / 0.4, 0, 1), 0, 1)
      let sw = 0
      if (d >= catD) sw = 1 - smooth(r, 0.18, 1)
      else if (s > 0.78) sw = Math.pow(clamp((s - 0.78) / 0.22, 0, 1), 2)
      let pose: ArmPose
      if (d < catD) {
        pose = mix(armRest, armWind, w)
        if (sw > 0) pose = mix(pose, armStrike, sw)
      } else {
        pose = mix(armRest, armStrike, sw)
      }
      if (d < catD && s > 0.64 && s < 0.84) pose.rz += 0.035 * Math.sin(tt * 44) * (sw > 0 ? 0.3 : 1)
      setArm(pose)

      // eyes / head / tail
      const open = awake > 0.45
      catEyesOpen.visible = open
      catEyesClosed.visible = !open
      catEyesOpen.scale.y = clamp(awake * 1.15, 0.1, 1)
      catEyesOpen.position.x = clamp(px * 0.035, -0.07, 0.07) * awake
      catEyesOpen.position.y = clamp(py * 0.025, -0.04, 0.045) * awake
      const lunge = sw * (d < catD ? 1 : 1)
      catHead.rotation.x = 0.24 - 0.32 * alert + 0.16 * lunge
      catHead.rotation.y = clamp(px * 0.12, -0.5, 0.5) * alert + 0.16 * lunge
      catHead.position.set(0.04 * lunge, 0.78 - 0.05 * (1 - alert) + 0.06 * alert, 1.0 + 0.14 * lunge + 0.02 * alert)
      const breath = 1 + 0.012 * Math.sin(tt * 1.9) * (1 - alert * 0.7)
      catBody.scale.set(1, breath, 1)
      const tense = d <= catD ? (s > 0.5 && s < 1 ? 1 : 0) : 1 - r
      catTail.rotation.y = 0.1 * Math.sin(tt * 1.4) * (1 - alert * 0.6) + 0.22 * Math.sin(tt * 9.5) * tense * alert
      catTail.rotation.x = -0.16 * alert * (1 - sw) + 0.05 * Math.sin(tt * 2.2)
    }

    // ---- spider -----------------------------------------------------
    spiRoot.visible = inWin(d, win.spi)
    if (spiRoot.visible) {
      const prox = Math.exp(-(((d - (spiD - 4)) / 7.5) ** 2))
      web.rotation.z = 0.018 * Math.sin(tt * 1.35) + 0.032 * Math.sin(tt * 33) * prox
      web.scale.setScalar(1 + 0.02 * Math.sin(tt * 29 + 0.6) * prox)
      spider.position.y = -0.74 + 0.03 * Math.sin(tt * 2.15) + 0.022 * Math.sin(tt * 36) * prox
      spider.rotation.z = 0.05 * Math.sin(tt * 1.7) + 0.1 * Math.sin(tt * 38) * prox
    }

    // ---- gecko ------------------------------------------------------
    gekRoot.visible = inWin(d, win.gek)
    {
      const s = clamp((d - (gekD - 30)) / 30, 0, 1)
      const r = clamp((d - gekD) / 4, 0, 1)
      const settle = clamp((d - (gekD + 9)) / 12, 0, 1)
      const alert = d <= gekD ? smooth(s, 0.02, 0.24) : 1 - smooth(settle, 0.2, 0.95)
      const wind = d <= gekD ? smooth(s, 0.16, 0.68) : 1 - smooth(r, 0.08, 1)
      const tension = d <= gekD && s > 0.62 && s < 0.84 ? 1 : 0
      gekHead.position.set(0.1 + 0.07 * wind * alert, 0.38 - 0.15 * wind * alert, 0)
      gekHead.rotation.z = -0.32 * wind * alert + 0.03 * Math.sin(tt * 46) * tension
      gekHead.rotation.x = clamp((px + 2) * 0.1, -0.38, 0.38) * alert + 0.04 * Math.sin(tt * 1.2)
      gekHead.rotation.y = 0.03 * Math.sin(tt * 2.6)
      gekTail.rotation.x = 0.1 * Math.sin(tt * 1.7) + 0.06 * Math.sin(tt * 9) * wind * alert
      const ext = d < gekD ? Math.pow(clamp((d - (gekD - 5)) / 5, 0, 1), 1.5) : 1 - smooth(r, 0.1, 1)
      gekTongue.visible = ext > 0.015
      const hz = gekHead.rotation.z
      const rootLocalY = gekBody.position.y + GSC * (gekHead.position.y + gekMouthX * Math.sin(hz) + 0.13 * Math.cos(hz))
      const aimY = clamp(py, -0.05, 2.05)
      const theta = Math.atan2(aimY - rootLocalY, 6.95)
      gekTongue.rotation.z = theta - hz + 0.025 * Math.sin(tt * 52) * ext * (1 - r)
      gekTongue.scale.set(Math.max(0.001, 4.85 * ext), 1, 1)
    }
  }
}