import { DesignObject, MaterialPalette } from "@/modules/kitchen-rooms/types/design";

export interface CountertopCutout {
  id: string;
  type: "sink_cutout" | "cooktop_cutout";
  sourceObjectId: string;
  sourceName: string;
  widthInches: number;
  depthInches: number;
  areaSqFt: number;
}

export interface CountertopRun {
  id: string;
  runType: "straight" | "l_shape" | "island";
  cabinetIds: string[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  overhangInches: number;
  thicknessInches: number;
  grossAreaSqFt: number;
  cutouts: CountertopCutout[];
  netAreaSqFt: number;
  linearFeet: number;
}

export interface CountertopSummary {
  runs: CountertopRun[];
  totalGrossSqFt: number;
  totalCutoutSqFt: number;
  totalNetSqFt: number;
  totalLinearFeet: number;
  totalBacksplashSqFt: number;
  cutoutCount: number;
}

export function getObjectFootprintXZ(obj: DesignObject): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  effW: number;
  effD: number;
} {
  const rot = ((obj.rotation || 0) % 360 + 360) % 360;
  const isRotated = rot === 90 || rot === 270;
  const effW = isRotated ? obj.dimensions.depth : obj.dimensions.width;
  const effD = isRotated ? obj.dimensions.width : obj.dimensions.depth;
  const minX = obj.position.x;
  const minZ = obj.position.z;
  return {
    minX,
    maxX: minX + effW,
    minZ,
    maxZ: minZ + effD,
    effW,
    effD,
  };
}

function boxesOverlapOrTouch(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  tolerance = 3
): boolean {
  return (
    a.minX <= b.maxX + tolerance &&
    a.maxX >= b.minX - tolerance &&
    a.minZ <= b.maxZ + tolerance &&
    a.maxZ >= b.minZ - tolerance
  );
}

function detectCutoutsForObjects(
  allObjects: DesignObject[],
  runCabinetIds: Set<string>,
  runBounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): CountertopCutout[] {
  const cutouts: CountertopCutout[] = [];
  const seen = new Set<string>();

  for (const obj of allObjects) {
    const cid = (obj.catalogId || "").toLowerCase();
    const name = (obj.name || "").toLowerCase();
    const isSinkCabinet =
      runCabinetIds.has(obj.id) && (cid.includes("sink") || name.includes("sink cabinet"));
    const isSinkFixture =
      obj.category === "sink_faucet" || cid.includes("sink-");
    const isCooktop =
      cid.includes("cooktop") || name.includes("cooktop");

    if (!isSinkCabinet && !isSinkFixture && !isCooktop) continue;

    const fp = getObjectFootprintXZ(obj);
    if (!runCabinetIds.has(obj.id) && !boxesOverlapOrTouch(fp, runBounds, 4)) continue;

    // Avoid double-counting a sink fixture placed directly over a sink base cabinet
    if (isSinkCabinet) {
      const hasExplicitSinkAbove = allObjects.some((other) => {
        if (other.id === obj.id) return false;
        const otherIsSink = other.category === "sink_faucet" || (other.catalogId || "").includes("sink-");
        return otherIsSink && boxesOverlapOrTouch(getObjectFootprintXZ(other), fp, 4);
      });
      if (hasExplicitSinkAbove) continue;
    }

    if (seen.has(obj.id)) continue;
    seen.add(obj.id);

    const cutW = isSinkCabinet ? Math.max(18, obj.dimensions.width - 4) : Math.max(14, obj.dimensions.width - 2);
    const cutD = isSinkCabinet ? 18 : Math.max(14, obj.dimensions.depth - 3);
    const areaSqFt = Number(((cutW * cutD) / 144).toFixed(2));

    cutouts.push({
      id: `cut-${obj.id}`,
      type: isCooktop ? "cooktop_cutout" : "sink_cutout",
      sourceObjectId: obj.id,
      sourceName: obj.name,
      widthInches: cutW,
      depthInches: cutD,
      areaSqFt,
    });
  }

  return cutouts;
}

/**
 * Groups contiguous base/island cabinets into continuous straight, L-shape, or island
 * countertop runs, adds overhang, and deducts sink/cooktop cutouts.
 */
export function computeCountertopRuns(
  objects: DesignObject[],
  _materials?: MaterialPalette
): CountertopSummary {
  const baseCabinets = objects.filter(
    (o) => o.category === "base_cabinet" || o.category === "island_cabinet" || o.category === "vanity"
  );

  if (baseCabinets.length === 0) {
    return {
      runs: [],
      totalGrossSqFt: 0,
      totalCutoutSqFt: 0,
      totalNetSqFt: 0,
      totalLinearFeet: 0,
      totalBacksplashSqFt: 0,
      cutoutCount: 0,
    };
  }

  // Connected-components clustering of touching cabinets
  const visited = new Set<string>();
  const clusters: DesignObject[][] = [];

  for (const cab of baseCabinets) {
    if (visited.has(cab.id)) continue;
    const queue = [cab];
    const cluster: DesignObject[] = [];
    visited.add(cab.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      cluster.push(curr);
      const currBox = getObjectFootprintXZ(curr);

      for (const candidate of baseCabinets) {
        if (visited.has(candidate.id)) continue;
        if (curr.category === "island_cabinet" && candidate.category !== "island_cabinet") continue;
        if (candidate.category === "island_cabinet" && curr.category !== "island_cabinet") continue;
        const candBox = getObjectFootprintXZ(candidate);
        if (boxesOverlapOrTouch(currBox, candBox, 3)) {
          visited.add(candidate.id);
          queue.push(candidate);
        }
      }
    }

    clusters.push(cluster);
  }

  const runs: CountertopRun[] = clusters.map((cluster, idx) => {
    const overhangInches = 1.5;
    const isIsland = cluster.some((c) => c.category === "island_cabinet");
    const rotations = new Set(cluster.map((c) => ((c.rotation || 0) % 180 + 180) % 180));
    const runType: CountertopRun["runType"] = isIsland
      ? "island"
      : rotations.size > 1
      ? "l_shape"
      : "straight";

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let grossSqIn = 0;

    for (const c of cluster) {
      const fp = getObjectFootprintXZ(c);
      minX = Math.min(minX, fp.minX);
      maxX = Math.max(maxX, fp.maxX);
      minZ = Math.min(minZ, fp.minZ);
      maxZ = Math.max(maxZ, fp.maxZ);
      // Include 1.5" front overhang on each base/island footprint
      grossSqIn += fp.effW * (fp.effD + overhangInches);
    }

    const runIds = new Set(cluster.map((c) => c.id));
    const runBounds = { minX, maxX, minZ, maxZ };
    const cutouts = detectCutoutsForObjects(objects, runIds, runBounds);
    const grossAreaSqFt = Number((grossSqIn / 144).toFixed(2));
    const cutoutSqFt = cutouts.reduce((sum, c) => sum + c.areaSqFt, 0);
    const netAreaSqFt = Math.max(0, Number((grossAreaSqFt - cutoutSqFt).toFixed(2)));
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    const linearFeet = Number(
      ((runType === "l_shape" ? spanX + spanZ - 24 : Math.max(spanX, spanZ)) / 12).toFixed(1)
    );

    return {
      id: `run-${idx + 1}`,
      runType,
      cabinetIds: Array.from(runIds),
      bounds: runBounds,
      overhangInches,
      thicknessInches: 1.5,
      grossAreaSqFt,
      cutouts,
      netAreaSqFt,
      linearFeet: Math.max(0.5, linearFeet),
    };
  });

  const totalGrossSqFt = Number(runs.reduce((s, r) => s + r.grossAreaSqFt, 0).toFixed(2));
  const totalNetSqFt = Number(runs.reduce((s, r) => s + r.netAreaSqFt, 0).toFixed(2));
  const totalCutoutSqFt = Number((totalGrossSqFt - totalNetSqFt).toFixed(2));
  const totalLinearFeet = Number(runs.reduce((s, r) => s + r.linearFeet, 0).toFixed(1));
  const totalBacksplashSqFt = Number(
    runs
      .filter((r) => r.runType !== "island")
      .reduce((s, r) => s + r.linearFeet * 1.5, 0) // standard 18" backsplash height
      .toFixed(2)
  );
  const cutoutCount = runs.reduce((s, r) => s + r.cutouts.length, 0);

  return {
    runs,
    totalGrossSqFt,
    totalCutoutSqFt,
    totalNetSqFt,
    totalLinearFeet,
    totalBacksplashSqFt,
    cutoutCount,
  };
}

