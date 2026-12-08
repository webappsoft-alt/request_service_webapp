/**
 * Centralized Tool Registry
 *
 * Every supported Luma AI operation is registered here with:
 *   - unique name
 *   - description
 *   - Zod validation schema
 *   - standardized handler
 *   - post-execution verification hook
 */

import { z } from "zod";
import { ToolArgSchemas, type ToolName } from "./schemas";
import { executeValidatedAction, type ActionDispatcherContext } from "../action-registry";

export interface StandardizedToolResult {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
  requiresConfirmation?: boolean;
  verified?: boolean;
  /** Short text for the user (toasts); `message` is written for the model. */
  userMessage?: string;
}

export interface ProjectPreSnapshot {
  objectCount: number;
  openingCount: number;
  widthInches: number;
  lengthInches: number;
  heightInches: number;
  objectIds: string[];
  objectPositions?: Record<string, { x: number; y: number; z: number }>;
}

export interface RegisteredTool {
  name: ToolName;
  description: string;
  schema: z.ZodTypeAny;
  destructive?: boolean;
  silent?: boolean;
  execute: (
    args: Record<string, unknown>,
    ctx: ActionDispatcherContext
  ) => Promise<StandardizedToolResult>;
  verify?: (
    pre: ProjectPreSnapshot,
    args: Record<string, unknown>,
    ctx: ActionDispatcherContext,
    result: StandardizedToolResult
  ) => boolean;
}

export function capturePreSnapshot(project: any): ProjectPreSnapshot {
  return {
    objectCount: Array.isArray(project?.objects) ? project.objects.length : 0,
    openingCount: Array.isArray(project?.openings) ? project.openings.length : 0,
    widthInches: Number(project?.dimensions?.widthInches ?? 168),
    lengthInches: Number(project?.dimensions?.lengthInches ?? 144),
    heightInches: Number(project?.dimensions?.heightInches ?? 108),
    objectIds: Array.isArray(project?.objects) ? project.objects.map((o: any) => o.id) : [],
    objectPositions: Array.isArray(project?.objects)
      ? Object.fromEntries(
          project.objects.map((o: any) => [
            o.id,
            { x: o.position?.x ?? 0, y: o.position?.y ?? 0, z: o.position?.z ?? 0 },
          ]),
        )
      : {},
  };
}

const currentObjectIds = (ctx: any): string[] =>
  Array.isArray(ctx?.project?.objects) ? ctx.project.objects.map((o: any) => o.id) : [];

/** True when at least one object id exists now that did not exist before. */
function objectsWereAdded(pre: ProjectPreSnapshot, ctx: any): boolean {
  const before = new Set(pre.objectIds);
  return currentObjectIds(ctx).some((id) => !before.has(id));
}

/** True when the object with `id` now has a different position than before. */
function objectMoved(pre: ProjectPreSnapshot, ctx: any, id: string | undefined): boolean {
  if (!id) return false;
  const before = pre.objectPositions?.[id];
  const now = Array.isArray(ctx?.project?.objects) ? ctx.project.objects.find((o: any) => o.id === id) : undefined;
  if (!before || !now?.position) return false;
  return before.x !== now.position.x || before.y !== (now.position.y ?? 0) || before.z !== now.position.z;
}

/** True when at least one object that existed before is now gone. */
function objectsWereRemoved(pre: ProjectPreSnapshot, ctx: any): boolean {
  const now = new Set(currentObjectIds(ctx));
  return pre.objectIds.some((id) => !now.has(id));
}

const TOOL_METADATA: Record<
  ToolName,
  {
    description: string;
    destructive?: boolean;
    silent?: boolean;
    verify?: RegisteredTool["verify"];
  }
> = {
  apply_kitchen_layout: {
    description: "Apply a kitchen floor plan layout preset",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onApplyLayout),
  },
  create_or_resize_room: {
    description: "Create, enclose, or resize room dimensions",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onUpdateDimensions),
  },
  add_suite_preset: {
    description: "Place a full pre-configured room suite",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onAddMultipleObjects),
  },
  add_catalog_object: {
    description: "Add a catalog item, including decor on an existing surface, to the canvas",
    // Real check: the room must actually contain a new object afterwards.
    verify: (pre, _args, ctx, res) =>
      res.success &&
      (/^Skipped/.test(res.message || "") ||
        objectsWereAdded(pre, ctx) ||
        // An existing stranded item was moved onto the requested surface instead.
        (/^Moved the existing .*\[id:([^\]]+)\]/.test(res.message || "") &&
          objectMoved(pre, ctx, /\[id:([^\]]+)\]/.exec(res.message || "")?.[1]))),
  },
  arrange_table_seating: {
    description: "Arrange catalog chairs around an existing dining table",
    verify: (_pre, _args, ctx, res) =>
      res.success && Boolean(ctx.onUpdateObject || ctx.onAddMultipleObjects),
  },
  move_object: {
    description: "Move, resize, or rotate a placed object",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onUpdateObject),
  },
  update_object: {
    description: "Update position, dimensions, or rotation of a placed object",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onUpdateObject),
  },
  customize_object: {
    description: "Customize finish color, cabinet door theme, countertop, hardware, appliance/fixture style, or duplicate/split an object",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onUpdateObject || ctx.onApplyMaterials),
  },
  select_object: {
    description: "Select a placed object on the canvas",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onSelectObject),
  },
  add_wall_opening: {
    description: "Add a door or window to a perimeter wall",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onAddOpening),
  },
  manage_opening: {
    description: "Update or delete an existing door or window opening",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onUpdateOpening || ctx.onDeleteOpening),
  },
  apply_materials_palette: {
    description: "Apply wall, floor, ceiling, countertop, or cabinet finishes",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onApplyMaterials),
  },
  set_viewport_mode: {
    description: "Change 2D/3D/Split view or camera/history controls",
    silent: true,
    verify: (_pre, _args, _ctx, res) => res.success,
  },
  show_catalog_shelf: {
    description: "Open the visual catalog drawer for a category",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.openCatalogShelf),
  },
  clear_room: {
    description: "Clear all objects from the canvas",
    destructive: true,
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onClearRoom),
  },
  delete_object: {
    description: "Remove a placed object from the canvas",
    destructive: true,
    // Real check: at least one object must actually be gone afterwards.
    verify: (pre, _args, ctx, res) => res.success && objectsWereRemoved(pre, ctx),
  },
  undo_redo: {
    description: "Undo or redo the most recent design change(s) from the editor history",
    verify: (_pre, _args, _ctx, res) => res.success,
  },
  toggle_wall: {
    description: "Toggle a single perimeter wall active/inactive",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onToggleWall),
  },
  navigate_studio_tab: {
    description: "Switch between Design, Materials, Quotes, Client Review, Notes, and CRM tabs",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onSelectTab),
  },
  apply_template: {
    description: "Apply a full room design template",
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onApplyTemplate),
  },
  set_3d_camera: {
    description: "Move 3D camera to room center, corners, wall sides, or adjust perspective height",
    silent: true,
    verify: (_pre, _args, ctx, res) => res.success && Boolean(ctx.onMoveCamera3D),
  },
  validate_design: {
    description: "Run clearance, collision, opening conflict, and parametric bounds validation",
    verify: (_pre, _args, _ctx, res) => res.success,
  },
  generate_design_image: {
    description: "Generate or iteratively refine a custom design image in chat",
    verify: (_pre, _args, _ctx, res) => res.success,
  },
  apply_generated_image: {
    description: "Save or apply the active generated image to the 2D/3D design",
    verify: (_pre, _args, _ctx, res) => res.success,
  },
};

export const TOOL_REGISTRY: Record<ToolName, RegisteredTool> = (
  Object.keys(ToolArgSchemas) as ToolName[]
).reduce((acc, name) => {
  const meta = TOOL_METADATA[name];
  acc[name] = {
    name,
    description: meta.description,
    schema: ToolArgSchemas[name],
    destructive: meta.destructive,
    silent: meta.silent,
    verify: meta.verify,
    execute: async (args, ctx) => {
      const res = await executeValidatedAction(name, args, ctx);
      return {
        success: res.success,
        message: res.message,
        requiresConfirmation: res.requiresConfirmation,
        userMessage: res.userMessage,
      };
    },
  };
  return acc;
}, {} as Record<ToolName, RegisteredTool>);

export function getTool(name: string): RegisteredTool | undefined {
  return TOOL_REGISTRY[name as ToolName];
}

export function listRegisteredTools(): RegisteredTool[] {
  return Object.values(TOOL_REGISTRY);
}

