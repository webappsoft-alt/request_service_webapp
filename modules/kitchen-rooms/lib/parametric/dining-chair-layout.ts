export interface DiningTableLayoutInput {
  catalogId?: string;
  name?: string;
  position: { x: number; y?: number; z: number };
  dimensions: { width: number; depth: number };
  rotation?: number;
}

export interface DiningChairLayoutInput {
  width: number;
  depth: number;
}

export interface DiningChairPosition {
  x: number;
  y: number;
  z: number;
  rotation: number;
}

export function getDiningChairPositions(
  table: DiningTableLayoutInput,
  chair: DiningChairLayoutInput,
  gap = 4,
): DiningChairPosition[] {
  const isRotated = table.rotation === 90 || table.rotation === 270;
  const tableWidth = isRotated ? table.dimensions.depth : table.dimensions.width;
  const tableDepth = isRotated ? table.dimensions.width : table.dimensions.depth;
  const tableX = table.position.x;
  const tableZ = table.position.z;
  const y = table.position.y ?? 0;
  const chairWidth = chair.width;
  const chairDepth = chair.depth;
  const centerX = tableX + tableWidth / 2;
  const centerZ = tableZ + tableDepth / 2;
  const kind = `${table.catalogId ?? ""} ${table.name ?? ""}`.toLowerCase();

  if (kind.includes("round")) {
    return [
      {
        x: Math.round(centerX - chairWidth / 2),
        y,
        z: Math.round(tableZ - chairDepth - gap),
        rotation: 0,
      },
      {
        x: Math.round(centerX - chairWidth / 2),
        y,
        z: Math.round(tableZ + tableDepth + gap),
        rotation: 180,
      },
      {
        x: Math.round(tableX - chairDepth - gap),
        y,
        z: Math.round(centerZ - chairWidth / 2),
        rotation: 90,
      },
      {
        x: Math.round(tableX + tableWidth + gap),
        y,
        z: Math.round(centerZ - chairWidth / 2),
        rotation: 270,
      },
    ];
  }

  const isBistro = kind.includes("bistro");
  const longAxisIsX = tableWidth >= tableDepth;
  const longSpan = longAxisIsX ? tableWidth : tableDepth;
  const chairsPerSide = isBistro
    ? 1
    : Math.max(
        2,
        Math.min(
          3,
          Math.floor((longSpan + gap) / (chairWidth + gap)),
        ),
      );
  const occupiedSpan =
    chairsPerSide * chairWidth + (chairsPerSide - 1) * gap;
  const start = (longSpan - occupiedSpan) / 2;
  const chairs: DiningChairPosition[] = [];

  for (let index = 0; index < chairsPerSide; index++) {
    const along = Math.round(start + index * (chairWidth + gap));
    if (longAxisIsX) {
      chairs.push(
        {
          x: Math.round(tableX + along),
          y,
          z: Math.round(tableZ - chairDepth - gap),
          rotation: 0,
        },
        {
          x: Math.round(tableX + along),
          y,
          z: Math.round(tableZ + tableDepth + gap),
          rotation: 180,
        },
      );
    } else {
      chairs.push(
        {
          x: Math.round(tableX - chairDepth - gap),
          y,
          z: Math.round(tableZ + along),
          rotation: 90,
        },
        {
          x: Math.round(tableX + tableWidth + gap),
          y,
          z: Math.round(tableZ + along),
          rotation: 270,
        },
      );
    }
  }

  return chairs;
}
