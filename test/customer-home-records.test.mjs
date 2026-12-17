import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../", import.meta.url)) } });
const {
  assignmentChoices, editedRows, equipmentTasks, homeForm, inProperty, linkedEquipmentName, propertyName,
  reminderFromLink, reversedPeriod, sourceWork, warrantyEnd,
} = load("../components/account/customer-home-records.ts");
const { homeSectionDelta } = load("../lib/home-section-delta.ts");

const properties = [
  { _id: "a", address: "10 Example St", unit: "1A" },
  { _id: "b", address: "10 Example St", unit: "2B" },
  { _id: "c", address: "40 Example Ave" },
];
const tile = { _id: "tile", name: "Shower tile", category: "bathroom", catalogItem: "tile", propertyId: "b" };
const paint = { _id: "paint", name: "Paint", propertyId: "c" };
const loose = { _id: "old", name: "Old boiler", propertyId: "deleted" };
const home = { properties, equipment: [tile, paint, loose], warranties: [], reminders: [], proWarranties: [], proReminders: [] };

test("My home scopes by stable house and unit; history includes everything, even ambiguous or removed links", () => {
  const rows = [
    { title: "Unit A labor", propertyId: "a" }, { title: "Unit B labor", propertyId: "b" },
    { title: "B tile", propertyId: "b", equipmentId: "tile" }, { title: "House C labor", propertyId: "c" },
    { title: "No house" }, { title: "Removed house", propertyId: "deleted" }, { title: "Mismatched", propertyId: "a", equipmentId: "tile" },
  ];
  assert.notEqual(propertyName(properties[0]), propertyName(properties[1]));
  const titles = (scope) => rows.filter((row) => inProperty(home, row, scope)).map((row) => row.title);
  assert.deepEqual(titles("a"), ["Unit A labor"]);
  assert.deepEqual(titles("b"), ["Unit B labor", "B tile"]);
  assert.deepEqual(titles("c"), ["House C labor"]);
  assert.deepEqual(titles(null), ["No house", "Removed house", "Mismatched"]);
  assert.equal(titles(undefined).length, rows.length);
  assert.deepEqual(home.equipment.filter((asset) => inProperty(home, asset, null)), [loose]);
});

test("unassigned entries cannot be assigned away from linked assets or to a removed house", () => {
  const entry = (equipmentId) => ({ kind: "entry", entry: { equipmentId } });
  const choices = (subject, profile = home) => assignmentChoices(profile, subject).properties.map((item) => item._id);
  assert.deepEqual(choices(entry(null)), ["a", "b", "c"]);
  assert.deepEqual(choices(entry(tile._id)), ["b"]);
  assert.deepEqual(choices(entry(loose._id)), []);
  const subject = { kind: "asset", asset: loose };
  const linked = { ...home, proWarranties: [{ equipmentId: loose._id, propertyId: "b" }] };
  assert.deepEqual(choices(subject, linked), ["b"]);
  assert.deepEqual(choices(subject, { ...linked, reminders: [{ equipmentId: loose._id, propertyId: "c" }] }), []);
});

test("notification links open the reminder at its current property; hidden and deleted reminders stay closed", () => {
  const account = { ...home, reminders: [{ _id: "r", propertyId: "b" }], proReminders: [{ id: "p", propertyId: "c", hidden: true }] };
  const target = reminderFromLink(account, { id: "r", source: "customer" });
  assert.ok(inProperty(account, target, "b"));
  assert.equal(reminderFromLink(account, { id: "p", source: "pro" }), undefined);
  assert.equal(reminderFromLink(account, { id: "gone", source: "customer" }), undefined);
});

test("retiring a category or removing an asset does not erase the saved equipment identity", () => {
  const retired = { categories: [{ key: "bathroom", items: [] }] };
  assert.deepEqual(equipmentTasks(retired, tile), []);
  const snapshot = { equipmentId: "removed", equipmentName: "Original tile" };
  assert.equal(linkedEquipmentName(home.equipment, snapshot), "Original tile");
  assert.equal(linkedEquipmentName(home.equipment, { equipmentName: "Original tile" }), "Original tile");
  assert.match(linkedEquipmentName([], { equipmentId: "no-name-on-legacy-record" }), /no-name-on-legacy-record/);
  const tasks = [{ key: "reseal", name: "Reseal floor and wall tile" }];
  const catalog = { categories: [{ key: "exterior", items: [{ key: "tile", tasks: [{ key: "wrong" }] }] }, { key: "bathroom", items: [{ key: "tile", tasks }] }] };
  assert.deepEqual(equipmentTasks(catalog, tile), tasks);
  assert.deepEqual(equipmentTasks(catalog, paint), []);
});

test("a dialog keeps its original revision and emits just its row after a cache reorder or concurrent addition", () => {
  const original = { _id: "b", revision: 3, propertyId: "b", title: "Before" };
  const other = { _id: "a", title: "Other home" };
  const baseline = [other, original];
  const form = homeForm(baseline, original, { title: "" });
  const refreshed = [{ ...original, revision: 4, title: "Elsewhere" }, { _id: "new", title: "New" }, other];
  const next = editedRows(form, { ...form.initial, title: "My edit" });
  assert.equal(form.baseline, baseline);
  assert.deepEqual(homeSectionDelta(form.baseline, next), {
    rows: [{ _id: "b", propertyId: "b", title: "My edit" }], base: [{ _id: "b", revision: 3 }],
  });
  assert.equal(refreshed[0].title, "Elsewhere");
  const adding = homeForm(baseline, undefined, { propertyId: "b", title: "New item" });
  assert.deepEqual(homeSectionDelta(adding.baseline, editedRows(adding, adding.initial), () => "added"), {
    rows: [{ _id: "added", propertyId: "b", title: "New item" }], base: [],
  });
});

test("date-only coverage stays current until next local midnight, including both DST boundaries", () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ["America/Los_Angeles", "America/New_York", "Pacific/Auckland"]) {
      process.env.TZ = zone;
      for (const isoDay of ["2027-01-15", "2027-03-14", "2027-11-07"]) {
        const [year, month, day] = isoDay.split("-").map(Number);
        const midnight = new Date(year, month - 1, day + 1).getTime();
        for (const end of [isoDay, `${isoDay}T00:00:00.000Z`]) {
          assert.match(warrantyEnd(end, midnight - 1).label, /^Ends /, `${zone} ${end}`);
          assert.match(warrantyEnd(end, midnight).label, /^Ended /, `${zone} ${end}`);
        }
      }
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
  assert.equal(warrantyEnd(null).label, "No end date");
  assert.equal(reversedPeriod("2028-07-01", "2027-07-01"), true);
  assert.equal(reversedPeriod("2028-07-01", "2028-07-01T00:00:00.000Z"), false);
  assert.equal(reversedPeriod("2028-07-01", null), false);
});

test("fixed and CRM source work use the customer detail route; free-text legacy references are not links", () => {
  const id = "0123456789abcdef01234567";
  assert.equal(sourceWork({ orderId: id }).href, `/account/dashboard/history/${id}`);
  assert.equal(sourceWork({ jobId: id }).href, `/account/dashboard/history/${id}`);
  assert.match(sourceWork({ jobId: id }).label, /^Job /);
  assert.deepEqual(sourceWork({ orderId: "INV-2024" }), { id: "INV-2024", href: null, label: "Order INV-2024" });
  assert.equal(sourceWork({}), null);
});
