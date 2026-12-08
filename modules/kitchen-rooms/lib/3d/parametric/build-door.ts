/**
 * Builds a real 3D door from a DoorSpec: stiles, rails, mullions, raised or
 * moulded panels, glass lites with muntins, flush grooves, planks with
 * braces, louvres, arched heads, transoms, casings and hardware.
 *
 * Coordinates match viewer-3d's opening groups: inches, x across the opening
 * (centred), y up from the opening sill, z through the 5.5" wall with +z the
 * room face. The caller already builds the jambs and a 2.5" flat casing; this
 * adds the leaves, stops, threshold, head pieces and the spec's casing.
 */
import * as THREE from "three";
import type { DoorSpec } from "./architectural-spec";
import { makeSpecMaterial, makeWoodMaterial } from "./build-object";
import { Batch } from "./build-ceiling";

export interface SpecDoorParams {
  /** Opening width and height, inches. */
  opW: number;
  opH: number;
  jambThick: number;
  /** "left" = hinges on the left (seen from the room), handle on the right. */
  swingDir: "left" | "right";
}

export interface SpecDoorStats {
  leaves: number;
  solidPanels: number;
  glassPanels: number;
  leafWidth: number;
  leafHeight: number;
}

interface Mats {
  leaf: THREE.Material;
  frame: THREE.Material;
  groove: THREE.Material;
  glass: THREE.Material;
  metal: THREE.Material;
  dark: THREE.Material;
}

export const WALL_HALF = 2.75;

function makeMats(s: DoorSpec): Mats {
  const leaf =
    s.leafMaterial === "stained_wood"
      ? makeWoodMaterial(s.leafColor)
      : s.leafMaterial === "metal"
        ? makeSpecMaterial("metal", s.leafColor, "satin")
        : new THREE.MeshStandardMaterial({ color: new THREE.Color(s.leafColor), roughness: 0.42, metalness: 0 });
  const groove = new THREE.MeshStandardMaterial({
    color: new THREE.Color(s.leafColor).multiplyScalar(0.55),
    roughness: 0.7,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: new THREE.Color(s.glassType === "clear" ? "#dfeef5" : "#eef2f3"),
    roughness: s.glassType === "clear" ? 0.05 : 0.35,
    metalness: 0.05,
    transparent: true,
    opacity: s.glassType === "clear" ? 0.28 : s.glassType === "frosted" ? 0.78 : 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  return {
    leaf,
    frame: new THREE.MeshStandardMaterial({ color: new THREE.Color(s.frameColor), roughness: 0.4, metalness: 0 }),
    groove,
    glass,
    metal: makeSpecMaterial("metal", s.hardwareColor, "satin"),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.45, metalness: 0.5 }),
  };
}

/** Axis-aligned box in opening-local coordinates. */
export function bx(b: Batch, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rotZ = 0, rotX = 0): void {
  if (w <= 0.02 || h <= 0.02 || d <= 0.02) return;
  b.mesh(new THREE.BoxGeometry(w, h, d), mat, new THREE.Vector3(x, y, z), new THREE.Euler(rotX, 0, rotZ));
}

/** Square frustum lying in the door plane, raised towards +z or -z. */
export function raisedField(b: Batch, mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, height: number, face: 1 | -1): void {
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.72, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
  geo.computeVertexNormals();
  // Cylinder axis is +y; turn it to point out of the face.
  geo.rotateX(face === 1 ? Math.PI / 2 : -Math.PI / 2);
  b.mesh(geo, mat, new THREE.Vector3(x, y, z + (face * height) / 2), new THREE.Euler(), new THREE.Vector3(w, h, height));
}

/** Moulding ring on one face around a w x h rectangle. */
export function faceMoulding(b: Batch, mat: THREE.Material, w: number, h: number, x: number, y: number, zFace: number, face: 1 | -1, width = 0.7, proud = 0.45): void {
  const z = zFace + (face * proud) / 2;
  bx(b, mat, w, width, proud, x, y + h / 2 - width / 2, z);
  bx(b, mat, w, width, proud, x, y - h / 2 + width / 2, z);
  bx(b, mat, width, h - 2 * width, proud, x - w / 2 + width / 2, y, z);
  bx(b, mat, width, h - 2 * width, proud, x + w / 2 - width / 2, y, z);
}

interface LeafOpts {
  x: number; // leaf centre
  y0: number; // bottom
  w: number;
  h: number;
  z: number; // leaf centre plane
  handleSide: "left" | "right" | "none";
  hingeSide: "left" | "right" | "none";
  bothFaces: boolean;
}

function buildPanelLeaf(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts, stats: SpecDoorStats): void {
  const t = s.leafThickness;
  const { x, y0, w, h, z } = o;
  const stile = Math.min(s.stileWidth, w * 0.22);
  const topRail = Math.min(s.railWidth, h * 0.12);
  const botRail = Math.min(Math.max(s.railWidth * 1.7, 7), h * 0.16);
  const midRail = Math.min(s.railWidth * 0.9, h * 0.08);
  const mull = stile * 0.8;
  const rows = s.panelRowRatios.length;
  const innerW = w - 2 * stile;
  const innerH = h - topRail - botRail - (rows - 1) * midRail;
  const sum = s.panelRowRatios.reduce((a, c) => a + c, 0);

  // Frame: stiles and the top/bottom rails, full thickness.
  bx(b, m.leaf, stile, h, t, x - w / 2 + stile / 2, y0 + h / 2, z);
  bx(b, m.leaf, stile, h, t, x + w / 2 - stile / 2, y0 + h / 2, z);
  bx(b, m.leaf, innerW, topRail, t, x, y0 + h - topRail / 2, z);
  bx(b, m.leaf, innerW, botRail, t, x, y0 + botRail / 2, z);

  let yTop = y0 + h - topRail;
  for (let r = 0; r < rows; r++) {
    const rh = (innerH * s.panelRowRatios[r]) / sum;
    const cy = yTop - rh / 2;
    const isGlass = r < s.glassRowsFromTop;
    const cols = s.panelCols;
    const cw = (innerW - (cols - 1) * mull) / cols;
    for (let c = 0; c < cols; c++) {
      const cx = x - innerW / 2 + cw / 2 + c * (cw + mull);
      if (c > 0) bx(b, m.leaf, mull, rh, t, cx - cw / 2 - mull / 2, cy, z);
      if (isGlass) {
        stats.glassPanels++;
        b.mesh(new THREE.PlaneGeometry(cw + 0.4, rh + 0.4), m.glass, new THREE.Vector3(cx, cy, z));
        // Glazing beads both faces.
        for (const f of [1, -1] as const) faceMoulding(b, m.leaf, cw, rh, cx, cy, z + (f * t * 0.18), f, 0.55, 0.35);
        const bar = 0.75;
        for (let i = 1; i < s.muntinCols; i++) {
          bx(b, m.leaf, bar, rh, t * 0.55, cx - cw / 2 + (cw * i) / s.muntinCols, cy, z);
        }
        for (let j = 1; j < s.muntinRows; j++) {
          bx(b, m.leaf, cw, bar, t * 0.55, cx, cy - rh / 2 + (rh * j) / s.muntinRows, z);
        }
      } else {
        stats.solidPanels++;
        const pt = t * 0.42;
        bx(b, m.leaf, cw + 0.6, rh + 0.6, pt, cx, cy, z);
        for (const f of [1, -1] as const) {
          if (!o.bothFaces && f === -1) continue;
          const faceZ = z + (f * pt) / 2;
          if (s.panelProfile === "raised") {
            raisedField(b, m.leaf, cw - 0.3, rh - 0.3, cx, cy, faceZ, t * 0.22, f);
          } else if (s.panelProfile === "recessed_molded") {
            faceMoulding(b, m.leaf, cw, rh, cx, cy, faceZ, f, 0.85, Math.min(0.5, (t - pt) / 2));
          } else {
            // Shaker: a fine shadow line where the panel meets the frame.
            faceMoulding(b, m.groove, cw, rh, cx, cy, faceZ, f, 0.18, 0.04);
          }
        }
      }
    }
    yTop -= rh;
    if (r < rows - 1) {
      bx(b, m.leaf, innerW, midRail, t, x, yTop - midRail / 2, z);
      yTop -= midRail;
    }
  }
}

function buildFlushLeaf(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts): void {
  const t = s.leafThickness;
  bx(b, m.leaf, o.w, o.h, t, o.x, o.y0 + o.h / 2, o.z);
  if (s.grooves === "none" || s.grooveCount < 1) return;
  for (const f of [1, -1] as const) {
    const zf = o.z + f * (t / 2 + 0.01);
    for (let i = 1; i <= s.grooveCount; i++) {
      if (s.grooves === "vertical") {
        bx(b, m.groove, 0.3, o.h - 0.4, 0.04, o.x - o.w / 2 + (o.w * i) / (s.grooveCount + 1), o.y0 + o.h / 2, zf);
      } else {
        bx(b, m.groove, o.w - 0.4, 0.3, 0.04, o.x, o.y0 + (o.h * i) / (s.grooveCount + 1), zf);
      }
    }
  }
}

function buildPlankLeaf(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts): void {
  const t = s.leafThickness;
  const n = Math.max(3, Math.round(o.w / 6));
  const pw = o.w / n;
  bx(b, m.groove, o.w - 0.4, o.h - 0.4, t * 0.5, o.x, o.y0 + o.h / 2, o.z);
  for (let i = 0; i < n; i++) {
    bx(b, m.leaf, pw - 0.28, o.h, t * 0.7, o.x - o.w / 2 + pw * (i + 0.5), o.y0 + o.h / 2, o.z);
  }
  if (s.brace === "none") return;
  const bt = 0.9;
  const bwid = 5.5;
  const faces: Array<1 | -1> = o.bothFaces ? [1, -1] : [1];
  for (const f of faces) {
    const zb = o.z + f * (t * 0.35 + bt / 2);
    const yLo = o.y0 + 8;
    const yHi = o.y0 + o.h - 8;
    bx(b, m.leaf, o.w, bwid, bt, o.x, yLo, zb);
    bx(b, m.leaf, o.w, bwid, bt, o.x, yHi, zb);
    const diag = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      bx(b, m.leaf, bwid * 0.9, len, bt * 0.9, (x1 + x2) / 2, (y1 + y2) / 2, zb, -Math.atan2(x2 - x1, y2 - y1));
    };
    const l = o.x - o.w / 2 + 2.5;
    const r = o.x + o.w / 2 - 2.5;
    const yMid = (yLo + yHi) / 2;
    if (s.brace === "z") diag(l, yLo, r, yHi);
    if (s.brace === "x") {
      diag(l, yLo, r, yHi);
      diag(r, yLo, l, yHi);
    }
    if (s.brace === "k") {
      bx(b, m.leaf, o.w, bwid, bt, o.x, yMid, zb);
      diag(l, yMid, r, yHi);
      diag(l, yMid, r, yLo);
    }
  }
}

function buildLouverLeaf(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts): void {
  const t = s.leafThickness;
  const stile = Math.min(s.stileWidth, o.w * 0.2);
  const rail = Math.min(s.railWidth, o.h * 0.1);
  bx(b, m.leaf, stile, o.h, t, o.x - o.w / 2 + stile / 2, o.y0 + o.h / 2, o.z);
  bx(b, m.leaf, stile, o.h, t, o.x + o.w / 2 - stile / 2, o.y0 + o.h / 2, o.z);
  bx(b, m.leaf, o.w - 2 * stile, rail, t, o.x, o.y0 + o.h - rail / 2, o.z);
  bx(b, m.leaf, o.w - 2 * stile, rail * 1.5, t, o.x, o.y0 + (rail * 1.5) / 2, o.z);
  const y1 = o.y0 + rail * 1.5;
  const y2 = o.y0 + o.h - rail;
  const pitch = 1.9;
  for (let y = y1 + pitch / 2; y < y2; y += pitch) {
    bx(b, m.leaf, o.w - 2 * stile, 0.28, t * 0.9, o.x, y, o.z, 0, -0.6);
  }
}

function addHardware(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts, mount: DoorSpec["mount"]): void {
  if (o.handleSide === "none") return;
  const t = s.leafThickness;
  const hx = o.handleSide === "right" ? o.x + o.w / 2 - 2.6 : o.x - o.w / 2 + 2.6;
  const hy = o.y0 + Math.min(38, o.h * 0.45);
  const faces: Array<1 | -1> = o.bothFaces ? [1, -1] : [1];
  for (const f of faces) {
    const zf = o.z + f * (t / 2);
    if (mount === "pocket") {
      bx(b, m.metal, 1.4, 4.5, 0.2, hx, hy, zf + f * 0.05);
      bx(b, m.dark, 0.9, 3.8, 0.1, hx, hy, zf + f * 0.12);
      continue;
    }
    switch (s.hardware) {
      case "lever": {
        b.mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 24), m.metal, new THREE.Vector3(hx, hy, zf + f * 0.15), new THREE.Euler(Math.PI / 2, 0, 0));
        b.mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 12), m.metal, new THREE.Vector3(hx, hy, zf + f * 1.1), new THREE.Euler(Math.PI / 2, 0, 0));
        const dir = o.handleSide === "right" ? -1 : 1;
        b.mesh(new THREE.CylinderGeometry(0.3, 0.3, 4.2, 12), m.metal, new THREE.Vector3(hx + dir * 2, hy, zf + f * 2), new THREE.Euler(0, 0, Math.PI / 2));
        break;
      }
      case "knob":
        b.mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 24), m.metal, new THREE.Vector3(hx, hy, zf + f * 0.15), new THREE.Euler(Math.PI / 2, 0, 0));
        b.mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 12), m.metal, new THREE.Vector3(hx, hy, zf + f * 1), new THREE.Euler(Math.PI / 2, 0, 0));
        b.mesh(new THREE.SphereGeometry(1.15, 20, 14), m.metal, new THREE.Vector3(hx, hy, zf + f * 2.2));
        break;
      case "pull_bar":
      case "barn_handle": {
        const len = s.hardware === "pull_bar" ? Math.min(36, o.h * 0.42) : 12;
        const off = s.hardware === "pull_bar" ? 2.2 : 1.8;
        const px = o.handleSide === "right" ? hx - 0.6 : hx + 0.6;
        b.mesh(new THREE.CylinderGeometry(0.45, 0.45, len, 14), m.metal, new THREE.Vector3(px, hy, zf + f * off));
        for (const dy of [-len / 2 + 1.5, len / 2 - 1.5]) {
          b.mesh(new THREE.CylinderGeometry(0.35, 0.35, off, 10), m.metal, new THREE.Vector3(px, hy + dy, zf + (f * off) / 2), new THREE.Euler(Math.PI / 2, 0, 0));
        }
        break;
      }
    }
  }
}

function addHinges(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts): void {
  if (o.hingeSide === "none") return;
  const hx = o.hingeSide === "left" ? o.x - o.w / 2 : o.x + o.w / 2;
  for (const f of [0.12, 0.5, 0.88]) {
    b.mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.5, 10), m.metal, new THREE.Vector3(hx, o.y0 + o.h * f, o.z + s.leafThickness / 2));
  }
}

function buildLeaf(b: Batch, m: Mats, s: DoorSpec, o: LeafOpts, stats: SpecDoorStats): void {
  switch (s.slabStyle) {
    case "panel":
      buildPanelLeaf(b, m, s, o, stats);
      break;
    case "flush":
      buildFlushLeaf(b, m, s, o);
      break;
    case "plank":
      buildPlankLeaf(b, m, s, o);
      break;
    case "louvered":
      buildLouverLeaf(b, m, s, o);
      break;
  }
  addHardware(b, m, s, o, s.mount);
  if (s.mount === "hinged") addHinges(b, m, s, o);
  stats.leaves++;
}

/** Arc head of a door: rise and the arc as a THREE.Shape-friendly description. */
export function archGeometry(w: number, topShape: DoorSpec["topShape"], maxRise: number): { rise: number; cy: number; R: number; a0: number; a1: number } | null {
  if (topShape === "square") return null;
  const rise = topShape === "arched" ? Math.min(w / 2, maxRise) : Math.min(w * 0.14, maxRise);
  const R = (w * w) / 4 / (2 * rise) + rise / 2;
  const cy = rise - R; // circle centre relative to the springline
  const a0 = Math.atan2(-cy, w / 2);
  return { rise, cy, R, a0, a1: Math.PI - a0 };
}

export function arcShape(w: number, a: NonNullable<ReturnType<typeof archGeometry>>, inset = 0): THREE.Shape {
  const shape = new THREE.Shape();
  const half = w / 2 - inset;
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  const R = a.R - inset;
  const a0 = Math.atan2(-a.cy, half);
  shape.absarc(0, a.cy, R, a0, Math.PI - a0, false);
  shape.lineTo(-half, 0);
  return shape;
}

/** Closed ring between the outer arch and an arch `band` inches inside it. */
export function archBandShape(w: number, a: NonNullable<ReturnType<typeof archGeometry>>, band: number): THREE.Shape {
  const half = w / 2;
  const a0 = Math.atan2(-a.cy, half);
  const hi = half - band;
  const ai = Math.atan2(-a.cy, hi);
  const shape = new THREE.Shape();
  shape.moveTo(half, 0);
  shape.absarc(0, a.cy, a.R, a0, Math.PI - a0, false);
  shape.lineTo(-hi, 0);
  shape.absarc(0, a.cy, Math.max(0.5, a.R - band), Math.PI - ai, ai, true);
  shape.lineTo(half, 0);
  return shape;
}

export function buildSpecDoor(spec: DoorSpec, p: SpecDoorParams): { group: THREE.Group; stats: SpecDoorStats } {
  const m = makeMats(spec);
  const b = new Batch();
  const group = new THREE.Group();
  group.name = "specDoor";
  const stats: SpecDoorStats = { leaves: 0, solidPanels: 0, glassPanels: 0, leafWidth: 0, leafHeight: 0 };
  const clearW = p.opW - p.jambThick * 2;
  const clearH = p.opH - p.jambThick;
  const t = spec.leafThickness;

  // Threshold.
  bx(b, m.dark, p.opW + 0.5, 0.45, 5.8, 0, 0.22, 0);

  // Arched / eyebrow head and transom are fixed pieces above the leaves.
  const arch = archGeometry(clearW, spec.topShape, Math.max(6, clearH * 0.3));
  let leafTop = clearH;
  if (arch) {
    leafTop = clearH - arch.rise;
    // Spandrel infill: the rectangular head minus the arch, full jamb depth.
    const spandrel = new THREE.Shape();
    spandrel.moveTo(-clearW / 2, 0);
    spandrel.lineTo(-clearW / 2, arch.rise);
    spandrel.lineTo(clearW / 2, arch.rise);
    spandrel.lineTo(clearW / 2, 0);
    spandrel.absarc(0, arch.cy, arch.R, arch.a0, arch.a1, false);
    const sg = new THREE.ExtrudeGeometry(spandrel, { depth: WALL_HALF * 2, bevelEnabled: false, curveSegments: 32 });
    b.mesh(sg, m.frame, new THREE.Vector3(0, leafTop, -WALL_HALF));
    // Arched head panel: frame band plus glass or solid fill.
    const band = Math.min(spec.railWidth, arch.rise * 0.45);
    const headW = clearW - 0.5;
    const bandGeo = new THREE.ExtrudeGeometry(archBandShape(headW, arch, band), { depth: t, bevelEnabled: false, curveSegments: 32 });
    b.mesh(bandGeo, m.leaf, new THREE.Vector3(0, leafTop, -t / 2));
    const fillShape = arcShape(headW, arch, band - 0.3);
    const glassy = spec.glassRowsFromTop > 0 || spec.transom === "glass" || spec.slabStyle !== "panel";
    if (glassy) {
      b.mesh(new THREE.ShapeGeometry(fillShape, 32), m.glass, new THREE.Vector3(0, leafTop, 0));
      if (spec.topShape === "arched") {
        // Radial muntins like a fanlight.
        const spokes = Math.max(2, spec.muntinCols + 1);
        const len = arch.R - band;
        for (let i = 1; i < spokes && len > 1; i++) {
          const ang = Math.PI * (i / spokes);
          b.mesh(
            new THREE.BoxGeometry(0.7, len, t * 0.5),
            m.leaf,
            new THREE.Vector3(Math.cos(ang) * (len / 2), leafTop + arch.cy + Math.sin(ang) * (len / 2), 0),
            new THREE.Euler(0, 0, ang - Math.PI / 2),
          );
        }
      } else {
        for (let i = 1; i < spec.muntinCols; i++) {
          const mx = -headW / 2 + (headW * i) / spec.muntinCols;
          const top = arch.cy + Math.sqrt(Math.max(0, (arch.R - band) ** 2 - mx * mx));
          if (top > 0.5) bx(b, m.leaf, 0.7, top, t * 0.5, mx, leafTop + top / 2, 0);
        }
      }
    } else {
      const solid = new THREE.ExtrudeGeometry(fillShape, { depth: t * 0.42, bevelEnabled: false, curveSegments: 32 });
      b.mesh(solid, m.leaf, new THREE.Vector3(0, leafTop, -t * 0.21));
    }
    // Transom bar at the springline.
    bx(b, m.leaf, clearW, 1.5, t + 0.2, 0, leafTop - 0.75, 0);
  } else if (spec.transom === "glass" && spec.mount !== "sliding_barn") {
    const th = Math.min(16, clearH * 0.16);
    leafTop = clearH - th - 1.5;
    bx(b, m.frame, clearW, 1.5, WALL_HALF * 2, 0, leafTop + 0.75, 0);
    b.mesh(new THREE.PlaneGeometry(clearW, th), m.glass, new THREE.Vector3(0, leafTop + 1.5 + th / 2, 0));
    for (let i = 1; i < spec.muntinCols + 1; i++) {
      bx(b, m.frame, 0.7, th, 1, -clearW / 2 + (clearW * i) / (spec.muntinCols + 1), leafTop + 1.5 + th / 2, 0);
    }
  }

  const hingeLeft = p.swingDir === "left";
  if (spec.mount === "sliding_barn") {
    // Leaves hang on the room face of the wall and overlap the opening.
    const leafH = Math.min(clearH + 2, p.opH + 1.5);
    const totalW = clearW + 4;
    const zLeaf = WALL_HALF + 0.9 + 0.6 + t / 2;
    const trackY = leafH + 3.2;
    bx(b, m.dark, totalW * 2 + 6, 1.4, 0.5, spec.leafCount === 2 ? 0 : (hingeLeft ? 1 : -1) * totalW * 0.5, trackY, WALL_HALF + 0.6);
    const leaves = spec.leafCount === 2 ? [-1, 1] : [0];
    const lw = spec.leafCount === 2 ? totalW / 2 : totalW;
    for (const side of leaves) {
      const cx = side * (lw / 2);
      buildLeaf(b, m, spec, {
        x: cx,
        y0: 0.6,
        w: lw - 0.2,
        h: leafH,
        z: zLeaf,
        handleSide: spec.leafCount === 2 ? (side < 0 ? "right" : "left") : hingeLeft ? "right" : "left",
        hingeSide: "none",
        bothFaces: true,
      }, stats);
      // Rollers and straps.
      for (const rx of [cx - lw / 2 + 5, cx + lw / 2 - 5]) {
        b.mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.7, 24), m.dark, new THREE.Vector3(rx, trackY + 0.4, WALL_HALF + 1.4), new THREE.Euler(Math.PI / 2, 0, 0));
        bx(b, m.dark, 1.5, 6, 0.3, rx, trackY - 1.6, zLeaf + t / 2 + 0.2);
      }
    }
    stats.leafWidth = Math.round(lw);
    stats.leafHeight = Math.round(leafH);
  } else {
    // Door stops inside the jamb.
    const stop = 0.5;
    bx(b, m.frame, stop, leafTop, 1, -clearW / 2 + stop / 2, leafTop / 2, -t / 2 - 0.5);
    bx(b, m.frame, stop, leafTop, 1, clearW / 2 - stop / 2, leafTop / 2, -t / 2 - 0.5);
    if (!arch) bx(b, m.frame, clearW, stop, 1, 0, clearH - stop / 2, -t / 2 - 0.5);
    const gap = 0.12;
    const leafH = leafTop - 0.6 - gap;
    if (spec.leafCount === 2) {
      const lw = clearW / 2 - gap * 1.5;
      for (const side of [-1, 1] as const) {
        buildLeaf(b, m, spec, {
          x: side * (lw / 2 + gap / 2),
          y0: 0.6,
          w: lw,
          h: leafH,
          z: 0,
          handleSide: side < 0 ? "right" : "left",
          hingeSide: side < 0 ? "left" : "right",
          bothFaces: true,
        }, stats);
      }
      // Astragal over the meeting stiles.
      bx(b, m.leaf, 1.2, leafH, 0.4, 0, 0.6 + leafH / 2, t / 2 + 0.2);
      stats.leafWidth = Math.round(lw);
    } else {
      const lw = clearW - gap * 2;
      buildLeaf(b, m, spec, {
        x: 0,
        y0: 0.6,
        w: lw,
        h: leafH,
        z: 0,
        handleSide: hingeLeft ? "right" : "left",
        hingeSide: hingeLeft ? "left" : "right",
        bothFaces: true,
      }, stats);
      stats.leafWidth = Math.round(lw);
    }
    stats.leafHeight = Math.round(leafH);
  }

  // Casing in the spec's profile, both faces, covering the caller's flat casing.
  const cw = spec.casingWidth;
  const ct = 0.7;
  for (const f of [1, -1] as const) {
    const zc = f * (WALL_HALF + ct / 2);
    const inner = p.opW / 2 - 0.75;
    const legX = inner + cw / 2;
    const headW = p.opW - 1.5 + cw * 2;
    bx(b, m.frame, cw, p.opH + cw - 0.75, ct, -legX, (p.opH + cw - 0.75) / 2, zc);
    bx(b, m.frame, cw, p.opH + cw - 0.75, ct, legX, (p.opH + cw - 0.75) / 2, zc);
    if (spec.casing === "craftsman") {
      const hh = cw * 1.35;
      bx(b, m.frame, headW + 1.5, hh, ct + 0.15, 0, p.opH - 0.75 + hh / 2, zc + f * 0.08);
      bx(b, m.frame, headW + 2.4, 1.1, ct + 0.9, 0, p.opH - 0.75 + hh + 0.55, zc + f * 0.45);
      bx(b, m.frame, headW + 0.6, 0.5, ct + 0.5, 0, p.opH - 0.75 - 0.25, zc + f * 0.25);
    } else {
      bx(b, m.frame, headW, cw, ct, 0, p.opH - 0.75 + cw / 2, zc);
      if (spec.casing === "colonial") {
        // Back band along the outer edge.
        const bb = 0.75;
        bx(b, m.frame, bb, p.opH + cw - 0.75, ct + 0.6, -legX - cw / 2 + bb / 2, (p.opH + cw - 0.75) / 2, zc + f * 0.3);
        bx(b, m.frame, bb, p.opH + cw - 0.75, ct + 0.6, legX + cw / 2 - bb / 2, (p.opH + cw - 0.75) / 2, zc + f * 0.3);
        bx(b, m.frame, headW, bb, ct + 0.6, 0, p.opH - 0.75 + cw - bb / 2, zc + f * 0.3);
      }
    }
  }

  b.flush(group);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.name = "specDoorPart";
      (o as THREE.Mesh).castShadow = true;
    }
  });
  return { group, stats };
}
