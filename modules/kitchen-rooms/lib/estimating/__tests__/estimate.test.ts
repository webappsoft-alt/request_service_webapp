import { describe, it, expect } from "vitest";
import { buildCommercialEstimate, createEstimateSnapshot } from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import {
  buildFallbackChangeOrderFields,
  summarizeDesignDiff,
} from "@/modules/kitchen-rooms/lib/estimating/change-order-ai";
import { ProjectDesign } from "@/modules/kitchen-rooms/types/design";

function makeTestProject(): ProjectDesign {
  return {
    id: "est-proj-1",
    name: "Phase 5 Kitchen",
    clientName: "Alice Johnson",
    clientEmail: "alice@example.com",
    clientAddress: "123 Maple St",
    roomType: "kitchen",
    dimensions: { widthInches: 144, lengthInches: 120, heightInches: 108 },
    openings: [],
    objects: [
      {
        id: "obj-1",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
        unitPrice: 460,
        laborHours: 2,
        cabinetConfig: {
          doorsCount: 2,
          drawersCount: 1,
          shelfCount: 1,
          toeKickHeightInches: 4.5,
          fillerLeftInches: 1.5,
          fillerRightInches: 0,
          hingeSide: "double",
          endPanelLeft: true,
          endPanelRight: false,
        },
      },
      {
        id: "obj-2",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        position: { x: 36, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
        unitPrice: 460,
        laborHours: 2,
      },
    ],
    materials: {
      cabinetFinish: { id: "w", name: "Warm White", color: "#FFFFFF", type: "paint" },
      countertop: { id: "q", name: "Calacatta Quartz", color: "#F1F0EA", material: "quartz", pricePerSqFt: 85 },
      backsplash: { id: "b", name: "Subway Tile", color: "#E2E8F0", material: "subway_tile" },
      flooring: { id: "f", name: "Light Oak", color: "#D4B996", material: "hardwood_oak" },
      wallPaint: { id: "wp", name: "White", color: "#F8FAFC" },
    },
    revision: 2,
    status: "draft",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

describe("Phase 5: Commercial Estimating, BOM & Margin Engine", () => {
  it("traces grouped BOM lines to design objects, countertops, flooring, end panels, and fillers", () => {
    const project = makeTestProject();
    const res = buildCommercialEstimate(project);

    const cabLine = res.lines.find((l) => l.sku === "base-standard-36");
    expect(cabLine?.quantity).toBe(2);
    expect(cabLine?.sourceObjectIds).toEqual(["obj-1", "obj-2"]);
    expect(cabLine?.totalPrice).toBe(920);

    expect(res.lines.some((l) => l.id === "bom-countertop")).toBe(true);
    expect(res.lines.some((l) => l.id === "bom-flooring")).toBe(true);
    expect(res.lines.some((l) => l.id === "bom-end-panels" && l.quantity === 1)).toBe(true);
    expect(res.lines.some((l) => l.id === "bom-fillers" && l.quantity === 1)).toBe(true);
    expect(res.lines.some((l) => l.sku === "HDW-CAB-PULL" && l.quantity > 0)).toBe(true);
    expect(res.lines.some((l) => l.sku === "HDW-HINGE-SC" && l.quantity > 0)).toBe(true);
    expect(res.lines.some((l) => l.sku === "TRIM-ADJ-SHELF" && l.quantity > 0)).toBe(true);
    expect(res.summary.grandTotal).toBeGreaterThan(0);
    expect(res.summary.grossMarginPct).toBeGreaterThan(0);
  });

  it("applies catalog price overrides to cabinets, surfaces, and trim items accurately", () => {
    const project = makeTestProject();
    const res = buildCommercialEstimate(project, {
      catalogPriceOverrides: {
        "base-standard-36": { unitCost: 300, unitPrice: 500, laborHours: 3 },
        q: { unitCost: 45, unitPrice: 95, laborHours: 4.5 },
        "TRIM-END-PANEL": { unitCost: 40, unitPrice: 110, laborHours: 0.5 },
      },
      customLineItems: [
        {
          id: "cust-1",
          name: "Demolition & Haul Away",
          category: "custom",
          quantity: 1,
          unit: "LS",
          unitCost: 600,
          unitPrice: 1000,
        },
      ],
      discountAmount: 200,
    });

    const cabLine = res.lines.find((l) => l.sku === "base-standard-36");
    expect(cabLine?.id).toBe("bom-base-standard-36::Base Cabinet 36\"");
    expect(cabLine?.totalPrice).toBe(1000);
    expect(cabLine?.unitCost).toBe(300);

    const ctLine = res.lines.find((l) => l.id === "bom-countertop");
    expect(ctLine?.unitPrice).toBe(95);
    expect(ctLine?.unitCost).toBe(45);
    expect(ctLine?.laborHours).toBe(4.5);

    const panelLine = res.lines.find((l) => l.sku === "TRIM-END-PANEL");
    expect(panelLine?.unitPrice).toBe(110);
    expect(panelLine?.unitCost).toBe(40);

    expect(res.lines.some((l) => l.id === "cust-1" && l.totalPrice === 1000)).toBe(true);
    expect(res.summary.discountAmount).toBe(200);
  });

  it("calculates approved change orders into revisedContractTotal without altering base grandTotal", () => {
    const project = makeTestProject();
    project.changeOrders = [
      {
        id: "co-1",
        number: "CO-001",
        title: "Waterfall Edge Upgrade",
        reason: "Client upgrade",
        designImpact: "Adds waterfall panel",
        costDelta: 300,
        amountDelta: 550,
        status: "approved",
        createdAt: "2026-01-02T00:00:00Z",
      },
      {
        id: "co-2",
        number: "CO-002",
        title: "Pending Lighting",
        reason: "Optional",
        designImpact: "Under-cabinet LEDs",
        costDelta: 150,
        amountDelta: 300,
        status: "pending",
        createdAt: "2026-01-03T00:00:00Z",
      },
    ];
    const res = buildCommercialEstimate(project);
    expect(res.summary.approvedChangeOrdersTotal).toBe(550);
    expect(res.summary.pendingChangeOrdersCount).toBe(1);
    expect(res.summary.revisedContractTotal).toBe(Number((res.summary.grandTotal + 550).toFixed(2)));
  });

  it("creates immutable estimate snapshots linked to design revision", () => {
    const project = makeTestProject();
    const res = buildCommercialEstimate(project);
    const snap = createEstimateSnapshot(project, res, "Initial Client Quote", "sent");

    expect(snap.version).toBe(1);
    expect(snap.designRevision).toBe(2);
    expect(snap.grandTotal).toBe(res.summary.grandTotal);
    expect(snap.status).toBe("sent");
  });

  it("pins baseQuoteTotal to lockedGrandTotal and avoids double-counting design revision COs", () => {
    const project = makeTestProject();
    const initialRes = buildCommercialEstimate(project);
    const lockedTotal = initialRes.summary.grandTotal;

    // Simulate adding 2 more cabinets on north wall during a Change Order edit
    project.objects.push({
      id: "obj-3",
      catalogId: "wall-standard-36",
      name: 'Upper Cabinet 36"',
      category: "wall_cabinet",
      position: { x: 0, y: 54, z: 0 },
      rotation: 0,
      dimensions: { width: 36, height: 30, depth: 12 },
      unitPrice: 410,
      laborHours: 1.5,
    });
    const updatedRes = buildCommercialEstimate(project);
    const designDelta = Number((updatedRes.summary.grandTotal - lockedTotal).toFixed(2));

    project.proposalApproval = {
      status: "approved",
      lockedGrandTotal: lockedTotal,
    };
    project.changeOrders = [
      {
        id: "co-design-1",
        number: "CO-001",
        title: "Add north wall upper cabinet",
        reason: "Extra storage",
        designImpact: "+1 placed item",
        type: "design_revision",
        costDelta: 250,
        amountDelta: designDelta,
        status: "approved",
        createdAt: "2026-01-04T00:00:00Z",
      },
    ];

    const finalRes = buildCommercialEstimate(project);
    expect(finalRes.summary.baseQuoteTotal).toBe(lockedTotal);
    expect(finalRes.summary.approvedChangeOrdersTotal).toBe(designDelta);
    expect(finalRes.summary.revisedContractTotal).toBe(
      Number((lockedTotal + designDelta).toFixed(2)),
    );
  });

  it("groups repeated catalog items with numbered suffixes (#2, #3) into a single quantity line", () => {
    const project = makeTestProject();
    project.objects.push({
      id: "obj-3",
      catalogId: "base-standard-36",
      name: 'Base Cabinet 36" #2',
      category: "base_cabinet",
      position: { x: 72, y: 0, z: 0 },
      rotation: 0,
      dimensions: { width: 36, height: 34.5, depth: 24 },
      unitPrice: 460,
      laborHours: 2,
    });
    const res = buildCommercialEstimate(project);
    const matchingLines = res.lines.filter((l) => l.sku === "base-standard-36");
    expect(matchingLines).toHaveLength(1);
    expect(matchingLines[0]?.quantity).toBe(3);
  });

  it("summarizes CAD layout diffs and generates Change Order fields with exact live deltas", () => {
    const project = makeTestProject();
    const before = {
      objects: JSON.parse(JSON.stringify(project.objects)),
      materials: JSON.parse(JSON.stringify(project.materials)),
      openings: [],
      dimensions: JSON.parse(JSON.stringify(project.dimensions)),
    };
    const afterObjects = [
      ...project.objects,
      {
        id: "obj-3",
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet" as const,
        position: { x: 72, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
        unitPrice: 460,
        laborHours: 2,
      },
    ];
    const after = {
      ...before,
      objects: afterObjects,
    };

    const diff = summarizeDesignDiff(before, after);
    expect(diff.hasDesignChanges).toBe(true);
    expect(diff.addedItems).toEqual([{ name: 'Base Cabinet 36"', count: 1 }]);

    const generated = buildFallbackChangeOrderFields({
      diff,
      liveCostDelta: 290,
      liveAmountDelta: 615.5,
    });
    expect(generated.title).toContain('Base Cabinet 36"');
    expect(generated.designImpact).toContain('Adds 1× Base Cabinet 36"');
    expect(generated.costDelta).toBe(290);
    expect(generated.amountDelta).toBe(615.5);

    // Move + delete scenario
    const movedAndDeletedAfter = {
      ...before,
      objects: [
        {
          ...before.objects[0],
          position: { x: 48, y: 0, z: -48 },
        },
      ],
    };
    const moveDelDiff = summarizeDesignDiff(before, movedAndDeletedAfter);
    expect(moveDelDiff.movedItems.length).toBe(1);
    expect(moveDelDiff.removedItems).toEqual([{ name: 'Base Cabinet 36"', count: 1 }]);
    const moveDelFields = buildFallbackChangeOrderFields({
      diff: moveDelDiff,
      liveCostDelta: -180,
      liveAmountDelta: -360,
    });
    expect(moveDelFields.title).toContain('Remove 1× Base Cabinet 36"');
    expect(moveDelFields.designImpact).toContain("Updates position of");
  });
});

