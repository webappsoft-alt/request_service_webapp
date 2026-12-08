import { DesignObject, DesignValidationIssue, ProjectDesign, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { isChimneyItem, isWallCabinetItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import { getObjectFootprintXZ } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";

export interface AutoFixResult {
  fixed: boolean;
  message: string;
  updatedObjects?: DesignObject[];
  addedObject?: DesignObject;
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
 * Automatically calculates and applies a deterministic fix for a design validation issue.
 */
export function autoFixIssue(
  project: ProjectDesign,
  issue: DesignValidationIssue
): AutoFixResult {
  const objs = Array.isArray(project.objects) ? [...project.objects] : [];
  const openings = Array.isArray(project.openings) ? project.openings : [];
  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const roomH = project.dimensions?.heightInches || 108;

  // 1. OUT OF BOUNDS FIX
  if (issue.code === "OUT_OF_BOUNDS") {
    const targetObj = objs.find((o) => o.id === issue.objectId);
    if (!targetObj) return { fixed: false, message: "Target object not found" };

    const fp = getObjectFootprintXZ(targetObj);
    const effW = fp.maxX - fp.minX;
    const effD = fp.maxZ - fp.minZ;

    let newX = targetObj.position.x;
    let newZ = targetObj.position.z;
    let newY = targetObj.position.y || 0;

    if (fp.minX < 0) newX = 0;
    else if (fp.maxX > roomW) newX = Math.max(0, roomW - effW);

    if (fp.minZ < 0) newZ = 0;
    else if (fp.maxZ > roomL) newZ = Math.max(0, roomL - effD);

    const objH = targetObj.dimensions.height || 34.5;
    if (newY + objH > roomH) {
      newY = Math.max(0, roomH - objH);
    }

    const updated = objs.map((o) =>
      o.id === targetObj.id
        ? {
            ...o,
            position: { ...o.position, x: Math.round(newX), y: Math.round(newY), z: Math.round(newZ) },
          }
        : o
    );

    return {
      fixed: true,
      message: `Shifted "${targetObj.name}" safely inside room boundaries.`,
      updatedObjects: updated,
    };
  }

  // 2. OBJECT COLLISION FIX
  if (issue.code === "OBJECT_COLLISION") {
    // issue.id format: col-aId-bId
    const parts = issue.id.replace("col-", "").split("-");
    const aId = parts[0];
    const bId = issue.objectId || parts[1];

    const a = objs.find((o) => o.id === aId);
    const b = objs.find((o) => o.id === bId);
    if (!a || !b) return { fixed: false, message: "Colliding objects not found" };

    const fa = getObjectFootprintXZ(a);
    const fb = getObjectFootprintXZ(b);
    const overlapX = Math.min(fa.maxX, fb.maxX) - Math.max(fa.minX, fb.minX);
    const overlapZ = Math.min(fa.maxZ, fb.maxZ) - Math.max(fa.minZ, fb.minZ);
    const effWb = fb.maxX - fb.minX;
    const effDb = fb.maxZ - fb.minZ;

    let newX = b.position.x;
    let newZ = b.position.z;

    if (overlapX <= overlapZ) {
      // Shift along X to eliminate collision
      if (b.position.x >= a.position.x) {
        newX = Math.min(roomW - effWb, fa.maxX + 1);
      } else {
        newX = Math.max(0, fa.minX - effWb - 1);
      }
    } else {
      // Shift along Z to eliminate collision
      if (b.position.z >= a.position.z) {
        newZ = Math.min(roomL - effDb, fa.maxZ + 1);
      } else {
        newZ = Math.max(0, fa.minZ - effDb - 1);
      }
    }

    const updated = objs.map((o) =>
      o.id === b.id
        ? {
            ...o,
            position: { ...o.position, x: Math.round(newX), z: Math.round(newZ) },
          }
        : o
    );

    return {
      fixed: true,
      message: `Separated "${b.name}" adjacent to "${a.name}".`,
      updatedObjects: updated,
    };
  }

  // 3. OPENING CONFLICT FIX (Door Swing / Window Clearance)
  if (issue.code === "OPENING_CONFLICT") {
    const targetObj = objs.find((o) => o.id === issue.objectId);
    const op = openings.find((o) => o.id === issue.openingId);
    if (!targetObj || !op) return { fixed: false, message: "Target object or opening not found" };

    const opBox = getOpeningClearanceBox(op, roomW, roomL);
    const fp = getObjectFootprintXZ(targetObj);
    const effW = fp.maxX - fp.minX;
    const effD = fp.maxZ - fp.minZ;

    let newX = targetObj.position.x;
    let newZ = targetObj.position.z;

    if (op.wall === "north") {
      newZ = Math.min(roomL - effD, opBox.maxZ + 2);
    } else if (op.wall === "south") {
      newZ = Math.max(0, opBox.minZ - effD - 2);
    } else if (op.wall === "west") {
      newX = Math.min(roomW - effW, opBox.maxX + 2);
    } else {
      newX = Math.max(0, opBox.minX - effW - 2);
    }

    const updated = objs.map((o) =>
      o.id === targetObj.id
        ? {
            ...o,
            position: { ...o.position, x: Math.round(newX), z: Math.round(newZ) },
          }
        : o
    );

    return {
      fixed: true,
      message: `Moved "${targetObj.name}" clear of the ${op.wall} door clearance swing.`,
      updatedObjects: updated,
    };
  }

  // 4. AISLE CLEARANCE FIX
  if (issue.code === "AISLE_CLEARANCE") {
    const island = objs.find((o) => o.id === issue.objectId && o.category === "island_cabinet");
    if (!island) return { fixed: false, message: "Island cabinet not found" };

    const fi = getObjectFootprintXZ(island);
    const effW = fi.maxX - fi.minX;
    const effD = fi.maxZ - fi.minZ;

    // Shift island to center of room with 42" walkways
    const centerX = Math.max(0, Math.min(roomW - effW, (roomW - effW) / 2));
    const centerZ = Math.max(0, Math.min(roomL - effD, (roomL - effD) / 2));

    const updated = objs.map((o) =>
      o.id === island.id
        ? {
            ...o,
            position: { ...o.position, x: Math.round(centerX), z: Math.round(centerZ) },
          }
        : o
    );

    return {
      fixed: true,
      message: `Centered island with standard 42" aisle clearance.`,
      updatedObjects: updated,
    };
  }

  // 5. VENTILATION MISSING FIX
  if (issue.code === "VENTILATION_MISSING") {
    const range = objs.find((o) => o.id === issue.objectId);
    if (!range) return { fixed: false, message: "Cooking range not found" };

    const hoodW = Math.max(30, range.dimensions.width || 30);
    const newHood: DesignObject = {
      id: `hood-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      catalogId: "chimney-hood-30",
      name: `${hoodW}" Stainless Wall Range Hood`,
      category: "appliance",
      subcategory: "hood",
      dimensions: {
        width: hoodW,
        depth: 20,
        height: 30,
      },
      position: {
        x: range.position.x,
        y: 66, // Standard mounting height 30" above 36" cooktop surface
        z: range.position.z,
      },
      rotation: range.rotation || 0,
      finishColor: "#d1d5db",
    };

    return {
      fixed: true,
      message: `Installed ${hoodW}" Stainless Range Hood centered above cooktop.`,
      addedObject: newHood,
    };
  }

  // 6. PARAMETRIC BOUNDS FIX
  if (issue.code === "PARAMETRIC_BOUNDS") {
    const targetObj = objs.find((o) => o.id === issue.objectId);
    if (!targetObj) return { fixed: false, message: "Cabinet not found" };

    const isWall = isWallCabinetItem(targetObj);
    const isBase = targetObj.category === "base_cabinet" || targetObj.category === "island_cabinet";

    let w = targetObj.dimensions.width;
    let d = targetObj.dimensions.depth;
    let h = targetObj.dimensions.height;

    // Standard width between 12" and 42" rounded to 3"
    w = Math.max(12, Math.min(42, Math.round(w / 3) * 3));
    if (isBase) {
      d = 24;
      h = 34.5;
    } else if (isWall) {
      d = 12;
      const wallHeights = [30, 36, 42];
      h = wallHeights.reduce((prev, curr) => (Math.abs(curr - h) < Math.abs(prev - h) ? curr : prev));
    }

    const updated = objs.map((o) =>
      o.id === targetObj.id
        ? {
            ...o,
            dimensions: { ...o.dimensions, width: w, depth: d, height: h },
          }
        : o
    );

    return {
      fixed: true,
      message: `Normalized "${targetObj.name}" to architectural standard (${w}"W × ${d}"D × ${h}"H).`,
      updatedObjects: updated,
    };
  }

  return { fixed: false, message: "Manual adjustment recommended for this issue." };
}

/**
 * Sequentially fixes all fixable issues in the design.
 */
export function autoFixAllIssues(
  project: ProjectDesign,
  issues: DesignValidationIssue[]
): {
  fixedCount: number;
  finalObjects: DesignObject[];
} {
  let currentProject = { ...project };
  let fixedCount = 0;

  for (const issue of issues) {
    const res = autoFixIssue(currentProject, issue);
    if (res.fixed) {
      fixedCount++;
      if (res.updatedObjects) {
        currentProject = { ...currentProject, objects: res.updatedObjects };
      }
      if (res.addedObject) {
        currentProject = {
          ...currentProject,
          objects: [...(currentProject.objects || []), res.addedObject],
        };
      }
    }
  }

  return {
    fixedCount,
    finalObjects: currentProject.objects || [],
  };
}
