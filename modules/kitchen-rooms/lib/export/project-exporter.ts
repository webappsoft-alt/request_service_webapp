import { ProjectDesign } from "@/modules/kitchen-rooms/types/design";
import {
  buildCommercialEstimate,
  formatQuantityUnit,
} from "@/modules/kitchen-rooms/lib/estimating/estimate-engine";
import { getObjectFootprintXZ } from "@/modules/kitchen-rooms/lib/parametric/countertop-engine";

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function getCompactPlanCode(obj: ProjectDesign["objects"][number]): string {
  const cid = (obj.catalogId || "").toLowerCase();
  const name = (obj.name || "").toLowerCase();
  const w = Math.round(obj.dimensions?.width || 0);
  if (cid.includes("wall-") || obj.category === "wall_cabinet") return `U${w}`;
  if (cid.includes("drawer")) return `DB${w}`;
  if (cid.includes("sink") && obj.category === "base_cabinet") return `SB${w}`;
  if (cid.includes("corner") && obj.category === "base_cabinet") return `CB${w}`;
  if (obj.category === "base_cabinet") return `B${w}`;
  if (obj.category === "tall_cabinet") return `T${w}`;
  if (obj.category === "island_cabinet") return `ISL ${w}"`;
  if (obj.category === "vanity") return `VAN${w}`;
  if (cid.includes("fridge") || cid.includes("refrigerator") || name.includes("fridge")) return `REF`;
  if (cid.includes("dishwasher")) return `DW`;
  if (cid.includes("microwave")) return `MW`;
  if (cid.includes("hood") || cid.includes("chimney")) return `HOOD`;
  if (cid.includes("cooktop") || name.includes("cooktop")) return `CKT`;
  if (cid.includes("range") || name.includes("range")) return `RNG`;
  if (obj.category === "sink_faucet") return `SINK`;
  if (cid.includes("toilet")) return `WC`;
  if (cid.includes("tub")) return `TUB`;
  if (cid.includes("shower")) return `SHWR`;
  if (obj.subcategory === "chair") return `CH`;
  if (obj.subcategory === "table" || obj.subcategory === "dining_set") return `TBL`;
  return (obj.name || "ITEM").slice(0, 6).toUpperCase();
}

/**
 * Generates an architectural 2D floor plan SVG string with room dimensions,
 * walls, door/window openings, and compact blueprint codes for placed objects.
 */
export function generateFloorPlanSVG(project: ProjectDesign): string {
  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const pad = 44;
  const vbW = roomW + pad * 2;
  const vbH = roomL + pad * 2;
  const activeWalls = project.dimensions?.activeWalls || {
    north: true,
    south: true,
    east: true,
    west: true,
  };

  const objectRects = (project.objects || [])
    .map((obj, idx) => {
      const fp = getObjectFootprintXZ(obj);
      const x = pad + fp.minX;
      const y = pad + fp.minZ;
      const w = Math.max(4, fp.effW);
      const h = Math.max(4, fp.effD);
      const fill =
        obj.category === "appliance"
          ? "#e2e8f0"
          : obj.category === "sink_faucet" || obj.category === "bath_fixture"
          ? "#dbeafe"
          : obj.category === "island_cabinet"
          ? "#e0e7ff"
          : "#f8fafc";
      const code = escapeHtml(getCompactPlanCode(obj));
      const dimLabel = `${Math.round(obj.dimensions?.width || 0)}"×${Math.round(obj.dimensions?.depth || 0)}"`;
      const fontSize = Math.max(3.5, Math.min(6, Math.min(w / Math.max(2, code.length * 0.72), h * 0.45)));
      const showDim = w >= 18 && h >= 18;
      const clipId = `clip-obj-${idx}`;
      return `<g>
        <defs><clipPath id="${clipId}"><rect x="${x + 0.5}" y="${y + 0.5}" width="${Math.max(1, w - 1)}" height="${Math.max(1, h - 1)}" /></clipPath></defs>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#003f7d" stroke-width="1.2" rx="1.5" />
        <text x="${x + w / 2}" y="${showDim ? y + h / 2 - 1 : y + h / 2 + fontSize * 0.35}" font-size="${fontSize.toFixed(1)}" font-weight="bold" font-family="Arial, sans-serif" fill="#0f172a" text-anchor="middle" clip-path="url(#${clipId})">${code}</text>
        ${showDim ? `<text x="${x + w / 2}" y="${y + h / 2 + fontSize * 0.95}" font-size="${Math.max(2.8, fontSize * 0.68).toFixed(1)}" font-family="Arial, sans-serif" fill="#475569" text-anchor="middle" clip-path="url(#${clipId})">${escapeHtml(dimLabel)}</text>` : ""}
      </g>`;
    })
    .join("\n");

  const openingLines = (project.openings || [])
    .map((op) => {
      const off = op.offsetInches ?? 18;
      const w = op.widthInches ?? 36;
      const color = op.type === "window" ? "#0284c7" : "#b45309";
      if (op.wall === "north") {
        return `<line x1="${pad + off}" y1="${pad}" x2="${pad + off + w}" y2="${pad}" stroke="${color}" stroke-width="4" />`;
      }
      if (op.wall === "south") {
        return `<line x1="${pad + off}" y1="${pad + roomL}" x2="${pad + off + w}" y2="${pad + roomL}" stroke="${color}" stroke-width="4" />`;
      }
      if (op.wall === "west") {
        return `<line x1="${pad}" y1="${pad + off}" x2="${pad}" y2="${pad + off + w}" stroke="${color}" stroke-width="4" />`;
      }
      return `<line x1="${pad + roomW}" y1="${pad + off}" x2="${pad + roomW}" y2="${pad + off + w}" stroke="${color}" stroke-width="4" />`;
    })
    .join("\n");

  const wFeet = `${Math.floor(roomW / 12)}' ${roomW % 12}" (${roomW}")`;
  const lFeet = `${Math.floor(roomL / 12)}' ${roomL % 12}" (${roomL}")`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="100%" style="max-height:360px;background:#ffffff;">
  <rect x="${pad}" y="${pad}" width="${roomW}" height="${roomL}" fill="#fcfcfd" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3,3" />
  ${activeWalls.north !== false ? `<line x1="${pad}" y1="${pad}" x2="${pad + roomW}" y2="${pad}" stroke="#0f172a" stroke-width="3.5" />` : ""}
  ${activeWalls.south !== false ? `<line x1="${pad}" y1="${pad + roomL}" x2="${pad + roomW}" y2="${pad + roomL}" stroke="#0f172a" stroke-width="3.5" />` : ""}
  ${activeWalls.west !== false ? `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${pad + roomL}" stroke="#0f172a" stroke-width="3.5" />` : ""}
  ${activeWalls.east !== false ? `<line x1="${pad + roomW}" y1="${pad}" x2="${pad + roomW}" y2="${pad + roomL}" stroke="#0f172a" stroke-width="3.5" />` : ""}
  ${openingLines}
  ${objectRects}
  <text x="${pad + roomW / 2}" y="${pad - 12}" font-size="8.5" font-weight="bold" font-family="Arial, sans-serif" fill="#003f7d" text-anchor="middle">${escapeHtml(wFeet)}</text>
  <text x="${pad - 14}" y="${pad + roomL / 2}" font-size="8.5" font-weight="bold" font-family="Arial, sans-serif" fill="#003f7d" text-anchor="middle" transform="rotate(-90 ${pad - 14} ${pad + roomL / 2})">${escapeHtml(lFeet)}</text>
</svg>`;
}

/**
 * Generates an itemized BOM + Estimate CSV string for spreadsheet export.
 */
export function generateEstimateCSV(project: ProjectDesign): string {
  const est = buildCommercialEstimate(project);
  const rows: Array<Array<string | number>> = [
    ["SKU", "Item Name", "Category", "Description", "Qty", "Unit", "Unit Price ($)", "Total ($)"],
  ];

  for (const line of est.lines) {
    rows.push([
      line.sku,
      line.name,
      line.category,
      line.description,
      line.quantity,
      line.unit,
      line.unitPrice.toFixed(2),
      line.totalPrice.toFixed(2),
    ]);
  }

  rows.push(["LABOR", "Installation & Trade Labor", "labor", "Calculated install hours", est.summary.laborHoursTotal, "HR", est.settings.laborHourlyRate.toFixed(2), est.summary.laborSellTotal.toFixed(2)]);
  rows.push(["", "Waste, Overhead & Markup", "", "", 1, "LS", "", (est.summary.wasteAmount + est.summary.overheadAmount + est.summary.markupAmount).toFixed(2)]);
  if (est.summary.discountAmount > 0) {
    rows.push(["", "Discount", "", "", 1, "LS", "", (-est.summary.discountAmount).toFixed(2)]);
  }
  rows.push(["", "Subtotal", "", "", "", "", "", est.summary.customerSubtotal.toFixed(2)]);
  rows.push(["", `Tax (${est.settings.taxPct}%)`, "", "", "", "", "", est.summary.taxAmount.toFixed(2)]);
  rows.push(["", "GRAND TOTAL", "", "", "", "", "", est.summary.grandTotal.toFixed(2)]);
  if (est.summary.approvedChangeOrdersTotal !== 0) {
    rows.push(["", "Approved Change Orders", "", "", "", "", "", est.summary.approvedChangeOrdersTotal.toFixed(2)]);
    rows.push(["", "REVISED CONTRACT TOTAL", "", "", "", "", "", est.summary.revisedContractTotal.toFixed(2)]);
  }

  return rows.map((r) => r.map(escapeCsvCell).join(",")).join("\r\n");
}

function triggerBlobDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportFloorPlanSVG(project: ProjectDesign): void {
  const safeName = (project.name || "room-plan").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  triggerBlobDownload(`${safeName}-floor-plan.svg`, generateFloorPlanSVG(project), "image/svg+xml;charset=utf-8");
}

export function exportEstimateCSV(project: ProjectDesign): void {
  const safeName = (project.name || "room-estimate").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  triggerBlobDownload(`${safeName}-estimate.csv`, generateEstimateCSV(project), "text/csv;charset=utf-8");
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSentence(raw: string): string {
  const cleaned = String(raw || "").replace(/_/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

/**
 * Prints a unified multi-section PDF package containing:
 * 1) Project & Client Executive Summary + Financial KPIs
 * 2) Room & Finish Specifications
 * 3) Scaled 2D Floor Plan & Live 3D Perspective
 * 4) Trade-Grouped Scope of Work & Itemized Pricing
 * 5) Commercial Cost Build-up, Payment Schedule & Craftsmanship Guarantee
 */
export function exportProjectPDFPackage(project: ProjectDesign): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const est = buildCommercialEstimate(project);
  const { settings, lines, summary, countertopSummary } = est;
  const svgMarkup = generateFloorPlanSVG(project);

  // Capture live 3D WebGL canvas via viewer3d:render-snapshot (works from 2D, 3D, Split, and Quotes tabs)
  let snapshot3DDataUrl: string | null = null;
  try {
    const detail: { dataUrl?: string } = {};
    window.dispatchEvent(new CustomEvent("viewer3d:render-snapshot", { detail }));
    if (detail.dataUrl) {
      snapshot3DDataUrl = detail.dataUrl;
    } else {
      const webglCanvas = document.querySelector<HTMLCanvasElement>('canvas[data-viewer-3d="true"]');
      if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
        snapshot3DDataUrl = webglCanvas.toDataURL("image/png");
      }
    }
  } catch {}

  const roomW = project.dimensions?.widthInches || 168;
  const roomL = project.dimensions?.lengthInches || 144;
  const roomH = project.dimensions?.heightInches || 108;
  const roomWFeet = Math.round(roomW / 12);
  const roomLFeet = Math.round(roomL / 12);
  const roomHFeet = Math.round(roomH / 12);

  const totalVal = summary.grandTotal || 1;
  const matPercent = Math.min(100, Math.max(0, Math.round((summary.materialSellTotal / totalVal) * 100)));
  const laborPercent = Math.min(100 - matPercent, Math.max(0, Math.round((summary.laborSellTotal / totalVal) * 100)));
  const otherPercent = Math.max(0, 100 - matPercent - laborPercent);
  const logisticsAndTaxTotal =
    summary.taxAmount + summary.wasteAmount + summary.overheadAmount + summary.markupAmount;

  const issueDate = new Date(project.updatedAt || Date.now()).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const tradeGroups = [
    {
      title: "Custom cabinetry & millwork",
      subtitle: `${project.materials.cabinetFinish.name} · Factory furniture finish`,
      items: lines.filter((l) => l.category === "cabinetry"),
    },
    {
      title: "Countertops & architectural surfaces",
      subtitle: `${project.materials.countertop.name} · Diamond-polished 3cm slab (${countertopSummary.totalNetSqFt} sq ft)`,
      items: lines.filter((l) => l.category === "surfaces"),
    },
    {
      title: "Appliances & ventilation",
      subtitle: "Integrated kitchen equipment & ventilation hoods",
      items: lines.filter((l) => l.category === "appliances"),
    },
    {
      title: "Plumbing fixtures & hardware",
      subtitle: "Basins, architectural faucets & bathroom accessories",
      items: lines.filter((l) => l.category === "fixtures" || l.category === "trim"),
    },
    {
      title: "Custom scope items",
      subtitle: "Client-requested custom work & modifications",
      items: lines.filter((l) => l.category === "custom"),
    },
  ]
    .map((group) => ({
      ...group,
      subtotal: group.items.reduce((sum, l) => sum + l.totalPrice, 0),
    }))
    .filter((group) => group.items.length > 0);

  const tradeSectionsHtml = tradeGroups
    .map(
      (group) => `
      <div class="trade-section">
        <div class="trade-head">
          <div>
            <div class="trade-title">${escapeHtml(group.title)}</div>
            <div class="muted">${escapeHtml(group.subtitle)}</div>
          </div>
          <div class="trade-sub">${formatMoney(group.subtotal)}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Item specification</th>
              <th class="right" style="width:88px;">Qty</th>
              <th class="right" style="width:92px;">Unit rate</th>
              <th class="right" style="width:96px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${group.items
              .map(
                (line) => `
                <tr>
                  <td>
                    <div class="item-name">${escapeHtml(line.name)}</div>
                    <div class="muted">${escapeHtml(line.description || `${formatQuantityUnit(line.quantity, line.unit)} specified`)}</div>
                  </td>
                  <td class="right num">${escapeHtml(formatQuantityUnit(line.quantity, line.unit))}</td>
                  <td class="right num">${formatMoney(line.unitPrice)}</td>
                  <td class="right num bold">${formatMoney(line.totalPrice)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(project.name || "Project")} — Quote &amp; Design Package</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; line-height: 1.45; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #003f7d; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 18px; font-weight: 700; color: #003f7d; letter-spacing: -0.01em; }
    .proj-title { font-size: 13px; color: #334155; margin-top: 3px; font-weight: 500; }
    .meta { text-align: right; color: #475569; font-size: 11px; line-height: 1.5; }
    .kpi-bar { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; background: #f8fafc; gap: 12px; }
    .kpi-label { font-size: 10px; color: #64748b; font-weight: 600; }
    .kpi-value { font-size: 17px; font-weight: 700; color: #0f172a; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 10px; color: #64748b; margin-top: 2px; }
    .alloc-bar { height: 6px; width: 100%; border-radius: 999px; overflow: hidden; display: flex; background: #e2e8f0; margin: 8px 0 6px 0; }
    .alloc-legend { display: flex; gap: 16px; font-size: 10px; color: #475569; margin-bottom: 16px; }
    .dot { display: inline-block; width: 7px; height: 7px; border-radius: 999px; margin-right: 4px; vertical-align: middle; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 16px; background: #ffffff; }
    .section-title { font-size: 13px; font-weight: 700; color: #0f172a; margin: 0 0 10px 0; }
    .spec-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; border-top: 1px solid #f1f5f9; padding-top: 10px; }
    .spec-label { font-size: 10px; color: #64748b; }
    .spec-val { font-size: 12px; font-weight: 600; color: #0f172a; margin-top: 2px; display: flex; align-items: center; gap: 5px; }
    .swatch { display: inline-block; width: 9px; height: 9px; border-radius: 999px; border: 1px solid rgba(15,23,42,0.15); shrink: 0; }
    .stack-views { display: flex; flex-direction: column; gap: 14px; margin-bottom: 16px; }
    .img-wrap { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #ffffff; text-align: center; width: 100%; }
    .img-wrap img { max-width: 100%; max-height: 340px; object-fit: contain; }
    .trade-section { margin-bottom: 16px; page-break-inside: avoid; }
    .trade-head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 6px; }
    .trade-title { font-size: 12px; font-weight: 700; color: #0f172a; }
    .trade-sub { font-size: 12px; font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: 10px; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9; padding: 5px 4px; }
    td { border-bottom: 1px solid #f1f5f9; padding: 6px 4px; vertical-align: top; }
    .item-name { font-weight: 600; color: #0f172a; font-size: 11px; }
    .right { text-align: right; }
    .num { font-variant-numeric: tabular-nums; }
    .bold { font-weight: 600; }
    .muted { color: #64748b; font-size: 10px; }
    .summary-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 16px; margin-top: 14px; page-break-inside: avoid; }
    .milestones { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
    .milestone-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; }
    .total-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
    .total-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 11px; color: #334155; }
    .grand { background: #003f7d; color: #ffffff; padding: 8px 10px; border-radius: 7px; font-weight: 700; margin-top: 8px; display: flex; justify-content: space-between; font-size: 13px; }
    .guarantee { margin-top: 14px; padding: 10px 14px; border-radius: 8px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 10.5px; color: #475569; page-break-inside: avoid; }
    @media print {
      body { margin: 14px; }
      .page-break { page-break-before: always; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">ProRemodel Studio — Project Quote &amp; Proposal</div>
      <div class="proj-title">${escapeHtml(project.name || "Kitchen renovation")} (${escapeHtml(formatSentence(project.roomType))})</div>
    </div>
    <div class="meta">
      <div><strong>Prepared for:</strong> ${escapeHtml(project.clientName || "Homeowner")}</div>
      ${project.clientEmail ? `<div>${escapeHtml(project.clientEmail)}</div>` : ""}
      <div>Revision ${project.revision} · Issued ${escapeHtml(issueDate)} · Valid 30 days</div>
    </div>
  </div>

  <div class="kpi-bar">
    <div>
      <div class="kpi-label">Total project quote</div>
      <div class="kpi-value" style="color:#003f7d;">${formatMoney(summary.grandTotal)}</div>
      <div class="kpi-sub">Fixed-price proposal</div>
    </div>
    <div>
      <div class="kpi-label">Materials &amp; surfaces</div>
      <div class="kpi-value">${formatMoney(summary.materialSellTotal)}</div>
      <div class="kpi-sub">${matPercent}% of quote · ${lines.length} items</div>
    </div>
    <div>
      <div class="kpi-label">Trade installation</div>
      <div class="kpi-value">${formatMoney(summary.laborSellTotal)}</div>
      <div class="kpi-sub">${summary.laborHoursTotal} hrs at $${settings.laborHourlyRate}/hr</div>
    </div>
    <div>
      <div class="kpi-label">Logistics &amp; sales tax</div>
      <div class="kpi-value">${formatMoney(logisticsAndTaxTotal)}</div>
      <div class="kpi-sub">Freight, ${settings.wasteMarginPct}% waste &amp; ${settings.taxPct}% tax</div>
    </div>
  </div>

  <div class="alloc-bar">
    <div style="width:${matPercent}%;background:#003f7d;height:100%;"></div>
    <div style="width:${laborPercent}%;background:#059669;height:100%;"></div>
    <div style="width:${otherPercent}%;background:#94a3b8;height:100%;"></div>
  </div>
  <div class="alloc-legend">
    <span><span class="dot" style="background:#003f7d;"></span>Materials &amp; surfaces (${matPercent}%)</span>
    <span><span class="dot" style="background:#059669;"></span>Trade installation (${laborPercent}%)</span>
    <span><span class="dot" style="background:#94a3b8;"></span>Logistics, overhead &amp; tax (${otherPercent}%)</span>
  </div>

  <div class="card">
    <h2 class="section-title">Room &amp; finish specifications</h2>
    <div class="spec-grid">
      <div>
        <div class="spec-label">Room footprint</div>
        <div class="spec-val">${roomWFeet}' × ${roomLFeet}' (${roomHFeet}' ceiling)</div>
        <div class="muted">${roomW}" W × ${roomL}" L × ${roomH}" H</div>
      </div>
      <div>
        <div class="spec-label">Cabinetry finish</div>
        <div class="spec-val"><span class="swatch" style="background:${escapeHtml(project.materials.cabinetFinish.color)};"></span>${escapeHtml(project.materials.cabinetFinish.name)}</div>
        <div class="muted">${escapeHtml(formatSentence(project.materials.cabinetFinish.type))}</div>
      </div>
      <div>
        <div class="spec-label">Countertop surface</div>
        <div class="spec-val"><span class="swatch" style="background:${escapeHtml(project.materials.countertop.color)};"></span>${escapeHtml(project.materials.countertop.name)}</div>
        <div class="muted">${countertopSummary.totalNetSqFt} sq ft net slab</div>
      </div>
      <div>
        <div class="spec-label">Flooring &amp; backsplash</div>
        <div class="spec-val"><span class="swatch" style="background:${escapeHtml(project.materials.flooring.color)};"></span>${escapeHtml(project.materials.flooring.name)}</div>
        <div class="muted">${escapeHtml(project.materials.backsplash.name)}</div>
      </div>
    </div>
  </div>

  <div class="stack-views">
    <div class="img-wrap">
      <h2 class="section-title" style="text-align:left;">2D floor plan &amp; dimensions</h2>
      ${svgMarkup}
    </div>
    ${
      snapshot3DDataUrl
        ? `<div class="img-wrap">
            <h2 class="section-title" style="text-align:left;">3D design perspective</h2>
            <img src="${snapshot3DDataUrl}" alt="3D Room View" />
          </div>`
        : ""
    }
  </div>

  <div class="page-break">
    <h2 class="section-title" style="font-size:15px;margin-bottom:12px;">Scope of work &amp; itemized pricing</h2>
    ${tradeSectionsHtml}

    <div class="trade-head" style="margin-top:8px;">
      <div>
        <div class="trade-title">Certified trade installation &amp; assembly</div>
        <div class="muted">${summary.laborHoursTotal} total hours at $${settings.laborHourlyRate.toFixed(2)}/hr certified trade rate</div>
      </div>
      <div class="trade-sub">${formatMoney(summary.laborSellTotal)}</div>
    </div>

    <div class="summary-grid">
      <div class="card" style="margin-bottom:0;">
        <h2 class="section-title">Turnkey payment schedule</h2>
        <div class="muted" style="margin-bottom:8px;">Progress installments tied to fabrication and jobsite milestones.</div>
        <div class="milestones">
          <div class="milestone-box">
            <div class="muted">1 · Deposit (50%)</div>
            <div class="bold num" style="font-size:13px;margin:4px 0;">${formatMoney(summary.grandTotal * 0.5)}</div>
            <div class="muted">Shop drawing approval &amp; release</div>
          </div>
          <div class="milestone-box">
            <div class="muted">2 · Delivery (30%)</div>
            <div class="bold num" style="font-size:13px;margin:4px 0;">${formatMoney(summary.grandTotal * 0.3)}</div>
            <div class="muted">Cabinetry &amp; stone delivery</div>
          </div>
          <div class="milestone-box">
            <div class="muted">3 · Completion (20%)</div>
            <div class="bold num" style="font-size:13px;margin:4px 0;">${formatMoney(summary.grandTotal * 0.2)}</div>
            <div class="muted">Final walkthrough &amp; sign-off</div>
          </div>
        </div>
      </div>

      <div class="total-box">
        <h2 class="section-title">Commercial summary</h2>
        <div class="total-row"><span>Materials &amp; cabinetry</span><span class="num">${formatMoney(summary.materialSellTotal)}</span></div>
        <div class="total-row"><span>Installation labor (${summary.laborHoursTotal} hrs)</span><span class="num">${formatMoney(summary.laborSellTotal)}</span></div>
        <div class="total-row"><span>Waste allowance (${settings.wasteMarginPct}%)</span><span class="num">${formatMoney(summary.wasteAmount)}</span></div>
        <div class="total-row"><span>Logistics &amp; project management</span><span class="num">${formatMoney(summary.overheadAmount + summary.markupAmount)}</span></div>
        <div class="total-row"><span>Estimated sales tax (${settings.taxPct}%)</span><span class="num">${formatMoney(summary.taxAmount)}</span></div>
        ${
          summary.discountAmount > 0
            ? `<div class="total-row" style="color:#047857;"><span>Studio discount</span><span class="num">-${formatMoney(summary.discountAmount)}</span></div>`
            : ""
        }
        <div class="grand"><span>${summary.approvedChangeOrdersTotal !== 0 ? "Base signed quote" : "Total investment"}</span><span class="num">${formatMoney(summary.baseQuoteTotal)}</span></div>
        ${
          summary.approvedChangeOrdersTotal !== 0
            ? `<div class="total-row" style="margin-top:6px;"><span>Approved change orders</span><span class="num">${summary.approvedChangeOrdersTotal >= 0 ? "+" : ""}${formatMoney(summary.approvedChangeOrdersTotal)}</span></div>
               <div class="total-row bold"><span>Revised contract total</span><span class="num">${formatMoney(summary.revisedContractTotal)}</span></div>`
            : ""
        }
      </div>
    </div>

    ${
      (project.changeOrders || []).filter((co) => co.status === "approved").length > 0
        ? `<div class="card" style="margin-top:14px;">
            <h2 class="section-title">Approved change orders</h2>
            <table>
              <thead>
                <tr>
                  <th>Change order</th>
                  <th>Design impact &amp; reason</th>
                  <th class="right" style="width:100px;">Price impact</th>
                </tr>
              </thead>
              <tbody>
                ${(project.changeOrders || [])
                  .filter((co) => co.status === "approved")
                  .map(
                    (co) => `
                  <tr>
                    <td><div class="item-name">${escapeHtml(co.number)} · ${escapeHtml(co.title)}</div></td>
                    <td><div class="muted">${escapeHtml(co.designImpact)}${co.reason ? ` — ${escapeHtml(co.reason)}` : ""}</div></td>
                    <td class="right num bold">${co.amountDelta >= 0 ? "+" : ""}${formatMoney(co.amountDelta)}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
        : ""
    }

    ${
      project.proposalApproval?.status === "approved"
        ? `<div class="card" style="margin-top:14px;background:#f0fdf4;border-color:#bbf7d0;">
            <h2 class="section-title" style="color:#166534;">Client e-signature &amp; proposal acceptance</h2>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;">
              <div>
                <div><strong>Signed by:</strong> ${escapeHtml(project.proposalApproval.signerName || project.clientName || "Client")} ${project.proposalApproval.signerEmail ? `(${escapeHtml(project.proposalApproval.signerEmail)})` : ""}</div>
                <div class="muted" style="margin-top:2px;">Accepted on ${project.proposalApproval.approvedAt ? new Date(project.proposalApproval.approvedAt).toLocaleString() : issueDate} · Locked quote: ${formatMoney(project.proposalApproval.lockedGrandTotal ?? summary.grandTotal)}</div>
              </div>
              <div style="text-align:right;">
                ${
                  project.proposalApproval.signatureDataUrl
                    ? `<img src="${project.proposalApproval.signatureDataUrl}" alt="Client Signature" style="max-height:48px;border-bottom:1px solid #94a3b8;" />`
                    : `<div style="font-family:Georgia,serif;font-style:italic;font-size:16px;border-bottom:1px solid #94a3b8;padding:2px 8px;">${escapeHtml(project.proposalApproval.signatureText || project.proposalApproval.signerName || "")}</div>`
                }
              </div>
            </div>
          </div>`
        : ""
    }

    <div class="guarantee">
      <strong>10-year craftsmanship guarantee:</strong> Custom cabinetry joinery, soft-close hardware, and quartz countertop seams are backed by our studio warranty with a 30-day fixed-price lock.
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  }
}

