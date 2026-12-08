/**
 * Flower arrangements for parametric vases and planters (plantStyle
 * "flowers"). Each flower form gets its own head geometry (hydrangea florets,
 * layered rose petals, tulip cups, daisy rays, delphinium spikes, filler
 * sprays, lilies, pompoms) arranged on a dome, loose, tall or cascading
 * silhouette, with curved stems and greenery, so the model reads like the
 * bouquet in the generated picture rather than balls on sticks.
 *
 * Units are inches, y up, floor space (y = 0 is the bottom of the vessel).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BloomGroup, FlowerForm, ParametricObjectSpec } from "./spec";

export interface BouquetOptions {
  blooms: BloomGroup[];
  foliage: NonNullable<ParametricObjectSpec["foliage"]>;
  foliageColor: string;
  arrangement: NonNullable<ParametricObjectSpec["arrangement"]>;
  /** Top of the vessel opening. */
  neckY: number;
  /** Radius of the vessel opening. */
  neckR: number;
  /** Bottom of the vessel interior (stems start here when visible). */
  baseY: number;
  /** Overall top of the arrangement. */
  topY: number;
  /** Overall half-width of the arrangement. */
  halfWidth: number;
  /** Whether the stems inside the vessel are visible (clear glass). */
  stemsVisible: boolean;
  seed: () => number;
}

/** Real-world head size (diameter, or length for spikes) in inches. */
const HEAD_SIZE: Record<FlowerForm, number> = {
  cluster: 5.5,
  rose: 3.4,
  cup: 3,
  daisy: 3.2,
  spike: 11,
  spray: 4,
  lily: 5,
  pompom: 3.4,
};

/** Upright heads sit on the dome; spikes and sprays reach out of it. */
const COVERS_DOME: Record<FlowerForm, number> = {
  cluster: 1,
  rose: 1,
  cup: 0.8,
  daisy: 1,
  spike: 0.25,
  spray: 0.35,
  lily: 0.9,
  pompom: 0.9,
};

function prep(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute("uv");
  if (!ng.getAttribute("normal")) ng.computeVertexNormals();
  return ng;
}

function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts.map(prep), false);
  return merged || new THREE.BufferGeometry();
}

/** A petal: flattened ellipsoid with its base at the origin, pointing +Z. */
function petal(len: number, wid: number, thick: number, segs = 8): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, segs, Math.max(4, segs - 2));
  g.scale(wid / 2, thick / 2, len / 2);
  g.translate(0, 0, len / 2);
  return g;
}

/** Place a petal: tilt up from horizontal by `lift` (rad), turn around Y by `yaw`, raise to `y`, push out by `r`. */
function placed(g: THREE.BufferGeometry, yaw: number, lift: number, r: number, y: number): THREE.BufferGeometry {
  const m = new THREE.Matrix4()
    .makeTranslation(Math.sin(yaw) * r, y, Math.cos(yaw) * r)
    .multiply(new THREE.Matrix4().makeRotationY(yaw))
    .multiply(new THREE.Matrix4().makeRotationX(-lift));
  return g.applyMatrix4(m);
}

interface HeadGeometry {
  petals: THREE.BufferGeometry;
  /** Flower centre with its own colour (daisy disc, lily stamens). */
  centre?: THREE.BufferGeometry;
}

/** Head geometry at unit size (diameter 2, or length 1 for spikes), facing +Y. */
function headGeometry(form: FlowerForm, seed: () => number): HeadGeometry {
  const parts: THREE.BufferGeometry[] = [];
  switch (form) {
    case "cluster": {
      // Hydrangea: a dome of small four-petal florets over a core.
      parts.push(new THREE.SphereGeometry(0.84, 14, 10));
      const n = 96;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const theta = Math.acos(1 - t * 1.7); // all but the stem end
        const phi = i * 2.399963;
        const normal = new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
        const floret: THREE.BufferGeometry[] = [];
        for (let k = 0; k < 4; k++) floret.push(placed(petal(0.22, 0.17, 0.035, 5), (k * Math.PI) / 2 + seed() * 0.3, 0.15, 0.02, 0));
        const f = mergeAll(floret);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
        f.applyQuaternion(q);
        f.translate(normal.x * 0.9, normal.y * 0.9, normal.z * 0.9);
        parts.push(f);
      }
      break;
    }
    case "rose": {
      // Layered cupped petals around a closed bud.
      const bud = new THREE.SphereGeometry(0.3, 12, 10);
      bud.scale(1, 1.15, 1);
      bud.translate(0, 0.32, 0);
      parts.push(bud);
      const rings = 4;
      for (let ring = 0; ring < rings; ring++) {
        const n = 5 + ring * 2;
        const len = 0.42 + ring * 0.17;
        const lift = 1.35 - ring * 0.3;
        for (let i = 0; i < n; i++) {
          const yaw = (i / n) * Math.PI * 2 + ring * 0.5 + seed() * 0.2;
          parts.push(placed(petal(len, 0.36 + ring * 0.1, 0.06), yaw, lift, 0.08 + ring * 0.1, 0.1 + (rings - ring) * 0.05));
        }
      }
      break;
    }
    case "cup": {
      // Tulip: six upright petals closing into a cup.
      for (let i = 0; i < 6; i++) {
        const yaw = (i / 6) * Math.PI * 2 + (i % 2 ? 0.3 : 0);
        const g = new THREE.SphereGeometry(1, 10, 8);
        g.scale(0.36, 0.95, 0.12);
        g.translate(0, 0.9, 0);
        g.applyMatrix4(new THREE.Matrix4().makeRotationX(i % 2 ? 0.16 : 0.1));
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
        g.translate(Math.sin(yaw) * 0.24, 0, Math.cos(yaw) * 0.24);
        parts.push(g);
      }
      break;
    }
    case "daisy": {
      const n = 18;
      for (let i = 0; i < n; i++) parts.push(placed(petal(0.72, 0.2, 0.04, 6), (i / n) * Math.PI * 2 + seed() * 0.1, 0.12 + seed() * 0.12, 0.22, 0));
      break;
    }
    case "spike": {
      // Delphinium: florets spiralling up a stem, smaller towards the tip.
      const n = 22;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const r = 0.085 * (1 - t * 0.5);
        const g = new THREE.IcosahedronGeometry(1, 1);
        g.scale(r, r * 0.75, r);
        const a = i * 2.2;
        g.translate(Math.cos(a) * r * 0.9, 0.12 + t * 0.85, Math.sin(a) * r * 0.9);
        parts.push(g);
      }
      const tip = new THREE.SphereGeometry(0.035, 8, 6);
      tip.scale(1, 1.8, 1);
      tip.translate(0, 1.0, 0);
      parts.push(tip);
      break;
    }
    case "spray": {
      // Baby's breath: many tiny dots on a loose cloud.
      for (let i = 0; i < 55; i++) {
        const a = seed() * Math.PI * 2;
        const rr = Math.sqrt(seed()) * 0.95;
        const g = new THREE.IcosahedronGeometry(0.06 + seed() * 0.03, 0);
        g.translate(Math.cos(a) * rr, (seed() - 0.3) * 0.5 + (1 - rr) * 0.3, Math.sin(a) * rr);
        parts.push(g);
      }
      break;
    }
    case "lily": {
      for (let i = 0; i < 6; i++) {
        const yaw = (i / 6) * Math.PI * 2 + (i % 2 ? 0.25 : 0);
        parts.push(placed(petal(0.95, 0.3, 0.05), yaw, 0.55 + (i % 2) * 0.12, 0.05, 0));
      }
      break;
    }
    case "pompom": {
      const g = new THREE.IcosahedronGeometry(1, 3);
      const pos = g.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const k = 0.9 + seed() * 0.14;
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
      }
      g.computeVertexNormals();
      g.translate(0, 0.9, 0);
      parts.push(g);
      break;
    }
  }
  const head: HeadGeometry = { petals: mergeAll(parts) };
  if (form === "daisy") {
    const disc = new THREE.SphereGeometry(0.26, 14, 8);
    disc.scale(1, 0.45, 1);
    disc.translate(0, 0.04, 0);
    head.centre = prep(disc);
  } else if (form === "lily") {
    const st: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const g = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4);
      g.translate(0, 0.27, 0);
      g.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.25));
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
      st.push(g);
      const anther = new THREE.SphereGeometry(0.04, 6, 4);
      anther.translate(Math.sin(0.25) * 0.55 * Math.cos(a), 0.55, -Math.sin(0.25) * 0.55 * Math.sin(a));
      st.push(anther);
    }
    head.centre = mergeAll(st);
  }
  return head;
}

function centreColor(form: FlowerForm, petalHex: string): string {
  if (form === "lily") return "#9a4a1c";
  const c = new THREE.Color(petalHex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  // Yellow petals (sunflower) get a dark centre, others a golden one.
  return hsl.h > 0.1 && hsl.h < 0.19 && hsl.s > 0.4 ? "#4a2e16" : "#d8a51e";
}

/** Leaf outline: pointed oval of length 1 along +Z, flat in XZ. */
function leafGeometry(round: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (round) {
    s.absellipse(0, 0.5, 0.42, 0.5, 0, Math.PI * 2, false, 0);
  } else {
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.34, 0.35, 0, 1);
    s.quadraticCurveTo(-0.34, 0.35, 0, 0);
  }
  const g = new THREE.ShapeGeometry(s, 6);
  g.rotateX(Math.PI / 2); // shape Y -> +Z
  return g;
}

interface HeadPlacement {
  form: FlowerForm;
  color: string;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  size: number;
}

/**
 * Points on the arrangement's silhouette, evenly spread (Fibonacci), with the
 * outward direction a head faces at each point.
 */
function silhouettePoints(
  n: number,
  shape: BouquetOptions["arrangement"],
  a: number,
  b: number,
  cy: number,
  seed: () => number,
): Array<{ pos: THREE.Vector3; dir: THREE.Vector3; theta: number }> {
  const out: Array<{ pos: THREE.Vector3; dir: THREE.Vector3; theta: number }> = [];
  const thetaMax = shape === "tall" ? 1.25 : shape === "loose" ? 1.6 : 1.45;
  const cosMin = Math.cos(thetaMax);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const theta = Math.acos(1 - t * (1 - cosMin));
    const phi = i * 2.399963 + seed() * 0.25;
    let x = a * Math.sin(theta) * Math.cos(phi);
    let z = a * Math.sin(theta) * Math.sin(phi);
    let y = cy + b * Math.cos(theta);
    if (shape === "loose") {
      const j = 0.82 + seed() * 0.36;
      x *= j;
      z *= j;
      y += (seed() - 0.5) * b * 0.25;
    } else if (shape === "cascading" && z > a * 0.2 && theta > 0.8) {
      // Front-lower heads spill down over the rim.
      y -= b * 0.55 * (theta - 0.8);
      z *= 1.1;
    }
    const dir = new THREE.Vector3(x / (a * a), (y - cy) / (b * b), z / (a * a)).normalize();
    dir.y = Math.max(dir.y, shape === "cascading" ? -0.5 : 0.05);
    out.push({ pos: new THREE.Vector3(x, y, z), dir: dir.normalize(), theta });
  }
  return out;
}

export function buildBouquet(target: THREE.Object3D, o: BouquetOptions): void {
  const parent = new THREE.Group();
  target.add(parent);
  buildArrangement(parent, o);
  // Keep the arrangement inside the object's box: shrink it about the vessel
  // opening when the heads reach past the top or the sides.
  parent.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  parent.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    tmp.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    box.union(tmp);
  });
  if (box.isEmpty()) return;
  const above = box.max.y - o.neckY;
  const radial = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  const k = Math.max(0.7, Math.min(1, (o.topY - o.neckY) / Math.max(0.01, above), o.halfWidth / Math.max(0.01, radial)));
  if (k < 1) {
    parent.position.set(0, o.neckY * (1 - k), 0);
    parent.scale.setScalar(k);
  }
}

function buildArrangement(parent: THREE.Object3D, o: BouquetOptions): void {
  const seed = o.seed;
  const plantH = Math.max(1, o.topY - o.neckY);
  const groups = o.blooms.length ? o.blooms : [{ form: "rose" as FlowerForm, color: "#f2e6e0", count: 9 }];
  const total = Math.max(1, Math.min(60, groups.reduce((s, g) => s + g.count, 0)));
  const scaleCount = total / groups.reduce((s, g) => s + g.count, 0);

  // Real head sizes scale with the arrangement, then the whole set is scaled
  // so the heads fill the silhouette the way a florist's bouquet does.
  const f = THREE.MathUtils.clamp(o.halfWidth / 7.5, 0.5, 1.5);
  const heads: Array<{ form: FlowerForm; color: string; size: number }> = [];
  for (const g of groups) {
    const n = Math.max(1, Math.round(g.count * scaleCount));
    for (let i = 0; i < n; i++) heads.push({ form: g.form, color: g.color, size: HEAD_SIZE[g.form] * f * (0.85 + seed() * 0.3) });
  }
  for (const h of heads) if (h.form === "spike") h.size = Math.min(h.size, plantH * 0.5);
  const spikeLen = Math.max(0, ...heads.filter((h) => h.form === "spike").map((h) => h.size));
  const wide = o.arrangement === "tall" ? 0.62 : 1;
  const cy = o.neckY + Math.min(plantH * 0.08, 1.5);
  // Silhouette whose heads' outer edges touch the object's box, and head
  // sizes that cover it; two passes since each depends on the other.
  let a = 1;
  let b = 1;
  for (let pass = 0; pass < 3; pass++) {
    const maxHead = Math.max(1, ...heads.filter((h) => h.form !== "spike").map((h) => h.size));
    a = Math.max(o.neckR + 1, (o.halfWidth - maxHead * 0.5) * wide);
    const reachTop = o.topY - (spikeLen ? spikeLen * 0.9 : maxHead * 0.5);
    b = Math.max(1, reachTop - cy);
    if (pass === 2) break;
    const domeArea = Math.PI * a * (a + b);
    const covered = heads.reduce((s, h) => s + Math.PI * (h.size / 2) ** 2 * COVERS_DOME[h.form], 0);
    const fill = THREE.MathUtils.clamp(Math.sqrt(domeArea / Math.max(1, covered)), 0.8, 1.35);
    for (const h of heads) if (h.form !== "spike") h.size *= fill;
  }

  // Spikes take the top points, the rest are interleaved over the silhouette.
  const pts = silhouettePoints(heads.length, o.arrangement, a, b, cy, seed);
  const order = pts.map((_, i) => i).sort((i, j) => pts[i].theta - pts[j].theta);
  const spikes = heads.filter((h) => h.form === "spike");
  const others = heads.filter((h) => h.form !== "spike");
  // Even mix: each next slot goes to the form furthest behind its share,
  // so every flower type is spread all round the bouquet.
  {
    const byForm = new Map<string, typeof others>();
    for (const h of others) {
      const k = `${h.form}_${h.color}`;
      if (!byForm.has(k)) byForm.set(k, []);
      byForm.get(k)!.push(h);
    }
    const queues = [...byForm.values()];
    const used = queues.map(() => 0);
    const mixed: typeof others = [];
    while (mixed.length < others.length) {
      let best = -1;
      for (let q = 0; q < queues.length; q++) {
        if (used[q] >= queues[q].length) continue;
        if (best < 0 || (used[q] + 0.5) / queues[q].length < (used[best] + 0.5) / queues[best].length) best = q;
      }
      mixed.push(queues[best][used[best]++]);
    }
    others.splice(0, others.length, ...mixed);
  }
  const placements: HeadPlacement[] = [];
  // Spread spikes over the upper half instead of bunching at the very top.
  const upper = order.slice(0, Math.max(spikes.length, Math.ceil(order.length * 0.7)));
  const spikeSlots = new Set<number>();
  for (let i = 0; i < spikes.length; i++) spikeSlots.add(upper[Math.floor((i * upper.length) / spikes.length)]);
  let si = 0;
  let oi = 0;
  for (const idx of order) {
    const h = spikeSlots.has(idx) ? spikes[si++] : others[oi++] ?? spikes[si++];
    if (!h) continue;
    const p = pts[idx];
    // Spikes and tulips grow upward; other heads face out of the silhouette.
    const lean = h.form === "spike" ? 1.1 : h.form === "cup" ? 0.8 : 0;
    const dir = lean ? p.dir.clone().multiplyScalar(lean).add(new THREE.Vector3(0, 1, 0)).normalize() : p.dir.clone();
    placements.push({ form: h.form, color: h.color, pos: p.pos.clone(), dir, size: h.size });
  }

  // Head meshes: one geometry per form, one material per colour.
  const geoCache = new Map<FlowerForm, HeadGeometry>();
  const matCache = new Map<string, THREE.Material>();
  const mat = (hex: string, rough = 0.62) => {
    const key = `${hex}_${rough}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 0, side: THREE.DoubleSide });
      matCache.set(key, m);
    }
    return m;
  };
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of placements) {
    let geo = geoCache.get(p.form);
    if (!geo) {
      geo = headGeometry(p.form, seed);
      geoCache.set(p.form, geo);
    }
    const head = new THREE.Group();
    head.position.copy(p.pos);
    head.quaternion.setFromUnitVectors(up, p.dir);
    head.rotateY(seed() * Math.PI * 2);
    const s = p.form === "spike" ? p.size : p.size / 2;
    head.scale.setScalar(s);
    const petals = new THREE.Mesh(geo.petals, mat(p.color));
    petals.castShadow = true;
    petals.receiveShadow = true;
    head.add(petals);
    if (geo.centre) head.add(new THREE.Mesh(geo.centre, mat(centreColor(p.form, p.color), 0.8)));
    parent.add(head);
  }

  // Stems: curved tubes from inside the vessel through the neck to each head.
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5f8a45, roughness: 0.7 });
  const stems: THREE.BufferGeometry[] = [];
  const stemR = THREE.MathUtils.clamp(0.1 * f, 0.07, 0.18);
  const startY = o.stemsVisible ? o.baseY + 0.4 : o.neckY - Math.min(3, o.neckY - o.baseY);
  for (const p of placements) {
    const ang = Math.atan2(p.pos.z, p.pos.x);
    const nr = o.neckR * (0.25 + seed() * 0.5);
    const neck = new THREE.Vector3(Math.cos(ang) * nr, o.neckY, Math.sin(ang) * nr);
    const start = new THREE.Vector3(-neck.x * 0.4, startY, -neck.z * 0.4);
    const end = p.pos.clone().addScaledVector(p.dir, -0.15 * (p.form === "spike" ? 0 : p.size));
    const mid = neck.clone().lerp(end, 0.5);
    mid.y += plantH * 0.04;
    const curve = new THREE.CatmullRomCurve3([start, neck, mid, end]);
    stems.push(new THREE.TubeGeometry(curve, 14, stemR, 5, false));
  }
  if (stems.length) {
    const sm = new THREE.Mesh(mergeAll(stems), stemMat);
    sm.castShadow = true;
    parent.add(sm);
  }

  buildFoliage(parent, o, placements, a, cy, f, seed);
}

function buildFoliage(
  parent: THREE.Object3D,
  o: BouquetOptions,
  heads: HeadPlacement[],
  a: number,
  cy: number,
  f: number,
  seed: () => number,
): void {
  if (o.foliage === "none") return;
  const base = new THREE.Color(o.foliageColor);
  const light = base.clone().offsetHSL(0.01, -0.05, 0.08);
  const leaves: THREE.BufferGeometry[] = [];
  const leaves2: THREE.BufferGeometry[] = [];
  const stems: THREE.BufferGeometry[] = [];
  const round = o.foliage === "eucalyptus";
  const unit = leafGeometry(round);
  const put = (pos: THREE.Vector3, dir: THREE.Vector3, len: number, roll: number) => {
    const g = unit.clone();
    g.scale(len, len, len);
    g.applyMatrix4(new THREE.Matrix4().makeRotationZ(roll));
    // +Z of the leaf points along dir.
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    g.applyQuaternion(q);
    g.translate(pos.x, pos.y, pos.z);
    (seed() < 0.5 ? leaves : leaves2).push(g);
  };
  const leafLen = THREE.MathUtils.clamp(3.2 * f, 1.4, 5);

  if (o.foliage === "eucalyptus" || o.foliage === "trailing") {
    // Sprigs: arching stems with paired leaves, out over the rim (trailing
    // ones hang down the vessel).
    const n = o.foliage === "trailing" ? 9 : 14;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + seed() * 0.5;
      const out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const p0 = new THREE.Vector3(out.x * o.neckR * 0.5, o.neckY - 1, out.z * o.neckR * 0.5);
      const reach = a * (0.85 + seed() * 0.3);
      const p2 =
        o.foliage === "trailing"
          ? new THREE.Vector3(out.x * (o.neckR + 2.5), Math.max(o.baseY + 1, o.neckY - (o.neckY - o.baseY) * (0.5 + seed() * 0.4)), out.z * (o.neckR + 2.5))
          : new THREE.Vector3(out.x * reach, cy + (seed() * 0.6 + 0.1) * (o.topY - cy) * 0.6, out.z * reach);
      const p1 = p0.clone().lerp(p2, 0.5);
      p1.y = o.foliage === "trailing" ? o.neckY + 1.5 : p1.y + 1.5;
      if (o.foliage === "trailing") p1.addScaledVector(out, 1.5);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      stems.push(new THREE.TubeGeometry(curve, 10, 0.06, 4, false));
      const pairs = 7;
      for (let k = 1; k <= pairs; k++) {
        const t = 0.25 + (k / pairs) * 0.75;
        const pt = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        const len = leafLen * (round ? 0.6 : 0.5) * (1.1 - t * 0.4);
        put(pt, side.clone().addScaledVector(tan, 0.4), len, seed());
        put(pt, side.clone().negate().addScaledVector(tan, 0.4), len, seed());
      }
    }
  } else {
    // Leaves fanning out under the heads around the rim, plus a few between heads.
    const rim = o.foliage === "lush" ? 18 : 9;
    for (let i = 0; i < rim; i++) {
      const ang = (i / rim) * Math.PI * 2 + seed() * 0.4;
      const out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const rr = o.neckR * 0.5 + a * 0.45;
      const pos = new THREE.Vector3(out.x * rr, cy - 0.5 + (seed() - 0.4) * 1.5, out.z * rr);
      const dir = out.clone().multiplyScalar(1).add(new THREE.Vector3(0, -0.1 + seed() * 0.5, 0));
      put(pos, dir, leafLen * (0.8 + seed() * 0.4), seed() * 0.6);
    }
  }
  // Greenery between the heads, so the bouquet reads as one full mass.
  const between = o.foliage === "lush" ? Math.min(heads.length, 24) : Math.min(heads.length, o.foliage === "sparse" ? 8 : 14);
  for (let i = 0; i < between; i++) {
    const h = heads[Math.floor(seed() * heads.length)];
    const pos = new THREE.Vector3(h.pos.x * 0.9, cy + (h.pos.y - cy) * 0.9, h.pos.z * 0.9);
    const dir = h.dir.clone().add(new THREE.Vector3((seed() - 0.5) * 0.8, 0, (seed() - 0.5) * 0.8));
    put(pos, dir, leafLen * (round ? 0.55 : 0.8) * (0.8 + seed() * 0.3), seed());
  }

  const mk = (parts: THREE.BufferGeometry[], c: THREE.Color) => {
    if (!parts.length) return;
    const m = new THREE.Mesh(mergeAll(parts), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide }));
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
  };
  mk(leaves, base);
  mk(leaves2, light);
  if (stems.length) mk(stems, base.clone().offsetHSL(0, 0, -0.05));
}
