/**
 * Builds a window from a WindowSpec: frame, sashes per window type (double /
 * single hung with meeting rail, casement, awning, sliding, picture), mulled
 * units with mullions, colonial or prairie grilles, arched or eyebrow head,
 * fixed transom, casing, stool and apron, sash hardware and the outdoor view.
 *
 * Coordinates match viewer-3d's opening groups: inches, x across the opening
 * (centred), y up from the bottom of the opening, z through the 5.5" wall
 * with +z the room face. The caller builds the side and head jambs.
 */
import * as THREE from "three";
import { makeSpecMaterial, makeWoodMaterial } from "./build-object";
import { Batch } from "./build-ceiling";
import { WALL_HALF, arcShape, archBandShape, archGeometry, bx } from "./build-door";
import type { WindowSpec } from "./window-spec";

export interface SpecWindowParams {
  opW: number;
  opH: number;
  jambThick: number;
  /** Optional backdrop seen through the glass. */
  vistaMaterial?: THREE.Material;
}

export interface SpecWindowStats {
  units: number;
  sashes: number;
  lites: number;
  grilleBars: number;
}

interface Mats {
  frame: THREE.Material;
  trim: THREE.Material;
  glass: THREE.Material;
  metal: THREE.Material;
}

function makeMats(s: WindowSpec): Mats {
  const frame =
    s.frameMaterial === "stained_wood"
      ? makeWoodMaterial(s.frameColor)
      : s.frameMaterial === "metal"
        ? makeSpecMaterial("metal", s.frameColor, "satin")
        : new THREE.MeshStandardMaterial({ color: new THREE.Color(s.frameColor), roughness: 0.4, metalness: 0 });
  const trim =
    s.trimColor.toLowerCase() === s.frameColor.toLowerCase()
      ? frame
      : new THREE.MeshStandardMaterial({ color: new THREE.Color(s.trimColor), roughness: 0.4, metalness: 0 });
  return {
    frame,
    trim,
    glass: new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.glassType === "tinted" ? "#b8c6cc" : s.glassType === "frosted" ? "#eef2f3" : "#dfeef5"),
      roughness: s.glassType === "frosted" ? 0.4 : 0.05,
      transparent: true,
      opacity: s.glassType === "frosted" ? 0.82 : s.glassType === "tinted" ? 0.45 : 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    metal: makeSpecMaterial("metal", s.hardwareColor, "satin"),
  };
}

const SASH_D = 1.6;
const BAR = 0.75;

function grille(b: Batch, m: Mats, s: WindowSpec, x: number, y: number, w: number, h: number, z: number, stats: SpecWindowStats, on: boolean): void {
  if (!on || s.grillePattern === "none") {
    stats.lites++;
    return;
  }
  if (s.grillePattern === "colonial") {
    for (let i = 1; i < s.grilleCols; i++) {
      bx(b, m.frame, BAR, h, SASH_D * 0.5, x - w / 2 + (w * i) / s.grilleCols, y, z);
      stats.grilleBars++;
    }
    for (let j = 1; j < s.grilleRows; j++) {
      bx(b, m.frame, w, BAR, SASH_D * 0.5, x, y - h / 2 + (h * j) / s.grilleRows, z);
      stats.grilleBars++;
    }
    stats.lites += s.grilleCols * s.grilleRows;
    return;
  }
  // Prairie: narrow border panes around a large centre pane.
  const e = Math.min(3.5, w * 0.18, h * 0.18);
  bx(b, m.frame, BAR, h, SASH_D * 0.5, x - w / 2 + e, y, z);
  bx(b, m.frame, BAR, h, SASH_D * 0.5, x + w / 2 - e, y, z);
  bx(b, m.frame, w, BAR, SASH_D * 0.5, x, y + h / 2 - e, z);
  bx(b, m.frame, w, BAR, SASH_D * 0.5, x, y - h / 2 + e, z);
  stats.grilleBars += 4;
  stats.lites += 9;
}

/** Rectangular sash: stiles, rails, glass and grille. y = bottom edge. */
function sash(b: Batch, m: Mats, s: WindowSpec, x: number, y: number, w: number, h: number, z: number, stats: SpecWindowStats, grilleOn: boolean, bottomRail = s.frameWidth): void {
  const r = Math.min(s.frameWidth, w * 0.2, h * 0.2);
  const br = Math.min(bottomRail, h * 0.25);
  bx(b, m.frame, r, h, SASH_D, x - w / 2 + r / 2, y + h / 2, z);
  bx(b, m.frame, r, h, SASH_D, x + w / 2 - r / 2, y + h / 2, z);
  bx(b, m.frame, w - 2 * r, r, SASH_D, x, y + h - r / 2, z);
  bx(b, m.frame, w - 2 * r, br, SASH_D, x, y + br / 2, z);
  const gw = w - 2 * r;
  const gh = h - r - br;
  b.mesh(new THREE.PlaneGeometry(gw + 0.3, gh + 0.3), m.glass, new THREE.Vector3(x, y + br + gh / 2, z));
  grille(b, m, s, x, y + br + gh / 2, gw, gh, z, stats, grilleOn);
  stats.sashes++;
}

function unit(b: Batch, m: Mats, s: WindowSpec, x: number, y0: number, w: number, h: number, stats: SpecWindowStats, idx: number): void {
  const hung = s.windowType === "double_hung" || s.windowType === "single_hung";
  if (hung) {
    const overlap = s.frameWidth * 0.5;
    const sh = h / 2 + overlap / 2;
    // Upper sash outside, lower sash inside: the meeting rails overlap.
    sash(b, m, s, x, y0 + h - sh, w, sh, -SASH_D / 2 - 0.05, stats, true);
    sash(b, m, s, x, y0, w, sh, SASH_D / 2 + 0.05, stats, s.grilleLowerSash, s.frameWidth * 1.3);
    // Sash lock on the meeting rail.
    const my = y0 + sh - s.frameWidth * 0.4;
    bx(b, m.metal, 2.2, 0.5, 0.9, x, my + 0.25, SASH_D + 0.5);
    b.mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12), m.metal, new THREE.Vector3(x + 0.6, my + 0.7, SASH_D + 0.5));
    // Lift handles on the lower sash.
    for (const dx of [-w / 4, w / 4]) bx(b, m.metal, 1.6, 0.35, 0.7, x + dx, y0 + s.frameWidth * 0.65, SASH_D + 0.4);
    return;
  }
  if (s.windowType === "sliding") {
    const overlap = s.frameWidth;
    const sw = w / 2 + overlap / 2;
    sash(b, m, s, x - w / 2 + sw / 2, y0, sw, h, -SASH_D / 2 - 0.05, stats, true);
    sash(b, m, s, x + w / 2 - sw / 2, y0, sw, h, SASH_D / 2 + 0.05, stats, true);
    bx(b, m.metal, 0.5, 3.2, 0.8, x - overlap / 2 + 0.3, y0 + h / 2, SASH_D + 0.4);
    return;
  }
  sash(b, m, s, x, y0, w, h, 0, stats, true);
  if (s.windowType === "casement") {
    // Crank and lock on the opening side; units alternate hinge sides.
    const left = idx % 2 === 1;
    const hx = left ? x - w / 2 + s.frameWidth / 2 : x + w / 2 - s.frameWidth / 2;
    bx(b, m.metal, 0.6, 2.4, 0.6, hx, y0 + h * 0.45, SASH_D / 2 + 0.35);
    bx(b, m.metal, 2.4, 0.8, 0.8, x, y0 + s.frameWidth * 0.5, SASH_D / 2 + 0.5);
    b.mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 10), m.metal, new THREE.Vector3(x + 1.2, y0 + s.frameWidth * 0.5, SASH_D / 2 + 1.1), new THREE.Euler(0, 0, Math.PI / 2));
  } else if (s.windowType === "awning") {
    bx(b, m.metal, 2.4, 0.8, 0.8, x, y0 + s.frameWidth * 0.5, SASH_D / 2 + 0.5);
  }
}

export function buildSpecWindow(spec: WindowSpec, p: SpecWindowParams): { group: THREE.Group; stats: SpecWindowStats } {
  const s = spec;
  const m = makeMats(s);
  const b = new Batch();
  const group = new THREE.Group();
  group.name = "specWindow";
  const stats: SpecWindowStats = { units: 0, sashes: 0, lites: 0, grilleBars: 0 };
  const j = p.jambThick;
  const clearW = p.opW - 2 * j;
  const bottom = j;
  const top = p.opH - j;
  const clearH = top - bottom;

  if (p.vistaMaterial) {
    const vista = new THREE.Mesh(new THREE.PlaneGeometry(p.opW + 24, p.opH + 20), p.vistaMaterial);
    vista.position.set(0, p.opH / 2, -WALL_HALF - 1.05);
    vista.name = "specWindowVista";
    group.add(vista);
  }

  // Sill jamb, exterior sill.
  bx(b, m.trim, clearW, j, WALL_HALF * 2, 0, j / 2, 0);
  bx(b, m.trim, p.opW + 3, 1.2, 2, 0, j / 2, -WALL_HALF - 0.9, 0, 0.08);

  // Outer frame inside the jambs.
  const fr = 1.25;
  bx(b, m.frame, fr, clearH, 3.4, -clearW / 2 + fr / 2, bottom + clearH / 2, 0);
  bx(b, m.frame, fr, clearH, 3.4, clearW / 2 - fr / 2, bottom + clearH / 2, 0);
  bx(b, m.frame, clearW - 2 * fr, fr, 3.4, 0, top - fr / 2, 0);
  bx(b, m.frame, clearW - 2 * fr, fr * 1.3, 3.4, 0, bottom + (fr * 1.3) / 2, 0);
  const iw = clearW - 2 * fr;
  const iy0 = bottom + fr * 1.3;
  let iy1 = top - fr;

  // Arched / eyebrow head: spandrel infill and a glazed fan.
  const arch = archGeometry(iw, s.topShape, Math.max(4, (iy1 - iy0) * 0.45));
  if (arch) {
    const spring = iy1 - arch.rise;
    const sp = new THREE.Shape();
    sp.moveTo(-iw / 2, 0);
    sp.lineTo(-iw / 2, arch.rise);
    sp.lineTo(iw / 2, arch.rise);
    sp.lineTo(iw / 2, 0);
    sp.absarc(0, arch.cy, arch.R, arch.a0, arch.a1, false);
    b.mesh(new THREE.ExtrudeGeometry(sp, { depth: WALL_HALF * 2, bevelEnabled: false, curveSegments: 32 }), m.trim, new THREE.Vector3(0, spring, -WALL_HALF));
    const band = Math.min(s.frameWidth, arch.rise * 0.4);
    b.mesh(new THREE.ExtrudeGeometry(archBandShape(iw, arch, band), { depth: SASH_D, bevelEnabled: false, curveSegments: 32 }), m.frame, new THREE.Vector3(0, spring, -SASH_D / 2));
    b.mesh(new THREE.ShapeGeometry(arcShape(iw, arch, band - 0.3), 32), m.glass, new THREE.Vector3(0, spring, 0));
    stats.lites++;
    if (s.grillePattern !== "none") {
      const spokes = Math.max(3, s.grilleCols + 1);
      const len = arch.R - band;
      for (let i = 1; i < spokes && s.topShape === "arched"; i++) {
        const ang = Math.PI * (i / spokes);
        b.mesh(new THREE.BoxGeometry(BAR, len, SASH_D * 0.5), m.frame, new THREE.Vector3(Math.cos(ang) * (len / 2), spring + arch.cy + Math.sin(ang) * (len / 2), 0), new THREE.Euler(0, 0, ang - Math.PI / 2));
        stats.grilleBars++;
      }
    }
    bx(b, m.frame, iw, s.frameWidth, SASH_D + 0.6, 0, spring - s.frameWidth / 2, 0);
    iy1 = spring - s.frameWidth;
  } else if (s.transomHeight > 0) {
    const th = Math.min(s.transomHeight, (iy1 - iy0) * 0.4);
    const ty = iy1 - th;
    sash(b, m, s, 0, ty, iw, th, 0, stats, s.grillePattern !== "none");
    bx(b, m.frame, iw, s.frameWidth, 3.4, 0, ty - s.frameWidth / 2, 0);
    iy1 = ty - s.frameWidth;
  }

  // Mulled units.
  const n = s.unitCount;
  const mull = n > 1 ? s.mullionWidth : 0;
  const uw = (iw - (n - 1) * mull) / n;
  const uh = iy1 - iy0;
  for (let i = 0; i < n; i++) {
    const ux = -iw / 2 + uw / 2 + i * (uw + mull);
    if (i > 0) bx(b, m.frame, mull, uh, 3.4, ux - uw / 2 - mull / 2, iy0 + uh / 2, 0);
    unit(b, m, s, ux, iy0, uw, uh, stats, i);
    stats.units++;
  }

  // Interior stool and apron.
  const roomFace = WALL_HALF;
  if (s.stool) {
    bx(b, m.trim, p.opW + s.casingWidth * 2 + 1.5, 1.1, 3.6, 0, j + 0.55, roomFace + 0.9 - 0.9);
    bx(b, m.trim, p.opW + s.casingWidth * 2 - 0.5, Math.max(2.2, s.casingWidth * 0.8), 0.6, 0, j - Math.max(2.2, s.casingWidth * 0.8) / 2, roomFace + 0.3);
  }

  // Casing: interior face in the spec profile, exterior flat.
  if (s.casing !== "none") {
    const cw = s.casingWidth;
    const ct = 0.7;
    for (const f of [1, -1] as const) {
      const zc = f * (WALL_HALF + ct / 2);
      const legX = p.opW / 2 - 0.75 + cw / 2;
      const legBottom = f === 1 && s.stool ? j + 1.1 : f === 1 ? -cw + 0.75 : 0;
      const legH = p.opH + cw - 0.75 - legBottom;
      const headW = p.opW - 1.5 + cw * 2;
      bx(b, m.trim, cw, legH, ct, -legX, legBottom + legH / 2, zc);
      bx(b, m.trim, cw, legH, ct, legX, legBottom + legH / 2, zc);
      if (f === 1 && !s.stool) bx(b, m.trim, headW, cw, ct, 0, 0.75 - cw / 2, zc);
      if (f === 1 && s.casing === "craftsman") {
        const hh = cw * 1.35;
        bx(b, m.trim, headW + 1.5, hh, ct + 0.15, 0, p.opH - 0.75 + hh / 2, zc + 0.08);
        bx(b, m.trim, headW + 2.4, 1.1, ct + 0.9, 0, p.opH - 0.75 + hh + 0.55, zc + 0.45);
      } else {
        bx(b, m.trim, headW, cw, ct, 0, p.opH - 0.75 + cw / 2, zc);
        if (f === 1 && s.casing === "colonial") {
          const bb = 0.75;
          bx(b, m.trim, bb, legH, ct + 0.6, -legX - cw / 2 + bb / 2, legBottom + legH / 2, zc + 0.3);
          bx(b, m.trim, bb, legH, ct + 0.6, legX + cw / 2 - bb / 2, legBottom + legH / 2, zc + 0.3);
          bx(b, m.trim, headW, bb, ct + 0.6, 0, p.opH - 0.75 + cw - bb / 2, zc + 0.3);
        }
      }
    }
  }

  b.flush(group);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== "specWindowVista") {
      o.name = "specWindowPart";
      (o as THREE.Mesh).castShadow = true;
    }
  });
  return { group, stats };
}
