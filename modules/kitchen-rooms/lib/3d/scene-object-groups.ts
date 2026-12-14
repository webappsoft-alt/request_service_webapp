import * as THREE from "three";

export function reconcileObjectMeshGroups(
  objectsGroup: THREE.Group,
  meshMap: ReadonlyMap<string, { group: THREE.Group }>,
): THREE.Object3D[] {
  const activeGroups = new Set<THREE.Object3D>(
    Array.from(meshMap.values(), (entry) => entry.group),
  );
  const orphaned: THREE.Object3D[] = [];

  for (const child of [...objectsGroup.children]) {
    if (activeGroups.has(child)) continue;
    objectsGroup.remove(child);
    orphaned.push(child);
  }

  for (const [objectId, entry] of meshMap) {
    entry.group.userData.objectId = objectId;
    if (entry.group.parent !== objectsGroup) {
      objectsGroup.add(entry.group);
    }
  }

  return orphaned;
}
