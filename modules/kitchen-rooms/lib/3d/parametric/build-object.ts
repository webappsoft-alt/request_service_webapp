/**
 * Builds a Three.js model from a ParametricObjectSpec.
 *
 * Conventions match buildObjectMesh in viewer-3d.tsx: units are inches, the
 * returned group is centred on its bounding box (x/z centred, y from -h/2 to
 * +h/2), the back faces -z and the front faces +z. Wall items sit with their
 * back at -z so they mount flush when placed against a wall.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { MaterialKind, ParametricObjectSpec } from "./spec";
import { buildBouquet } from "./build-flowers";

type Finish = ParametricObjectSpec["finish"];

// ---------------------------------------------------------------------------
// Procedural textures (cached; skipped when no DOM, e.g. in unit tests)
// ---------------------------------------------------------------------------
const textureCache = new Map<string, THREE.Texture>();

function canvasTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  textureCache.set(key, tex);
  return tex;
}

/** Deterministic PRNG so the same spec always renders the same pattern. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function woodGrain(): THREE.Texture | null {
  return canvasTexture("wood-grain", 256, 256, (ctx, w, h) => {
    const r = rng(7);
    ctx.fillStyle = "#d9d9d9";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const shade = 150 + Math.floor(r() * 70);
      ctx.strokeStyle = `rgba(${shade},${shade},${shade},${0.25 + r() * 0.35})`;
      ctx.lineWidth = 0.6 + r() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 16) {
        ctx.lineTo(x + Math.sin(y / 38 + i) * (2 + r() * 3), y);
      }
      ctx.stroke();
    }
  }, [1, 1]);
}

function weave(key: "fabric" | "rattan"): THREE.Texture | null {
  return canvasTexture(`weave-${key}`, 128, 128, (ctx, w, h) => {
    const r = rng(key === "fabric" ? 11 : 23);
    ctx.fillStyle = "#e4e4e4";
    ctx.fillRect(0, 0, w, h);
    const step = key === "fabric" ? 4 : 8;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const v = 190 + Math.floor(r() * 50);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        const over = ((x + y) / step) % 2 === 0;
        ctx.fillRect(x, y, over ? step : step - 1, over ? step - 1 : step);
      }
    }
  }, key === "fabric" ? [3, 3] : [2, 2]);
}

function speckle(): THREE.Texture | null {
  return canvasTexture("stone-speckle", 256, 256, (ctx, w, h) => {
    const r = rng(31);
    ctx.fillStyle = "#e0e0e0";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const v = 150 + Math.floor(r() * 100);
      ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  }, [1, 1]);
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
function roughnessFor(base: number, finish: Finish): number {
  return finish === "gloss" ? base * 0.45 : finish === "satin" ? base * 0.75 : base;
}

/**
 * Stained-wood material whose average colour matches `colorHex`: the grain
 * texture averages ~0.68 of white, so the base colour is lifted to
 * compensate (the ceiling builder does the same for its beams).
 */
export function makeWoodMaterial(colorHex: string, finish: Finish = "satin"): THREE.Material {
  const m = makeSpecMaterial("wood", colorHex, finish) as THREE.MeshStandardMaterial;
  if (m.map) m.color.multiplyScalar(1.45);
  return m;
}

export function makeSpecMaterial(
  kind: MaterialKind,
  colorHex: string,
  finish: Finish,
): THREE.Material {
  const color = new THREE.Color(colorHex);
  switch (kind) {
    case "wood":
      return new THREE.MeshStandardMaterial({
        color,
        map: woodGrain(),
        roughness: roughnessFor(0.7, finish),
        metalness: 0,
      });
    case "metal":
      // The studio viewer has no environment map; fully metallic surfaces
      // would render near-black, so metal keeps part of its diffuse color.
      return new THREE.MeshStandardMaterial({
        color,
        roughness: Math.max(0.28, roughnessFor(0.45, finish)),
        metalness: 0.5,
      });
    case "fabric":
      return new THREE.MeshStandardMaterial({
        color,
        map: weave("fabric"),
        roughness: 0.95,
        metalness: 0,
      });
    case "rattan":
      return new THREE.MeshStandardMaterial({
        color,
        map: weave("rattan"),
        roughness: 0.85,
        metalness: 0,
      });
    case "leather":
      return new THREE.MeshStandardMaterial({
        color,
        roughness: roughnessFor(0.6, finish),
        metalness: 0.02,
      });
    case "stone":
      return new THREE.MeshStandardMaterial({
        color,
        map: speckle(),
        roughness: roughnessFor(0.5, finish),
        metalness: 0.02,
      });
    case "glass":
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.06,
        metalness: 0.1,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    case "ceramic":
      return new THREE.MeshStandardMaterial({
        color,
        roughness: roughnessFor(0.35, finish),
        metalness: 0.02,
      });
    case "plaster":
      return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    case "plastic":
    default:
      return new THREE.MeshStandardMaterial({
        color,
        roughness: roughnessFor(0.45, finish),
        metalness: 0,
      });
  }
}

interface Mats {
  primary: THREE.Material;
  secondary: THREE.Material;
  accent: THREE.Material;
  cushion: THREE.Material;
}

function buildMats(spec: ParametricObjectSpec): Mats {
  return {
    primary: makeSpecMaterial(spec.primaryMaterial, spec.primaryColor, spec.finish),
    secondary: makeSpecMaterial(spec.secondaryMaterial, spec.secondaryColor, spec.finish),
    accent: makeSpecMaterial("metal", spec.accentColor, "satin"),
    cushion: makeSpecMaterial(
      spec.primaryMaterial === "leather" ? "leather" : "fabric",
      spec.primaryMaterial === "fabric" || spec.primaryMaterial === "leather"
        ? spec.primaryColor
        : spec.accentColor,
      "matte",
    ),
  };
}

// ---------------------------------------------------------------------------
// Primitive helpers. All helpers work in "floor space": y = 0 is the floor.
// ---------------------------------------------------------------------------
function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function rbox(w: number, h: number, d: number, radius = 0.4): THREE.BufferGeometry {
  const r = Math.max(0.01, Math.min(radius, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
  return new RoundedBoxGeometry(Math.max(0.05, w), Math.max(0.05, h), Math.max(0.05, d), 3, r);
}

/** A box spanning y0..y1 centred at (x, z). */
function slab(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  y0: number,
  y1: number,
  d: number,
  x = 0,
  z = 0,
  radius = 0.3,
): THREE.Mesh {
  const h = Math.max(0.05, y1 - y0);
  return add(parent, rbox(w, h, d, radius), mat, x, y0 + h / 2, z);
}

/** A cylinder-ish rod between two 3D points. */
function rod(
  parent: THREE.Object3D,
  mat: THREE.Material,
  a: THREE.Vector3,
  b: THREE.Vector3,
  rTop: number,
  rBottom = rTop,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.05, dir.length());
  const m = add(parent, new THREE.CylinderGeometry(rTop, rBottom, len, 14), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function lathe(
  profile: Array<[number, number]>,
  radius: number,
  height: number,
  segments = 40,
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r * radius), y * height));
  return new THREE.LatheGeometry(pts, segments);
}

// ---------------------------------------------------------------------------
// Legs and bases
// ---------------------------------------------------------------------------
function buildLegs(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  mat: THREE.Material,
  footW: number,
  footD: number,
  legH: number,
  round = false,
): void {
  if (legH <= 0.2 || spec.legStyle === "none") return;
  const thick = Math.max(0.9, Math.min(2.4, Math.min(footW, footD) * 0.07));
  const inset = thick * 0.9 + 0.4;

  if (spec.legStyle === "pedestal") {
    const colR = Math.max(1, Math.min(footW, footD) * 0.08);
    const baseR = Math.max(colR * 2.5, Math.min(footW, footD) * 0.32);
    add(parent, new THREE.CylinderGeometry(colR, colR * 1.25, legH - 1.2, 24), mat, 0, 1.2 + (legH - 1.2) / 2, 0);
    add(parent, new THREE.CylinderGeometry(baseR, baseR * 1.04, 1.2, 36), mat, 0, 0.6, 0);
    return;
  }

  if (spec.legStyle === "x_base") {
    const span = Math.min(footW, footD) * 0.8;
    for (const ang of [Math.PI / 4, -Math.PI / 4]) {
      const bar = add(parent, rbox(span, 1.4, thick, 0.3), mat, 0, 0.7, 0);
      bar.rotation.y = ang;
    }
    add(parent, new THREE.CylinderGeometry(thick * 0.7, thick * 0.7, legH - 1.4, 18), mat, 0, 1.4 + (legH - 1.4) / 2, 0);
    return;
  }

  if (spec.legStyle === "sled") {
    for (const sx of [-1, 1]) {
      const x = sx * (footW / 2 - inset);
      const zF = footD / 2 - inset;
      const r = thick * 0.35;
      rod(parent, mat, new THREE.Vector3(x, r, -zF), new THREE.Vector3(x, r, zF), r);
      rod(parent, mat, new THREE.Vector3(x, r, -zF), new THREE.Vector3(x, legH, -zF), r);
      rod(parent, mat, new THREE.Vector3(x, r, zF), new THREE.Vector3(x, legH, zF), r);
    }
    return;
  }

  const count = Math.max(3, spec.legCount || 4);
  const positions: Array<[number, number]> = [];
  if (round || count !== 4) {
    const rx = footW / 2 - inset;
    const rz = footD / 2 - inset;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.PI / 4;
      positions.push([Math.cos(a) * rx, Math.sin(a) * rz]);
    }
  } else {
    const x = footW / 2 - inset;
    const z = footD / 2 - inset;
    positions.push([-x, -z], [x, -z], [-x, z], [x, z]);
  }

  for (const [x, z] of positions) {
    switch (spec.legStyle) {
      case "hairpin": {
        const r = 0.22;
        const top = new THREE.Vector3(x, legH, z);
        const off = thick * 0.9;
        rod(parent, mat, new THREE.Vector3(x - off, legH, z), new THREE.Vector3(x, 0.2, z), r);
        rod(parent, mat, new THREE.Vector3(x + off, legH, z), new THREE.Vector3(x, 0.2, z), r);
        void top;
        break;
      }
      case "splayed": {
        const out = Math.min(3, legH * 0.12);
        const len = Math.hypot(x, z) || 1;
        rod(
          parent,
          mat,
          new THREE.Vector3(x + (x / len) * out, 0, z + (z / len) * out),
          new THREE.Vector3(x, legH, z),
          thick * 0.5,
          thick * 0.32,
        );
        break;
      }
      case "turned": {
        const r = thick * 0.55;
        add(
          parent,
          lathe(
            [
              [0, 0],
              [0.7, 0],
              [0.75, 0.08],
              [0.55, 0.18],
              [0.9, 0.3],
              [0.55, 0.42],
              [0.6, 0.75],
              [0.85, 0.85],
              [0.85, 1],
              [0, 1],
            ],
            r,
            legH,
            18,
          ),
          mat,
          x,
          0,
          z,
        );
        break;
      }
      case "tapered":
        add(parent, new THREE.CylinderGeometry(thick * 0.5, thick * 0.3, legH, 16), mat, x, legH / 2, z);
        break;
      case "straight":
      default:
        if (round) {
          add(parent, new THREE.CylinderGeometry(thick * 0.45, thick * 0.45, legH, 16), mat, x, legH / 2, z);
        } else {
          slab(parent, mat, thick, 0, legH, thick, x, z, 0.15);
        }
    }
  }
}

// ---------------------------------------------------------------------------
// Seating
// ---------------------------------------------------------------------------
function buildBack(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  m: Mats,
  w: number,
  d: number,
  y0: number,
  y1: number,
): void {
  if (spec.backStyle === "none" || y1 - y0 < 2) return;
  const z = -d / 2 + 1;
  const postW = 1.3;
  const bh = y1 - y0;
  const style = spec.backStyle;

  if (style === "upholstered" || style === "solid") {
    const mat = style === "upholstered" ? m.cushion : m.primary;
    const back = slab(parent, mat, w - 0.5, y0, y1, style === "upholstered" ? 3 : 1.2, 0, z + 0.4, style === "upholstered" ? 1.2 : 0.4);
    back.rotation.x = -0.08;
    return;
  }
  if (style === "curved_shell") {
    const r = w / 2;
    const geo = new THREE.CylinderGeometry(r, r * 0.96, bh, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    const shell = add(parent, geo, m.primary, 0, y0 + bh / 2, z + r * 0.62);
    (shell.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    shell.scale.z = Math.min(1, (d * 0.7) / r);
    return;
  }

  // Frame-based backs: two posts plus a top rail.
  for (const sx of [-1, 1]) slab(parent, m.primary, postW, y0, y1, postW, sx * (w / 2 - postW / 2), z, 0.2);
  if (style === "curved_rail") {
    // Mid-century back: open posts with a wide curved backrest at the top.
    const ph = Math.min(bh * 0.5, Math.max(5, bh * 0.42));
    const r = w / 2 + 1;
    const arc = 2 * Math.asin(Math.min(0.99, (w / 2 + 0.6) / r));
    const geo = new THREE.CylinderGeometry(r, r, ph, 32, 1, true, Math.PI - arc / 2, arc);
    const panel = add(parent, geo, m.primary, 0, y1 - ph / 2, z + r * Math.cos(arc / 2) - 0.2);
    (panel.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    return;
  }
  slab(parent, m.primary, w, y1 - 2.2, y1, 1.4, 0, z, 0.4);
  const innerW = w - postW * 2;
  const n = Math.max(1, spec.slatCount);

  if (style === "vertical_slats" || style === "spindles") {
    for (let i = 0; i < n; i++) {
      const x = -innerW / 2 + (innerW * (i + 0.5)) / n;
      if (style === "spindles") {
        rod(parent, m.primary, new THREE.Vector3(x, y0, z), new THREE.Vector3(x, y1 - 2, z), 0.35);
      } else {
        slab(parent, m.primary, Math.min(2.4, (innerW / n) * 0.55), y0, y1 - 2, 0.6, x, z, 0.15);
      }
    }
  } else if (style === "horizontal_slats" || style === "ladder") {
    const rows = style === "ladder" ? Math.min(4, n) : n;
    const span = bh - 2.4;
    for (let i = 0; i < rows; i++) {
      const y = y0 + span * ((i + 1) / (rows + 1));
      slab(parent, m.primary, innerW, y - 0.9, y + 0.9, 0.7, 0, z, 0.2);
    }
  } else if (style === "cross_x") {
    const a = new THREE.Vector3(-innerW / 2, y0 + 0.5, z);
    const b = new THREE.Vector3(innerW / 2, y1 - 2.2, z);
    rod(parent, m.primary, a, b, 0.45);
    rod(parent, m.primary, new THREE.Vector3(innerW / 2, y0 + 0.5, z), new THREE.Vector3(-innerW / 2, y1 - 2.2, z), 0.45);
  }
}

function buildArms(
  parent: THREE.Object3D,
  m: Mats,
  w: number,
  d: number,
  seatY: number,
): void {
  const armY = seatY + 8;
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.8);
    slab(parent, m.primary, 1.6, armY - 1, armY + 0.3, d * 0.8, x, -d * 0.05, 0.5);
    slab(parent, m.primary, 1.2, seatY, armY - 1, 1.2, x, d * 0.3, 0.2);
  }
}

function buildSeating(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, depth: d, height: h } = spec;
  const seatY = spec.seatHeight;
  const seatT = spec.kind === "bench" ? 1.6 : 1.4;
  const round = spec.seatShape === "round";
  // The cushion sits within the seat height so the sitting surface matches the spec.
  const cushionT = spec.cushioned ? Math.min(2, Math.max(0.8, seatY * 0.1)) : 0;
  const seatTop = Math.min(seatY, h) - cushionT;

  if (round) {
    const r = Math.min(w, d) / 2;
    add(parent, new THREE.CylinderGeometry(r, r * 0.97, seatT, 40), m.primary, 0, seatTop - seatT / 2, 0);
  } else {
    slab(parent, m.primary, w, seatTop - seatT, seatTop, d, 0, 0, 0.6);
  }
  if (spec.cushioned) {
    if (round) {
      const r = Math.min(w, d) / 2 - 0.6;
      add(parent, new THREE.CylinderGeometry(r, r, cushionT, 40), m.cushion, 0, seatTop + cushionT / 2, 0);
    } else {
      slab(parent, m.cushion, w - 1.2, seatTop, seatTop + cushionT, d - 1.5, 0, 0.3, Math.min(0.9, cushionT / 2 - 0.02));
    }
  }

  buildLegs(parent, spec, m.secondary, w, d, seatTop - seatT, round);

  // Footrest ring on tall stools.
  if (spec.kind === "stool" && seatTop > 22 && spec.legStyle !== "pedestal") {
    const ringR = Math.min(w, d) / 2 - 1.2;
    const ring = add(parent, new THREE.TorusGeometry(ringR, 0.3, 8, 40), m.secondary, 0, seatTop * 0.32, 0);
    ring.rotation.x = Math.PI / 2;
  }

  const backBottom = seatTop + cushionT;
  if (h - backBottom >= 6) buildBack(parent, spec, m, w, d, backBottom, h);
  if (spec.hasArms && spec.kind !== "stool" && backBottom + 8.3 <= h) {
    buildArms(parent, m, w, d, backBottom);
  }
}

function buildSofa(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, depth: d, height: h } = spec;
  const legH = spec.legStyle === "none" ? 0 : 4;
  const seatY = Math.min(spec.seatHeight || 18, h - 6);
  const armW = spec.hasArms ? Math.min(7, w * 0.09) : 0;
  const body = m.cushion;

  buildLegs(parent, spec, m.secondary, w, d, legH);
  // Frame / base
  slab(parent, body, w, legH, seatY - 4, d, 0, 0, 1.2);
  // Back
  slab(parent, body, w, seatY - 4, h - 1, 7, 0, -d / 2 + 3.5, 1.5);
  // Arms
  if (armW > 0) {
    for (const sx of [-1, 1]) {
      slab(parent, body, armW, legH, Math.min(h - 6, seatY + 7), d, sx * (w / 2 - armW / 2), 0, 2);
    }
  }
  // Seat cushions
  const inner = w - armW * 2 - 0.6;
  const n = inner > 70 ? 3 : 2;
  const cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    slab(parent, body, cw - 0.5, seatY - 4, seatY, d - 9, x, 3.4, 1.6);
    // Back cushions
    const bc = slab(parent, body, cw - 0.6, seatY, h - 2.5, 5, x, -d / 2 + 8.5, 2);
    bc.rotation.x = -0.12;
  }
}

// ---------------------------------------------------------------------------
// Tables and storage
// ---------------------------------------------------------------------------
function buildTable(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, depth: d, height: h } = spec;
  const t = Math.min(spec.topThickness, h * 0.25);
  const topY0 = h - t;
  if (spec.topShape === "rect") {
    const radius = spec.edgeProfile === "rounded" ? Math.min(t / 2 - 0.02, 0.6) : spec.edgeProfile === "bevel" ? 0.25 : 0.05;
    slab(parent, m.primary, w, topY0, h, d, 0, 0, radius);
  } else {
    const r = w / 2;
    const top = add(parent, new THREE.CylinderGeometry(r, spec.edgeProfile === "bevel" ? r * 0.97 : r, t, 64), m.primary, 0, topY0 + t / 2, 0);
    top.scale.z = d / w;
  }
  const round = spec.topShape !== "rect";
  const footW = round ? w * 0.8 : w;
  const footD = round ? d * 0.8 : d;
  buildLegs(parent, spec, m.secondary, footW, footD, topY0, round);

  // Apron under rectangular tops with corner legs.
  if (!round && ["straight", "tapered", "turned"].includes(spec.legStyle) && h > 24) {
    const ap = Math.min(3.5, h * 0.1);
    const inset = 2.2;
    slab(parent, m.primary, w - inset * 2, topY0 - ap, topY0, 0.8, 0, d / 2 - inset, 0.1);
    slab(parent, m.primary, w - inset * 2, topY0 - ap, topY0, 0.8, 0, -d / 2 + inset, 0.1);
    slab(parent, m.primary, 0.8, topY0 - ap, topY0, d - inset * 2, w / 2 - inset, 0, 0.1);
    slab(parent, m.primary, 0.8, topY0 - ap, topY0, d - inset * 2, -w / 2 + inset, 0, 0.1);
  }
}

function buildStorage(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, depth: d, height: h } = spec;
  const baseH = spec.baseStyle === "plinth" ? 3 : spec.legStyle === "none" ? 0 : Math.min(7, h * 0.15);
  if (spec.baseStyle === "plinth") {
    slab(parent, m.secondary, w - 2, 0, baseH, d - 2, 0, -0.5, 0.1);
  } else {
    buildLegs(parent, spec, m.secondary, w, d, baseH);
  }
  const y0 = baseH;
  const panel = 0.75;

  if (spec.storageStyle === "open_shelves") {
    slab(parent, m.primary, panel, y0, h, d, -w / 2 + panel / 2, 0, 0.1);
    slab(parent, m.primary, panel, y0, h, d, w / 2 - panel / 2, 0, 0.1);
    slab(parent, m.primary, w, h - panel, h, d, 0, 0, 0.15);
    slab(parent, m.primary, w, y0, y0 + panel, d, 0, 0, 0.1);
    slab(parent, m.primary, w - panel * 2, y0, h, 0.4, 0, -d / 2 + 0.2, 0.05);
    const n = Math.max(1, spec.shelfCount);
    for (let i = 1; i <= n; i++) {
      const y = y0 + ((h - y0) * i) / (n + 1);
      slab(parent, m.primary, w - panel * 2, y - panel / 2, y + panel / 2, d - 0.6, 0, 0.3, 0.05);
    }
    return;
  }

  // Closed carcass
  slab(parent, m.primary, w, y0, h, d - 0.8, 0, -0.4, 0.35);
  const frontZ = d / 2 - 0.4;
  const gap = 0.18;
  const frontW = w - 1.2;
  const fy0 = y0 + 0.6;
  const fy1 = h - 0.6;
  const frontMat = makeSpecMaterial(
    spec.primaryMaterial,
    `#${new THREE.Color(spec.primaryColor).offsetHSL(0, 0, -0.04).getHexString()}`,
    spec.finish,
  );

  const drawers = spec.storageStyle === "drawers" ? Math.max(1, spec.drawerCount || 3) : spec.storageStyle === "doors_and_drawers" ? Math.max(1, spec.drawerCount || 2) : 0;
  const hasDoors = spec.storageStyle !== "drawers";
  const doorCount = hasDoors ? Math.max(1, spec.doorCount || 2) : 0;

  const drawerZoneH = hasDoors ? Math.min((fy1 - fy0) * 0.3, drawers * 6) : fy1 - fy0;
  const drawerH = drawers ? drawerZoneH / drawers : 0;
  for (let i = 0; i < drawers; i++) {
    const top = fy1 - i * drawerH;
    slab(parent, frontMat, frontW, top - drawerH + gap, top - gap, 0.8, 0, frontZ, 0.2);
    slab(parent, m.accent, Math.min(6, frontW * 0.25), top - drawerH / 2 - 0.3, top - drawerH / 2 + 0.3, 0.7, 0, frontZ + 0.7, 0.2);
  }

  if (doorCount) {
    const dTop = fy1 - drawerZoneH * (drawers ? 1 : 0);
    const dw = frontW / doorCount;
    for (let i = 0; i < doorCount; i++) {
      const x = -frontW / 2 + dw * (i + 0.5);
      if (spec.storageStyle === "glass_doors") {
        const fw = 1.4;
        slab(parent, frontMat, dw - gap * 2, fy0, fy0 + fw, 0.8, x, frontZ, 0.1);
        slab(parent, frontMat, dw - gap * 2, dTop - fw, dTop - gap, 0.8, x, frontZ, 0.1);
        slab(parent, frontMat, fw, fy0, dTop - gap, 0.8, x - dw / 2 + fw / 2 + gap, frontZ, 0.1);
        slab(parent, frontMat, fw, fy0, dTop - gap, 0.8, x + dw / 2 - fw / 2 - gap, frontZ, 0.1);
        add(parent, new THREE.BoxGeometry(dw - fw * 2, dTop - fy0 - fw * 2, 0.2), makeSpecMaterial("glass", "#dfeef4", "gloss"), x, (fy0 + dTop) / 2, frontZ);
        // Visible shelves behind glass
        for (let s = 1; s <= Math.max(1, spec.shelfCount); s++) {
          const y = fy0 + ((dTop - fy0) * s) / (Math.max(1, spec.shelfCount) + 1);
          slab(parent, m.primary, dw - 2, y - 0.3, y + 0.3, d - 3, x, -0.5, 0.05);
        }
      } else {
        slab(parent, frontMat, dw - gap * 2, fy0, dTop - gap, 0.8, x, frontZ, 0.25);
      }
      // Handles sit next to the meeting edge of door pairs.
      const pairSide = doorCount === 1 ? 1 : i % 2 === 0 ? 1 : -1;
      const hx = x + pairSide * (dw / 2 - 2);
      const hy = drawers ? dTop - 5 : (fy0 + dTop) / 2;
      slab(parent, m.accent, 0.5, hy - 3, hy + 3, 0.6, hx, frontZ + 0.7, 0.2);
    }
  }
}

// ---------------------------------------------------------------------------
// Lighting
// ---------------------------------------------------------------------------
function shadeGeometry(shape: ParametricObjectSpec["shadeShape"], r: number, h: number): THREE.BufferGeometry {
  switch (shape) {
    case "cone":
      return new THREE.CylinderGeometry(r * 0.35, r, h, 40, 1, true);
    case "dome":
      return lathe(
        [
          [1, 0],
          [0.98, 0.25],
          [0.88, 0.55],
          [0.65, 0.82],
          [0.35, 0.97],
          [0.12, 1],
        ],
        r,
        h,
        48,
      );
    case "bell":
      return lathe(
        [
          [1, 0],
          [0.9, 0.15],
          [0.62, 0.5],
          [0.42, 0.85],
          [0.25, 1],
        ],
        r,
        h,
        48,
      );
    case "globe":
      return new THREE.SphereGeometry(r, 40, 28);
    case "linear":
      return new THREE.BoxGeometry(r * 2, h * 0.5, Math.max(3, r * 0.35));
    case "drum":
    default:
      return new THREE.CylinderGeometry(r, r, h, 48, 1, true);
  }
}

function addBulb(parent: THREE.Object3D, y: number, r: number): void {
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: new THREE.Color(0xffd89a),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const b = add(parent, new THREE.SphereGeometry(r, 20, 14), bulbMat, 0, y, 0);
  b.castShadow = false;
}

function buildShade(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  m: Mats,
  r: number,
  h: number,
  yBottom: number,
): void {
  if (spec.shadeShape === "cage") {
    const cy = yBottom + h / 2;
    for (let i = 0; i < 3; i++) {
      const ring = add(parent, new THREE.TorusGeometry(r * (i === 1 ? 1 : 0.82), 0.12, 6, 40), m.secondary, 0, cy + (i - 1) * h * 0.32, 0);
      ring.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 4; i++) {
      const ring = add(parent, new THREE.TorusGeometry(r, 0.12, 6, 40), m.secondary, 0, cy, 0);
      ring.rotation.y = (i / 4) * Math.PI;
      ring.scale.y = h / (2 * r);
    }
    addBulb(parent, cy, Math.min(1.6, r * 0.3));
    return;
  }
  const shadeMat = m.primary.clone() as THREE.MeshStandardMaterial;
  shadeMat.side = THREE.DoubleSide;
  if (spec.primaryMaterial === "fabric" || spec.primaryMaterial === "plaster" || spec.primaryMaterial === "plastic") {
    shadeMat.emissive = new THREE.Color(spec.primaryColor);
    shadeMat.emissiveIntensity = 0.18;
  }
  const geo = shadeGeometry(spec.shadeShape, r, h);
  const isLathe = spec.shadeShape === "dome" || spec.shadeShape === "bell";
  const y = isLathe ? yBottom : spec.shadeShape === "linear" ? yBottom + h * 0.25 : yBottom + h / 2;
  const mesh = add(parent, geo, shadeMat, 0, y, 0);
  if (spec.shadeShape === "linear") mesh.scale.set(1, 1, 1);
  const bulbY = spec.shadeShape === "globe" ? yBottom + h / 2 : yBottom + Math.min(h * 0.35, 3);
  addBulb(parent, bulbY, Math.min(1.6, r * 0.25));
}

function buildFloorLamp(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, height: h } = spec;
  const shadeR = w / 2;
  const shadeH = Math.min(h * 0.22, shadeR * 1.3);
  const baseR = Math.max(4, w * 0.32);
  add(parent, new THREE.CylinderGeometry(baseR, baseR * 1.05, 1, 40), m.secondary, 0, 0.5, 0);
  add(parent, new THREE.CylinderGeometry(0.45, 0.45, h - shadeH * 0.5, 14), m.secondary, 0, (h - shadeH * 0.5) / 2, 0);
  buildShade(parent, spec, m, shadeR, shadeH, h - shadeH);
}

function buildTableLamp(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, height: h } = spec;
  const shadeR = w / 2;
  const shadeH = Math.min(h * 0.42, shadeR * 1.3);
  const bodyH = h - shadeH * 0.9;
  const bodyR = w * 0.26;
  add(parent, lathe(vesselProfile(spec.vesselShape === "cube" ? "bulb" : spec.vesselShape), bodyR, bodyH * 0.8, 36), m.secondary, 0, 0, 0);
  add(parent, new THREE.CylinderGeometry(0.35, 0.35, bodyH * 0.25, 10), m.accent, 0, bodyH * 0.8 + bodyH * 0.125, 0);
  buildShade(parent, spec, m, shadeR, shadeH, h - shadeH);
}

function buildPendant(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, depth: d, height: h } = spec;
  const linear = spec.shadeShape === "linear";
  const r = linear ? w / 2 : Math.min(w, d) / 2;
  const shadeH = linear ? Math.min(8, h * 0.3) : Math.min(h * 0.55, r * (spec.shadeShape === "globe" ? 2 : 1.2));
  // Ceiling canopy
  add(parent, new THREE.CylinderGeometry(2.5, 2.8, 0.8, 28), m.secondary, 0, h - 0.4, 0);
  const shadeBottom = 0;
  const cordTop = h - 0.8;
  const cordBottom = shadeBottom + shadeH * (spec.shadeShape === "globe" ? 1 : 0.9);
  if (linear) {
    for (const sx of [-1, 1]) {
      rod(parent, m.secondary, new THREE.Vector3(sx * r * 0.7, cordBottom, 0), new THREE.Vector3(sx * r * 0.7, cordTop, 0), 0.08);
    }
  } else {
    rod(parent, m.secondary, new THREE.Vector3(0, cordBottom, 0), new THREE.Vector3(0, cordTop, 0), 0.12);
  }
  buildShade(parent, spec, m, r, shadeH, shadeBottom);
}

// ---------------------------------------------------------------------------
// Vessels and plants
// ---------------------------------------------------------------------------
function vesselProfile(shape: ParametricObjectSpec["vesselShape"]): Array<[number, number]> {
  const rim: Array<[number, number]> = [];
  switch (shape) {
    case "bulb":
      return [[0, 0], [0.62, 0], [0.92, 0.18], [1, 0.42], [0.86, 0.66], [0.48, 0.84], [0.4, 0.97], [0.44, 1], [0.36, 1], [0.34, 0.9]];
    case "amphora":
      return [[0, 0], [0.42, 0], [0.55, 0.08], [0.95, 0.4], [1, 0.52], [0.78, 0.74], [0.46, 0.86], [0.56, 0.98], [0.6, 1], [0.5, 1], [0.44, 0.92]];
    case "bottle":
      return [[0, 0], [0.92, 0], [1, 0.06], [1, 0.52], [0.66, 0.68], [0.3, 0.78], [0.26, 0.97], [0.3, 1], [0.2, 1], [0.19, 0.92]];
    case "bowl":
      return [[0, 0], [0.5, 0], [0.82, 0.28], [0.98, 0.7], [1, 1], [0.92, 1], [0.86, 0.75], [0.5, 0.3], [0, 0.25]];
    case "tapered":
      return [[0, 0], [0.72, 0], [0.74, 0.04], [1, 0.94], [1.02, 1], [0.94, 1], [0.92, 0.92]];
    case "cylinder":
    default:
      return [[0, 0], [0.98, 0], [1, 0.03], [1, 1], [0.92, 1], [0.92, 0.94], ...rim];
  }
}

function buildVesselBody(
  parent: THREE.Object3D,
  shape: ParametricObjectSpec["vesselShape"],
  mat: THREE.Material,
  r: number,
  h: number,
): void {
  if (shape === "cube") {
    slab(parent, mat, r * 2, 0, h, r * 2, 0, 0, Math.min(0.6, r * 0.15));
    return;
  }
  const mesh = add(parent, lathe(vesselProfile(shape), r, h, 48), mat);
  const mm = mesh.material as THREE.MeshStandardMaterial;
  mm.side = THREE.DoubleSide;
}

function buildPlant(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  y0: number,
  topY: number,
  spreadR: number,
  soil = true,
): void {
  if (spec.plantStyle === "none" || topY - y0 < 1) return;
  const seed = rng(hashString(spec.name + spec.kind));
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.75, side: THREE.DoubleSide });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x5a9a4a, roughness: 0.75, side: THREE.DoubleSide });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.9 });
  if (soil) {
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 });
    add(parent, new THREE.CylinderGeometry(spreadR * 0.45, spreadR * 0.45, 0.4, 24), soilMat, 0, y0 - 0.6, 0);
  }
  const plantH = topY - y0;

  switch (spec.plantStyle) {
    case "tree": {
      const trunkTop = y0 + plantH * 0.55;
      rod(parent, stemMat, new THREE.Vector3(0, y0 - 0.5, 0), new THREE.Vector3(0, trunkTop, 0), 0.5, 0.8);
      const crownR = Math.max(4, Math.min(spreadR * 1.3, plantH * 0.28));
      for (let i = 0; i < 9; i++) {
        const a = seed() * Math.PI * 2;
        const rr = seed() * crownR * 0.6;
        const blob = add(
          parent,
          new THREE.IcosahedronGeometry(crownR * (0.42 + seed() * 0.25), 1),
          i % 2 ? leafMat : leafMat2,
          Math.cos(a) * rr,
          topY - crownR * 0.8 + (seed() - 0.5) * crownR * 0.7,
          Math.sin(a) * rr,
        );
        blob.scale.y = 0.85;
      }
      break;
    }
    case "tall_grass": {
      for (let i = 0; i < 40; i++) {
        const a = seed() * Math.PI * 2;
        const rr = seed() * spreadR * 0.4;
        const base = new THREE.Vector3(Math.cos(a) * rr, y0 - 0.3, Math.sin(a) * rr);
        const tip = new THREE.Vector3(
          base.x * 2.2 + (seed() - 0.5) * 3,
          y0 + plantH * (0.65 + seed() * 0.35),
          base.z * 2.2 + (seed() - 0.5) * 3,
        );
        rod(parent, i % 2 ? leafMat : leafMat2, base, tip, 0.06, 0.18);
      }
      break;
    }
    case "succulent": {
      for (let ring = 0; ring < 3; ring++) {
        const n = 7 + ring * 2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.4;
          const len = Math.min(spreadR * 0.9, plantH) * (1 - ring * 0.25);
          const leaf = add(parent, new THREE.SphereGeometry(1, 12, 8), ring % 2 ? leafMat2 : leafMat, Math.cos(a) * len * 0.45, y0 + ring * 0.8, Math.sin(a) * len * 0.45);
          leaf.scale.set(len * 0.5, Math.max(0.6, plantH * 0.25), len * 0.18);
          leaf.rotation.y = -a;
          leaf.rotation.z = 0.5;
        }
      }
      break;
    }
    case "leafy":
    default: {
      const count = 14;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + seed() * 0.4;
        const ls = Math.max(1.2, Math.min(9, plantH * 0.16, spreadR * 0.45));
        const reach = Math.max(0.5, spreadR - ls) * (0.55 + seed() * 0.45);
        const tipY = Math.min(topY - 0.5, y0 + plantH * (0.45 + seed() * 0.55));
        const tip = new THREE.Vector3(Math.cos(a) * reach, tipY, Math.sin(a) * reach);
        rod(parent, stemMat, new THREE.Vector3(0, y0 - 0.3, 0), tip, 0.12);
        const leaf = add(parent, new THREE.SphereGeometry(1, 14, 10), i % 2 ? leafMat : leafMat2, tip.x, tip.y, tip.z);
        leaf.scale.set(ls * 0.55, 0.25, ls);
        leaf.rotation.y = -a + Math.PI / 2;
        leaf.rotation.x = 0.4;
      }
    }
  }
}

/** Radius (fraction of the vessel radius) of the profile's outer wall at height t (0..1). */
function profileRadiusAt(profile: Array<[number, number]>, t: number): number {
  let top = 0;
  for (let i = 1; i < profile.length; i++) if (profile[i][1] >= profile[top][1]) top = i;
  const outer = profile.slice(0, top + 1);
  for (let i = 1; i < outer.length; i++) {
    const [r0, y0] = outer[i - 1];
    const [r1, y1] = outer[i];
    if (t <= y1 && y1 > y0) return r0 + ((r1 - r0) * (t - y0)) / (y1 - y0);
  }
  return outer[outer.length - 1][0];
}

/** Opening radius of the vessel, in inches. */
function vesselNeckRadius(shape: ParametricObjectSpec["vesselShape"], r: number): number {
  if (shape === "cube") return r * 0.9;
  const p = vesselProfile(shape);
  const rims = p.filter(([, y]) => y >= 0.999).map(([x]) => x);
  return Math.max(0.3, (rims.length ? Math.min(...rims) : profileRadiusAt(p, 1)) * r);
}

/** Water filling a clear glass vessel to `level` (0..1) of its height. */
function buildWater(parent: THREE.Object3D, shape: ParametricObjectSpec["vesselShape"], r: number, h: number, level: number): void {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xdfeef0,
    roughness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  if (shape === "cube") {
    slab(parent, mat, r * 1.8, 0.3, h * level, r * 1.8, 0, 0, 0.1);
    return;
  }
  const p = vesselProfile(shape);
  const pts: Array<[number, number]> = [[0, 0.02]];
  for (let i = 0; i <= 8; i++) {
    const t = 0.02 + ((level - 0.02) * i) / 8;
    pts.push([profileRadiusAt(p, t) * 0.92, t]);
  }
  pts.push([0, level]);
  add(parent, lathe(pts, r, h, 40), mat);
}

function flowerOrPlant(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  shape: ParametricObjectSpec["vesselShape"],
  r: number,
  bodyH: number,
  spreadR: number,
  soil: boolean,
): void {
  if (spec.plantStyle === "flowers") {
    if (soil) {
      const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 });
      const sr = vesselNeckRadius(shape, r) * 0.95;
      add(parent, new THREE.CylinderGeometry(sr, sr, 0.4, 24), soilMat, 0, bodyH - 0.6, 0);
    }
    buildBouquet(parent, {
      blooms: spec.blooms || [{ form: "rose", color: spec.accentColor, count: 9 }],
      foliage: spec.foliage || "sparse",
      foliageColor: spec.foliageColor || "#4f7a3e",
      arrangement: spec.arrangement || "dome",
      neckY: bodyH,
      neckR: vesselNeckRadius(shape, r),
      baseY: Math.min(1, bodyH * 0.1),
      topY: spec.height,
      halfWidth: Math.max(spreadR, r),
      stemsVisible: spec.primaryMaterial === "glass",
      seed: rng(hashString(spec.name + spec.kind)),
    });
    return;
  }
  buildPlant(parent, spec, bodyH, spec.height, spreadR, soil);
}

function buildVase(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, height: h } = spec;
  const hasPlant = spec.plantStyle !== "none";
  const bodyH = spec.vesselHeight ?? (hasPlant ? Math.max(4, h * 0.55) : h);
  const r = (spec.vesselWidth ?? w) / 2;
  buildVesselBody(parent, spec.vesselShape, m.primary, r, bodyH);
  if (hasPlant && spec.primaryMaterial === "glass") buildWater(parent, spec.vesselShape, r, bodyH, 0.55);
  // Cut stems in a vase stand in water, not soil.
  if (hasPlant) flowerOrPlant(parent, spec, spec.vesselShape, r, bodyH, spec.vesselWidth ? w / 2 : w * 0.6, false);
}

function buildPlanter(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  const { width: w, height: h } = spec;
  const hasPlant = spec.plantStyle !== "none";
  const potH = spec.vesselHeight ?? (hasPlant ? Math.min(h * 0.35, Math.max(8, w * 0.9)) : h);
  const potR = spec.vesselWidth ? spec.vesselWidth / 2 : (w / 2) * (hasPlant ? 0.62 : 1);
  const shape = spec.vesselShape === "bottle" ? "tapered" : spec.vesselShape;
  buildVesselBody(parent, shape, m.primary, potR, potH);
  if (hasPlant) flowerOrPlant(parent, spec, shape, potR, potH, w / 2, true);
}

// ---------------------------------------------------------------------------
// Wall pieces and rugs
// ---------------------------------------------------------------------------
function frameShape(shape: ParametricObjectSpec["frameShape"], w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  if (shape === "round" || shape === "oval") {
    s.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, false, 0);
    return s;
  }
  if (shape === "arch") {
    const r = w / 2;
    const straight = Math.max(0, h - r);
    s.moveTo(-r, -h / 2);
    s.lineTo(r, -h / 2);
    s.lineTo(r, -h / 2 + straight);
    s.absarc(0, -h / 2 + straight, r, 0, Math.PI, false);
    s.lineTo(-r, -h / 2);
    return s;
  }
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, -h / 2);
  return s;
}

function shapeGeo(shape: THREE.Shape, depth: number): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: Math.min(0.15, depth * 0.2),
    bevelThickness: Math.min(0.15, depth * 0.2),
    bevelSegments: 2,
    curveSegments: 48,
  });
}

/** Map planar UVs (from ExtrudeGeometry's x/y positions) to 0..1 across w x h. */
function normalizeUVs(geo: THREE.BufferGeometry, w: number, h: number): void {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

function buildFramedPiece(
  parent: THREE.Object3D,
  spec: ParametricObjectSpec,
  m: Mats,
  faceMat: THREE.Material,
): void {
  const { width: w, height: h, depth: d } = spec;
  const fw = Math.min(spec.frameWidth, Math.min(w, h) * 0.2);
  const frameDepth = Math.max(0.5, d - 0.3);
  // Frame: outer shape with inner hole
  const outer = frameShape(spec.frameShape, w, h);
  const innerW = Math.max(1, w - fw * 2);
  const innerH = Math.max(1, h - fw * 2);
  if (fw > 0.05) {
    outer.holes.push(frameShape(spec.frameShape, innerW, innerH) as unknown as THREE.Path);
    const frame = add(parent, shapeGeo(outer, frameDepth), m.primary, 0, h / 2, -d / 2);
    frame.castShadow = true;
  }
  const faceGeo = new THREE.ShapeGeometry(frameShape(spec.frameShape, innerW, innerH), 48);
  normalizeUVs(faceGeo, innerW, innerH);
  const face = add(parent, faceGeo, faceMat, 0, h / 2, -d / 2 + Math.max(0.2, frameDepth * 0.45));
  face.castShadow = false;
  // Backing board keeps the piece opaque from the side.
  const back = new THREE.ShapeGeometry(frameShape(spec.frameShape, w * 0.98, h * 0.98), 48);
  add(parent, back, new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 1, side: THREE.DoubleSide }), 0, h / 2, -d / 2 + 0.05);
}

function artTexture(spec: ParametricObjectSpec): THREE.Texture | null {
  const aspect = spec.height / spec.width;
  const W = 512;
  const H = Math.max(128, Math.min(1024, Math.round(512 * aspect)));
  const key = `art-${spec.artStyle}-${spec.primaryColor}-${spec.secondaryColor}-${spec.accentColor}-${W}x${H}-${hashString(spec.name)}`;
  return canvasTexture(key, W, H, (ctx, w, h) => {
    const r = rng(hashString(spec.name + spec.artStyle));
    const c1 = spec.secondaryColor;
    const c2 = spec.accentColor;
    const bg = "#f3efe7";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    switch (spec.artStyle) {
      case "landscape": {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
        sky.addColorStop(0, "#f6e7d0");
        sky.addColorStop(1, "#eac9a4");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(w * 0.7, h * 0.32, Math.min(w, h) * 0.08, 0, Math.PI * 2);
        ctx.fill();
        for (let layer = 0; layer < 3; layer++) {
          ctx.globalAlpha = 0.45 + layer * 0.27;
          ctx.fillStyle = c1;
          ctx.beginPath();
          const base = h * (0.55 + layer * 0.12);
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 16) {
            ctx.lineTo(x, base - Math.sin(x / (60 + layer * 30) + layer * 2) * h * 0.06 - r() * 4);
          }
          ctx.lineTo(w, h);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case "geometric": {
        const cols = 3;
        const rows = Math.max(2, Math.round(3 * (h / w)));
        const palette = [c1, c2, bg, "#2a2a2a"];
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            ctx.fillStyle = palette[Math.floor(r() * palette.length)];
            const cw = w / cols;
            const ch = h / rows;
            if (r() > 0.5) {
              ctx.beginPath();
              ctx.moveTo(x * cw, y * ch);
              ctx.lineTo((x + 1) * cw, y * ch);
              ctx.lineTo(r() > 0.5 ? (x + 1) * cw : x * cw, (y + 1) * ch);
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc((x + 0.5) * cw, (y + 0.5) * ch, Math.min(cw, ch) * 0.38, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        break;
      }
      case "botanical": {
        ctx.strokeStyle = c1;
        ctx.fillStyle = c1;
        ctx.lineWidth = 3;
        const cx = w / 2;
        ctx.beginPath();
        ctx.moveTo(cx, h * 0.92);
        ctx.quadraticCurveTo(cx + w * 0.05, h * 0.5, cx, h * 0.1);
        ctx.stroke();
        for (let i = 0; i < 9; i++) {
          const y = h * (0.82 - i * 0.08);
          const side = i % 2 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(cx + side * w * 0.12, y, w * 0.12, h * 0.025, side * -0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(cx, h * 0.1, w * 0.04, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "minimal": {
        ctx.strokeStyle = c1;
        ctx.lineWidth = Math.max(3, w * 0.012);
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.45, Math.min(w, h) * 0.22, Math.PI * 0.1, Math.PI * 1.7);
        ctx.stroke();
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.2, h * 0.78, w * 0.6, Math.max(3, h * 0.012));
        break;
      }
      case "abstract":
      default: {
        for (let i = 0; i < 7; i++) {
          ctx.globalAlpha = 0.55 + r() * 0.35;
          ctx.fillStyle = [c1, c2, "#2b2b2b", "#d9c7a7"][i % 4];
          ctx.beginPath();
          ctx.ellipse(r() * w, r() * h, w * (0.1 + r() * 0.22), h * (0.06 + r() * 0.18), r() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#1f1f1f";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.1, h * (0.3 + r() * 0.4));
        ctx.bezierCurveTo(w * 0.4, h * r(), w * 0.6, h * r(), w * 0.9, h * (0.3 + r() * 0.4));
        ctx.stroke();
      }
    }
  });
}

function rugTexture(spec: ParametricObjectSpec): THREE.Texture | null {
  const aspect = spec.depth / spec.width;
  const W = 512;
  const H = Math.max(128, Math.min(1024, Math.round(512 * aspect)));
  const key = `rug-${spec.rugPattern}-${spec.primaryColor}-${spec.secondaryColor}-${spec.accentColor}-${W}x${H}`;
  return canvasTexture(key, W, H, (ctx, w, h) => {
    const r = rng(hashString(key));
    ctx.fillStyle = spec.primaryColor;
    ctx.fillRect(0, 0, w, h);
    const b = Math.min(w, h) * 0.07;
    switch (spec.rugPattern) {
      case "border":
        ctx.strokeStyle = spec.secondaryColor;
        ctx.lineWidth = b * 0.6;
        ctx.strokeRect(b, b, w - b * 2, h - b * 2);
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = b * 0.18;
        ctx.strokeRect(b * 1.8, b * 1.8, w - b * 3.6, h - b * 3.6);
        break;
      case "stripes": {
        const n = 9;
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = i % 3 === 0 ? spec.secondaryColor : i % 3 === 1 ? spec.accentColor : spec.primaryColor;
          ctx.fillRect(0, (h / n) * i + h / n / 3, w, h / n / 3);
        }
        break;
      }
      case "geometric": {
        const s = Math.min(w, h) / 6;
        ctx.strokeStyle = spec.secondaryColor;
        ctx.lineWidth = 3;
        for (let y = -s; y < h + s; y += s) {
          for (let x = -s; x < w + s; x += s) {
            ctx.beginPath();
            ctx.moveTo(x, y + s / 2);
            ctx.lineTo(x + s / 2, y);
            ctx.lineTo(x + s, y + s / 2);
            ctx.lineTo(x + s / 2, y + s);
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = b * 0.4;
        ctx.strokeRect(b / 2, b / 2, w - b, h - b);
        break;
      }
      case "medallion": {
        ctx.strokeStyle = spec.secondaryColor;
        ctx.lineWidth = b * 0.5;
        ctx.strokeRect(b, b, w - b * 2, h - b * 2);
        ctx.fillStyle = spec.secondaryColor;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w * 0.2, h * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec.accentColor;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w * 0.11, h * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "solid":
      default:
        break;
    }
    // Pile noise so it reads as textile, not paint.
    for (let i = 0; i < 6000; i++) {
      const v = r() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},0.05)`;
      ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  });
}

function buildMirror(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  // Without an environment map a pure mirror renders black; a bright,
  // slightly glossy silver-blue reads as glass in the studio lighting.
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfdbe3, metalness: 0.35, roughness: 0.12 });
  buildFramedPiece(parent, spec, m, glass);
}

const imageTextureCache = new Map<string, THREE.Texture>();

/** The generated picture as a texture (loads async; the material updates
 *  when it arrives). Shared per image so re-renders don't reload it. */
function imageArtTexture(url: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const key = `${url.length}-${hashString(url)}`;
  const cached = imageTextureCache.get(key);
  if (cached) return cached;
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  imageTextureCache.set(key, tex);
  return tex;
}

function buildWallArt(parent: THREE.Object3D, spec: ParametricObjectSpec, m: Mats): void {
  // A generated painting shows exactly the picture the user picked.
  const tex = (spec.artImageUrl && imageArtTexture(spec.artImageUrl)) || artTexture(spec);
  const canvasMat = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : new THREE.Color(spec.secondaryColor),
    map: tex,
    roughness: 0.85,
  });
  buildFramedPiece(parent, spec, m, canvasMat);
}

function buildRug(parent: THREE.Object3D, spec: ParametricObjectSpec): void {
  const tex = rugTexture(spec);
  const top = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : new THREE.Color(spec.primaryColor),
    map: tex,
    roughness: 1,
  });
  const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.primaryColor).offsetHSL(0, 0, -0.08), roughness: 1 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, spec.height, spec.depth),
    [side, side, top, side, side, side],
  );
  mesh.position.y = spec.height / 2;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
/**
 * Build the model for a spec. `targetH` overrides the spec height when the
 * viewer stretches the object (it never does for parametric objects today,
 * but the contract matches buildObjectMesh).
 */
export function buildParametricObject(
  spec: ParametricObjectSpec,
  targetDims?: { width: number; depth: number; height: number },
): THREE.Group {
  const s: ParametricObjectSpec = targetDims
    ? { ...spec, width: targetDims.width, depth: targetDims.depth, height: targetDims.height }
    : spec;
  const m = buildMats(s);
  const root = new THREE.Group();
  root.name = `parametric-${s.kind}`;
  const inner = new THREE.Group();
  root.add(inner);

  switch (s.kind) {
    case "chair":
    case "stool":
    case "bench":
      buildSeating(inner, s, m);
      break;
    case "sofa":
      buildSofa(inner, s, m);
      break;
    case "table":
      buildTable(inner, s, m);
      break;
    case "storage":
      buildStorage(inner, s, m);
      break;
    case "floor_lamp":
      buildFloorLamp(inner, s, m);
      break;
    case "table_lamp":
      buildTableLamp(inner, s, m);
      break;
    case "pendant":
      buildPendant(inner, s, m);
      break;
    case "vase":
      buildVase(inner, s, m);
      break;
    case "planter":
      buildPlanter(inner, s, m);
      break;
    case "mirror":
      buildMirror(inner, s, m);
      break;
    case "wall_art":
      buildWallArt(inner, s, m);
      break;
    case "rug":
      buildRug(inner, s);
      break;
  }

  // Centre on the bounding box the viewer expects (y from -h/2 to h/2).
  inner.position.y = -s.height / 2;
  root.userData.parametricKind = s.kind;
  return root;
}
