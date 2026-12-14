import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { reconcileObjectMeshGroups } from "@/modules/kitchen-rooms/lib/3d/scene-object-groups";

describe("reconcileObjectMeshGroups", () => {
  it("removes a stale mesh for an object when its current mesh is registered", () => {
    const objectsGroup = new THREE.Group();
    const stale = new THREE.Group();
    const current = new THREE.Group();
    objectsGroup.add(stale, current);
    const meshMap = new Map([["cabinet-a", { group: current }]]);

    const removed = reconcileObjectMeshGroups(objectsGroup, meshMap);

    expect(removed).toEqual([stale]);
    expect(objectsGroup.children).toEqual([current]);
    expect(stale.parent).toBeNull();
    expect(current.userData.objectId).toBe("cabinet-a");
  });

  it("reattaches a registered mesh that was detached from the scene group", () => {
    const objectsGroup = new THREE.Group();
    const otherParent = new THREE.Group();
    const current = new THREE.Group();
    otherParent.add(current);
    const meshMap = new Map([["cabinet-a", { group: current }]]);

    reconcileObjectMeshGroups(objectsGroup, meshMap);

    expect(current.parent).toBe(objectsGroup);
    expect(otherParent.children).toHaveLength(0);
  });
});
