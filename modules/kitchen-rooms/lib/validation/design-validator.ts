import { DesignObject, DesignValidationIssue, ProjectDesign, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { isChimneyItem, isCountertopItem, isWallCabinetItem, isWallDecorItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import { validateCabinetBounds } from "@/modules/kitchen-rooms/lib/parametric/cabinet-rules";
import { getObjectFootprintXZ } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";

export interface DesignValidationReport {
  issues: DesignValidationIssue[];
  errors: number;
  warnings: number;
  infos: number;
  passed: boolean;
}

function areValidStackedOrNestedPair(a: DesignObject, b: DesignObject): boolean {
  // Upper cabinet / wall decor / range hood mounted above floor-level objects
  const aElevated = isWallCabinetItem(a) || isWallDecorItem(a) || isChimneyItem(a);
  const bElevated = isWallCabinetItem(b) || isWallDecorItem(b) || isChimneyItem(b);
  if (aElevated !== bElevated) return true;

  // Vertical elevation separation (at least 4" gap in Y)
  const aMinY = a.position.y || 0;
  const aMaxY = aMinY + (a.dimensions.height || 34.5);
  const bMinY = b.position.y || 0;
  const bMaxY = bMinY + (b.dimensions.height || 34.5);
  if (aMaxY <= bMinY + 2 || bMaxY <= aMinY + 2) return true;

  // Sink or countertop decor resting on/nested in base/island/vanity
  const aTopItem = a.category === "sink_faucet" || a.category === "decor" || isCountertopItem(a);
  const bTopItem = b.category === "sink_faucet" || b.category === "decor" || isCountertopItem(b);
  const aSupport = a.category === "base_cabinet" || a.category === "island_cabinet" || a.category === "vanity" || a.subcategory === "table";
  const bSupport = b.category === "base_cabinet" || b.category === "island_cabinet" || b.category === "vanity" || b.subcategory === "table";
  if ((aTopItem && bSupport) || (bTopItem && aSupport)) return true;

  // Chairs tucked slightly under dining tables or islands
  const aChair = a.subcategory === "chair";
  const bChair = b.subcategory === "chair";
  if ((aChair && bSupport) || (bChair && aSupport)) return true;

  return false;
}

function getOpeningClearanceBox(
  op: WallOpening,
  roomW: number,
  roomL: number
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const offset = op.offsetInches ?? 18;
  const width = op.widthInches ?? 36;
  const swingDepth = op.type === "window" ? 12 : 30;

  if (op.wall === "north") {
    return { minX: offset, maxX: offset + width, minZ: 0, maxZ: swingDepth };
  }
  if (op.wall === "south") {
    return { minX: offset, maxX: offset + width, minZ: Math.max(0, roomL - swingDepth), maxZ: roomL };
  }
  if (op.wall === "west") {
    return { minX: 0, maxX: swingDepth, minZ: offset, maxZ: offset + width };
  }
  return { minX: Math.max(0, roomW - swingDepth), maxX: roomW, minZ: offset, maxZ: offset + width };
}

/**
 * Runs deterministic NKBA & architectural clearance, collision, opening, and bounds checks.
 */
export function validateProjectDesign(project: ProjectDesign): DesignValidationReport {
  const issues: DesignValidationIssue[] = [];
  const objs = Array.isArray(project.objects) ? project.objects : [];
  const openings = Array.isArray(project.openings) ? project.openings : [];
  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const roomH = project.dimensions?.heightInches || 108;

  // 1. Out-of-bounds & Parametric Cabinet Bounds
  for (const obj of objs) {
    issues.push(...validateCabinetBounds(obj));

    const fp = getObjectFootprintXZ(obj);
    const topY = (obj.position.y || 0) + (obj.dimensions.height || 0);
    if (fp.minX < -2 || fp.minZ < -2 || fp.maxX > roomW + 2 || fp.maxZ > roomL + 2 || topY > roomH + 2) {
      issues.push({
        id: `oob-${obj.id}`,
        severity: "error",
        code: "OUT_OF_BOUNDS",
        title: `${obj.name} extends outside room`,
        message: `Object footprint or height (${Math.round(topY)}"H) exceeds the ${roomW}" × ${roomL}" × ${roomH}" room boundary.`,
        objectId: obj.id,
        suggestion: "Move the item inward or resize the room.",
        point: {
          x: Math.round(Math.max(0, Math.min(roomW, (fp.minX + fp.maxX) / 2))),
          y: Math.round(Math.max(0, (obj.position.y || 0) + (obj.dimensions.height || 34.5) / 2)),
          z: Math.round(Math.max(0, Math.min(roomL, (fp.minZ + fp.maxZ) / 2))),
        },
      });
    }
  }

  // 2. Object-to-Object Collisions (3D bounding check)
  for (let i = 0; i < objs.length; i++) {
    for (let j = i + 1; j < objs.length; j++) {
      const a = objs[i];
      const b = objs[j];
      if (areValidStackedOrNestedPair(a, b)) continue;

      const fa = getObjectFootprintXZ(a);
      const fb = getObjectFootprintXZ(b);
      const overlapX = Math.min(fa.maxX, fb.maxX) - Math.max(fa.minX, fb.minX);
      const overlapZ = Math.min(fa.maxZ, fb.maxZ) - Math.max(fa.minZ, fb.minZ);
      if (overlapX > 2 && overlapZ > 2) {
        const overlapMinX = Math.max(fa.minX, fb.minX);
        const overlapMaxX = Math.min(fa.maxX, fb.maxX);
        const overlapMinZ = Math.max(fa.minZ, fb.minZ);
        const overlapMaxZ = Math.min(fa.maxZ, fb.maxZ);
        issues.push({
          id: `col-${a.id}-${b.id}`,
          severity: "error",
          code: "OBJECT_COLLISION",
          title: `Overlap: ${a.name} & ${b.name}`,
          message: `${a.name} and ${b.name} overlap by ${Math.round(overlapX)}" × ${Math.round(overlapZ)}".`,
          objectId: b.id,
          suggestion: "Separate or resize one of the colliding items.",
          point: {
            x: Math.round((overlapMinX + overlapMaxX) / 2),
            y: Math.round(Math.max(a.position.y || 0, b.position.y || 0) + Math.min(a.dimensions.height || 34.5, b.dimensions.height || 34.5) / 2),
            z: Math.round((overlapMinZ + overlapMaxZ) / 2),
          },
        });
      }
    }
  }

  // 3. Door Swing & Window Opening Conflicts
  for (const op of openings) {
    const opBox = getOpeningClearanceBox(op, roomW, roomL);
    for (const obj of objs) {
      const fp = getObjectFootprintXZ(obj);
      const overlapX = Math.min(fp.maxX, opBox.maxX) - Math.max(fp.minX, opBox.minX);
      const overlapZ = Math.min(fp.maxZ, opBox.maxZ) - Math.max(fp.minZ, opBox.minZ);
      if (overlapX <= 2 || overlapZ <= 2) continue;

      const collisionPoint = {
        x: Math.round((Math.max(fp.minX, opBox.minX) + Math.min(fp.maxX, opBox.maxX)) / 2),
        y: Math.round((obj.position.y || 0) + (obj.dimensions.height || 34.5) / 2),
        z: Math.round((Math.max(fp.minZ, opBox.minZ) + Math.min(fp.maxZ, opBox.maxZ)) / 2),
      };

      if (op.type === "window") {
        const sillH = op.sillHeightInches ?? 36;
        const objTopY = (obj.position.y || 0) + (obj.dimensions.height || 0);
        // Base cabinets under a high window sill (<= sillH) are valid! Only warn if item blocks glass.
        if (objTopY > sillH + 2) {
          issues.push({
            id: `win-${op.id}-${obj.id}`,
            severity: "warning",
            code: "OPENING_CONFLICT",
            title: `${obj.name} blocks ${op.wall} window`,
            message: `${obj.name} reaches ${Math.round(objTopY)}" above floor, overlapping the ${op.wall} window sill (${sillH}").`,
            objectId: obj.id,
            openingId: op.id,
            suggestion: "Use a lower base cabinet or move tall/upper items away from the window.",
            point: collisionPoint,
          });
        }
      } else {
        issues.push({
          id: `door-${op.id}-${obj.id}`,
          severity: "error",
          code: "OPENING_CONFLICT",
          title: `${obj.name} blocks ${op.wall} ${op.type.replace("_", " ")}`,
          message: `${obj.name} encroaches into the ${op.wall} door clearance zone.`,
          objectId: obj.id,
          openingId: op.id,
          suggestion: "Move the object clear of the door swing path.",
          point: collisionPoint,
        });
      }
    }
  }

  // 4. Island / Parallel Run Walkway Clearance (NKBA: min 36" walkway)
  const islands = objs.filter((o) => o.category === "island_cabinet");
  const perimeterItems = objs.filter(
    (o) =>
      o.category === "base_cabinet" ||
      o.category === "tall_cabinet" ||
      o.category === "appliance"
  );
  for (const isl of islands) {
    const fi = getObjectFootprintXZ(isl);
    for (const per of perimeterItems) {
      if (isChimneyItem(per)) continue;
      const fp = getObjectFootprintXZ(per);
      const xAlign = Math.min(fi.maxX, fp.maxX) - Math.max(fi.minX, fp.minX) > 6;
      const zAlign = Math.min(fi.maxZ, fp.maxZ) - Math.max(fi.minZ, fp.minZ) > 6;
      let gap = Infinity;
      let gapX = (Math.max(fi.minX, fp.minX) + Math.min(fi.maxX, fp.maxX)) / 2;
      let gapZ = (Math.max(fi.minZ, fp.minZ) + Math.min(fi.maxZ, fp.maxZ)) / 2;
      if (xAlign) {
        gap = fi.minZ >= fp.maxZ ? fi.minZ - fp.maxZ : fp.minZ >= fi.maxZ ? fp.minZ - fi.maxZ : Infinity;
        gapZ = fi.minZ >= fp.maxZ ? (fi.minZ + fp.maxZ) / 2 : (fp.minZ + fi.maxZ) / 2;
      } else if (zAlign) {
        gap = fi.minX >= fp.maxX ? fi.minX - fp.maxX : fp.minX >= fi.maxX ? fp.minX - fi.maxX : Infinity;
        gapX = fi.minX >= fp.maxX ? (fi.minX + fp.maxX) / 2 : (fp.minX + fi.maxX) / 2;
      }
      if (gap < 36) {
        issues.push({
          id: `aisle-${isl.id}-${per.id}`,
          severity: gap < 28 ? "error" : "warning",
          code: "AISLE_CLEARANCE",
          title: `Tight walkway near ${isl.name} (${Math.round(gap)}")`,
          message: `Clearance between ${isl.name} and ${per.name} is ${Math.round(gap)}" (NKBA recommends at least 36").`,
          objectId: isl.id,
          suggestion: "Shift the island or resize depth to maintain a 36\"+ work aisle.",
          point: {
            x: Math.round(gapX),
            y: 18,
            z: Math.round(gapZ),
          },
        });
      }
    }
  }

  // 5. Range / Cooktop Ventilation Check
  const ranges = objs.filter(
    (o) =>
      o.category === "appliance" &&
      ((o.catalogId || "").includes("range") || (o.catalogId || "").includes("cooktop")) &&
      !isChimneyItem(o)
  );
  const hoods = objs.filter((o) => isChimneyItem(o) || (o.catalogId || "").includes("microwave"));
  for (const rng of ranges) {
    const fr = getObjectFootprintXZ(rng);
    const hasHoodAbove = hoods.some((h) => {
      const fh = getObjectFootprintXZ(h);
      const overlapX = Math.min(fr.maxX, fh.maxX) - Math.max(fr.minX, fh.minX);
      const overlapZ = Math.min(fr.maxZ, fh.maxZ) - Math.max(fr.minZ, fh.minZ);
      return overlapX > 6 && overlapZ > 6;
    });
    if (!hasHoodAbove) {
      issues.push({
        id: `vent-${rng.id}`,
        severity: "info",
        code: "VENTILATION_MISSING",
        title: `No range hood above ${rng.name}`,
        message: `${rng.name} does not have an aligned range hood or OTR microwave above it.`,
        objectId: rng.id,
        suggestion: "Add a chimney range hood centered over the cooking surface.",
        point: {
          x: Math.round((fr.minX + fr.maxX) / 2),
          y: Math.round((rng.position.y || 0) + (rng.dimensions.height || 36) + 16),
          z: Math.round((fr.minZ + fr.maxZ) / 2),
        },
      });
    }
  }

  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const infos = issues.filter((i) => i.severity === "info").length;

  return {
    issues,
    errors,
    warnings,
    infos,
    passed: errors === 0,
  };
}

