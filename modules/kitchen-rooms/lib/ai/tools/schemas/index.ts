/**
 * Centralized Zod schemas for all Luma AI tool arguments.
 * Single source of truth — used by both Realtime and fallback pipelines.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared enums
// ---------------------------------------------------------------------------

export const WallEnum = z.enum(["north", "south", "east", "west", "left", "right", "top", "bottom"]);
export const CardinalWall = z.enum(["north", "south", "east", "west"]);

export const FloorMaterialEnum = z.enum([
  "hardwood_oak",
  "walnut",
  "herringbone",
  "marble_calacatta",
  "slate_hex",
  "terrazzo",
  "checkerboard",
  "polished_concrete",
]);

export const WallDesignEnum = z.enum([
  "paint",
  "subway_tile",
  "slat_wood",
  "shiplap",
  "brick",
  "marble_slab",
  "venetian_plaster",
]);

export const CeilingDesignEnum = z.enum([
  "smooth_white",
  "coffered_beams",
  "timber_beams",
  "shiplap_wood",
  "tray_cove",
  "slat_wood_ceiling",
]);

export const CountertopEnum = z.enum([
  "quartz",
  "granite",
  "marble",
  "butcher_block",
  "terrazzo",
  "concrete",
]);

export const LayoutTypeEnum = z.enum(["l_shape", "u_shape", "galley", "single", "island"]);

export const SuiteTypeEnum = z.enum([
  "master_bathroom",
  "standard_kitchen",
  "galley_kitchen",
  "l_shape_kitchen",
]);

export const CatalogShelfEnum = z.enum([
  "templates",
  "kitchen_templates",
  "bathroom_templates",
  "layouts",
  "walls",
  "wall_designs",
  "wall_colors",
  "wall_suites",
  "flooring",
  "ceiling",
  "chimneys",
  "wall_cabinets",
  "base_cabinets",
  "cabinet_finishes",
  "cabinet_colors",
  "cabinet_themes",
  "countertops",
  "hardware",
  "appliances",
  "sinks",
  "bathroom",
  "chairs",
  "tables",
  "dining_sets",
  "furniture",
  "decor",
  "decor_wall_art",
  "decor_plants",
  "decor_vases",
  "decor_tabletop",
  "decor_kitchen",
  "decor_mirrors",
  "decor_shelves",
  "decor_rugs",
  "item_customizer",
  "doors",
  "windows",
  "doors_windows",
]);

export const ViewportModeEnum = z.enum(["2d", "3d", "split"]);

export const ViewportActionEnum = z.enum([
  "zoom_in",
  "zoom_out",
  "fit",
  "toggle_lighting",
  "toggle_ceiling",
  "toggle_autorotate",
  "undo",
  "redo",
]);

export const OpeningTypeEnum = z.enum(["window", "door", "sliding_door", "cased_opening"]);

export const StudioTabEnum = z.enum(["design", "materials", "quotes", "review", "notes", "crm"]);

export const CameraPositionEnum = z.enum([
  "center",
  "inside",
  "outside",
  "north",
  "south",
  "east",
  "west",
  "north_east",
  "north_west",
  "south_east",
  "south_west",
  "next_corner",
  "top_down",
]);

export const CameraHeightPresetEnum = z.enum([
  "floor",
  "low",
  "counter",
  "eye_level",
  "high",
  "ceiling",
  "bird_eye",
]);

export const Set3DCameraSchema = z.object({
  position: CameraPositionEnum.optional(),
  vantage: z.enum(["inside", "outside"]).optional(),
  heightPreset: CameraHeightPresetEnum.optional(),
  heightDelta: z.enum(["higher", "lower"]).optional(),
  heightInches: z.number().min(6).max(240).optional(),
  heightFeet: z.number().min(0.5).max(20).optional(),
  lookAtWall: CardinalWall.optional(),
});

// ---------------------------------------------------------------------------
// Tool schemas
// ---------------------------------------------------------------------------

export const ApplyKitchenLayoutSchema = z.object({
  layoutType: LayoutTypeEnum,
});

export const CreateOrResizeRoomSchema = z.object({
  widthInches: z.number().min(60).max(720).optional(),
  lengthInches: z.number().min(60).max(720).optional(),
  widthFeet: z.number().min(5).max(60).optional(),
  lengthFeet: z.number().min(5).max(60).optional(),
  heightInches: z.number().min(84).max(240).optional(),
  encloseAllWalls: z.boolean().optional(),
});

export const AddSuitePresetSchema = z.object({
  suiteType: SuiteTypeEnum,
  preferredWall: CardinalWall.optional().default("north"),
});

export const AddCatalogObjectSchema = z.object({
  catalogId: z.string().optional(),
  wall: WallEnum.optional(),
  besideWindow: z.boolean().optional(),
  windowSide: z.enum(["before", "after"]).optional(),
  quantity: z.number().int().min(1).max(20).optional(),
  arrangement: z.enum(["both_sides"]).optional(),
  fillWall: z.boolean().optional(),
  fillSpace: z.boolean().optional(),
  direction: z.string().optional(),
  itemType: z
    .enum([
      "cabinet",
      "wall_cabinet",
      "base_cabinet",
      "tall_cabinet",
      "island",
      "appliance",
      "sink",
      "vanity",
      "tub",
      "shower",
      "toilet",
      "chair",
      "table",
      "furniture",
      "decor",
    ])
    .optional(),
  catalogIds: z.array(z.string()).optional(),
  name: z.string().optional(),
  preferredWall: CardinalWall.optional(),
  targetSurface: z.enum(["table", "island", "countertop"]).optional(),
  surfaceObjectId: z.string().optional(),
  placement: z.enum(["center"]).optional(),
  /** Room corner, any spelling/order: "north_west", "east north", "NE", "top left". */
  corner: z.string().optional(),
  // Range hood / chimney placement
  centerOn: z.enum(["wall", "wall_cabinets", "range"]).optional(),
  positionAlongWallInches: z.number().min(0).max(1200).optional(),
  keepWallCabinets: z.boolean().optional(),
  elevationInches: z.number().min(0).max(144).optional(),
});

const ItemTransformFields = {
  wall: WallEnum.optional(),
  corner: z.string().optional(),
  targetSurface: z.enum(["table", "island", "countertop"]).optional(),
  surfaceObjectId: z.string().optional(),
  besideWindow: z.boolean().optional(),
  windowSide: z.enum(["before", "after"]).optional(),
  scaleFactor: z.number().min(0.1).max(3).optional(),
  rotation: z.number().min(0).max(360).optional(),
  rotateByDegrees: z.number().min(-360).max(360).optional(),
  widthInches: z.number().min(6).max(240).optional(),
  heightInches: z.number().min(6).max(144).optional(),
  depthInches: z.number().min(6).max(120).optional(),
};

const ItemStyleFields = {
  finishColor: z.string().optional(),
  resetColor: z.boolean().optional(),
  doorStyle: z.string().optional(),
  countertopDesign: z.string().optional(),
  countertopEdge: z.enum(["square", "waterfall", "beveled", "bullnose", "ogee"]).optional(),
  hardwareStyle: z.enum(["modern_bar", "traditional_knob", "cup_pull", "handleless_j", "none"]).optional(),
  hardwareFinish: z.enum(["brass", "matte_black", "chrome", "nickel"]).optional(),
  applianceStyle: z.string().optional(),
  sinkStyle: z.string().optional(),
  faucetStyle: z.string().optional(),
  faucetFinish: z.string().optional(),
  bathStyle: z.string().optional(),
  decorStyle: z.string().optional(),
  elevationY: z.number().min(0).max(120).optional(),
  nudgeX: z.number().min(-120).max(120).optional(),
  nudgeZ: z.number().min(-120).max(120).optional(),
  applyToAllCabinets: z.boolean().optional(),
  cabinetTypes: z.array(z.enum(["base", "upper", "tall", "island", "vanity"])).min(1).optional(),
  duplicate: z.boolean().optional(),
  separateDiningSet: z.boolean().optional(),
  doorsCount: z.number().min(0).max(6).optional(),
  drawersCount: z.number().min(0).max(6).optional(),
  shelfCount: z.number().min(0).max(8).optional(),
  toeKickHeightInches: z.number().min(0).max(8).optional(),
  fillerLeftInches: z.number().min(0).max(6).optional(),
  fillerRightInches: z.number().min(0).max(6).optional(),
  hingeSide: z.enum(["left", "right", "double"]).optional(),
  endPanelLeft: z.boolean().optional(),
  endPanelRight: z.boolean().optional(),
};

export const MoveObjectSchema = z.object({
  targetName: z.string().min(1),
  ...ItemTransformFields,
  ...ItemStyleFields,
});

export const UpdateObjectSchema = z.object({
  targetName: z.string().min(1),
  ...ItemTransformFields,
  ...ItemStyleFields,
});

export const CustomizeObjectSchema = z.object({
  targetName: z.string().optional().default("selected"),
  avoidOpenings: z.boolean().optional(),
  ...ItemTransformFields,
  ...ItemStyleFields,
});

export const SelectObjectSchema = z.object({
  targetName: z.string().min(1),
});

export const AddWallOpeningSchema = z.object({
  type: OpeningTypeEnum,
  wall: CardinalWall,
  widthInches: z.number().min(18).max(144).optional(),
  heightInches: z.number().min(24).max(120).optional(),
  sillHeightInches: z.number().min(0).max(96).optional(),
  offsetInches: z.number().min(0).max(600).optional(),
  centered: z.boolean().optional(),
  name: z.string().optional(),
});

export const ManageOpeningSchema = z.object({
  action: z.enum(["update", "delete"]).optional().default("update"),
  openingId: z.string().optional(),
  wall: CardinalWall.optional(),
  type: OpeningTypeEnum.optional(),
  widthInches: z.number().min(18).max(144).optional(),
  heightInches: z.number().min(24).max(120).optional(),
  sillHeightInches: z.number().min(0).max(96).optional(),
  offsetInches: z.number().min(0).max(600).optional(),
});

export const ApplyMaterialsPaletteSchema = z.object({
  wallDesign: WallDesignEnum.optional(),
  targetWall: CardinalWall.optional(),
  countertopMaterial: CountertopEnum.optional(),
  countertopDesign: z.string().optional(),
  countertop: z
    .object({ material: CountertopEnum.optional(), color: z.string().optional() })
    .optional(),
  floorMaterial: FloorMaterialEnum.optional(),
  flooringMaterial: FloorMaterialEnum.optional(),
  floorDesign: z.string().optional(),
  flooring: z
    .union([
      FloorMaterialEnum,
      z.object({
        material: FloorMaterialEnum.optional(),
        id: z.string().optional(),
        name: z.string().optional(),
        color: z.string().optional(),
      }),
    ])
    .optional(),
  ceilingDesign: CeilingDesignEnum.optional(),
  ceilingMaterial: z.string().optional(),
  ceiling: z
    .union([
      CeilingDesignEnum,
      z.object({
        design: CeilingDesignEnum.optional(),
        id: z.string().optional(),
        name: z.string().optional(),
        color: z.string().optional(),
      }),
    ])
    .optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{3,8}$/)
    .optional(),
  colorName: z.string().optional(),
  color: z.string().optional(),
  cabinetFinish: z
    .union([
      z.string(),
      z.object({
        id: z.string().optional(),
        name: z.string().optional(),
        color: z.string().optional(),
        type: z.enum(["paint", "wood_stain", "wood", "metal"]).optional(),
      }),
    ])
    .optional(),
  cabinetColor: z.string().optional(),
  cabinetDoorStyle: z.string().optional(),
  hardwareStyle: z.enum(["gold-bar", "gold-pull", "matte-black", "nickel"]).optional(),
  backsplashMaterial: z.enum(["subway_tile", "herringbone", "slab_quartz", "slat_wood"]).optional(),
  wallCurveWall: CardinalWall.optional(),
  wallCurveBowInches: z.number().min(-48).max(48).optional(),
  wallPaint: z
    .object({ design: z.string().optional(), color: z.string().optional() })
    .optional(),
  wall: CardinalWall.optional(),
  wallName: CardinalWall.optional(),
  wall_design: z.string().optional(),
  design: z.string().optional(),
});

export const SetViewportModeSchema = z.object({
  mode: ViewportModeEnum.optional(),
  action: ViewportActionEnum.optional(),
});

export const DecorTypeEnum = z.enum([
  "decor_wall_art",
  "decor_plants",
  "decor_vases",
  "decor_tabletop",
  "decor_kitchen",
  "decor_mirrors",
  "decor_shelves",
  "decor_rugs",
]);

export const ShowCatalogShelfSchema = z.object({
  category: CatalogShelfEnum,
  /** Several decor types at once ("show paintings and plants"). */
  decorTypes: z.array(DecorTypeEnum).optional(),
});

export const ClearRoomSchema = z.object({
  confirmed: z.boolean().optional().default(false),
});

export const DeleteObjectSchema = z
  .object({
    targetName: z.string().optional(),
    objectIds: z.array(z.string()).optional(),
    category: z
      .enum([
        "hood",
        "wall_cabinet",
        "base_cabinet",
        "tall_cabinet",
        "any_cabinet",
        "island",
        "appliance",
        "sink",
        "furniture",
        "decor",
      ])
      .optional(),
    wall: WallEnum.optional(),
    overlapsObjectId: z.string().optional(),
    all: z.boolean().optional(),
  })
  .refine(
    (v) => Boolean(v.targetName?.trim() || v.objectIds?.length || v.category || v.overlapsObjectId),
    { message: "Provide objectIds, category, overlapsObjectId or targetName." },
  );

export const UndoRedoSchema = z.object({
  action: z.enum(["undo", "redo"]),
  steps: z.number().int().min(1).max(10).optional().default(1),
});

export const ToggleWallSchema = z.object({
  wall: CardinalWall,
});

export const NavigateStudioTabSchema = z.object({
  tab: StudioTabEnum,
});

export const ApplyTemplateSchema = z.object({
  templateId: z.string().optional().default("this"),
  replaceExisting: z.boolean().optional(),
});

export const ValidateDesignSchema = z.object({});

export const GenerateDesignImageSchema = z.object({
  prompt: z.string().min(1).max(1000),
  itemType: z.string().max(80).optional(),
  editPrevious: z.boolean().optional(),
  title: z.string().max(80).optional(),
  count: z.number().int().min(1).max(10).optional(),
  items: z
    .array(
      z.object({
        prompt: z.string().min(1).max(1000),
        itemType: z.string().min(1).max(80),
        title: z.string().max(80).optional(),
        count: z.number().int().min(1).max(10),
      }),
    )
    .max(4)
    .optional(),
});

export const ApplyGeneratedImageSchema = z.object({
  target: z.enum(["ceiling", "countertop", "flooring", "wall", "backsplash", "door", "window", "cabinet", "room", "save_only"]),
  wall: z.enum(["north", "south", "east", "west", "all"]).optional(),
  saveToUploads: z.boolean().optional().default(true),
  imageId: z.string().optional(),
  openingId: z.string().optional(),
  option: z.number().int().min(1).max(4).optional(),
});

export const ArrangeTableSeatingSchema = z.object({
  tableTarget: z.string().optional(),
  chairCatalogId: z.string().optional(),
  quantity: z.number().int().min(1).max(12).optional(),
});

// ---------------------------------------------------------------------------
// Discriminated union of all tool args (for type-safe dispatch)
// ---------------------------------------------------------------------------

export const ToolArgSchemas = {
  apply_kitchen_layout: ApplyKitchenLayoutSchema,
  create_or_resize_room: CreateOrResizeRoomSchema,
  add_suite_preset: AddSuitePresetSchema,
  add_catalog_object: AddCatalogObjectSchema,
  arrange_table_seating: ArrangeTableSeatingSchema,
  move_object: MoveObjectSchema,
  update_object: UpdateObjectSchema,
  customize_object: CustomizeObjectSchema,
  select_object: SelectObjectSchema,
  add_wall_opening: AddWallOpeningSchema,
  manage_opening: ManageOpeningSchema,
  apply_materials_palette: ApplyMaterialsPaletteSchema,
  set_viewport_mode: SetViewportModeSchema,
  show_catalog_shelf: ShowCatalogShelfSchema,
  clear_room: ClearRoomSchema,
  delete_object: DeleteObjectSchema,
  undo_redo: UndoRedoSchema,
  toggle_wall: ToggleWallSchema,
  navigate_studio_tab: NavigateStudioTabSchema,
  apply_template: ApplyTemplateSchema,
  set_3d_camera: Set3DCameraSchema,
  validate_design: ValidateDesignSchema,
  generate_design_image: GenerateDesignImageSchema,
  apply_generated_image: ApplyGeneratedImageSchema,
} as const;

export type ToolName = keyof typeof ToolArgSchemas;

export type ToolArgs<T extends ToolName> = z.infer<(typeof ToolArgSchemas)[T]>;

/**
 * Validate tool arguments via Zod and return a typed result.
 * Returns `{ success, data }` on pass, `{ success, error }` on fail.
 */
export function validateToolArgs<T extends ToolName>(
  toolName: T,
  rawArgs: unknown
): { success: true; data: ToolArgs<T> } | { success: false; error: string } {
  const schema = ToolArgSchemas[toolName];
  if (!schema) {
    return { success: false, error: `Unknown tool: ${toolName}` };
  }

  const result = (schema as z.ZodTypeAny).safeParse(rawArgs);
  if (!result.success) {
    const msg = result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
    return { success: false, error: msg };
  }

  return { success: true, data: result.data as ToolArgs<T> };
}

/**
 * Lenient validation — preserves extra LLM-generated fields via passthrough
 * while strictly validating typed parameters, enums, and dimension bounds.
 */
export function safeValidateToolArgs(
  toolName: string,
  rawArgs: unknown
): { success: true; data: Record<string, unknown> } | { success: false; error: string } {
  const name = toolName as ToolName;
  const schema = ToolArgSchemas[name];
  if (!schema) return { success: false, error: `Unknown tool: ${toolName}` };

  const result = (schema as z.ZodObject<any>).passthrough().safeParse(rawArgs);
  if (!result.success) {
    const msg = result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
    return { success: false, error: msg };
  }
  return { success: true, data: result.data };
}
