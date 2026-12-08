/**
 * Builds a real 3D ceiling from a CeilingSpec: beams, coffers with stepped
 * mouldings, intersection blocks, tray soffits with cove light, slats, crown
 * moulding, recessed downlights and the hanging fixture.
 *
 * Coordinates match viewer-3d's buildRoom: inches, room centred on the
 * origin, x across the width, z along the length, the ceiling plane at
 * y = roomH, everything hangs below it. Static meshes are merged per
 * material so a dense coffer grid stays a handful of draw calls.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CeilingSpec } from "./architectural-spec";
import { makeSpecMaterial } from "./build-object";

export interface SpecCeilingParams {
  roomW: number;
  roomL: number;
  roomH: number;
  /** Outer footprint including wall thickness, for the roof cap. */
  outerW: number;
  outerL: number;
  /** Where the fixture(s) hang; defaults to the room centre. */
  fixtureCenter?: { x: number; z: number };
}

export interface SpecCeilingStats {
  cols: number;
  rows: number;
  beams: number;
  recessedLights: number;
  fixtures: number;
  /** Lowest point of any fixture above the floor, inches. */
  fixtureBottom: number | null;
}

interface Mats {
  field: THREE.Material;
  beam: THREE.Material;
  trim: THREE.Material;
  metal: THREE.Material;
  shade: THREE.Material;
  candle: THREE.Material;
  glow: THREE.Material;
  lens: THREE.Material;
  canTrim: THREE.Material;
  cove: THREE.Material;
  glass: THREE.Material;
}

/**
 * Polished fixture metal. The studio scene has no environment map, so a
 * plain metallic material renders brass nearly brown; a little of the base
 * colour is kept as emission so brass, chrome and bronze read true.
 */
function fixtureMetal(hex: string): THREE.Material {
  const c = new THREE.Color(hex);
  return new THREE.MeshStandardMaterial({
    color: c,
    metalness: 0.45,
    roughness: 0.32,
    emissive: c.clone().multiplyScalar(0.22),
    side: THREE.DoubleSide,
  });
}

/**
 * Ceiling surfaces face down, away from the studio's key lights, so they
 * render far darker than the same paint on a wall. A share of the base
 * colour is added as emission to stand in for light bounced off the floor
 * and walls, keeping the ceiling the colour of the design image.
 */
const CEILING_BOUNCE = 0.3;

function withBounce(mat: THREE.Material, hex: string): THREE.Material {
  const m = mat as THREE.MeshStandardMaterial;
  m.emissive = new THREE.Color(hex).multiplyScalar(CEILING_BOUNCE);
  if (m.map) m.emissiveMap = m.map;
  return m;
}

function makeMats(s: CeilingSpec): Mats {
  const painted = (c: string, rough = 0.78) =>
    withBounce(new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: rough, metalness: 0 }), c);
  let beam: THREE.Material;
  if (s.beamMaterial === "stained_wood") {
    const wood = makeSpecMaterial("wood", s.beamColor, "satin") as THREE.MeshStandardMaterial;
    // The grain texture averages ~0.65 in linear light; lift the base colour
    // so the rendered average matches the spec colour instead of going black.
    if (wood.map) wood.color.multiplyScalar(1.5);
    wood.userData.worldUV = true;
    beam = withBounce(wood, s.beamColor);
  } else {
    beam = painted(s.beamColor, s.beamMaterial === "plaster" ? 0.9 : 0.6);
  }
  const field = painted(s.fieldColor, 0.86);
  const warm = new THREE.Color("#ffd9a0");
  return {
    field,
    beam,
    trim: painted(s.trimColor, 0.55),
    metal: fixtureMetal(s.fixtureMetalColor),
    shade: new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.fixtureShadeColor),
      roughness: 0.8,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(s.fixtureShadeColor),
      emissiveIntensity: 0.18,
    }),
    candle: painted("#f3ede1", 0.5),
    glow: new THREE.MeshStandardMaterial({
      color: warm,
      emissive: warm,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
    lens: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#fff8ec"),
      emissive: new THREE.Color("#fff1d6"),
      emissiveIntensity: 1.6,
    }),
    canTrim: new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.recessedTrimColor),
      roughness: 0.4,
      metalness: 0.15,
    }),
    cove: new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.coveLightColor),
      emissive: new THREE.Color(s.coveLightColor),
      emissiveIntensity: 2.4,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: new THREE.Color("#eef4f6"),
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };
}

/**
 * Real-size UVs for a box (one texture repeat per 30"), with the texture's
 * v axis (the grain direction) along the box's longest side on every face,
 * so wood grain runs down a beam instead of being stretched across it.
 */
function worldScaleBoxUVs(geo: THREE.BoxGeometry, dims: [number, number, number]): void {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const S = 30;
  for (let i = 0; i < pos.count; i++) {
    const n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const axis = n.indexOf(Math.max(...n));
    const inPlane = [0, 1, 2].filter((a) => a !== axis);
    const [a, b] = dims[inPlane[0]] >= dims[inPlane[1]] ? inPlane : [inPlane[1], inPlane[0]];
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    uv.setXY(i, p[b] / S, p[a] / S);
  }
  uv.needsUpdate = true;
}

/** Collects static meshes and merges them per material at the end. */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4): void {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    }
    if (!g.attributes.uv) {
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    }
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
    geo.dispose();
  }

  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rotY = 0): void {
    if (w <= 0.01 || h <= 0.01 || d <= 0.01) return;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
      new THREE.Vector3(1, 1, 1),
    );
    const geo = new THREE.BoxGeometry(w, h, d);
    if (mat.userData.worldUV) worldScaleBoxUVs(geo, [w, h, d]);
    this.add(geo, mat, m);
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos: THREE.Vector3, rot = new THREE.Euler(), scale = new THREE.Vector3(1, 1, 1)): void {
    const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), scale);
    this.add(geo, mat, m);
  }

  flush(parent: THREE.Object3D): number {
    let n = 0;
    for (const [mat, geos] of this.parts) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.name = "specCeilingPart";
      parent.add(mesh);
      n++;
    }
    this.parts.clear();
    return n;
  }
}

/**
 * Stepped crown profile around the inside of a rectangle (cx, cz, w, l):
 * the widest step touches `topY` and each lower step protrudes less, which
 * reads as a moulded cove from below.
 */
function crownRing(
  b: Batch,
  mat: THREE.Material,
  cx: number,
  cz: number,
  w: number,
  l: number,
  topY: number,
  size: number,
  steps = 3,
): void {
  if (size < 0.3 || w <= 0 || l <= 0) return;
  for (let k = 0; k < steps; k++) {
    const p = (size * (steps - k)) / steps; // protrusion from the face
    const h = (size * (k + 1)) / steps; // drop below topY
    const y = topY - h / 2;
    b.box(mat, w, h, p, cx, y, cz - l / 2 + p / 2);
    b.box(mat, w, h, p, cx, y, cz + l / 2 - p / 2);
    b.box(mat, p, h, l - 2 * p, cx - w / 2 + p / 2, y, cz);
    b.box(mat, p, h, l - 2 * p, cx + w / 2 - p / 2, y, cz);
  }
}

/** Thin rectangular picture-frame moulding hanging from `topY`. */
function frameRing(
  b: Batch,
  mat: THREE.Material,
  cx: number,
  cz: number,
  w: number,
  l: number,
  topY: number,
  width: number,
  depth: number,
): void {
  if (w <= width * 2 || l <= width * 2) return;
  const y = topY - depth / 2;
  b.box(mat, w, depth, width, cx, y, cz - l / 2 + width / 2);
  b.box(mat, w, depth, width, cx, y, cz + l / 2 - width / 2);
  b.box(mat, width, depth, l - 2 * width, cx - w / 2 + width / 2, y, cz);
  b.box(mat, width, depth, l - 2 * width, cx + w / 2 - width / 2, y, cz);
  // Small bead on the inner edge gives the frame a profile.
  const bead = width * 0.35;
  b.box(mat, w - 2 * width, depth * 0.6, bead, cx, y - depth * 0.2, cz - l / 2 + width + bead / 2);
  b.box(mat, w - 2 * width, depth * 0.6, bead, cx, y - depth * 0.2, cz + l / 2 - width - bead / 2);
  b.box(mat, bead, depth * 0.6, l - 2 * width - 2 * bead, cx - w / 2 + width + bead / 2, y - depth * 0.2, cz);
  b.box(mat, bead, depth * 0.6, l - 2 * width - 2 * bead, cx + w / 2 - width - bead / 2, y - depth * 0.2, cz);
}

function recessedCan(b: Batch, m: Mats, x: number, y: number, z: number): void {
  b.mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.3, 28), m.canTrim, new THREE.Vector3(x, y - 0.15, z));
  b.mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.34, 28), m.lens, new THREE.Vector3(x, y - 0.16, z));
}

function rodBetween(b: Batch, mat: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r: number): void {
  const dir = new THREE.Vector3().subVectors(c, a);
  const len = dir.length();
  if (len < 0.05) return;
  const geo = new THREE.CylinderGeometry(r, r, len, 8);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, c).multiplyScalar(0.5);
  b.add(geo, mat, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
}

function candle(b: Batch, m: Mats, s: CeilingSpec, x: number, y: number, z: number, scale = 1): void {
  b.mesh(new THREE.CylinderGeometry(1.1 * scale, 0.7 * scale, 0.8 * scale, 14), m.metal, new THREE.Vector3(x, y + 0.4 * scale, z));
  let top = y + 0.8 * scale;
  if (s.candleSleeves) {
    const h = 3.2 * scale;
    b.mesh(new THREE.CylinderGeometry(0.55 * scale, 0.55 * scale, h, 12), m.candle, new THREE.Vector3(x, top + h / 2, z));
    top += h;
  }
  b.mesh(
    new THREE.SphereGeometry(0.75 * scale, 12, 10),
    m.glow,
    new THREE.Vector3(x, top + 0.9 * scale, z),
    new THREE.Euler(),
    new THREE.Vector3(1, 1.55, 1),
  );
}

function medallion(b: Batch, m: Mats, x: number, z: number, topY: number, d: number): void {
  const r = d / 2;
  b.mesh(new THREE.CylinderGeometry(r, r * 0.98, 0.5, 48), m.trim, new THREE.Vector3(x, topY - 0.25, z));
  [0.94, 0.72, 0.5].forEach((f, i) => {
    b.mesh(
      new THREE.TorusGeometry(r * f, 0.35 + i * 0.08, 8, 48),
      m.trim,
      new THREE.Vector3(x, topY - 0.55 - i * 0.18, z),
      new THREE.Euler(Math.PI / 2, 0, 0),
    );
  });
  b.mesh(new THREE.SphereGeometry(r * 0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.trim, new THREE.Vector3(x, topY - 0.5, z), new THREE.Euler(Math.PI, 0, 0), new THREE.Vector3(1, 0.45, 1));
}

/** Builds one fixture; returns the y of its lowest point. */
function buildFixture(b: Batch, m: Mats, s: CeilingSpec, x: number, z: number, ceilY: number, roomH: number, lights: THREE.Object3D[]): number {
  const D = s.fixtureDiameter;
  let fh = s.fixtureHeight;
  let drop = s.fixtureDrop;
  // Keep at least 80" (or 12" under an unusually low ceiling) of head room.
  const minBottom = Math.min(80, roomH - 14);
  if (ceilY - drop - fh < minBottom) {
    drop = Math.max(2, ceilY - fh - minBottom);
    if (ceilY - drop - fh < minBottom) fh = Math.max(6, ceilY - drop - minBottom);
  }
  const yTop = ceilY - drop;
  const yBot = yTop - fh;

  // Canopy and suspension (linear bars get one canopy per rod instead).
  if (s.centerFixture === "linear") {
    for (const dx of [-D * 0.4, D * 0.4]) {
      b.mesh(new THREE.CylinderGeometry(1.8, 2, 0.9, 20), m.metal, new THREE.Vector3(x + dx, ceilY - 0.45, z));
    }
  } else if (s.centerFixture !== "pendant_cluster") {
    b.mesh(new THREE.CylinderGeometry(2.6, 2.9, 1.1, 24), m.metal, new THREE.Vector3(x, ceilY - 0.55, z));
  }
  if (s.centerFixture !== "medallion_only" && s.centerFixture !== "linear" && s.centerFixture !== "pendant_cluster") {
    rodBetween(b, m.metal, new THREE.Vector3(x, ceilY - 1, z), new THREE.Vector3(x, yTop, z), 0.32);
  }

  switch (s.centerFixture) {
    case "chandelier": {
      const R = D / 2 - 1.2;
      // Central column with turned knuckles.
      b.mesh(new THREE.CylinderGeometry(0.75, 0.75, fh * 0.8, 14), m.metal, new THREE.Vector3(x, yTop - fh * 0.4, z));
      [0.15, 0.5, 0.78].forEach((f, i) =>
        b.mesh(new THREE.SphereGeometry(1.4 - i * 0.25, 16, 12), m.metal, new THREE.Vector3(x, yTop - fh * f, z)),
      );
      b.mesh(new THREE.ConeGeometry(1.1, 3, 14), m.metal, new THREE.Vector3(x, yBot + 1.5, z), new THREE.Euler(Math.PI, 0, 0));
      const hubY = yTop - fh * 0.62;
      const cupY = yTop - fh * 0.42;
      const n = s.fixtureArmCount;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x + ca * 0.8, hubY, z + sa * 0.8),
          new THREE.Vector3(x + ca * R * 0.55, hubY - fh * 0.12, z + sa * R * 0.55),
          new THREE.Vector3(x + ca * R * 0.95, hubY - fh * 0.04, z + sa * R * 0.95),
          new THREE.Vector3(x + ca * R, cupY - 0.9, z + sa * R),
        ]);
        b.add(new THREE.TubeGeometry(curve, 16, 0.36, 8, false), m.metal, new THREE.Matrix4());
        candle(b, m, s, x + ca * R, cupY - 0.9, z + sa * R);
      }
      lights.push(warmLight(x, hubY + 4, z, 0.55));
      break;
    }
    case "lantern": {
      const half = D / 2;
      const bar = Math.max(0.45, D * 0.022);
      // Pyramid cap takes the top of the body; the cage hangs below it.
      const capH = Math.min(fh * 0.14, 5);
      const yCage = yTop - capH;
      // The finial is part of the body height, so yBot stays the true bottom.
      const fin = Math.max(1.4, bar * 3.2);
      const cageBot = yBot + fin;
      const cageH = yCage - cageBot;
      // Corner posts, top and bottom frames.
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        b.box(m.metal, bar, cageH, bar, x + sx * half, yCage - cageH / 2, z + sz * half);
      }
      const yGallery = yCage - cageH * 0.12;
      for (const yy of [yCage - bar / 2, cageBot + bar / 2, yGallery]) {
        const t = yy === yGallery ? bar * 0.6 : bar;
        b.box(m.metal, D, t, t, x, yy, z - half);
        b.box(m.metal, D, t, t, x, yy, z + half);
        b.box(m.metal, t, t, D, x - half, yy, z);
        b.box(m.metal, t, t, D, x + half, yy, z);
      }
      // X braces on each face.
      const lo = cageBot + bar;
      const hi = yGallery;
      for (const [ax, az, bx, bz] of [
        [-half, -half, half, -half],
        [half, -half, half, half],
        [half, half, -half, half],
        [-half, half, -half, -half],
      ] as const) {
        rodBetween(b, m.metal, new THREE.Vector3(x + ax, lo, z + az), new THREE.Vector3(x + bx, hi, z + bz), bar * 0.42);
        rodBetween(b, m.metal, new THREE.Vector3(x + ax, hi, z + az), new THREE.Vector3(x + bx, lo, z + bz), bar * 0.42);
      }
      // Pyramid cap and finial.
      // Small open-sided crown at the top; the cage stays see-through.
      b.mesh(new THREE.CylinderGeometry(1.2, Math.max(2.5, half * 0.32) * Math.SQRT2, capH, 4, 1, true), m.metal, new THREE.Vector3(x, yTop - capH / 2, z), new THREE.Euler(0, Math.PI / 4, 0));
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        rodBetween(b, m.metal, new THREE.Vector3(x, yTop - capH * 0.3, z), new THREE.Vector3(x + sx * half, yCage, z + sz * half), bar * 0.45);
      }
      b.mesh(new THREE.SphereGeometry(fin / 2, 12, 10), m.metal, new THREE.Vector3(x, yBot + fin / 2, z));
      // Inner candle cluster on spokes to a central hub.
      const hubY = cageBot + cageH * 0.32;
      b.mesh(new THREE.SphereGeometry(Math.max(1.4, D * 0.07), 18, 14), m.metal, new THREE.Vector3(x, hubY, z));
      rodBetween(b, m.metal, new THREE.Vector3(x, hubY, z), new THREE.Vector3(x, yTop, z), 0.35);
      const n = s.fixtureArmCount;
      const R = half * 0.62;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / 4;
        const px = x + Math.cos(a) * R;
        const pz = z + Math.sin(a) * R;
        rodBetween(b, m.metal, new THREE.Vector3(x, hubY, z), new THREE.Vector3(px, hubY, pz), 0.3);
        candle(b, m, s, px, hubY, pz, 0.9);
      }
      // Spokes from the hub to the frame corners, as in cage lanterns.
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        rodBetween(b, m.metal, new THREE.Vector3(x, hubY, z), new THREE.Vector3(x + sx * half, hubY + cageH * 0.1, z + sz * half), bar * 0.4);
      }
      lights.push(warmLight(x, hubY + 3, z, 0.55));
      break;
    }
    case "drum": {
      const r = D / 2;
      const shadeH = fh * 0.62;
      const yShadeTop = yTop - fh * 0.15;
      b.mesh(new THREE.CylinderGeometry(r, r, shadeH, 48, 1, true), m.shade, new THREE.Vector3(x, yShadeTop - shadeH / 2, z));
      b.mesh(new THREE.TorusGeometry(r, 0.3, 6, 48), m.metal, new THREE.Vector3(x, yShadeTop, z), new THREE.Euler(Math.PI / 2, 0, 0));
      b.mesh(new THREE.TorusGeometry(r, 0.3, 6, 48), m.metal, new THREE.Vector3(x, yShadeTop - shadeH, z), new THREE.Euler(Math.PI / 2, 0, 0));
      b.mesh(new THREE.CylinderGeometry(r - 0.4, r - 0.4, 0.2, 48), m.lens, new THREE.Vector3(x, yShadeTop - shadeH * 0.85, z));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        rodBetween(b, m.metal, new THREE.Vector3(x, yTop, z), new THREE.Vector3(x + Math.cos(a) * r, yShadeTop, z + Math.sin(a) * r), 0.18);
      }
      lights.push(warmLight(x, yShadeTop - shadeH / 2, z, 0.6));
      break;
    }
    case "pendant_cluster": {
      const n = s.fixtureArmCount;
      const R = n === 1 ? 0 : D / 2 - 3;
      b.mesh(new THREE.CylinderGeometry(R + 3, R + 3, 1, 32), m.metal, new THREE.Vector3(x, ceilY - 0.5, z));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const px = x + Math.cos(a) * R;
        const pz = z + Math.sin(a) * R;
        const shadeY = yTop - (i % 3) * (fh * 0.25);
        rodBetween(b, m.metal, new THREE.Vector3(px, ceilY - 1, pz), new THREE.Vector3(px, shadeY, pz), 0.12);
        const sr = Math.max(3, Math.min(8, D / Math.max(2.5, n * 0.9)));
        b.mesh(new THREE.SphereGeometry(sr, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.shade, new THREE.Vector3(px, shadeY - sr * 0.95, pz), new THREE.Euler(), new THREE.Vector3(1, 0.95, 1));
        b.mesh(new THREE.SphereGeometry(sr * 0.32, 12, 10), m.glow, new THREE.Vector3(px, shadeY - sr * 0.95, pz));
      }
      lights.push(warmLight(x, yTop - fh * 0.4, z, 0.55));
      break;
    }
    case "linear": {
      const len = D;
      const n = s.fixtureArmCount;
      // Candle style: candles stand on a bar at the bottom of the body.
      // Shade style: shades hang under a bar at the top of the body.
      const barY = s.candleSleeves ? yBot + 0.6 : yTop - 0.6;
      rodBetween(b, m.metal, new THREE.Vector3(x - len * 0.4, ceilY - 1, z), new THREE.Vector3(x - len * 0.4, barY, z), 0.2);
      rodBetween(b, m.metal, new THREE.Vector3(x + len * 0.4, ceilY - 1, z), new THREE.Vector3(x + len * 0.4, barY, z), 0.2);
      b.box(m.metal, len, 1.2, 1.2, x, barY, z);
      for (let i = 0; i < n; i++) {
        const px = x - len / 2 + (len / n) * (i + 0.5);
        if (s.candleSleeves) {
          const gr = Math.max(1.6, Math.min(3, len / n / 4));
          const gh = Math.max(4, Math.min(fh - 1.5, 8));
          const base = barY + 0.6;
          b.mesh(new THREE.CylinderGeometry(gr * 0.8, gr * 0.8, 0.5, 18), m.metal, new THREE.Vector3(px, base + 0.25, z));
          b.mesh(new THREE.CylinderGeometry(gr, gr, gh, 24, 1, true), m.glass, new THREE.Vector3(px, base + 0.5 + gh / 2, z));
          candle(b, m, s, px, base + 0.5, z, 0.75);
        } else {
          const sr = Math.max(2.5, Math.min(6, len / n / 2.4));
          b.mesh(new THREE.CylinderGeometry(0.4, 0.4, 2, 8), m.metal, new THREE.Vector3(px, yTop - 2, z));
          b.mesh(new THREE.SphereGeometry(sr, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.shade, new THREE.Vector3(px, yTop - 3 - sr * 0.7, z), new THREE.Euler(), new THREE.Vector3(1, 0.8, 1));
          b.mesh(new THREE.SphereGeometry(sr * 0.3, 10, 8), m.glow, new THREE.Vector3(px, yTop - 3 - sr * 0.7, z));
        }
      }
      lights.push(warmLight(x, (yTop + yBot) / 2, z, 0.5));
      break;
    }
    case "medallion_only":
    case "none":
      return ceilY;
  }
  return yBot;
}

function warmLight(x: number, y: number, z: number, intensity: number): THREE.PointLight {
  const l = new THREE.PointLight(0xffe2b8, intensity, 220, 1.2);
  l.position.set(x, y, z);
  l.castShadow = false;
  return l;
}

/** Evenly spaced line positions (beam centres) spanning [-half, half]. */
function gridLines(half: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= count; i++) out.push(-half + (2 * half * i) / count);
  return out;
}

export function buildSpecCeiling(
  spec: CeilingSpec,
  p: SpecCeilingParams,
): { group: THREE.Group; stats: SpecCeilingStats } {
  const W = Math.max(24, p.roomW);
  const L = Math.max(24, p.roomL);
  const H = p.roomH;
  const m = makeMats(spec);
  const b = new Batch();
  const lights: THREE.Object3D[] = [];
  const group = new THREE.Group();
  group.name = "specCeiling";
  const stats: SpecCeilingStats = { cols: 0, rows: 0, beams: 0, recessedLights: 0, fixtures: 0, fixtureBottom: null };

  // Roof cap seen from above stays plain white, as with the other ceilings.
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(p.outerW, 1.2, p.outerL),
    new THREE.MeshStandardMaterial({ color: new THREE.Color("#FAFBFC"), roughness: 0.92 }),
  );
  roof.name = "roofCapMesh";
  roof.position.set(0, H + 0.6, 0);
  group.add(roof);

  const field = new THREE.Mesh(new THREE.PlaneGeometry(W, L), m.field);
  field.name = "ceilMesh";
  field.rotation.x = Math.PI / 2;
  field.position.set(0, H - 0.02, 0);
  group.add(field);

  const fc = p.fixtureCenter ?? { x: 0, z: 0 };
  const lightSpots: Array<{ x: number; z: number; y: number }> = [];
  let crownTop = H;

  if (spec.style === "coffered" || spec.style === "panel_molding") {
    const bw = spec.style === "coffered" ? spec.beamWidth : 0;
    const bd = spec.style === "coffered" ? spec.beamDepth : 0;
    const border = Math.min(spec.perimeterBorder, Math.min(W, L) / 4);
    const halfX = W / 2 - border - bw / 2;
    const halfZ = L / 2 - border - bw / 2;
    const cols = Math.max(1, Math.round((2 * halfX) / spec.cofferSize));
    const rows = Math.max(1, Math.round((2 * halfZ) / spec.cofferSize));
    stats.cols = cols;
    stats.rows = rows;
    const xs = gridLines(halfX, cols);
    const zs = gridLines(halfZ, rows);
    const cellW = (2 * halfX) / cols - bw;
    const cellL = (2 * halfZ) / rows - bw;

    if (spec.style === "coffered") {
      for (const x of xs) b.box(m.beam, bw, bd, 2 * halfZ + bw, x, H - bd / 2, 0);
      // Cross beams 0.02" shallower so coplanar bottoms never z-fight.
      for (const z of zs) b.box(m.beam, 2 * halfX + bw, bd - 0.02, bw, 0, H - (bd - 0.02) / 2, z);
      stats.beams = xs.length + zs.length;
      // Beam soffit reveal: a narrow trim band down the middle of each beam.
      const reveal = bw * 0.42;
      for (const x of xs) b.box(m.trim, reveal, 0.3, 2 * halfZ + bw, x, H - bd - 0.15, 0);
      for (const z of zs) b.box(m.trim, 2 * halfX + bw, 0.28, reveal, 0, H - bd - 0.14, z);

      if (spec.intersectionDetail !== "none") {
        const s = bw * 1.45;
        for (const x of xs) {
          for (const z of zs) {
            if (spec.intersectionDetail === "rosette") {
              b.mesh(new THREE.CylinderGeometry(s / 2, s / 2, 0.7, 28), m.trim, new THREE.Vector3(x, H - bd - 0.35, z));
              b.mesh(new THREE.SphereGeometry(s * 0.2, 14, 10), m.trim, new THREE.Vector3(x, H - bd - 0.7, z), new THREE.Euler(), new THREE.Vector3(1, 0.5, 1));
            } else {
              b.box(m.trim, s, 0.8, s, x, H - bd - 0.4, z);
              if (spec.intersectionDetail === "diamond_block") {
                b.box(m.trim, s * 0.55, 0.5, s * 0.55, x, H - bd - 1.05, z, Math.PI / 4);
              } else {
                b.box(m.trim, s * 0.62, 0.35, s * 0.62, x, H - bd - 0.97, z);
              }
            }
          }
        }
      }
    }

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const cx = (xs[i] + xs[i + 1]) / 2;
        const cz = (zs[j] + zs[j + 1]) / 2;
        let lightY = H;
        if (spec.style === "panel_molding") {
          const inset = Math.min(cellW, cellL) * 0.1 + 3;
          frameRing(b, m.trim, cx, cz, cellW - inset * 2, cellL - inset * 2, H, 1.6, 0.8);
        } else {
          const crown = Math.min(bd * 0.42, 2.6);
          switch (spec.cofferInset) {
            case "stepped": {
              const tierDrop = Math.min(bd * 0.35, 2.4);
              const ring = Math.min(cellW, cellL) * 0.13;
              // Lowered outer tier around a higher inner panel.
              b.box(m.field, cellW, tierDrop, ring, cx, H - tierDrop / 2, cz - cellL / 2 + ring / 2);
              b.box(m.field, cellW, tierDrop, ring, cx, H - tierDrop / 2, cz + cellL / 2 - ring / 2);
              b.box(m.field, ring, tierDrop, cellL - 2 * ring, cx - cellW / 2 + ring / 2, H - tierDrop / 2, cz);
              b.box(m.field, ring, tierDrop, cellL - 2 * ring, cx + cellW / 2 - ring / 2, H - tierDrop / 2, cz);
              crownRing(b, m.trim, cx, cz, cellW, cellL, H - tierDrop, Math.min(crown, bd - tierDrop - 0.2));
              crownRing(b, m.trim, cx, cz, cellW - 2 * ring, cellL - 2 * ring, H, Math.min(1.4, tierDrop * 0.8), 2);
              break;
            }
            case "raised": {
              crownRing(b, m.trim, cx, cz, cellW, cellL, H, crown);
              const pw = cellW * 0.66;
              const pl = cellL * 0.66;
              const ph = Math.min(1.6, bd * 0.3);
              // Square frustum (unit, rotated so its faces are axis-aligned,
              // flat-shaded), wide at the ceiling and bevelled to a flat field.
              const frustum = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 0.78, 1, 4, 1)
                .rotateY(Math.PI / 4)
                .toNonIndexed();
              frustum.computeVertexNormals();
              b.mesh(
                frustum,
                m.field,
                new THREE.Vector3(cx, H - ph / 2, cz),
                new THREE.Euler(),
                new THREE.Vector3(pw, ph, pl),
              );
              frameRing(b, m.trim, cx, cz, pw, pl, H - ph + 0.1, 1.1, 0.6);
              lightY = H - ph;
              break;
            }
            case "molding_frame": {
              crownRing(b, m.trim, cx, cz, cellW, cellL, H, crown);
              const inset = Math.min(cellW, cellL) * 0.16;
              frameRing(b, m.trim, cx, cz, cellW - inset * 2, cellL - inset * 2, H, 1.4, 0.7);
              break;
            }
            case "none":
              break;
          }
        }
        if (spec.recessedLights === "per_coffer") {
          const nearFixture =
            spec.centerFixture !== "none" && Math.abs(cx - fc.x) < cellW / 2 && Math.abs(cz - fc.z) < cellL / 2;
          if (!nearFixture) lightSpots.push({ x: cx, z: cz, y: lightY });
        }
      }
    }
  } else if (spec.style === "tray") {
    const inset = Math.min(spec.trayInset, Math.min(W, L) / 3);
    const depth = spec.trayDepth;
    const gap = spec.coveLighting ? Math.min(5, depth * 0.45) : 0;
    const sh = depth - gap; // soffit body height
    const yC = H - gap - sh / 2;
    const soffit = (w: number, d: number, x: number, z: number) => b.box(m.beam, w, sh, d, x, yC, z);
    soffit(W, inset, 0, -L / 2 + inset / 2);
    soffit(W, inset, 0, L / 2 - inset / 2);
    soffit(inset, L - 2 * inset, -W / 2 + inset / 2, 0);
    soffit(inset, L - 2 * inset, W / 2 - inset / 2, 0);
    const iw = W - 2 * inset;
    const il = L - 2 * inset;
    if (spec.coveLighting) {
      // Upturned lip hides the LED strip; the gap above glows.
      const lip = 2.2;
      const yLip = H - gap + lip / 2 - 0.01;
      b.box(m.beam, iw + 1, lip, 0.9, 0, yLip, -il / 2 - 0.45);
      b.box(m.beam, iw + 1, lip, 0.9, 0, yLip, il / 2 + 0.45);
      b.box(m.beam, 0.9, lip, il, -iw / 2 - 0.45, yLip, 0);
      b.box(m.beam, 0.9, lip, il, iw / 2 + 0.45, yLip, 0);
      const ledY = H - gap + 0.35;
      b.box(m.cove, iw + 4, 0.5, 0.7, 0, ledY, -il / 2 - 2.2);
      b.box(m.cove, iw + 4, 0.5, 0.7, 0, ledY, il / 2 + 2.2);
      b.box(m.cove, 0.7, 0.5, il + 4, -iw / 2 - 2.2, ledY, 0);
      b.box(m.cove, 0.7, 0.5, il + 4, iw / 2 + 2.2, ledY, 0);
      const c = new THREE.Color(spec.coveLightColor);
      for (const [x, z] of [[0, -il / 2 - 2], [0, il / 2 + 2], [-iw / 2 - 2, 0], [iw / 2 + 2, 0]] as const) {
        const l = new THREE.PointLight(c, 0.35, Math.max(iw, il) * 0.9, 1.4);
        l.position.set(x, H - gap / 2, z);
        lights.push(l);
      }
    } else {
      crownRing(b, m.trim, 0, 0, iw, il, H, Math.min(spec.crownHeight * 0.6, 3));
    }
    crownTop = H - depth;
    stats.beams = 4;
  } else if (spec.style === "beamed" || spec.style === "slatted") {
    // "across_width": each beam spans the room width (runs along x), spaced along z.
    const alongX = spec.beamDirection === "across_width";
    const span = alongX ? L : W;
    const length = alongX ? W : L;
    if (spec.style === "beamed") {
      const n = Math.max(1, Math.round(span / spec.cofferSize) - 1);
      const bw = spec.beamWidth;
      const bd = spec.beamDepth;
      for (let i = 1; i <= n; i++) {
        const t = -span / 2 + (span * i) / (n + 1);
        if (alongX) b.box(m.beam, length, bd, bw, 0, H - bd / 2, t);
        else b.box(m.beam, bw, bd, length, t, H - bd / 2, 0);
      }
      // Ledger beams along the two walls the beams land on.
      const ld = Math.min(bd, 5);
      if (alongX) {
        b.box(m.beam, 3, ld, L, -W / 2 + 1.5, H - ld / 2, 0);
        b.box(m.beam, 3, ld, L, W / 2 - 1.5, H - ld / 2, 0);
      } else {
        b.box(m.beam, W, ld, 3, 0, H - ld / 2, -L / 2 + 1.5);
        b.box(m.beam, W, ld, 3, 0, H - ld / 2, L / 2 - 1.5);
      }
      stats.beams = n;
    } else {
      const pitch = spec.slatWidth + spec.slatGap;
      const border = Math.min(spec.perimeterBorder, span / 4);
      const usable = span - 2 * border;
      const n = Math.max(1, Math.floor(usable / pitch));
      const start = -((n * pitch - spec.slatGap) / 2);
      const sd = spec.beamDepth;
      for (let i = 0; i < n; i++) {
        const t = start + i * pitch + spec.slatWidth / 2;
        if (alongX) b.box(m.beam, length - 2 * border, sd, spec.slatWidth, 0, H - sd / 2 - 0.4, t);
        else b.box(m.beam, spec.slatWidth, sd, length - 2 * border, t, H - sd / 2 - 0.4, 0);
      }
      stats.beams = n;
    }
  }

  if (spec.crownMolding) {
    crownRing(b, m.trim, 0, 0, W, L, crownTop, spec.crownHeight, 4);
  }

  // Recessed lights for the grid / perimeter layouts.
  if (spec.recessedLights === "grid" || spec.recessedLights === "perimeter") {
    const margin = spec.recessedLights === "perimeter" ? 24 : Math.min(36, Math.min(W, L) * 0.22);
    const spacing = Math.max(36, Math.min(60, spec.cofferSize));
    const nx = Math.max(1, Math.round((W - 2 * margin) / spacing));
    const nz = Math.max(1, Math.round((L - 2 * margin) / spacing));
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= nz; j++) {
        const onEdge = i === 0 || j === 0 || i === nx || j === nz;
        if (spec.recessedLights === "perimeter" && !onEdge) continue;
        const x = -W / 2 + margin + ((W - 2 * margin) * i) / nx;
        const z = -L / 2 + margin + ((L - 2 * margin) * j) / nz;
        if (spec.centerFixture !== "none" && Math.hypot(x - fc.x, z - fc.z) < spec.fixtureDiameter / 2 + 10) continue;
        let y = H;
        if (spec.style === "tray") {
          const inset = Math.min(spec.trayInset, Math.min(W, L) / 3);
          if (Math.abs(x) > W / 2 - inset || Math.abs(z) > L / 2 - inset) y = H - spec.trayDepth;
        } else if (spec.style === "slatted") {
          y = H - spec.beamDepth - 0.4;
        }
        lightSpots.push({ x, z, y });
      }
    }
  }
  for (const spot of lightSpots) recessedCan(b, m, spot.x, spot.y, spot.z);
  stats.recessedLights = lightSpots.length;

  // Fixtures, hung from the room centre (or the given anchor) along the long axis.
  if (spec.centerFixture !== "none") {
    const n = spec.fixtureCount;
    const alongX = W >= L;
    const spread = Math.min((alongX ? W : L) * 0.5, spec.fixtureDiameter * 1.6 * (n - 1));
    let lowest = Infinity;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
      const x = fc.x + (alongX ? off : 0);
      const z = fc.z + (alongX ? 0 : off);
      const ceilY = mountHeightAt(spec, x, z, W, L, H);
      if (spec.medallion || spec.centerFixture === "medallion_only") {
        medallion(b, m, x, z, ceilY, spec.medallionDiameter);
      }
      lowest = Math.min(lowest, buildFixture(b, m, spec, x, z, ceilY, H, lights));
      stats.fixtures++;
    }
    stats.fixtureBottom = Number.isFinite(lowest) ? Math.round(lowest * 10) / 10 : null;
  }

  b.flush(group);
  // Keep the light count small: every light adds shader cost to the scene.
  lights.slice(0, 7).forEach((l) => group.add(l));
  return { group, stats };
}

/** Height of the ceiling surface a fixture hangs from at (x, z). */
function mountHeightAt(s: CeilingSpec, x: number, z: number, W: number, L: number, H: number): number {
  if (s.style === "coffered") {
    // Hanging from a beam crossing or a coffer centre both start at the field.
    return H;
  }
  if (s.style === "tray") {
    const inset = Math.min(s.trayInset, Math.min(W, L) / 3);
    if (Math.abs(x) > W / 2 - inset || Math.abs(z) > L / 2 - inset) return H - s.trayDepth;
  }
  return H;
}
