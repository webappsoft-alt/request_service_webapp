/**
 * Photo-real touches for the Drawings > Walkthrough view only (the editor's
 * 3D view is unchanged):
 *
 * - Ambient occlusion (GTAO): the soft darkening a real eye sees where the
 *   ceiling meets the walls, in corners, under upper cabinets and around
 *   furniture feet.
 * - Bounce light: a soft upward light from the floor so the ceiling has the
 *   natural bright-centre / darker-corners gradient of a real room instead
 *   of one flat colour.
 * - Surface finish: a fine paint / plaster texture on walls and ceiling that
 *   catches grazing light, so they read as painted drywall, not plastic.
 *
 * Units are inches (the scene's units).
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/** Size of one tile of the surface texture, in inches. */
const FINISH_TILE = 30;
/** Bump strength: ceiling plaster is slightly rougher than wall paint. */
export const CEILING_BUMP = 0.55;
export const WALL_BUMP = 0.3;
/** Ceiling's own glow (stand-in bounce) is lowered: the bounce light replaces it. */
const CEILING_EMISSIVE_SCALE = 0.45;

/** Deterministic, tileable value noise (several octaves) as 0..1 values. */
export function finishNoise(size: number, seed = 7): Float32Array {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out = new Float32Array(size * size);
  // Coarse to fine: soft roller marks, then fine stipple.
  const octaves = [
    { cells: 4, amp: 0.18 },
    { cells: 16, amp: 0.27 },
    { cells: 64, amp: 0.3 },
    { cells: size / 2, amp: 0.25 },
  ];
  let total = 0;
  for (const { cells, amp } of octaves) {
    const n = Math.max(2, Math.round(cells));
    const grid = Array.from({ length: n * n }, rand);
    const g = (x: number, y: number) => grid[((y + n) % n) * n + ((x + n) % n)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n;
        const fy = (y / size) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const top = g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx;
        const bot = g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx;
        out[y * size + x] += (top * (1 - sy) + bot * sy) * amp;
      }
    }
    total += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

let finishTexture: THREE.DataTexture | null = null;

/** Shared grey-scale finish texture (never disposed; tiny). */
function getFinishTexture(): THREE.DataTexture {
  if (finishTexture) return finishTexture;
  const size = 256;
  const noise = finishNoise(size);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < noise.length; i++) {
    const v = Math.round(noise[i] * 255);
    data.set([v, v, v, 255], i * 4);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  finishTexture = tex;
  return tex;
}

type Surface = "wall" | "ceiling" | "floor" | null;

function surfaceOf(obj: THREE.Object3D): Surface {
  for (let n: THREE.Object3D | null = obj; n; n = n.parent) {
    const s = n.userData?.surfaceType;
    if (s === "wall" || s === "ceiling" || s === "floor") return s;
  }
  return null;
}

/** How many texture tiles fit across a mesh face (its UVs span 0..1 per face). */
function tileRepeat(mesh: THREE.Mesh): [number, number] {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const size = new THREE.Vector3();
  g.boundingBox!.getSize(size);
  const dims = [size.x, size.y, size.z].sort((a, b) => b - a);
  return [Math.max(1, dims[0] / FINISH_TILE), Math.max(1, dims[1] / FINISH_TILE)];
}

/**
 * Give room walls and ceiling a real painted-plaster finish. Materials are
 * updated in place (the walkthrough has its own scene and materials); a
 * material that already has a bump or normal map keeps it.
 */
export function applySurfaceFinish(root: THREE.Object3D): void {
  const done = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const surface = surfaceOf(mesh);
    if (surface !== "wall" && surface !== "ceiling") return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of list) {
      const mat = m as THREE.MeshStandardMaterial;
      if (!mat?.isMeshStandardMaterial || done.has(mat)) continue;
      done.add(mat);
      if (mat.transparent || mat.metalness > 0.5) continue;
      if (surface === "ceiling" && mat.emissiveIntensity <= 1 && mat.emissive) {
        // Light fixtures (bright emissive) keep their glow.
        mat.emissive.multiplyScalar(CEILING_EMISSIVE_SCALE);
      }
      if (mat.bumpMap || mat.normalMap) continue;
      const tex = getFinishTexture().clone();
      const [ru, rv] = tileRepeat(mesh);
      tex.repeat.set(ru, rv);
      mat.bumpMap = tex;
      mat.bumpScale = surface === "ceiling" ? CEILING_BUMP : WALL_BUMP;
      // Flat matte paint: no plastic sheen.
      if (mat.roughness < 0.8 && !mat.map) mat.roughness = 0.9;
      mat.needsUpdate = true;
    }
  });
}

/**
 * Upward bounce light: what the floor and counters reflect onto the ceiling.
 * Brightest above the room's centre, fading toward the corners.
 */
export function addCeilingBounce(roomGroup: THREE.Group, roomW: number, roomL: number, roomH: number): void {
  const old = roomGroup.getObjectByName("walkCeilingBounce");
  if (old) {
    roomGroup.remove(old);
    const t = (old as THREE.SpotLight).target;
    if (t) roomGroup.remove(t);
  }
  const fromY = 6;
  const reach = Math.max(roomH - fromY, 24);
  const light = new THREE.SpotLight(0xfff4e6, ceilingBounceIntensity(roomH), 0, Math.PI * 0.46, 1, 2);
  light.name = "walkCeilingBounce";
  light.position.set(0, fromY, 0);
  light.target.position.set(0, fromY + reach, 0);
  light.castShadow = false;
  // Wide rooms: spread it a little further.
  light.angle = Math.min(Math.PI * 0.49, Math.atan(Math.max(roomW, roomL) / 2 / reach) + 0.25);
  roomGroup.add(light);
  roomGroup.add(light.target);
}

/** Candela so the ceiling straight above gets roughly unit irradiance. */
export function ceilingBounceIntensity(roomH: number): number {
  const d = Math.max(roomH - 6, 24);
  return 0.9 * d * d;
}

/** Most downlight spots added (each one is a real light, so keep it modest). */
const MAX_DOWNLIGHTS = 12;
/** Largest lens we treat as a recessed downlight (inches across). */
const MAX_LENS = 9;

/**
 * Centres of the small, bright, ceiling-mounted lenses (recessed lights)
 * under `root`, in world space. Lenses may be merged into one mesh, so the
 * vertices are grouped into touching clusters; long cove strips and big
 * glowing panels are left out by their size.
 */
export function findDownlights(root: THREE.Object3D, roomH: number): THREE.Vector3[] {
  root.updateMatrixWorld(true);
  const found: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const lens = mats.some((m) => {
      const sm = m as THREE.MeshStandardMaterial;
      return sm?.isMeshStandardMaterial && sm.emissiveIntensity >= 1.2 && sm.emissive && sm.emissive.r + sm.emissive.g + sm.emissive.b > 1.5;
    });
    if (!lens) return;
    const pos = mesh.geometry.attributes.position;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y < roomH - 4) return; // hanging fixture, not a ceiling lens
      pts.push(v.clone());
    }
    // Union-find over a 2.5" grid: vertices closer than 2.5" join a cluster.
    const parent = pts.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    // Vertices of one triangle belong to the same piece (a long strip's two
    // ends stay together even though they are far apart).
    const idx = mesh.geometry.index;
    const triCount = idx ? idx.count : pts.length;
    for (let t = 0; t + 2 < triCount; t += 3) {
      const a = idx ? idx.getX(t) : t;
      const b = idx ? idx.getX(t + 1) : t + 1;
      const c = idx ? idx.getX(t + 2) : t + 2;
      parent[find(a)] = find(b);
      parent[find(b)] = find(c);
    }
    const cell = 2.5;
    const grid = new Map<string, number[]>();
    pts.forEach((p, i) => {
      const cx = Math.floor(p.x / cell);
      const cz = Math.floor(p.z / cell);
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          for (const j of grid.get(`${cx + dx},${cz + dz}`) ?? []) {
            if (Math.hypot(p.x - pts[j].x, p.z - pts[j].z) <= cell) parent[find(i)] = find(j);
          }
        }
      const key = `${cx},${cz}`;
      const list = grid.get(key);
      if (list) list.push(i);
      else grid.set(key, [i]);
    });
    const groups = new Map<number, THREE.Box3>();
    pts.forEach((p, i) => {
      const r = find(i);
      const box = groups.get(r) ?? new THREE.Box3();
      box.expandByPoint(p);
      groups.set(r, box);
    });
    for (const box of groups.values()) {
      const size = box.getSize(new THREE.Vector3());
      if (size.x > MAX_LENS || size.z > MAX_LENS || (size.x < 0.5 && size.z < 0.5)) continue;
      const c = box.getCenter(new THREE.Vector3());
      if (!found.some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 6)) found.push(c);
    }
  });
  return found;
}

/** Candela per downlight: a soft pool on the floor; dimmer when there are many. */
export function downlightIntensity(roomH: number, count: number): number {
  return 1.3 * roomH * roomH * Math.sqrt(Math.min(1, 4 / Math.max(1, count)));
}

/**
 * Real light from the recessed ceiling lights: a pool on the floor and the
 * soft "scallop" a downlight throws on a nearby wall.
 */
export function addDownlightPools(roomGroup: THREE.Group, roomH: number): number {
  for (const old of roomGroup.children.filter((c) => c.name === "walkDownlight" || c.name === "walkDownlightTarget")) {
    roomGroup.remove(old);
  }
  const ceiling = roomGroup.getObjectByName("ceilingGroup") ?? roomGroup;
  const lenses = findDownlights(ceiling, roomH).slice(0, MAX_DOWNLIGHTS);
  const intensity = downlightIntensity(roomH, lenses.length);
  for (const p of lenses) {
    const light = new THREE.SpotLight(0xffe9cc, intensity, roomH * 2.2, 0.68, 0.75, 2);
    light.name = "walkDownlight";
    light.position.set(p.x, p.y - 1, p.z);
    light.target.name = "walkDownlightTarget";
    light.target.position.set(p.x, 0, p.z);
    light.castShadow = false;
    roomGroup.add(light, light.target);
  }
  return lenses.length;
}

export interface WalkComposer {
  render(): void;
  setSize(w: number, h: number): void;
  dispose(): void;
}

/** Post-processing for the walkthrough: anti-aliased render + ambient occlusion. */
export function createWalkComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): WalkComposer {
  const target = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1.5));
  composer.setSize(Math.max(1, width), Math.max(1, height));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, Math.max(1, width), Math.max(1, height));
  ao.updateGtaoMaterial({
    radius: 16,
    distanceExponent: 1.6,
    thickness: 8,
    distanceFallOff: 1,
    scale: 1.15,
    samples: 16,
  });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = 0.85;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return {
    render: () => composer.render(),
    setSize: (w, h) => {
      if (w > 0 && h > 0) composer.setSize(w, h);
    },
    dispose: () => {
      ao.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
