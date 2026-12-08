/**
 * Camera poses for the Drawings page's "all sides" room photos: one view
 * looking at each wall, taken from just inside the opposite wall at standing
 * eye height, the way an interior photographer shoots a room.
 *
 * World coordinates match the 3D viewer: room centred on the origin, x runs
 * west -> east, z runs north -> south (north wall at z = -length/2), inches.
 */
import type { DesignObject, RoomDimensions } from "@/modules/kitchen-rooms/types/design";
import { walkObstacles } from "./walkthrough";

export type RoomSide = "north" | "east" | "south" | "west";

export const ROOM_SIDES: RoomSide[] = ["north", "east", "south", "west"];

export const SIDE_LABEL: Record<RoomSide, string> = {
  north: "North wall",
  east: "East wall",
  south: "South wall",
  west: "West wall",
};

export interface RoomViewPose {
  side: RoomSide;
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  /** Vertical field of view, degrees. */
  fov: number;
}

/** Camera height: a photographer's chest height, slightly below eye level. */
export const PHOTO_EYE_HEIGHT = 56;
const WALL_GAP = 8;
/** Photo shape (width / height), matching the 1536x1024 image size. */
export const PHOTO_ASPECT = 1.5;
export const PHOTO_WIDTH = 1536;
export const PHOTO_HEIGHT = 1024;

/**
 * Where to stand to photograph `side`: backed against the opposite wall,
 * stepping toward the centre until no furniture or upper cabinet is in the way.
 */
export function roomViewPose(side: RoomSide, dims: RoomDimensions, objects: DesignObject[]): RoomViewPose {
  const W = dims.widthInches || 180;
  const L = dims.lengthInches || 144;
  const H = dims.heightInches || 108;
  const hw = W / 2;
  const hl = L / 2;
  // Direction from the camera toward the wall being photographed.
  const dir = side === "north" ? { x: 0, z: -1 } : side === "south" ? { x: 0, z: 1 } : side === "east" ? { x: 1, z: 0 } : { x: -1, z: 0 };
  const depth = dir.z !== 0 ? L : W;
  const rects = walkObstacles(dims, objects);
  const blocked = (x: number, z: number) => rects.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ);

  // Start at the back wall and walk toward the photographed wall.
  const back = depth / 2 - WALL_GAP;
  let x = -dir.x * back;
  let z = -dir.z * back;
  const step = 6;
  for (let travelled = 0; travelled < depth * 0.55 && blocked(x, z); travelled += step) {
    x += dir.x * step;
    z += dir.z * step;
  }
  x = Math.max(-hw + WALL_GAP, Math.min(hw - WALL_GAP, x));
  z = Math.max(-hl + WALL_GAP, Math.min(hl - WALL_GAP, z));

  const y = Math.min(PHOTO_EYE_HEIGHT, H - 14);
  // Aim at the middle of the far wall, a touch below eye level.
  const target = { x: dir.x !== 0 ? dir.x * (W / 2) : 0, y: Math.min(46, H * 0.45), z: dir.z !== 0 ? dir.z * (L / 2) : 0 };
  // Wider lens in tight rooms, so the whole wall fits.
  const wallSpan = dir.z !== 0 ? W : L;
  const distance = Math.hypot(target.x - x, target.z - z);
  // Horizontal angle the wall needs, as the vertical fov of a 3:2 photo.
  const halfH = Math.atan(wallSpan / 2 / Math.max(24, distance));
  const vfov = 2 * Math.atan(Math.tan(halfH) / PHOTO_ASPECT) * (180 / Math.PI);
  const fov = Math.max(48, Math.min(66, vfov));
  return { side, position: { x, y, z }, target, fov };
}

export function roomViewPoses(dims: RoomDimensions, objects: DesignObject[]): RoomViewPose[] {
  return ROOM_SIDES.map((side) => roomViewPose(side, dims, objects));
}

/** Short, stable fingerprint of everything that changes how the room looks. */
export function designSignature(parts: unknown): string {
  const text = JSON.stringify(parts ?? null);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length.toString(36)}-${(h >>> 0).toString(36)}`;
}
