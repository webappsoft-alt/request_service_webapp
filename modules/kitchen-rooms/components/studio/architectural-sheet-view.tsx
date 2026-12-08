"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import type { DesignObject, RoomDimensions, WallOpening } from "@/modules/kitchen-rooms/types/design";
import { getAssignedWall, type WallSelection } from "./elevation-view";

/**
 * Architectural drawing sheet (construction-document format) of the room:
 * the floor plan and the four interior elevations on one 11x17 landscape
 * sheet. Built live from the project.
 */

export interface ArchitecturalSheetViewProps {
  selectedObjectId?: string | null;
  onSelectObject?: (id: string | null) => void;
  zoomAction?: { type: "in" | "out" | "fit"; id: number } | null;
  onScaleChange?: (scalePct: number) => void;
}

// ── Sheet geometry (paper units; the sheet prints on 17" x 11") ──────────
const SHEET_W = 1600;
const SHEET_H = 1035;
const PAPER_UNITS_PER_INCH = SHEET_W / 17;
const SHEET_NO = "A-101";
const WALL_T = 6; // drawn wall thickness, inches
const SLAB_T = 4; // floor / ceiling slab shown in elevations, inches

const INK = "#111827";
const MID = "#4b5563";
const FAINT = "#9ca3af";
const SEL = "#2563eb";
const FONT = "'Arial Narrow','Roboto Condensed','Helvetica Neue',Arial,sans-serif";

// Presentation palette: brand blue for sheet furniture, light material
// tones so the drawings read at a glance (and still print well in grey).
const BRAND = "#003f7d";
const POCHE = "#2f3540"; // solid fill for cut walls / slabs
const FLOOR = "#f7f6f2";
const CAB_FILL = "#f1e7d6"; // cabinet fronts (light wood)
const TOE_FILL = "#cdbfa8";
const APPL_FILL = "#e6ebf1"; // stainless
const GLASS = "#d7e8f7";
const DOOR_FILL = "#faf7f1";
const COUNTER = "#5b6472";
const HALO = { stroke: "white", strokeWidth: 3, paintOrder: "stroke" as const };

const FRAME = { x: 22, y: 22, w: SHEET_W - 44, h: SHEET_H - 44 };
// Floor plan on the left (full height), the four elevations in a 2x2 grid.
const PLAN_CELL = { x: FRAME.x, y: FRAME.y, w: 600, h: FRAME.h };
const ELEV_X = PLAN_CELL.x + PLAN_CELL.w;
const ELEV_W = (FRAME.x + FRAME.w - ELEV_X) / 2;
const ELEV_H = FRAME.h / 2;
/** Room around an elevation for its dimension strings and title. */
const ELEV_PAD = { l: 34, r: 38, t: 4, b: 112 };

type Cell = { x: number; y: number; w: number; h: number };
type Project = ReturnType<typeof useProject>["project"];

// Standard architectural scales (paper inches per real foot).
const STANDARD_SCALES: { p: number; label: string }[] = [
  { p: 1, label: `1" = 1'-0"` },
  { p: 3 / 4, label: `3/4" = 1'-0"` },
  { p: 1 / 2, label: `1/2" = 1'-0"` },
  { p: 3 / 8, label: `3/8" = 1'-0"` },
  { p: 1 / 4, label: `1/4" = 1'-0"` },
  { p: 3 / 16, label: `3/16" = 1'-0"` },
  { p: 1 / 8, label: `1/8" = 1'-0"` },
  { p: 3 / 32, label: `3/32" = 1'-0"` },
  { p: 1 / 16, label: `1/16" = 1'-0"` },
];

/** Largest standard scale that fits; `s` is paper units per real inch. */
export function pickArchitecturalScale(maxUnitsPerInch: number): { s: number; label: string } {
  for (const sc of STANDARD_SCALES) {
    const s = (sc.p * PAPER_UNITS_PER_INCH) / 12;
    if (s <= maxUnitsPerInch) return { s, label: sc.label };
  }
  return { s: Math.max(0.01, maxUnitsPerInch), label: "NTS" };
}

/** 41.5 -> 3'-5 1/2" (rounded to the nearest half inch). */
export function formatFeetInches(inches: number): string {
  const r = Math.round(Math.abs(inches) * 2) / 2;
  const ft = Math.floor(r / 12);
  const rem = r - ft * 12;
  const whole = Math.floor(rem);
  const half = rem - whole >= 0.5;
  return `${inches < 0 ? "-" : ""}${ft}'-${whole}${half ? " 1/2" : ""}"`;
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

// ── Item tags & schedule ─────────────────────────────────────────────────
const TAG_PREFIX: Record<string, string> = {
  base_cabinet: "B",
  wall_cabinet: "W",
  tall_cabinet: "T",
  island_cabinet: "I",
  vanity: "V",
  countertop: "CT",
  appliance: "A",
  sink_faucet: "S",
  bath_fixture: "F",
  furniture: "FN",
  decor: "D",
  wall: "WL",
  pillar: "P",
};
const CATEGORY_ORDER = Object.keys(TAG_PREFIX);

const OPENING_LABEL: Record<string, string> = {
  door: "DOOR",
  double_door: "DOUBLE DOOR",
  sliding_door: "SLIDING DOOR",
  bifold_door: "BIFOLD DOOR",
  cased_opening: "CASED OPENING",
  pass_through: "PASS-THROUGH",
  window: "WINDOW",
};

export interface ScheduleRow {
  tag: string;
  description: string;
  size: string;
  qty: number;
}

/** Tags every object and opening ("B1", "W2", "DR1", "WN1") and groups identical ones. */
export function buildSchedule(
  objects: DesignObject[],
  openings: WallOpening[],
): { tagById: Map<string, string>; rows: ScheduleRow[] } {
  const tagById = new Map<string, string>();
  const rows: ScheduleRow[] = [];
  const byKey = new Map<string, ScheduleRow>();
  const counters = new Map<string, number>();
  const nextTag = (prefix: string) => {
    const n = (counters.get(prefix) || 0) + 1;
    counters.set(prefix, n);
    return `${prefix}${n}`;
  };
  const rank = (c: string) => {
    const i = CATEGORY_ORDER.indexOf(c);
    return i < 0 ? CATEGORY_ORDER.length : i;
  };
  const sorted = [...objects].sort(
    (a, b) =>
      rank(a.category) - rank(b.category) ||
      a.name.localeCompare(b.name) ||
      a.dimensions.width - b.dimensions.width,
  );
  for (const o of sorted) {
    const { width: w, depth: d, height: h } = o.dimensions;
    const key = `${o.category}|${o.name}|${w}|${d}|${h}`;
    let row = byKey.get(key);
    if (!row) {
      row = {
        tag: nextTag(TAG_PREFIX[o.category] || "X"),
        description: o.name.toUpperCase(),
        size: `${num(w)} x ${num(d)} x ${num(h)}`,
        qty: 0,
      };
      byKey.set(key, row);
      rows.push(row);
    }
    row.qty += 1;
    tagById.set(o.id, row.tag);
  }
  for (const op of openings) {
    const isWindow = op.type === "window";
    const w = op.widthInches ?? 36;
    const h = op.heightInches ?? (isWindow ? 48 : 84);
    const sill = isWindow ? (op.sillHeightInches ?? 36) : 0;
    const key = `${op.type}|${w}|${h}|${sill}`;
    let row = byKey.get(key);
    if (!row) {
      row = {
        tag: nextTag(isWindow ? "WN" : "DR"),
        description: OPENING_LABEL[op.type] || op.type.toUpperCase(),
        size: `${num(w)} x ${num(h)}${isWindow ? ` (SILL ${num(sill)})` : ""}`,
        qty: 0,
      };
      byKey.set(key, row);
      rows.push(row);
    }
    row.qty += 1;
    tagById.set(op.id, row.tag);
  }
  return { tagById, rows };
}

function applianceAbbr(name: string): string {
  const n = name.toLowerCase();
  if (/refrig|fridge/.test(n)) return "REF";
  if (/dishwash/.test(n)) return "DW";
  if (/hood|chimney|vent/.test(n)) return "HOOD";
  if (/micro/.test(n)) return "MW";
  if (/cooktop/.test(n)) return "CKTP";
  if (/range|stove/.test(n)) return "RANGE";
  if (/oven/.test(n)) return "OVEN";
  if (/wine|beverage/.test(n)) return "BEV";
  if (/wash/.test(n)) return "WSHR";
  if (/dry/.test(n)) return "DRYR";
  return (n.split(/\s+/)[0] || "APPL").slice(0, 5).toUpperCase();
}

const isCabinetCat = (c: string) =>
  c === "base_cabinet" || c === "wall_cabinet" || c === "tall_cabinet" || c === "island_cabinet" || c === "vanity";

// ── Wall-local geometry ──────────────────────────────────────────────────
interface ElevItem {
  id: string;
  kind: "opening" | "object";
  category: string;
  name: string;
  u: number;
  span: number;
  v: number;
  h: number;
  obj?: DesignObject;
  op?: WallOpening;
}

function wallLength(wall: WallSelection, dims: RoomDimensions): number {
  return wall === "north" || wall === "south" ? dims.widthInches || 168 : dims.lengthInches || 144;
}

/** Items on one wall as seen from inside the room facing it (same mapping as the elevation editor). */
function itemsOnWall(project: Project, wall: WallSelection): ElevItem[] {
  const dims = project.dimensions;
  const len = wallLength(wall, dims);
  const items: ElevItem[] = [];
  for (const op of project.openings || []) {
    if (op.wall !== wall) continue;
    const span = op.widthInches ?? 36;
    let u = op.offsetInches ?? 18;
    if (wall === "south" || wall === "west") u = len - (u + span);
    const isWindow = op.type === "window";
    items.push({
      id: op.id,
      kind: "opening",
      category: op.type,
      name: op.name || OPENING_LABEL[op.type] || "Opening",
      u: Math.max(0, u),
      span: Math.min(len, span),
      v: isWindow ? (op.sillHeightInches ?? 36) : 0,
      h: op.heightInches ?? (isWindow ? 48 : 84),
      op,
    });
  }
  for (const obj of project.objects || []) {
    if (getAssignedWall(obj, dims) !== wall) continue;
    const span = obj.dimensions.width;
    if (!(span > 0)) continue;
    let u = 0;
    if (wall === "north") u = obj.position.x;
    else if (wall === "south") u = (dims.widthInches || 168) - (obj.position.x + span);
    else if (wall === "east") u = obj.position.z;
    else u = (dims.lengthInches || 144) - (obj.position.z + span);
    items.push({
      id: obj.id,
      kind: "object",
      category: obj.category,
      name: obj.name,
      u: Math.max(0, u),
      span,
      v: typeof obj.position.y === "number" ? obj.position.y : obj.category === "wall_cabinet" ? 54 : 0,
      h: obj.dimensions.height || (obj.category === "base_cabinet" ? 34.5 : 36),
      obj,
    });
  }
  // Openings behind, then floor units, uppers, appliances; decor on top.
  const layer = (it: ElevItem) =>
    it.kind === "opening" ? 0 : it.category === "decor" ? 4 : it.category === "appliance" ? 3 : it.category === "wall_cabinet" ? 2 : 1;
  return items.sort((a, b) => layer(a) - layer(b) || a.u - b.u);
}

// ── Drafting primitives ──────────────────────────────────────────────────
function Tick({ x, y }: { x: number; y: number }) {
  return <line x1={x - 3.5} y1={y + 3.5} x2={x + 3.5} y2={y - 3.5} stroke={INK} strokeWidth={1.3} />;
}

/** Horizontal dimension string with extension lines and architectural ticks. */
function HDim({ x1, x2, y, refY, label }: { x1: number; x2: number; y: number; refY?: number; label: string }) {
  const len = Math.abs(x2 - x1);
  const fs = len < label.length * 5.4 ? 7.5 : 9.5;
  const dir = refY === undefined ? 0 : Math.sign(y - refY) || 1;
  return (
    <g>
      {refY !== undefined && (
        <>
          <line x1={x1} y1={refY + 2 * dir} x2={x1} y2={y + 3 * dir} stroke={MID} strokeWidth={0.5} />
          <line x1={x2} y1={refY + 2 * dir} x2={x2} y2={y + 3 * dir} stroke={MID} strokeWidth={0.5} />
        </>
      )}
      <line x1={x1 - 3} y1={y} x2={x2 + 3} y2={y} stroke={INK} strokeWidth={0.6} />
      <Tick x={x1} y={y} />
      <Tick x={x2} y={y} />
      {len >= 10 && (
        <text x={(x1 + x2) / 2} y={y - 3} fontSize={fs} textAnchor="middle" fill={INK}>
          {label}
        </text>
      )}
    </g>
  );
}

/** Vertical dimension string; the label reads bottom-to-top. */
function VDim({ y1, y2, x, refX, label }: { y1: number; y2: number; x: number; refX?: number; label: string }) {
  const len = Math.abs(y2 - y1);
  const fs = len < label.length * 5.4 ? 7.5 : 9.5;
  const dir = refX === undefined ? 0 : Math.sign(x - refX) || 1;
  const my = (y1 + y2) / 2;
  return (
    <g>
      {refX !== undefined && (
        <>
          <line x1={refX + 2 * dir} y1={y1} x2={x + 3 * dir} y2={y1} stroke={MID} strokeWidth={0.5} />
          <line x1={refX + 2 * dir} y1={y2} x2={x + 3 * dir} y2={y2} stroke={MID} strokeWidth={0.5} />
        </>
      )}
      <line x1={x} y1={y1 - 3} x2={x} y2={y2 + 3} stroke={INK} strokeWidth={0.6} />
      <Tick x={x} y={y1} />
      <Tick x={x} y={y2} />
      {len >= 10 && (
        <text x={x - 2.5} y={my} fontSize={fs} textAnchor="middle" fill={INK} transform={`rotate(-90 ${x - 2.5} ${my})`}>
          {label}
        </text>
      )}
    </g>
  );
}

/** Drawing title: split bubble (number over sheet), title, scale, graphic scale bar. */
function DrawingTitle({ x, y, number, title, scaleLabel, s }: { x: number; y: number; number: string; title: string; scaleLabel: string; s: number }) {
  const titleW = title.length * 8.6;
  const scaleText = `SCALE: ${scaleLabel}`;
  // Graphic scale: 0-1-2-4 ft (or 0-2-4-8 ft when the scale is small).
  const step = s * 12 < 12 ? 24 : 12;
  const marks = [0, 1, 2, 4].map((m) => m * step);
  const barX = x + 40 + scaleText.length * 4.9 + 12;
  const barY = y + 8;
  return (
    <g>
      <circle cx={x + 15} cy={y} r={15} fill={BRAND} />
      <line x1={x + 2} y1={y} x2={x + 28} y2={y} stroke="white" strokeWidth={0.9} />
      <text x={x + 15} y={y - 3.5} fontSize={11.5} fontWeight={800} textAnchor="middle" fill="white">
        {number}
      </text>
      <text x={x + 15} y={y + 10} fontSize={6.5} fontWeight={600} textAnchor="middle" fill="white">
        {SHEET_NO}
      </text>
      <text x={x + 40} y={y - 4} fontSize={14} fontWeight={800} fill={INK} letterSpacing={0.8}>
        {title}
      </text>
      <line x1={x + 30} y1={y + 1} x2={x + 40 + titleW} y2={y + 1} stroke={INK} strokeWidth={1.8} />
      <text x={x + 40} y={y + 13} fontSize={8.5} fill={MID} letterSpacing={0.3}>
        {scaleText}
      </text>
      {marks.slice(0, -1).map((m, i) => (
        <rect
          key={m}
          x={barX + m * s}
          y={barY}
          width={(marks[i + 1] - m) * s}
          height={3.5}
          fill={i % 2 === 0 ? INK : "white"}
          stroke={INK}
          strokeWidth={0.5}
        />
      ))}
      {marks.map((m) => (
        <text key={`t${m}`} x={barX + m * s} y={barY + 11} fontSize={6.5} textAnchor="middle" fill={MID}>
          {m / 12}
        </text>
      ))}
      <text x={barX + marks[marks.length - 1] * s + 6} y={barY + 4} fontSize={6.5} fill={MID}>
        FT
      </text>
    </g>
  );
}

// ── Floor plan ───────────────────────────────────────────────────────────
interface WallFrame {
  start: [number, number];
  e: [number, number];
  n: [number, number];
}
function wallFrame(wall: WallSelection, W: number, L: number): WallFrame {
  if (wall === "north") return { start: [0, 0], e: [1, 0], n: [0, 1] };
  if (wall === "south") return { start: [0, L], e: [1, 0], n: [0, -1] };
  if (wall === "west") return { start: [0, 0], e: [0, 1], n: [1, 0] };
  return { start: [W, 0], e: [0, 1], n: [-1, 0] };
}

function FloorPlan({
  project,
  cell,
  tagById,
  selectedId,
  onSelect,
}: {
  project: Project;
  cell: Cell;
  tagById: Map<string, string>;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const dims = project.dimensions;
  const W = dims.widthInches || 168;
  const L = dims.lengthInches || 144;
  const H = dims.heightInches || 108;
  const t = WALL_T;
  const active = dims.activeWalls || {};
  const walls: WallSelection[] = ["north", "east", "south", "west"];
  const hasChain = (w: WallSelection) => active[w] !== false && (project.openings || []).some((o) => o.wall === w);
  // The plan, its dimensions and its title are composed as one block and
  // centred in the cell (paper units around the walls' outer faces).
  const padL = 60;
  const padT = 60;
  const padR = hasChain("east") ? 38 : 14;
  const padB = hasChain("south") ? 38 : 14;
  const titleH = 64;
  const availW = cell.w - 40 - padL - padR;
  const availH = cell.h - 50 - padT - padB - titleH;
  const { s, label: scaleLabel } = pickArchitecturalScale(Math.min(availW / (W + 2 * t), availH / (L + 2 * t)));
  const blockW = (W + 2 * t) * s + padL + padR;
  const blockH = (L + 2 * t) * s + padT + padB + titleH;
  const bx = cell.x + (cell.w - blockW) / 2;
  const by = cell.y + 10 + (cell.h - 10 - blockH) / 2;
  const px = bx + padL + t * s;
  const py = by + padT + t * s;
  const X = (x: number) => px + x * s;
  const Y = (z: number) => py + z * s;

  const wallRects: Record<WallSelection, [number, number, number, number]> = {
    north: [-t, -t, W + 2 * t, t],
    south: [-t, L, W + 2 * t, t],
    west: [-t, 0, t, L],
    east: [W, 0, t, L],
  };

  const openingsSvg = (project.openings || []).map((op) => {
    const f = wallFrame(op.wall, W, L);
    const pt = (u: number, d: number): [number, number] => [
      X(f.start[0] + f.e[0] * u + f.n[0] * d),
      Y(f.start[1] + f.e[1] * u + f.n[1] * d),
    ];
    const poly = (u1: number, u2: number, d1: number, d2: number) =>
      [pt(u1, d1), pt(u2, d1), pt(u2, d2), pt(u1, d2)].map((p) => p.join(",")).join(" ");
    const a = Math.max(0, op.offsetInches ?? 18);
    const w = op.widthInches ?? 36;
    const b = a + w;
    const sel = op.id === selectedId;
    const stroke = sel ? SEL : INK;
    const parts: React.ReactNode[] = [
      <polygon key="gap" points={poly(a, b, -t - 0.5, 0.5)} fill="white" />,
      <line key="j1" x1={pt(a, -t)[0]} y1={pt(a, -t)[1]} x2={pt(a, 0)[0]} y2={pt(a, 0)[1]} stroke={stroke} strokeWidth={1} />,
      <line key="j2" x1={pt(b, -t)[0]} y1={pt(b, -t)[1]} x2={pt(b, 0)[0]} y2={pt(b, 0)[1]} stroke={stroke} strokeWidth={1} />,
    ];
    const leaf = (hu: number, ou: number, r: number, key: string) => {
      const inswing = op.swingSide !== "outswing";
      const d0 = inswing ? 0 : -t;
      const sign = inswing ? 1 : -1;
      const hinge = pt(hu, d0);
      const end = pt(hu, d0 + sign * r);
      const other = pt(ou, d0);
      const cross = (other[0] - hinge[0]) * (end[1] - hinge[1]) - (other[1] - hinge[1]) * (end[0] - hinge[0]);
      return (
        <g key={key}>
          <line x1={hinge[0]} y1={hinge[1]} x2={end[0]} y2={end[1]} stroke={stroke} strokeWidth={1.3} />
          <path
            d={`M ${other[0]} ${other[1]} A ${r * s} ${r * s} 0 0 ${cross > 0 ? 1 : 0} ${end[0]} ${end[1]}`}
            fill="none"
            stroke={stroke}
            strokeWidth={0.5}
            strokeDasharray="3 2"
          />
        </g>
      );
    };
    if (op.type === "window") {
      parts.push(<polygon key="glass" points={poly(a, b, -t, 0)} fill={GLASS} />);
      for (const [i, d] of [-t, -t / 2, 0].entries()) {
        const p1 = pt(a, d);
        const p2 = pt(b, d);
        parts.push(<line key={`w${i}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={stroke} strokeWidth={i === 1 ? 0.5 : 0.9} />);
      }
    } else if (op.type === "double_door" || op.type === "bifold_door") {
      parts.push(leaf(a, a + w / 2, w / 2, "l1"), leaf(b, b - w / 2, w / 2, "l2"));
    } else if (op.type === "sliding_door") {
      parts.push(
        <polygon key="s1" points={poly(a, a + w * 0.55, -t * 0.7, -t * 0.45)} fill="white" stroke={stroke} strokeWidth={0.8} />,
        <polygon key="s2" points={poly(a + w * 0.45, b, -t * 0.45, -t * 0.2)} fill="white" stroke={stroke} strokeWidth={0.8} />,
      );
    } else if (op.type === "cased_opening" || op.type === "pass_through") {
      for (const d of [-t, 0]) {
        const p1 = pt(a, d);
        const p2 = pt(b, d);
        parts.push(<line key={`c${d}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={stroke} strokeWidth={0.5} strokeDasharray="4 3" />);
      }
    } else {
      const right = op.swingDirection === "right";
      parts.push(leaf(right ? b : a, right ? a : b, w, "l"));
    }
    return <g key={op.id}>{parts}</g>;
  });

  const objectsSvg = [...(project.objects || [])]
    .sort((a, b) => {
      const layer = (o: DesignObject) => (o.category === "decor" ? 3 : o.category === "wall_cabinet" ? 2 : 1);
      return layer(a) - layer(b);
    })
    .map((obj) => {
      const rot = (((obj.rotation || 0) % 360) + 360) % 360;
      const isRot = rot === 90 || rot === 270;
      const orth = rot % 90 === 0;
      const fw = orth && isRot ? obj.dimensions.depth : obj.dimensions.width;
      const fd = orth && isRot ? obj.dimensions.width : obj.dimensions.depth;
      const x = X(obj.position.x);
      const y = Y(obj.position.z);
      const w = fw * s;
      const d = fd * s;
      const cat = obj.category;
      // Wall-mounted pieces (uppers, hoods, wall ovens/micros) are above the
      // cut plane: dashed, unfilled, so what stands below stays visible.
      const above = cat === "wall_cabinet" || (cat === "appliance" && (obj.position.y || 0) >= 40);
      const sel = obj.id === selectedId;
      const stroke = sel ? SEL : cat === "decor" ? FAINT : INK;
      const tag = tagById.get(obj.id) || "";
      const abbr = cat === "appliance" ? applianceAbbr(obj.name) : "";
      const unrotW = obj.dimensions.width * s;
      const unrotD = obj.dimensions.depth * s;
      const cx = x + w / 2;
      const cy = y + d / 2;
      const body =
        cat === "wall" || cat === "pillar" ? (
          <rect x={x} y={y} width={w} height={d} fill={POCHE} stroke={INK} strokeWidth={0.8} />
        ) : (
          <rect
            x={orth ? x : cx - unrotW / 2}
            y={orth ? y : cy - unrotD / 2}
            width={orth ? w : unrotW}
            height={orth ? d : unrotD}
            fill={
              above || cat === "decor"
                ? "none"
                : cat === "appliance"
                  ? APPL_FILL
                  : isCabinetCat(cat)
                    ? CAB_FILL
                    : cat === "sink_faucet" || cat === "bath_fixture"
                      ? "white"
                      : "#efeeea"
            }
            stroke={stroke}
            strokeWidth={sel ? 2 : cat === "decor" || cat === "furniture" ? 0.6 : 1}
            strokeDasharray={above ? "5 3" : cat === "decor" ? "2 2" : undefined}
            transform={orth ? undefined : `rotate(${rot} ${cx} ${cy})`}
          />
        );
      const burners =
        abbr === "RANGE" || abbr === "CKTP"
          ? [0.3, 0.7].flatMap((fx) =>
              [0.3, 0.7].map((fy) => (
                <circle key={`${fx}-${fy}`} cx={x + w * fx} cy={y + d * fy} r={Math.min(w, d) * 0.12} fill="none" stroke={INK} strokeWidth={0.5} />
              )),
            )
          : null;
      const sinkBowl =
        cat === "sink_faucet" && w > 8 && d > 8 ? (
          <rect x={x + 2.5 * s} y={y + 2.5 * s} width={w - 5 * s} height={d - 5 * s} rx={2 * s} fill="none" stroke={INK} strokeWidth={0.5} />
        ) : null;
      const label = abbr || tag;
      const showLabel = cat !== "decor" && label && Math.min(w, d) >= 10 && w >= label.length * 5.4;
      // Uppers share their footprint with the base run below: label them in
      // the back part of the footprint and floor units in the front part.
      const labelY = above ? y + Math.min(d * 0.3, 9) + 2.5 : cy + 2.5 + (d > 22 ? d * 0.18 : 0);
      return (
        <g key={obj.id} style={{ cursor: "pointer" }} onClick={() => onSelect?.(obj.id)}>
          {body}
          {burners}
          {sinkBowl}
          {showLabel && (
            <text x={cx} y={labelY} fontSize={8.5} textAnchor="middle" fill={sel ? SEL : above ? MID : INK} fontWeight={700} style={HALO}>
              {label}
            </text>
          )}
        </g>
      );
    });

  // Opening chains along the outside of each wall.
  const chains = walls.flatMap((wall) => {
    const ops = (project.openings || []).filter((o) => o.wall === wall);
    if (ops.length === 0 || active[wall] === false) return [];
    const len = wallLength(wall, dims);
    const pts = new Set<number>([0, len]);
    for (const o of ops) {
      const a = Math.max(0, Math.min(len, o.offsetInches ?? 18));
      pts.add(a);
      pts.add(Math.min(len, a + (o.widthInches ?? 36)));
    }
    const sorted = [...pts].sort((p, q) => p - q);
    const segs = sorted.slice(1).map((b, i) => [sorted[i], b] as const).filter(([a, b]) => b - a >= 1);
    return segs.map(([a, b]) => {
      const key = `${wall}-${a}`;
      const label = formatFeetInches(b - a);
      if (wall === "north") return <HDim key={key} x1={X(a)} x2={X(b)} y={Y(-t) - 22} refY={Y(-t)} label={label} />;
      if (wall === "south") return <HDim key={key} x1={X(a)} x2={X(b)} y={Y(L + t) + 24} refY={Y(L + t)} label={label} />;
      if (wall === "west") return <VDim key={key} y1={Y(a)} y2={Y(b)} x={X(-t) - 22} refX={X(-t)} label={label} />;
      return <VDim key={key} y1={Y(a)} y2={Y(b)} x={X(W + t) + 24} refX={X(W + t)} label={label} />;
    });
  });

  const roomLabel = String(project.roomType || "kitchen").replace(/_/g, " ").toUpperCase();
  const areaSf = Math.round((W * L) / 144);
  // Room label + elevation marker go in the clear floor area nearest the
  // centre, never on an island or table. Block (paper units): 92 wide,
  // from 22 above to 60 below its anchor.
  const floorBoxes = (project.objects || [])
    .filter((o) => o.category !== "decor" && o.category !== "wall_cabinet" && !((o.position.y || 0) >= 40))
    .map((o) => {
      const r = (((o.rotation || 0) % 360) + 360) % 360;
      const swap = r === 90 || r === 270;
      return {
        x: o.position.x,
        z: o.position.z,
        w: swap ? o.dimensions.depth : o.dimensions.width,
        d: swap ? o.dimensions.width : o.dimensions.depth,
      };
    });
  const pad = 2;
  const candidates: { x: number; z: number; dist: number }[] = [];
  for (let gx = 0; gx <= W; gx += 3) {
    for (let gz = 0; gz <= L; gz += 3) {
      candidates.push({ x: gx, z: gz, dist: (gx - W / 2) ** 2 + (gz - L / 2) ** 2 });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);
  type Box = { x: number; z: number; w: number; d: number };
  /** Nearest-to-centre clear spot for a block (paper units around the anchor). */
  const findSpot = (halfWUnits: number, upUnits: number, downUnits: number, avoid: Box[]) => {
    const hw = halfWUnits / s;
    const up = upUnits / s;
    const down = downUnits / s;
    const ok = (cx: number, cz: number) =>
      cx - hw >= pad &&
      cx + hw <= W - pad &&
      cz - up >= pad &&
      cz + down <= L - pad &&
      avoid.every((b) => cx + hw + pad <= b.x || cx - hw - pad >= b.x + b.w || cz + down + pad <= b.z || cz - up - pad >= b.z + b.d);
    const c = candidates.find((p) => ok(p.x, p.z));
    return { spot: c ? { x: c.x, z: c.z } : null, box: (p: { x: number; z: number }): Box => ({ x: p.x - hw, z: p.z - up, w: 2 * hw, d: up + down }) };
  };
  const labelFind = findSpot(50, 22, 18, floorBoxes);
  const labelAt = labelFind.spot || { x: W / 2, z: L / 2 };
  const markerFind = findSpot(30, 30, 30, [...floorBoxes, labelFind.box(labelAt)]);
  const markerAt = markerFind.spot || { x: labelAt.x, z: Math.min(L - 30 / s, labelAt.z + 50 / s) };
  const ccx = X(labelAt.x);
  const ccy = Y(labelAt.z);
  const halo = HALO;
  // Elevation reference marker: drawings 2-5 look at N, E, S, W.
  const marker = { x: X(markerAt.x), y: Y(markerAt.z) };
  const markerDirs: { dx: number; dy: number; n: string }[] = [
    { dx: 0, dy: -1, n: "2" },
    { dx: 1, dy: 0, n: "3" },
    { dx: 0, dy: 1, n: "4" },
    { dx: -1, dy: 0, n: "5" },
  ];

  return (
    <g fontFamily={FONT}>
      {/* Floor, then walls (cut, solid poché) */}
      <rect x={X(0)} y={Y(0)} width={W * s} height={L * s} fill={FLOOR} />
      {walls.map((wall) => {
        if (active[wall] === false) return null;
        const [x, z, w, d] = wallRects[wall];
        return <rect key={wall} x={X(x)} y={Y(z)} width={w * s} height={d * s} fill={POCHE} stroke={INK} strokeWidth={1.2} />;
      })}
      {/* Interior face line on open sides */}
      {walls.map((wall) =>
        active[wall] === false ? (
          <line
            key={`open-${wall}`}
            x1={X(wall === "east" ? W : 0)}
            y1={Y(wall === "south" ? L : 0)}
            x2={X(wall === "west" ? 0 : W)}
            y2={Y(wall === "north" ? 0 : L)}
            stroke={FAINT}
            strokeWidth={0.8}
            strokeDasharray="8 4 2 4"
          />
        ) : null,
      )}
      {openingsSvg}
      {objectsSvg}

      {/* Room label */}
      <text x={ccx} y={ccy - 10} fontSize={15} fontWeight={800} textAnchor="middle" fill={BRAND} letterSpacing={1.4} style={halo}>
        {roomLabel}
      </text>
      <text x={ccx} y={ccy + 4} fontSize={9.5} fontWeight={600} textAnchor="middle" fill={INK} style={halo}>
        {formatFeetInches(W)} x {formatFeetInches(L)}
      </text>
      <text x={ccx} y={ccy + 16} fontSize={8.5} textAnchor="middle" fill={MID} style={halo}>
        {areaSf} SF · CLG {formatFeetInches(H)}
      </text>

      {/* Elevation marker */}
      <g>
        <circle cx={marker.x} cy={marker.y} r={8} fill="white" stroke={BRAND} strokeWidth={1.4} />
        {markerDirs.map(({ dx, dy, n }) => {
          const tip = [marker.x + dx * 15, marker.y + dy * 15];
          const b1 = [marker.x + dx * 8 - dy * 6, marker.y + dy * 8 + dx * 6];
          const b2 = [marker.x + dx * 8 + dy * 6, marker.y + dy * 8 - dx * 6];
          return (
            <g key={n}>
              <polygon points={`${tip.join(",")} ${b1.join(",")} ${b2.join(",")}`} fill={BRAND} />
              <text x={marker.x + dx * 24} y={marker.y + dy * 24 + 3.5} fontSize={9.5} fontWeight={800} textAnchor="middle" fill={BRAND} style={halo}>
                {n}
              </text>
            </g>
          );
        })}
      </g>

      {/* Dimensions */}
      {chains}
      <HDim x1={X(0)} x2={X(W)} y={Y(-t) - (hasChain("north") ? 46 : 24)} refY={Y(-t)} label={formatFeetInches(W)} />
      <VDim y1={Y(0)} y2={Y(L)} x={X(-t) - (hasChain("west") ? 46 : 24)} refX={X(-t)} label={formatFeetInches(L)} />

      {/* North arrow */}
      <g transform={`translate(${cell.x + cell.w - 38} ${cell.y + 42})`}>
        <circle r={16} fill="white" stroke={INK} strokeWidth={1} />
        <polygon points="0,-14 7,9 0,4 -7,9" fill={BRAND} />
        <polygon points="0,-14 0,4 -7,9" fill={INK} />
        <text y={-20} fontSize={10} fontWeight={800} textAnchor="middle" fill={INK}>
          N
        </text>
      </g>

      <DrawingTitle x={X(-t) - padL + 20} y={Y(L + t) + padB + 30} number="1" title="FLOOR PLAN" scaleLabel={scaleLabel} s={s} />
    </g>
  );
}

// ── Interior elevation ───────────────────────────────────────────────────
function Elevation({
  project,
  wall,
  number,
  cell,
  s,
  scaleLabel,
  tagById,
  selectedId,
  onSelect,
}: {
  project: Project;
  wall: WallSelection;
  number: string;
  cell: Cell;
  s: number;
  scaleLabel: string;
  tagById: Map<string, string>;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const dims = project.dimensions;
  const len = wallLength(wall, dims);
  const H = dims.heightInches || 108;
  const t = WALL_T;
  const items = itemsOnWall(project, wall);
  const isOpenWall = dims.activeWalls?.[wall] === false;

  // Drawing + dimensions + title composed as one block, centred in the cell.
  const padL = ELEV_PAD.l;
  const padR = ELEV_PAD.r;
  const blockW = (len + 2 * t) * s + padL + padR;
  const blockH = (H + 2 * SLAB_T) * s + ELEV_PAD.t + ELEV_PAD.b;
  const bx = cell.x + (cell.w - blockW) / 2;
  const by = cell.y + (cell.h - blockH) / 2;
  const ox = bx + padL + t * s;
  const floorY = by + ELEV_PAD.t + (H + SLAB_T) * s;
  const X = (u: number) => ox + u * s;
  const Y = (v: number) => floorY - v * s;

  // Countertop over base cabinets and dishwashers (adjacent runs merged).
  const counterUnits = items.filter(
    (it) =>
      it.kind === "object" &&
      (it.category === "base_cabinet" || it.category === "vanity" || (it.category === "appliance" && /dishwash/i.test(it.name))),
  );
  const counterTop = counterUnits.reduce((m, it) => Math.max(m, it.v + it.h), 0);
  const runs: { u: number; span: number }[] = [];
  for (const b of [...counterUnits].sort((a, c) => a.u - c.u)) {
    const last = runs[runs.length - 1];
    if (last && b.u <= last.u + last.span + 2) last.span = Math.max(last.span, b.u + b.span - last.u);
    else runs.push({ u: b.u, span: b.span });
  }
  const uppers = items.filter((it) => it.category === "wall_cabinet");
  const counterLevel = counterTop + 1.5;
  const upperBottom = uppers.length ? Math.min(...uppers.map((u) => u.v)) : 0;
  const splashTop = upperBottom > counterLevel + 4 ? Math.min(H, upperBottom) : Math.min(H, counterLevel + 4);

  const drawItem = (it: ElevItem) => {
    const x = X(it.u);
    const w = it.span * s;
    const y = Y(it.v + it.h);
    const h = it.h * s;
    const sel = it.id === selectedId;
    const stroke = sel ? SEL : INK;
    const sw = sel ? 1.6 : 0.9;
    const tag = tagById.get(it.id) || "";
    const parts: React.ReactNode[] = [];
    const doorSwing = (x0: number, x1: number, y0: number, y1: number, hingeLeft: boolean, key: string) => {
      const far = hingeLeft ? x1 : x0;
      const near = hingeLeft ? x0 : x1;
      parts.push(
        <polyline key={key} points={`${far},${y0} ${near},${(y0 + y1) / 2} ${far},${y1}`} fill="none" stroke={FAINT} strokeWidth={0.5} strokeDasharray="3 2" />,
      );
    };
    const doors = (x0: number, wIn: number, y0: number, y1: number, keyPrefix = "") => {
      const n = wIn >= 27 ? 2 : 1;
      const pw = (wIn * s) / n;
      for (let i = 0; i < n; i++) {
        const a = x0 + i * pw;
        const b = a + pw;
        if (i > 0) parts.push(<line key={`${keyPrefix}ds${i}`} x1={a} y1={y0} x2={a} y2={y1} stroke={stroke} strokeWidth={0.6} />);
        const hingeLeft = n === 1 ? true : i === 0;
        doorSwing(a, b, y0, y1, hingeLeft, `${keyPrefix}sw${i}`);
        const hx = hingeLeft ? b - 2 * s : a + 2 * s;
        parts.push(<line key={`${keyPrefix}h${i}`} x1={hx} y1={y0 + 3 * s} x2={hx} y2={Math.min(y1, y0 + 8 * s)} stroke={stroke} strokeWidth={1} />);
      }
    };

    if (it.kind === "opening") {
      parts.push(<rect key="f" x={x} y={y} width={w} height={h} fill={it.category === "window" ? "white" : DOOR_FILL} stroke={stroke} strokeWidth={sw} />);
      if (it.category === "window") {
        const i = 2 * s;
        const gw = w - 2 * i;
        const gh = h - 2 * i;
        parts.push(
          <rect key="sash" x={x + i} y={y + i} width={gw} height={gh} fill={GLASS} stroke={stroke} strokeWidth={0.6} />,
          <line key="g1" x1={x + i + gw * 0.12} y1={y + i + gh * 0.45} x2={x + i + gw * 0.3} y2={y + i + gh * 0.12} stroke="white" strokeWidth={1.4} />,
          <line key="g2" x1={x + i + gw * 0.58} y1={y + i + gh * 0.45} x2={x + i + gw * 0.76} y2={y + i + gh * 0.12} stroke="white" strokeWidth={1.4} />,
          <line key="mv" x1={x + w / 2} y1={y + i} x2={x + w / 2} y2={y + h - i} stroke={stroke} strokeWidth={0.8} />,
          <line key="sill" x1={x - 2 * s} y1={y + h} x2={x + w + 2 * s} y2={y + h} stroke={stroke} strokeWidth={1.4} />,
        );
      } else if (it.category !== "cased_opening" && it.category !== "pass_through") {
        const leaves = it.category === "door" ? 1 : 2;
        const lw = w / leaves;
        for (let k = 0; k < leaves; k++) {
          const lx = x + k * lw;
          const i = 2.5 * s;
          parts.push(<rect key={`p${k}`} x={lx + i} y={y + i} width={lw - 2 * i} height={h - i} fill="white" stroke={stroke} strokeWidth={0.6} />);
          const pi = 4 * s;
          const pw2 = lw - 2 * i - 2 * pi;
          if (pw2 > 4) {
            parts.push(
              <rect key={`pu${k}`} x={lx + i + pi} y={y + i + pi} width={pw2} height={h * 0.38} fill="none" stroke={FAINT} strokeWidth={0.5} />,
              <rect key={`pl${k}`} x={lx + i + pi} y={y + h * 0.5} width={pw2} height={h * 0.42} fill="none" stroke={FAINT} strokeWidth={0.5} />,
            );
          }
          const knobX = leaves === 1 ? (it.op?.swingDirection === "right" ? lx + 4 * s : lx + lw - 4 * s) : k === 0 ? lx + lw - 3 * s : lx + 3 * s;
          parts.push(<circle key={`k${k}`} cx={knobX} cy={Y(36)} r={Math.max(1.2, 1.2 * s)} fill={stroke} />);
        }
      } else {
        parts.push(<line key="cx" x1={x} y1={y} x2={x + w} y2={y + h} stroke={FAINT} strokeWidth={0.4} strokeDasharray="4 3" />);
      }
    } else if (isCabinetCat(it.category)) {
      parts.push(<rect key="box" x={x} y={y} width={w} height={h} fill={CAB_FILL} stroke={stroke} strokeWidth={sw} />);
      const floorUnit = it.category !== "wall_cabinet" && it.v < 2;
      const toe = floorUnit ? 4 : 0;
      if (toe) {
        parts.push(<rect key="toe" x={x + 0.5} y={Y(it.v + toe)} width={w - 1} height={toe * s} fill={TOE_FILL} stroke="none" />);
        parts.push(<line key="toel" x1={x} y1={Y(it.v + toe)} x2={x + w} y2={Y(it.v + toe)} stroke={stroke} strokeWidth={0.6} />);
      }
      const drawer = it.category === "base_cabinet" || it.category === "island_cabinet" || it.category === "vanity" ? 6.5 : 0;
      if (drawer && it.h > 20) {
        const dy = Y(it.v + it.h - drawer);
        parts.push(<line key="dr" x1={x} y1={dy} x2={x + w} y2={dy} stroke={stroke} strokeWidth={0.6} />);
        parts.push(<line key="drh" x1={x + w / 2 - 3 * s} y1={(y + dy) / 2} x2={x + w / 2 + 3 * s} y2={(y + dy) / 2} stroke={stroke} strokeWidth={1} />);
        doors(x, it.span, dy, Y(it.v + toe));
      } else if (it.category === "tall_cabinet") {
        const split = Y(it.v + toe + (it.h - toe) * 0.45);
        parts.push(<line key="ts" x1={x} y1={split} x2={x + w} y2={split} stroke={stroke} strokeWidth={0.6} />);
        doors(x, it.span, y, split, "top-");
        doors(x, it.span, split, Y(it.v + toe), "bot-");
      } else {
        doors(x, it.span, y, Y(it.v + toe));
      }
    } else if (it.category === "appliance") {
      const abbr = applianceAbbr(it.name);
      if (abbr === "HOOD") {
        const neckW = w * 0.38;
        const canopyTop = y + h * 0.45;
        parts.push(
          <rect key="neck" x={x + (w - neckW) / 2} y={Y(H)} width={neckW} height={canopyTop - Y(H)} fill={APPL_FILL} stroke={stroke} strokeWidth={0.7} />,
          <polygon key="canopy" points={`${x + (w - neckW) / 2},${canopyTop} ${x + (w + neckW) / 2},${canopyTop} ${x + w},${y + h} ${x},${y + h}`} fill={APPL_FILL} stroke={stroke} strokeWidth={sw} />,
        );
      } else {
        parts.push(<rect key="box" x={x} y={y} width={w} height={h} fill={APPL_FILL} stroke={stroke} strokeWidth={sw} />);
        if (abbr === "REF") {
          const fz = y + h * 0.62;
          parts.push(<line key="rf" x1={x} y1={fz} x2={x + w} y2={fz} stroke={stroke} strokeWidth={0.6} />);
          if (it.span >= 30) parts.push(<line key="rv" x1={x + w / 2} y1={y} x2={x + w / 2} y2={fz} stroke={stroke} strokeWidth={0.6} />);
        } else if (abbr === "DW" || abbr === "OVEN" || abbr === "RANGE" || abbr === "MW") {
          const hy = y + Math.min(h * 0.18, 5 * s);
          parts.push(<line key="ah" x1={x + w * 0.15} y1={hy} x2={x + w * 0.85} y2={hy} stroke={stroke} strokeWidth={1.1} />);
          if (abbr === "OVEN" || abbr === "RANGE") {
            parts.push(<rect key="win" x={x + w * 0.2} y={hy + 4 * s} width={w * 0.6} height={Math.max(2, h * 0.35)} fill="#3b4250" stroke={stroke} strokeWidth={0.5} />);
          }
        }
      }
      if (w >= abbr.length * 5) {
        parts.push(
          <text key="ab" x={x + w / 2} y={y + h * 0.84} fontSize={8} fontWeight={700} textAnchor="middle" fill={stroke} style={HALO}>
            {abbr}
          </text>,
        );
      }
    } else {
      parts.push(
        <rect key="box" x={x} y={y} width={w} height={h} fill="none" stroke={it.category === "decor" ? FAINT : stroke} strokeWidth={0.6} strokeDasharray={it.category === "decor" ? "2 2" : undefined} />,
      );
    }
    if (tag && it.category !== "appliance" && it.category !== "decor" && w >= tag.length * 6 && h >= 12) {
      const ty = it.kind === "opening" ? y + 10 : y + h / 2 + 3.5;
      parts.push(
        <text key="tag" x={x + w / 2} y={ty} fontSize={8.5} fontWeight={700} textAnchor="middle" fill={stroke} style={HALO}>
          {tag}
        </text>,
      );
    }
    if (it.kind === "opening") return <g key={it.id}>{parts}</g>;
    return (
      <g key={it.id} style={{ cursor: "pointer" }} onClick={() => onSelect?.(it.id)}>
        {parts}
      </g>
    );
  };

  // Bottom chain: floor-standing units and doors.
  const floorItems = items.filter((it) => it.v < 12 && it.category !== "decor");
  const pts = new Set<number>([0, len]);
  for (const it of floorItems) {
    pts.add(Math.max(0, Math.min(len, it.u)));
    pts.add(Math.max(0, Math.min(len, it.u + it.span)));
  }
  const chainPts = [...pts].sort((a, b) => a - b);
  const chain = chainPts
    .slice(1)
    .map((b, i) => [chainPts[i], b] as const)
    .filter(([a, b]) => b - a >= 1);

  // Left height chain: floor, counter, upper bottom, upper top, ceiling.
  const levels = new Set<number>([0, H]);
  if (counterTop > 0) levels.add(Math.min(H, counterTop + 1.5));
  if (uppers.length) {
    levels.add(Math.min(...uppers.map((u) => u.v)));
    levels.add(Math.min(H, Math.max(...uppers.map((u) => u.v + u.h))));
  }
  const lv = [...levels].sort((a, b) => a - b);
  const heightChain = lv.slice(1).map((b, i) => [lv[i], b] as const).filter(([a, b]) => b - a >= 1);

  const titles: Record<WallSelection, string> = {
    north: "NORTH ELEVATION",
    east: "EAST ELEVATION",
    south: "SOUTH ELEVATION",
    west: "WEST ELEVATION",
  };

  return (
    <g fontFamily={FONT}>
      {/* Floor & ceiling slabs, cut end walls */}
      <rect x={X(-t)} y={Y(0)} width={(len + 2 * t) * s} height={SLAB_T * s} fill={POCHE} stroke={INK} strokeWidth={1} />
      <rect x={X(-t)} y={Y(H + SLAB_T)} width={(len + 2 * t) * s} height={SLAB_T * s} fill={POCHE} stroke={INK} strokeWidth={1} />
      <rect x={X(-t)} y={Y(H)} width={t * s} height={H * s} fill={POCHE} stroke={INK} strokeWidth={1.2} />
      <rect x={X(len)} y={Y(H)} width={t * s} height={H * s} fill={POCHE} stroke={INK} strokeWidth={1.2} />
      <rect
        x={X(0)}
        y={Y(H)}
        width={len * s}
        height={H * s}
        fill="white"
        stroke={INK}
        strokeWidth={isOpenWall ? 0.6 : 1.2}
        strokeDasharray={isOpenWall ? "8 4 2 4" : undefined}
      />
      {isOpenWall && (
        <text x={X(len / 2)} y={Y(H / 2)} fontSize={9} textAnchor="middle" fill={MID}>
          OPEN SIDE (NO WALL)
        </text>
      )}
      {/* Tiled backsplash behind each counter run */}
      {!isOpenWall &&
        runs.map((r) => (
          <rect
            key={`bs-${r.u}`}
            x={X(r.u)}
            y={Y(splashTop)}
            width={r.span * s}
            height={(splashTop - counterLevel) * s}
            fill="url(#arch-tile)"
            stroke={FAINT}
            strokeWidth={0.5}
          />
        ))}
      {items.map(drawItem)}
      {runs.map((r) => (
        <rect
          key={`ct-${r.u}`}
          x={X(r.u) - 1 * s}
          y={Y(counterTop + 1.5)}
          width={(r.span + 2) * s}
          height={1.5 * s}
          fill={COUNTER}
          stroke={INK}
          strokeWidth={0.8}
        />
      ))}
      {!isOpenWall && items.length === 0 && (
        <text x={X(len / 2)} y={Y(H / 2)} fontSize={8} textAnchor="middle" fill={FAINT}>
          NO ITEMS ON THIS WALL
        </text>
      )}

      {/* Dimensions */}
      {chain.length > 1 &&
        chain.map(([a, b]) => <HDim key={`c${a}`} x1={X(a)} x2={X(b)} y={Y(0) + SLAB_T * s + 16} label={formatFeetInches(b - a)} />)}
      <HDim x1={X(0)} x2={X(len)} y={Y(0) + SLAB_T * s + 34} refY={Y(0) + SLAB_T * s} label={formatFeetInches(len)} />
      {heightChain.map(([a, b]) => (
        <VDim key={`v${a}`} y1={Y(a)} y2={Y(b)} x={X(-t) - 16} refX={X(-t)} label={formatFeetInches(b - a)} />
      ))}
      <VDim y1={Y(0)} y2={Y(H)} x={X(len + t) + 18} refX={X(len + t)} label={`CLG ${formatFeetInches(H)}`} />

      <DrawingTitle x={bx + 6} y={Y(0) + SLAB_T * s + 80} number={number} title={titles[wall]} scaleLabel={scaleLabel} s={s} />
    </g>
  );
}

// ── Sheet view ───────────────────────────────────────────────────────────
export function ArchitecturalSheetView({ selectedObjectId, onSelectObject, zoomAction, onScaleChange }: ArchitecturalSheetViewProps) {
  const { project } = useProject();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const { tagById } = useMemo(
    () => buildSchedule(project.objects || [], project.openings || []),
    [project.objects, project.openings],
  );

  const dims = project.dimensions;
  const W = dims.widthInches || 168;
  const L = dims.lengthInches || 144;
  const H = dims.heightInches || 108;
  // One scale for all four elevations, the largest standard scale that fits.
  const elevScale = useMemo(() => {
    const availW = ELEV_W - 24 - ELEV_PAD.l - ELEV_PAD.r;
    const availH = ELEV_H - 30 - ELEV_PAD.t - ELEV_PAD.b;
    return pickArchitecturalScale(Math.min(availW / (Math.max(W, L) + 2 * WALL_T), availH / (H + 2 * SLAB_T)));
  }, [W, L, H]);

  const setZoomLevel = useCallback((z: number) => setZoom(Math.max(0.5, Math.min(4, z))), []);

  // Bottom-toolbar zoom buttons: apply each new action once (during render,
  // so no effect-driven re-render).
  const [handledZoomActionId, setHandledZoomActionId] = useState(zoomAction?.id);
  if (zoomAction && zoomAction.id !== handledZoomActionId) {
    setHandledZoomActionId(zoomAction.id);
    setZoomLevel(zoomAction.type === "fit" ? 1 : zoom * (zoomAction.type === "in" ? 1.2 : 1 / 1.2));
  }

  // Report zoom changes (not the initial value: this view stays mounted
  // while the 2D/3D views own the zoom read-out).
  const reportedZoomRef = useRef(zoom);
  useEffect(() => {
    if (reportedZoomRef.current === zoom) return;
    reportedZoomRef.current = zoom;
    onScaleChange?.(Math.round(zoom * 100));
  }, [zoom, onScaleChange]);

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoomLevel(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  };

  const elevations: { wall: WallSelection; number: string; cell: Cell }[] = [
    { wall: "north", number: "2", cell: { x: ELEV_X, y: FRAME.y, w: ELEV_W, h: ELEV_H } },
    { wall: "east", number: "3", cell: { x: ELEV_X + ELEV_W, y: FRAME.y, w: ELEV_W, h: ELEV_H } },
    { wall: "south", number: "4", cell: { x: ELEV_X, y: FRAME.y + ELEV_H, w: ELEV_W, h: ELEV_H } },
    { wall: "west", number: "5", cell: { x: ELEV_X + ELEV_W, y: FRAME.y + ELEV_H, w: ELEV_W, h: ELEV_H } },
  ];

  return (
    <div className="relative h-full w-full bg-slate-200/70">
      <div
        ref={scrollRef}
        className={`absolute inset-0 overflow-auto p-4 ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        onWheel={onWheel}
        onMouseDown={(e) => {
          if (zoom <= 1 || !scrollRef.current) return;
          dragRef.current = { x: e.clientX, y: e.clientY, left: scrollRef.current.scrollLeft, top: scrollRef.current.scrollTop };
        }}
        onMouseMove={(e) => {
          const d = dragRef.current;
          if (!d || !scrollRef.current) return;
          scrollRef.current.scrollLeft = d.left - (e.clientX - d.x);
          scrollRef.current.scrollTop = d.top - (e.clientY - d.y);
        }}
        onMouseUp={() => (dragRef.current = null)}
        onMouseLeave={() => (dragRef.current = null)}
      >
        <div className="mx-auto" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, minWidth: 320 }}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full drop-shadow-md"
            role="img"
            aria-label="Architectural drawings: floor plan and interior elevations"
            onClick={(e) => {
              if (e.target === e.currentTarget) onSelectObject?.(null);
            }}
          >
            <defs>
              <pattern id="arch-tile" width="12" height="6" patternUnits="userSpaceOnUse">
                <rect width="12" height="6" fill="#f4f6f9" />
                <path d="M0 0.25H12M0 3.25H12M6 0.25V3.25M0 3.25V6M12 3.25V6" stroke="#c9d0da" strokeWidth="0.5" fill="none" />
              </pattern>
            </defs>
            <rect x={0} y={0} width={SHEET_W} height={SHEET_H} fill="white" />
            <rect x={14} y={14} width={SHEET_W - 28} height={SHEET_H - 28} fill="none" stroke={INK} strokeWidth={0.5} />
            <rect x={FRAME.x} y={FRAME.y} width={FRAME.w} height={FRAME.h} fill="none" stroke={INK} strokeWidth={2} />
            {/* Cell dividers */}
            <line x1={ELEV_X} y1={FRAME.y} x2={ELEV_X} y2={FRAME.y + FRAME.h} stroke={INK} strokeWidth={1} />
            <line x1={ELEV_X + ELEV_W} y1={FRAME.y} x2={ELEV_X + ELEV_W} y2={FRAME.y + FRAME.h} stroke={INK} strokeWidth={0.6} />
            <line x1={ELEV_X} y1={FRAME.y + ELEV_H} x2={FRAME.x + FRAME.w} y2={FRAME.y + ELEV_H} stroke={INK} strokeWidth={0.6} />

            <FloorPlan project={project} cell={PLAN_CELL} tagById={tagById} selectedId={selectedObjectId} onSelect={onSelectObject} />
            {elevations.map((e) => (
              <Elevation
                key={e.wall}
                project={project}
                wall={e.wall}
                number={e.number}
                cell={e.cell}
                s={elevScale.s}
                scaleLabel={elevScale.label}
                tagById={tagById}
                selectedId={selectedObjectId}
                onSelect={onSelectObject}
              />
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
