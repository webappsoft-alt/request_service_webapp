/** Identity and concurrency metadata on customer-owned My home rows. Missing revision = pre-versioned row. */
export type HomeRowIdentity = { _id?: string; revision?: number; listRevision?: number };

export function writableHomeRow(row: HomeRowIdentity): Record<string, unknown> {
  const values: Record<string, unknown> = { ...row };
  for (const field of ["createdAt", "updatedAt", "revision", "listRevision", "categoryName", "equipmentName", "type"]) delete values[field];
  return values;
}

/** Timestamp prefix also keeps old clients that read creation time from a Mongo id working. */
export function newHomeRowId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
}

/** Only changed rows are sent; an original id present in `base` but not `rows` is an explicit removal. */
export function homeSectionDelta(original: readonly HomeRowIdentity[], next: readonly HomeRowIdentity[], idForNew: () => string = newHomeRowId) {
  const before = new Map(original.filter((row) => row._id).map((row) => [row._id!, row]));
  const kept = new Set<string>();
  const rows: Record<string, unknown>[] = [];
  const base: { _id: string; revision: number }[] = [];
  for (const row of next) {
    const id = row._id;
    if (id) kept.add(id);
    const prior = id ? before.get(id) : undefined;
    if (prior === row) continue;
    const fields = writableHomeRow(row);
    if (prior && JSON.stringify(fields) === JSON.stringify(writableHomeRow(prior))) continue;
    if (prior && id) base.push({ _id: id, revision: row.revision ?? prior.revision ?? 0 });
    rows.push({ ...fields, _id: id || idForNew() });
  }
  for (const [id, row] of before) {
    if (!kept.has(id)) base.push({ _id: id, revision: row.revision ?? 0 });
  }
  return { rows, base };
}
