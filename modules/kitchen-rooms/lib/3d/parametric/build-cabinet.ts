/**
 * Builds a cabinet from a CabinetSpec: carcass, toe kick or legs, zone
 * dividers, drawer and door fronts in the spec's profile, glass fronts with
 * muntins and visible shelves, open shelf bays, hardware, countertop and
 * crown.
 *
 * Coordinates match viewer-3d's object groups: inches, centred on x, y from
 * -height/2 (floor or cabinet bottom) to +height/2 (top of the box), front
 * face at +depth/2. The countertop and crown sit above +height/2, like the
 * catalog cabinets.
 */
import * as THREE from "three";
import { makeSpecMaterial, makeWoodMaterial } from "./build-object";
import { Batch } from "./build-ceiling";
import { archGeometry, bx, faceMoulding, raisedField } from "./build-door";
import type { CabinetSpec, CabinetZone } from "./cabinet-spec";

export interface SpecCabinetStats {
  drawers: number;
  doors: number;
  glassDoors: number;
  openBays: number;
  shelves: number;
  pulls: number;
  sinkBasins: number;
  faucets: number;
}

interface Mats {
  finish: THREE.Material;
  interior: THREE.Material;
  shadow: THREE.Material;
  glass: THREE.Material;
  metal: THREE.Material;
  top: THREE.Material;
  sink: THREE.Material;
  sinkDrain: THREE.Material;
}

const PANEL = 0.75; // carcass panel thickness
const FRONT_T = 0.75;
const GAP = 0.125;

function makeMats(s: CabinetSpec): Mats {
  const finish =
    s.finishMaterial === "stained_wood"
      ? makeWoodMaterial(s.finishColor)
      : new THREE.MeshStandardMaterial({ color: new THREE.Color(s.finishColor), roughness: 0.4, metalness: 0 });
  const interior =
    s.interiorColor.toLowerCase() === s.finishColor.toLowerCase()
      ? finish
      : s.finishMaterial === "stained_wood"
        ? makeWoodMaterial(s.interiorColor)
        : new THREE.MeshStandardMaterial({ color: new THREE.Color(s.interiorColor), roughness: 0.5, metalness: 0 });
  const top =
    s.countertopMaterial === "wood"
      ? makeWoodMaterial(s.countertopColor)
      : new THREE.MeshStandardMaterial({
          color: new THREE.Color(s.countertopColor),
          roughness: s.countertopMaterial === "stone" ? 0.18 : 0.35,
          metalness: 0.02,
        });
  return {
    finish,
    interior,
    shadow: new THREE.MeshStandardMaterial({ color: new THREE.Color(s.finishColor).multiplyScalar(0.5), roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.glassType === "clear" ? "#dfeef5" : "#eef2f3"),
      roughness: s.glassType === "clear" ? 0.05 : 0.35,
      transparent: true,
      opacity: s.glassType === "clear" ? 0.25 : s.glassType === "frosted" ? 0.8 : 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    metal: makeSpecMaterial("metal", s.hardwareColor, "satin"),
    top,
    sink: new THREE.MeshStandardMaterial({
      color:
        s.sinkMaterial === "white_ceramic"
          ? 0xf3f4f2
          : s.sinkMaterial === "black_composite"
            ? 0x25282b
            : 0xb9c2c8,
      roughness: s.sinkMaterial === "stainless_steel" ? 0.24 : 0.18,
      metalness: s.sinkMaterial === "stainless_steel" ? 0.7 : 0.02,
    }),
    sinkDrain: new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.38, metalness: 0.35 }),
  };
}

interface Front {
  x: number;
  y: number; // centre
  w: number;
  h: number;
  z: number; // back face of the front
  kind: CabinetZone["kind"];
  /** Which edge the pull sits near; "center" for drawers. */
  pullSide: "left" | "right" | "center";
}

/** Frame-and-panel front: stiles/rails of `rail` around a recessed centre. */
function framedFront(b: Batch, m: Mats, f: Front, rail: number, fill: (cx: number, cy: number, w: number, h: number, zFace: number) => void): void {
  const r = Math.min(rail, f.w * 0.25, f.h * 0.25);
  const zc = f.z + FRONT_T / 2;
  bx(b, m.finish, r, f.h, FRONT_T, f.x - f.w / 2 + r / 2, f.y, zc);
  bx(b, m.finish, r, f.h, FRONT_T, f.x + f.w / 2 - r / 2, f.y, zc);
  bx(b, m.finish, f.w - 2 * r, r, FRONT_T, f.x, f.y + f.h / 2 - r / 2, zc);
  bx(b, m.finish, f.w - 2 * r, r, FRONT_T, f.x, f.y - f.h / 2 + r / 2, zc);
  const pw = f.w - 2 * r;
  const ph = f.h - 2 * r;
  // Recessed centre panel 1/4" behind the frame face.
  bx(b, m.finish, pw + 0.2, ph + 0.2, FRONT_T - 0.25, f.x, f.y, f.z + (FRONT_T - 0.25) / 2);
  // Shadow line where the panel meets the frame.
  faceMoulding(b, m.shadow, pw, ph, f.x, f.y, f.z + FRONT_T - 0.25, 1, 0.12, 0.02);
  fill(f.x, f.y, pw, ph, f.z + FRONT_T - 0.25);
}

function solidFront(b: Batch, m: Mats, s: CabinetSpec, f: Front, isDrawer: boolean): void {
  const zc = f.z + FRONT_T / 2;
  const small = f.h < 7 || f.w < 7;
  const style = s.frontStyle;
  if (style === "slab" || (small && style !== "slim_shaker" && style !== "fluted")) {
    if (small && style !== "slab" && f.h >= 4.5) {
      // Short drawer fronts keep a narrow frame so the profile still reads.
      framedFront(b, m, f, 1.1, () => {});
      return;
    }
    bx(b, m.finish, f.w, f.h, FRONT_T, f.x, f.y, zc);
    return;
  }
  switch (style) {
    case "shaker":
      framedFront(b, m, f, 2.25, () => {});
      return;
    case "slim_shaker":
      framedFront(b, m, f, 0.9, () => {});
      return;
    case "beaded_shaker":
      framedFront(b, m, f, 2.25, (cx, cy, w, h, zf) => faceMoulding(b, m.finish, w - 0.1, h - 0.1, cx, cy, zf, 1, 0.35, 0.25));
      return;
    case "raised_panel":
      framedFront(b, m, f, 2.5, (cx, cy, w, h, zf) => raisedField(b, m.finish, w - 0.4, h - 0.4, cx, cy, zf, 0.35, 1));
      return;
    case "beadboard":
      framedFront(b, m, f, 2.25, (cx, cy, w, h, zf) => {
        const n = Math.max(2, Math.round(w / 1.6));
        for (let i = 1; i < n; i++) bx(b, m.shadow, 0.14, h, 0.04, cx - w / 2 + (w * i) / n, cy, zf + 0.02);
      });
      return;
    case "louvered":
      framedFront(b, m, f, 2, (cx, cy, w, h, zf) => {
        for (let y = cy - h / 2 + 0.8; y < cy + h / 2 - 0.4; y += 1.4) {
          bx(b, m.finish, w, 0.22, 0.6, cx, y, zf + 0.1, 0, -0.6);
        }
      });
      return;
    case "fluted": {
      bx(b, m.finish, f.w, f.h, FRONT_T - 0.2, f.x, f.y, f.z + (FRONT_T - 0.2) / 2);
      const n = Math.max(3, Math.round(f.w / 1.25));
      const fw = f.w / n;
      for (let i = 0; i < n; i++) {
        const g = new THREE.CylinderGeometry(fw * 0.48, fw * 0.48, f.h, 10, 1, false, -Math.PI / 2, Math.PI);
        b.mesh(g, m.finish, new THREE.Vector3(f.x - f.w / 2 + fw * (i + 0.5), f.y, f.z + FRONT_T - 0.2));
      }
      return;
    }
    case "cathedral_arch": {
      if (isDrawer) {
        framedFront(b, m, f, 2.25, () => {});
        return;
      }
      framedFront(b, m, f, 2.25, (cx, cy, w, h, zf) => {
        const arch = archGeometry(w, "eyebrow", Math.min(h * 0.25, 4));
        if (!arch) return;
        // Solid spandrel at the top of the panel, leaving an arched field.
        const spandrel = new THREE.Shape();
        spandrel.moveTo(-w / 2, 0);
        spandrel.lineTo(-w / 2, arch.rise);
        spandrel.lineTo(w / 2, arch.rise);
        spandrel.lineTo(w / 2, 0);
        spandrel.absarc(0, arch.cy, arch.R, arch.a0, arch.a1, false);
        const g = new THREE.ExtrudeGeometry(spandrel, { depth: 0.25, bevelEnabled: false, curveSegments: 24 });
        b.mesh(g, m.finish, new THREE.Vector3(cx, cy + h / 2 - arch.rise, zf));
      });
      return;
    }
  }
}

function glassFront(b: Batch, m: Mats, s: CabinetSpec, f: Front): void {
  const r = Math.min(s.frontStyle === "slim_shaker" ? 1 : 2.1, f.w * 0.22, f.h * 0.22);
  const zc = f.z + FRONT_T / 2;
  bx(b, m.finish, r, f.h, FRONT_T, f.x - f.w / 2 + r / 2, f.y, zc);
  bx(b, m.finish, r, f.h, FRONT_T, f.x + f.w / 2 - r / 2, f.y, zc);
  bx(b, m.finish, f.w - 2 * r, r, FRONT_T, f.x, f.y + f.h / 2 - r / 2, zc);
  bx(b, m.finish, f.w - 2 * r, r, FRONT_T, f.x, f.y - f.h / 2 + r / 2, zc);
  const gw = f.w - 2 * r;
  const gh = f.h - 2 * r;
  b.mesh(new THREE.PlaneGeometry(gw + 0.3, gh + 0.3), m.glass, new THREE.Vector3(f.x, f.y, zc));
  const bar = 0.6;
  for (let i = 1; i < s.glassMuntinCols; i++) bx(b, m.finish, bar, gh, FRONT_T * 0.6, f.x - gw / 2 + (gw * i) / s.glassMuntinCols, f.y, zc);
  for (let j = 1; j < s.glassMuntinRows; j++) bx(b, m.finish, gw, bar, FRONT_T * 0.6, f.x, f.y - gh / 2 + (gh * j) / s.glassMuntinRows, zc);
}

function pull(b: Batch, m: Mats, s: CabinetSpec, f: Front, isDrawer: boolean): boolean {
  if (s.hardware === "none") return false;
  const zf = f.z + FRONT_T;
  // Pull position: drawers centred; doors near the opening edge, high on
  // base cabinets, low on wall cabinets, mid-height on tall ones.
  let px = f.x;
  let py = f.y;
  const vertical = !isDrawer;
  if (!isDrawer) {
    const edge = 1.8;
    px = f.pullSide === "left" ? f.x - f.w / 2 + edge : f.pullSide === "right" ? f.x + f.w / 2 - edge : f.x;
    const third = Math.min(f.h / 2 - 3, f.h * 0.35);
    py = s.category === "wall" ? f.y - third : s.category === "tall" ? f.y : f.y + third;
  } else if (f.h > 9) {
    py = f.y + f.h / 2 - Math.min(3.5, f.h * 0.25);
  }
  const len = Math.min(s.pullLength, (vertical ? f.h : f.w) * 0.7);
  switch (s.hardware) {
    case "bar_pull": {
      const off = 1.1;
      const rot = vertical ? new THREE.Euler() : new THREE.Euler(0, 0, Math.PI / 2);
      b.mesh(new THREE.CylinderGeometry(0.22, 0.22, len, 12), m.metal, new THREE.Vector3(px, py, zf + off), rot);
      for (const d of [-len / 2 + 0.6, len / 2 - 0.6]) {
        const p = vertical ? new THREE.Vector3(px, py + d, zf + off / 2) : new THREE.Vector3(px + d, py, zf + off / 2);
        b.mesh(new THREE.CylinderGeometry(0.17, 0.17, off, 8), m.metal, p, new THREE.Euler(Math.PI / 2, 0, 0));
      }
      return true;
    }
    case "knob":
      b.mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.8, 10), m.metal, new THREE.Vector3(px, py, zf + 0.4), new THREE.Euler(Math.PI / 2, 0, 0));
      b.mesh(new THREE.SphereGeometry(0.62, 16, 12), m.metal, new THREE.Vector3(px, py, zf + 1.05));
      return true;
    case "cup_pull": {
      // Half-round shell facing the room, axis along the pull.
      const w = Math.min(3.75, (vertical ? f.h : f.w) * 0.5);
      const g = new THREE.CylinderGeometry(0.75, 0.75, w, 16, 1, true, -Math.PI / 2, Math.PI);
      b.mesh(g, m.metal, new THREE.Vector3(px, py, zf), vertical ? new THREE.Euler() : new THREE.Euler(0, 0, Math.PI / 2));
      bx(b, m.metal, vertical ? 1.5 : w + 0.6, vertical ? w + 0.6 : 1.5, 0.12, px, py, zf + 0.06);
      return true;
    }
    case "edge_pull": {
      if (isDrawer) {
        bx(b, m.metal, len, 0.25, 1.1, f.x, f.y + f.h / 2 - 0.12, zf - 0.3);
      } else {
        const ex = f.pullSide === "left" ? f.x - f.w / 2 + 0.12 : f.x + f.w / 2 - 0.12;
        bx(b, m.metal, 0.25, len, 1.1, ex, py, zf - 0.3);
      }
      return true;
    }
  }
  return false;
}

function addSink(
  b: Batch,
  m: Mats,
  s: CabinetSpec,
  openingWidth: number,
  openingDepth: number,
  centerZ: number,
  surfaceY: number,
  backCounterDepth: number,
): { basins: number; faucets: number } {
  const count = s.sinkBasins;
  if (!count) return { basins: 0, faucets: 0 };

  const rim = 0.65;
  const wall = 0.45;
  const basinWidth = (openingWidth - (count - 1) * 1.2) / count;
  const basinDepth = openingDepth - 0.8;
  const bowlHeight = Math.min(5, s.depth * 0.22);
  const bottomY = surfaceY - bowlHeight;

  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * (basinWidth + 1.2);
    const yRim = surfaceY - rim / 2;
    const zFront = centerZ + openingDepth / 2 - rim / 2;
    const zBack = centerZ - openingDepth / 2 + rim / 2;

    bx(b, m.sink, rim, rim, openingDepth, x - basinWidth / 2 + rim / 2, yRim, centerZ);
    bx(b, m.sink, rim, rim, openingDepth, x + basinWidth / 2 - rim / 2, yRim, centerZ);
    bx(b, m.sink, basinWidth, rim, rim, x, yRim, zFront);
    bx(b, m.sink, basinWidth, rim, rim, x, yRim, zBack);
    if (count === 2 && i === 0) {
      bx(b, m.sink, 1.2, rim, openingDepth, 0, yRim, centerZ);
    }

    const innerWidth = basinWidth - 2 * rim;
    const innerDepth = basinDepth - 2 * rim;
    const wallY = (surfaceY + bottomY) / 2;
    bx(b, m.sink, wall, bowlHeight, innerDepth, x - innerWidth / 2, wallY, centerZ);
    bx(b, m.sink, wall, bowlHeight, innerDepth, x + innerWidth / 2, wallY, centerZ);
    bx(b, m.sink, innerWidth, bowlHeight, wall, x, wallY, centerZ - innerDepth / 2);
    bx(b, m.sink, innerWidth, bowlHeight, wall, x, wallY, centerZ + innerDepth / 2);
    bx(b, m.sink, innerWidth, 0.35, innerDepth, x, bottomY, centerZ);

    b.mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 16), m.sinkDrain, new THREE.Vector3(x, bottomY + 0.22, centerZ));
  }

  if (s.faucet) {
    const faucetZ = centerZ - openingDepth / 2 - backCounterDepth / 2;
    b.mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.35, 16), m.metal, new THREE.Vector3(0, surfaceY + 0.15, faucetZ));
    b.mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.5, 12), m.metal, new THREE.Vector3(0, surfaceY + 2.9, faucetZ));
    b.mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 3.2, 12),
      m.metal,
      new THREE.Vector3(0, surfaceY + 5.5, faucetZ + 1.5),
      new THREE.Euler(Math.PI / 2, 0, 0),
    );
    b.mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 10), m.metal, new THREE.Vector3(0, surfaceY + 4.9, faucetZ + 3));
  }

  return { basins: count, faucets: s.faucet ? 1 : 0 };
}

function buildCountertop(
  b: Batch,
  m: Mats,
  s: CabinetSpec,
  width: number,
  depth: number,
  centerZ: number,
  thickness: number,
  topY: number,
): { basins: number; faucets: number } {
  if (!s.sinkBasins) {
    bx(b, m.top, width, thickness, depth, 0, topY - thickness / 2, centerZ);
    return { basins: 0, faucets: 0 };
  }

  const openingWidth = Math.min(width - 4, s.sinkBasins === 2 ? 30 : 22);
  const openingDepth = Math.min(depth - 4, 17);
  const openingCenterZ = centerZ;
  const topBackZ = centerZ - depth / 2;
  const topFrontZ = centerZ + depth / 2;
  const openingBackZ = openingCenterZ - openingDepth / 2;
  const openingFrontZ = openingCenterZ + openingDepth / 2;
  const backCounterDepth = Math.max(0, openingBackZ - topBackZ);
  const frontCounterDepth = Math.max(0, topFrontZ - openingFrontZ);
  const sideCounterWidth = (width - openingWidth) / 2;
  const counterY = topY - thickness / 2;

  if (backCounterDepth > 0) {
    bx(b, m.top, width, thickness, backCounterDepth, 0, counterY, topBackZ + backCounterDepth / 2);
  }
  if (frontCounterDepth > 0) {
    bx(b, m.top, width, thickness, frontCounterDepth, 0, counterY, openingFrontZ + frontCounterDepth / 2);
  }
  if (sideCounterWidth > 0) {
    bx(b, m.top, sideCounterWidth, thickness, openingDepth, -(openingWidth + sideCounterWidth) / 2, counterY, openingCenterZ);
    bx(b, m.top, sideCounterWidth, thickness, openingDepth, (openingWidth + sideCounterWidth) / 2, counterY, openingCenterZ);
  }

  return addSink(b, m, s, openingWidth, openingDepth, openingCenterZ, topY, backCounterDepth);
}

export function buildSpecCabinet(spec: CabinetSpec): { group: THREE.Group; stats: SpecCabinetStats } {
  const s = spec;
  const m = makeMats(s);
  const b = new Batch();
  const group = new THREE.Group();
  group.name = "specCabinet";
  const stats: SpecCabinetStats = { drawers: 0, doors: 0, glassDoors: 0, openBays: 0, shelves: 0, pulls: 0, sinkBasins: 0, faucets: 0 };
  const W = s.width;
  const H = s.height;
  const D = s.depth;
  const yFloor = -H / 2;
  const baseH = s.base === "none" ? 0 : Math.min(s.baseHeight, H * 0.3);
  const y0 = yFloor + baseH; // bottom of the box
  const y1 = H / 2; // top of the box
  const boxH = y1 - y0;
  const frontZ = D / 2 - FRONT_T; // fronts' back face; their face is at D/2
  const carcD = D - FRONT_T;
  const zMid = -D / 2 + carcD / 2;

  // Base.
  if (s.base === "toe_kick" && baseH > 0) {
    bx(b, m.shadow, W - 1, baseH, carcD - 3, 0, yFloor + baseH / 2, zMid - 1.5);
  } else if (s.base === "legs" && baseH > 0) {
    const inset = 1.2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = new THREE.CylinderGeometry(0.7, 0.45, baseH, 12);
        b.mesh(g, m.finish, new THREE.Vector3(sx * (W / 2 - inset), yFloor + baseH / 2, sz * (D / 2 - inset - (sz > 0 ? FRONT_T : 0))));
      }
    }
  }

  // Carcass: sides, top, bottom, back.
  bx(b, m.finish, PANEL, boxH, carcD, -W / 2 + PANEL / 2, y0 + boxH / 2, zMid);
  bx(b, m.finish, PANEL, boxH, carcD, W / 2 - PANEL / 2, y0 + boxH / 2, zMid);
  bx(b, m.interior, W - 2 * PANEL, PANEL, carcD, 0, y0 + PANEL / 2, zMid);
  bx(b, m.finish, W - 2 * PANEL, PANEL, carcD, 0, y1 - PANEL / 2, zMid);
  bx(b, s.category === "island" ? m.finish : m.interior, W - 2 * PANEL, boxH - 2 * PANEL, PANEL, 0, y0 + boxH / 2, -D / 2 + PANEL / 2);
  if (s.category === "island") {
    // Finished back: framed panels so the seating side reads as furniture.
    const panels = Math.max(1, Math.round(W / 24));
    const pw = W / panels;
    for (let i = 0; i < panels; i++) {
      faceMoulding(b, m.finish, pw - 4, boxH - 5, -W / 2 + pw * (i + 0.5), y0 + boxH / 2, -D / 2, -1, 0.6, 0.3);
    }
  }

  // Zones top to bottom.
  const inset = s.overlay === "inset";
  const frame = inset ? 1.5 : 0; // face frame stile / rail width
  const sum = s.zones.reduce((a, z) => a + z.heightRatio, 0);
  const usable = boxH - (inset ? frame * (s.zones.length + 1) : 0);
  if (inset) {
    bx(b, m.finish, frame, boxH, FRONT_T, -W / 2 + frame / 2, y0 + boxH / 2, D / 2 - FRONT_T / 2);
    bx(b, m.finish, frame, boxH, FRONT_T, W / 2 - frame / 2, y0 + boxH / 2, D / 2 - FRONT_T / 2);
  }
  let yTop = y1;
  s.zones.forEach((z, zi) => {
    if (inset) {
      bx(b, m.finish, W - 2 * frame, frame, FRONT_T, 0, yTop - frame / 2, D / 2 - FRONT_T / 2);
      yTop -= frame;
    }
    const zh = (usable * z.heightRatio) / sum;
    const zy = yTop - zh / 2;
    // Divider shelf under every zone except the last.
    if (zi < s.zones.length - 1) bx(b, m.interior, W - 2 * PANEL, PANEL, carcD, 0, yTop - zh, zMid);

    const innerW = inset ? W - 2 * frame : W;
    const cols = z.columns;
    if (z.kind === "open" || z.kind === "glass_door") {
      const shelves = z.shelves;
      for (let k = 1; k <= shelves; k++) {
        bx(b, m.interior, W - 2 * PANEL, 0.75, carcD - 1, 0, yTop - (zh * k) / (shelves + 1), zMid - 0.5);
        stats.shelves++;
      }
      // Vertical dividers between open bays.
      if (z.kind === "open") {
        for (let c = 1; c < cols; c++) bx(b, m.finish, PANEL, zh, carcD, -W / 2 + (W * c) / cols, zy, zMid);
        stats.openBays += cols;
      }
    }
    if (z.kind !== "open") {
      const fh = zh - (inset ? 2 * GAP : GAP);
      const fw = (innerW - (cols + (inset ? 1 : 0)) * GAP) / cols;
      for (let c = 0; c < cols; c++) {
        const fx = -innerW / 2 + (inset ? GAP : GAP / 2) + fw / 2 + c * (fw + GAP);
        const isDrawer = z.kind === "drawer";
        const pullSide: Front["pullSide"] = isDrawer
          ? "center"
          : cols === 1
            ? "right"
            : c < cols / 2
              ? "right"
              : "left";
        const f: Front = {
          x: fx,
          y: zy,
          w: fw,
          h: fh,
          z: inset ? D / 2 - FRONT_T - 0.01 : frontZ + 0.01,
          kind: z.kind,
          pullSide: cols % 2 === 1 && c === (cols - 1) / 2 && cols > 1 ? "right" : pullSide,
        };
        if (z.kind === "glass_door") {
          glassFront(b, m, s, f);
          stats.glassDoors++;
        } else {
          solidFront(b, m, s, f, isDrawer);
          if (isDrawer) stats.drawers++;
          else stats.doors++;
        }
        if (pull(b, m, s, f, isDrawer)) stats.pulls++;
      }
    }
    yTop -= zh;
  });
  if (inset) bx(b, m.finish, W - 2 * frame, frame, FRONT_T, 0, y0 + frame / 2, D / 2 - FRONT_T / 2);

  // Countertop.
  if (s.countertop) {
    const t = s.countertopThickness;
    const front = 1;
    const depth = D + front + s.seatingOverhang;
    const side = s.category === "island" ? 1 : 0;
    const sink = buildCountertop(b, m, s, W + side * 2, depth, (front - s.seatingOverhang) / 2, t, y1 + t);
    stats.sinkBasins += sink.basins;
    stats.faucets += sink.faucets;
  }

  // Crown on uppers and talls: a stepped cornice.
  if (s.crown) {
    bx(b, m.finish, W + 1.5, 1.2, D + 0.75, 0, y1 + 0.6, 0.375);
    bx(b, m.finish, W + 3, 1.6, D + 1.5, 0, y1 + 2, 0.75);
    bx(b, m.finish, W + 3.6, 0.8, D + 1.8, 0, y1 + 3.2, 0.9);
  }

  b.flush(group);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.name = "specCabinetPart";
      (o as THREE.Mesh).castShadow = true;
      (o as THREE.Mesh).receiveShadow = true;
    }
  });
  return { group, stats };
}
