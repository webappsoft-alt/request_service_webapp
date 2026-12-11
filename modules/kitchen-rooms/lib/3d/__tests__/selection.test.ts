import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { findSelectableObjectHit } from "../selection";

const isVisible = (node: THREE.Object3D) => {
  let current: THREE.Object3D | null = node;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
};

function rayHits(root: THREE.Group): THREE.Intersection[] {
  root.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(0, 0, 10),
    new THREE.Vector3(0, 0, -1),
  );
  return raycaster.intersectObjects(root.children, true);
}

describe("findSelectableObjectHit", () => {
  it("prefers visible geometry over an overlapping cabinet pick proxy", () => {
    const root = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
    });
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), material);
    proxy.position.z = 5;
    proxy.userData = { objectId: "cabinet", isObjectPickProxy: true };
    const visibleItem = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 2),
      material,
    );
    visibleItem.userData.objectId = "visible-item";
    root.add(proxy, visibleItem);

    expect(
      findSelectableObjectHit(rayHits(root), root, isVisible)?.objectId,
    ).toBe("visible-item");
  });

  it("uses the nearest proxy when no visible object geometry is hit", () => {
    const root = new THREE.Group();
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(4, 4, 4),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    );
    proxy.position.z = 5;
    proxy.userData = { objectId: "cabinet", isObjectPickProxy: true };
    root.add(proxy);

    expect(
      findSelectableObjectHit(rayHits(root), root, isVisible)?.objectId,
    ).toBe("cabinet");
  });
});
