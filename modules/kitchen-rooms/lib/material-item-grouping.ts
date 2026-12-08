import { DesignObject } from "@/modules/kitchen-rooms/types/design";

export interface GroupedMaterialObject {
  obj: DesignObject;
  count: number;
  objectIds: string[];
  key: string;
}

export function groupMaterialObjects(
  objects: DesignObject[],
): GroupedMaterialObject[] {
  const grouped = new Map<string, GroupedMaterialObject>();

  objects.forEach((object) => {
    const baseName = (object.name || object.catalogId || object.id)
      .replace(
        object.subcategory === "chair" ? /\s+#?\d+$/ : /\s+#\d+$/,
        "",
      )
      .trim();
    const dimensions = object.dimensions
      ? `${object.dimensions.width}x${object.dimensions.depth}x${object.dimensions.height}`
      : "";
    const finish = (object.finishColor || "").toLowerCase();
    const doorStyle = (object.doorStyle || "").toLowerCase();
    const key = `${object.catalogId || baseName}::${baseName}::${dimensions}::${finish}::${doorStyle}`;
    const existing = grouped.get(key);

    if (existing) {
      existing.count += 1;
      existing.objectIds.push(object.id);
      return;
    }

    grouped.set(key, {
      obj: { ...object, name: baseName },
      count: 1,
      objectIds: [object.id],
      key,
    });
  });

  return Array.from(grouped.values());
}
