import { DesignObject, RoomSnapshotData, WallOpening } from "@/modules/kitchen-rooms/types/design";

export interface DesignDiffItemCount {
  name: string;
  count: number;
}

export interface DesignDiffMovedItem {
  name: string;
  count: number;
  details: string;
}

export interface DesignDiffUpdatedItem {
  name: string;
  count: number;
  details: string;
}

export interface DesignDiffSummary {
  addedItems: DesignDiffItemCount[];
  removedItems: DesignDiffItemCount[];
  movedItems: DesignDiffMovedItem[];
  updatedItems: DesignDiffUpdatedItem[];
  modifiedCount: number;
  addedOpenings: number;
  removedOpenings: number;
  addedOpeningsList: string[];
  removedOpeningsList: string[];
  movedOpeningsList: string[];
  materialChanges: string[];
  dimensionsChanged: boolean;
  dimensionDetail?: string;
  summaryText: string;
  hasDesignChanges: boolean;
}

export interface GeneratedChangeOrderFields {
  title: string;
  designImpact: string;
  reason: string;
  costDelta: number;
  amountDelta: number;
  source: "ai" | "smart_fallback";
}

function cleanItemLabel(name?: string, catalogId?: string): string {
  const raw = (name || catalogId || "Cabinetry unit").trim();
  return raw.replace(/\s+#\d+$/, "").replace(/\s+\(Copy\)$/i, "").trim() || raw;
}

function groupByName(objects: DesignObject[] = []): Map<string, number> {
  const counts = new Map<string, number>();
  for (const obj of objects) {
    const label = cleanItemLabel(obj.name, obj.catalogId);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return counts;
}

function formatOpeningLabel(op: WallOpening): string {
  const kind = (op.type || "opening").replace(/_/g, " ");
  return `${kind} on ${op.wall} wall`;
}

/**
 * Infers the primary wall or movement direction inside the room so descriptions
 * feel grounded in the actual 2D/3D layout edit.
 */
function inferWallLocation(
  obj: DesignObject,
  dimensions?: RoomSnapshotData["dimensions"],
): string {
  if (!dimensions) return "";
  const halfW = (dimensions.widthInches || 144) / 2;
  const halfL = (dimensions.lengthInches || 120) / 2;
  const x = obj.position?.x || 0;
  const z = obj.position?.z || 0;
  const margin = 28;
  const distNorth = Math.abs(z + halfL);
  const distSouth = Math.abs(halfL - z);
  const distWest = Math.abs(x + halfW);
  const distEast = Math.abs(halfW - x);
  const minDist = Math.min(distNorth, distSouth, distWest, distEast);
  if (minDist > margin) return "";
  if (minDist === distNorth) return "north wall";
  if (minDist === distSouth) return "south wall";
  if (minDist === distWest) return "west wall";
  return "east wall";
}

/**
 * Computes a granular, human-readable summary of every canvas change (additions,
 * deletions, moves/rotations, resizes/style updates, openings, materials, dimensions)
 * between the baseline room snapshot and the edited room state.
 */
export function summarizeDesignDiff(
  before?: RoomSnapshotData | null,
  after?: RoomSnapshotData | null,
): DesignDiffSummary {
  if (!before || !after) {
    return {
      addedItems: [],
      removedItems: [],
      movedItems: [],
      updatedItems: [],
      modifiedCount: 0,
      addedOpenings: 0,
      removedOpenings: 0,
      addedOpeningsList: [],
      removedOpeningsList: [],
      movedOpeningsList: [],
      materialChanges: [],
      dimensionsChanged: false,
      summaryText: "No structural layout changes detected yet",
      hasDesignChanges: false,
    };
  }

  const beforeObjects = before.objects || [];
  const afterObjects = after.objects || [];

  const beforeCounts = groupByName(beforeObjects);
  const afterCounts = groupByName(afterObjects);

  const addedItems: DesignDiffItemCount[] = [];
  const removedItems: DesignDiffItemCount[] = [];

  for (const [name, count] of afterCounts.entries()) {
    const prev = beforeCounts.get(name) || 0;
    if (count > prev) addedItems.push({ name, count: count - prev });
  }
  for (const [name, count] of beforeCounts.entries()) {
    const curr = afterCounts.get(name) || 0;
    if (count > curr) removedItems.push({ name, count: count - curr });
  }

  const beforeById = new Map(beforeObjects.map((o) => [o.id, o]));
  const movedGroup = new Map<string, { count: number; walls: Set<string>; rotated: boolean }>();
  const updatedGroup = new Map<string, { count: number; traits: Set<string> }>();

  let modifiedCount = 0;

  for (const obj of afterObjects) {
    const prev = beforeById.get(obj.id);
    if (!prev) continue;

    const dx = Math.abs((prev.position?.x || 0) - (obj.position?.x || 0));
    const dy = Math.abs((prev.position?.y || 0) - (obj.position?.y || 0));
    const dz = Math.abs((prev.position?.z || 0) - (obj.position?.z || 0));
    const rotated = Math.round(prev.rotation || 0) !== Math.round(obj.rotation || 0);
    const moved = dx >= 1 || dy >= 1 || dz >= 1 || rotated;

    const resized =
      Math.round(prev.dimensions?.width || 0) !== Math.round(obj.dimensions?.width || 0) ||
      Math.round(prev.dimensions?.height || 0) !== Math.round(obj.dimensions?.height || 0) ||
      Math.round(prev.dimensions?.depth || 0) !== Math.round(obj.dimensions?.depth || 0);
    const finishChanged =
      prev.finishColor !== obj.finishColor ||
      prev.doorStyle !== obj.doorStyle ||
      prev.hardwareFinish !== obj.hardwareFinish ||
      prev.countertopDesign !== obj.countertopDesign ||
      prev.countertopEdge !== obj.countertopEdge;

    if (moved || resized || finishChanged) {
      modifiedCount += 1;
    }

    const label = cleanItemLabel(obj.name, obj.catalogId);
    if (moved) {
      const existing = movedGroup.get(label) || {
        count: 0,
        walls: new Set<string>(),
        rotated: false,
      };
      existing.count += 1;
      const wall = inferWallLocation(obj, after.dimensions);
      if (wall) existing.walls.add(wall);
      if (rotated) existing.rotated = true;
      movedGroup.set(label, existing);
    }

    if (resized || finishChanged) {
      const existing = updatedGroup.get(label) || {
        count: 0,
        traits: new Set<string>(),
      };
      existing.count += 1;
      if (resized) {
        existing.traits.add(
          `resized to ${Math.round(obj.dimensions.width)}"W × ${Math.round(obj.dimensions.height)}"H`,
        );
      }
      if (finishChanged) {
        existing.traits.add("updated finish/style");
      }
      updatedGroup.set(label, existing);
    }
  }

  const movedItems: DesignDiffMovedItem[] = Array.from(movedGroup.entries()).map(
    ([name, info]) => {
      const details: string[] = [];
      if (info.walls.size > 0) details.push(`to ${Array.from(info.walls).join("/")}`);
      if (info.rotated) details.push("rotated");
      return {
        name,
        count: info.count,
        details: details.join(", ") || "updated position",
      };
    },
  );

  const updatedItems: DesignDiffUpdatedItem[] = Array.from(updatedGroup.entries()).map(
    ([name, info]) => ({
      name,
      count: info.count,
      details: Array.from(info.traits).join(" & "),
    }),
  );

  const beforeOps = before.openings || [];
  const afterOps = after.openings || [];
  const beforeOpIds = new Set(beforeOps.map((op) => op.id));
  const afterOpIds = new Set(afterOps.map((op) => op.id));
  const beforeOpMap = new Map(beforeOps.map((op) => [op.id, op]));

  const addedOpeningsList = afterOps
    .filter((op) => !beforeOpIds.has(op.id))
    .map(formatOpeningLabel);
  const removedOpeningsList = beforeOps
    .filter((op) => !afterOpIds.has(op.id))
    .map(formatOpeningLabel);
  const movedOpeningsList = afterOps
    .filter((op) => {
      const prev = beforeOpMap.get(op.id);
      if (!prev) return false;
      return (
        prev.wall !== op.wall ||
        Math.round(prev.offsetInches || 0) !== Math.round(op.offsetInches || 0) ||
        Math.round(prev.widthInches || 0) !== Math.round(op.widthInches || 0)
      );
    })
    .map((op) => `repositioned ${formatOpeningLabel(op)}`);

  const addedOpenings = addedOpeningsList.length;
  const removedOpenings = removedOpeningsList.length;

  const materialChanges: string[] = [];
  if (before.materials?.cabinetFinish?.name !== after.materials?.cabinetFinish?.name) {
    materialChanges.push(`Cabinet finish -> ${after.materials?.cabinetFinish?.name}`);
  }
  if (before.materials?.countertop?.name !== after.materials?.countertop?.name) {
    materialChanges.push(`Countertop -> ${after.materials?.countertop?.name}`);
  }
  if (before.materials?.flooring?.name !== after.materials?.flooring?.name) {
    materialChanges.push(`Flooring -> ${after.materials?.flooring?.name}`);
  }
  if (before.materials?.backsplash?.name !== after.materials?.backsplash?.name) {
    materialChanges.push(`Backsplash -> ${after.materials?.backsplash?.name}`);
  }
  if (before.materials?.wallPaint?.name !== after.materials?.wallPaint?.name) {
    materialChanges.push(`Wall finish -> ${after.materials?.wallPaint?.name}`);
  }

  const dimensionsChanged =
    before.dimensions?.widthInches !== after.dimensions?.widthInches ||
    before.dimensions?.lengthInches !== after.dimensions?.lengthInches ||
    before.dimensions?.heightInches !== after.dimensions?.heightInches;

  const dimensionDetail = dimensionsChanged
    ? `Room resized to ${after.dimensions.widthInches}" × ${after.dimensions.lengthInches}"`
    : undefined;

  const parts: string[] = [];
  if (addedItems.length > 0) {
    parts.push(
      `Adds ${addedItems.map((i) => `${i.count}× ${i.name}`).join(", ")}`,
    );
  }
  if (removedItems.length > 0) {
    parts.push(
      `Removes ${removedItems.map((i) => `${i.count}× ${i.name}`).join(", ")}`,
    );
  }
  if (movedItems.length > 0) {
    parts.push(
      `Updates position of ${movedItems
        .map((m) => `${m.count > 1 ? `${m.count}× ` : ""}${m.name}${m.details !== "updated position" ? ` (${m.details})` : ""}`)
        .join(", ")}`,
    );
  }
  if (updatedItems.length > 0) {
    parts.push(
      `Updates ${updatedItems
        .map((u) => `${u.count > 1 ? `${u.count}× ` : ""}${u.name} (${u.details})`)
        .join(", ")}`,
    );
  }
  if (addedOpeningsList.length > 0) {
    parts.push(`Adds ${addedOpeningsList.join(", ")}`);
  }
  if (removedOpeningsList.length > 0) {
    parts.push(`Removes ${removedOpeningsList.join(", ")}`);
  }
  if (movedOpeningsList.length > 0) {
    parts.push(movedOpeningsList.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(", "));
  }
  if (materialChanges.length > 0) {
    parts.push(materialChanges.join("; "));
  }
  if (dimensionDetail) {
    parts.push(dimensionDetail);
  }

  const hasDesignChanges = parts.length > 0;

  return {
    addedItems,
    removedItems,
    movedItems,
    updatedItems,
    modifiedCount,
    addedOpenings,
    removedOpenings,
    addedOpeningsList,
    removedOpeningsList,
    movedOpeningsList,
    materialChanges,
    dimensionsChanged,
    dimensionDetail,
    summaryText: hasDesignChanges
      ? parts.join("; ")
      : "No structural layout changes detected yet",
    hasDesignChanges,
  };
}

/**
 * Generates clean, client-ready Change Order title, impact, reason, and cost/price
 * directly matching the detected canvas changes as an instant fallback.
 */
export function buildFallbackChangeOrderFields(params: {
  diff?: DesignDiffSummary;
  liveCostDelta?: number;
  liveAmountDelta?: number;
  existingTitle?: string;
  existingImpact?: string;
  existingReason?: string;
  existingCostDelta?: number;
  existingAmountDelta?: number;
}): GeneratedChangeOrderFields {
  const {
    diff,
    liveCostDelta = 0,
    liveAmountDelta = 0,
    existingTitle = "",
    existingImpact = "",
    existingReason = "",
    existingCostDelta,
    existingAmountDelta,
  } = params;

  const hasLivePriceDiff =
    Math.abs(liveCostDelta) > 0.01 || Math.abs(liveAmountDelta) > 0.01;

  let title = existingTitle.trim();
  let designImpact = existingImpact.trim();
  let reason = existingReason.trim() || "Client requested design modification";

  if (diff?.hasDesignChanges) {
    const titleChunks: string[] = [];

    if (diff.addedItems.length > 0) {
      const top = diff.addedItems[0];
      const extraCount = diff.addedItems.slice(1).reduce((s, x) => s + x.count, 0);
      titleChunks.push(
        extraCount > 0
          ? `Add ${top.count}× ${top.name} (+${extraCount} more)`
          : `Add ${top.count}× ${top.name}`,
      );
    }

    if (diff.removedItems.length > 0) {
      const top = diff.removedItems[0];
      titleChunks.push(`Remove ${top.count}× ${top.name}`);
    }

    if (diff.movedItems.length > 0 && titleChunks.length < 2) {
      const top = diff.movedItems[0];
      titleChunks.push(
        titleChunks.length === 0
          ? `Reposition ${top.count > 1 ? `${top.count}× ` : ""}${top.name}`
          : `reposition ${top.name}`,
      );
    }

    if (diff.updatedItems.length > 0 && titleChunks.length < 2) {
      const top = diff.updatedItems[0];
      titleChunks.push(
        titleChunks.length === 0 ? `Update ${top.name}` : `update ${top.name}`,
      );
    }

    if (diff.addedOpeningsList.length > 0 && titleChunks.length === 0) {
      titleChunks.push(`Add ${diff.addedOpeningsList[0]}`);
    }
    if (diff.removedOpeningsList.length > 0 && titleChunks.length === 0) {
      titleChunks.push(`Remove ${diff.removedOpeningsList[0]}`);
    }
    if (diff.movedOpeningsList.length > 0 && titleChunks.length === 0) {
      titleChunks.push(
        diff.movedOpeningsList[0].charAt(0).toUpperCase() +
          diff.movedOpeningsList[0].slice(1),
      );
    }
    if (diff.materialChanges.length > 0 && titleChunks.length === 0) {
      titleChunks.push(`Update ${diff.materialChanges[0]}`);
    }
    if (diff.dimensionsChanged && titleChunks.length === 0) {
      titleChunks.push("Resize room layout dimensions");
    }

    title = titleChunks.join(" & ") || "Design layout revision";
    designImpact = `${diff.summaryText}. Updates BOM and project totals automatically.`;
    reason = existingReason.trim() || "Post-approval client layout update";
  } else {
    title = title || "Post-approval layout & pricing adjustment";
    designImpact =
      designImpact || "Updates project specification, materials, and labor scope";
  }

  const resolvedCost = hasLivePriceDiff
    ? Number(liveCostDelta.toFixed(2))
    : existingCostDelta && existingCostDelta !== 0
      ? Number(existingCostDelta.toFixed(2))
      : 0;

  const resolvedAmount = hasLivePriceDiff
    ? Number(liveAmountDelta.toFixed(2))
    : existingAmountDelta && existingAmountDelta !== 0
      ? Number(existingAmountDelta.toFixed(2))
      : Number((resolvedCost * 1.65).toFixed(2));

  return {
    title,
    designImpact,
    reason,
    costDelta: resolvedCost,
    amountDelta: resolvedAmount,
    source: "smart_fallback",
  };
}
