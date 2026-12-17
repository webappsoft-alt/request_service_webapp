import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const { homeSectionDelta, newHomeRowId } = createJiti(import.meta.url)("../lib/home-section-delta.ts");

test("a new warranty does not resend or remove other rows", () => {
  const saved = { _id: "a", revision: 3, title: "Tile", type: "labor" };
  assert.deepEqual(homeSectionDelta([saved], [{ ...saved }, { title: "Paint" }], () => "b"), {
    rows: [{ _id: "b", title: "Paint" }], base: [],
  });
  assert.match(newHomeRowId(), /^[0-9a-f]{24}$/);
});

test("edits use the form's revision and exclude server snapshots; deletion names the exact record", () => {
  const a = { _id: "a", title: "Tile", revision: 2, listRevision: 7, equipmentName: "Hidden tile" };
  const b = { _id: "b", title: "Paint", revision: 5 };
  const c = { _id: "c", title: "Garage", revision: 0 };
  assert.deepEqual(homeSectionDelta([a, b, c], [c, { ...a, title: "Shower" }]), {
    rows: [{ _id: "a", title: "Shower" }], base: [{ _id: "a", revision: 2 }, { _id: "b", revision: 5 }],
  });
  assert.deepEqual(homeSectionDelta([a], [{ ...a, type: "general", listRevision: 9 }]), { rows: [], base: [] });
});
