import * as THREE from "three";

export function findSelectableObjectHit(
  hits: THREE.Intersection[],
  root: THREE.Object3D,
  isVisible: (node: THREE.Object3D) => boolean,
): { objectId: string; point: THREE.Vector3 } | null {
  let proxyHit: { objectId: string; point: THREE.Vector3 } | null = null;
  for (const hit of hits) {
    if (!isVisible(hit.object)) continue;
    let node: THREE.Object3D | null = hit.object;
    while (node && node !== root) {
      const objectId = node.userData?.objectId;
      if (typeof objectId === "string" && objectId) {
        const selectableHit = { objectId, point: hit.point.clone() };
        if (node.userData?.isObjectPickProxy) {
          proxyHit = proxyHit || selectableHit;
        } else {
          return selectableHit;
        }
        break;
      }
      node = node.parent;
    }
  }
  return proxyHit;
}
