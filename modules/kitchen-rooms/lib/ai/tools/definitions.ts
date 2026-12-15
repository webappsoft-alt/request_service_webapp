/**
 * Canonical OpenAI tool definitions for Luma AI.
 *
 * Single source of truth — imported by:
 *   - app/api/ai/realtime-session/route.ts  (Realtime tools array)
 *   - app/api/ai/assistant/route.ts          (GPT-4o fallback tools array)
 *
 * When you add or change a tool, update it HERE ONLY.
 */

export const LUMA_TOOLS: Array<Record<string, unknown>> = [
  {
    type: "function",
    name: "apply_kitchen_layout",
    description:
      "Applies an architectural kitchen layout preset (L-Shape, U-Shape, Galley/H-Shape, Single Wall, or Island).",
    parameters: {
      type: "object",
      properties: {
        layoutType: {
          type: "string",
          enum: ["l_shape", "u_shape", "galley", "single", "island"],
          description: "Kitchen layout type to apply",
        },
      },
      required: ["layoutType"],
    },
  },
  {
    type: "function",
    name: "create_or_resize_room",
    description:
      "Resize room dimensions (width, length) or enclose room with perimeter walls. Use whenever the user asks to resize the room, change width, change length, or make room X by Y. Dimensions can be in feet (e.g. 14′ = 168 in) or inches.",
    parameters: {
      type: "object",
      properties: {
        widthInches: {
          type: "number",
          description: "Width in inches (e.g. 192 for 16 feet, 168 for 14 feet, 144 for 12 feet)",
        },
        lengthInches: {
          type: "number",
          description: "Length in inches (e.g. 192 for 16 feet, 168 for 14 feet, 144 for 12 feet)",
        },
        widthFeet: { type: "number", description: "Width in feet (e.g. 16, 14, 12, 18)" },
        lengthFeet: { type: "number", description: "Length in feet (e.g. 16, 14, 12, 18)" },
        heightInches: {
          type: "number",
          description: "Ceiling height in inches (default 108)",
        },
        encloseAllWalls: { type: "boolean", description: "Set all 4 boundary walls active" },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "add_suite_preset",
    description: "Places a full pre-configured architectural room suite along walls.",
    parameters: {
      type: "object",
      properties: {
        suiteType: {
          type: "string",
          enum: ["master_bathroom", "standard_kitchen", "galley_kitchen", "l_shape_kitchen"],
          description: "Room suite type to place",
        },
        preferredWall: {
          type: "string",
          enum: ["north", "south", "east", "west"],
          description: "Target wall placement",
        },
      },
      required: ["suiteType"],
    },
  },
  {
    type: "function",
    name: "add_catalog_object",
    description:
      "Adds an exact catalog item to the room. Match the user's item type; never substitute cabinetry for decor. A request for a table without chairs means add only a standalone table, not a dining set. Place a standalone table at the room center unless the user specifies a wall. For wall art, pass the target wall. For two wall decorations requested on both sides, use quantity: 2 and arrangement: 'both_sides'. For tabletop decor, use targetSurface to place it on an existing table, island, or countertop. For a room corner ('northwest corner', 'east north corner') pass corner.",
    parameters: {
      type: "object",
      properties: {
        catalogId: {
          type: "string",
          description:
            "Catalog ID, SKU, or item name (e.g. 'base-standard-36', 'wall-standard-30', 'vanity-double-60', 'appliance-fridge-36')",
        },
        catalogIds: {
          type: "array",
          items: { type: "string" },
          description:
            "Use instead of catalogId to add SEVERAL DIFFERENT item types in one call, all with the same wall/fillWall/quantity settings. Example: user asks for base AND wall (upper) cabinets on the north wall -> catalogIds ['base-standard-36','wall-standard-36'], wall 'north', fillWall true.",
        },
        wall: {
          type: "string",
          enum: ["north", "south", "east", "west", "left", "right", "top", "bottom"],
          description: "Wall alignment (left=west, right=east, top=north, bottom=south)",
        },
        corner: {
          type: "string",
          enum: ["north_west", "north_east", "south_west", "south_east"],
          description:
            "Room corner. Use whenever the user names a corner in ANY word order: 'northwest'/'north-west'/'west north' = north_west, 'east north'/'NE'/'top right' = north_east, 'south west'/'bottom left' = south_west, 'south east'/'bottom right' = south_east. The tool places the item deterministically in that corner without overlaps (floor items stand in the corner facing into the room; wall art / upper cabinets hang on the corner's north or south wall unless wall is also given; tables bring chairs). Never invent x/z coordinates for corners.",
        },
        centerOn: {
          type: "string",
          enum: ["wall", "wall_cabinets", "range"],
          description: "Range hoods/chimneys only: center the hood on the wall (default), over the run of upper cabinets on that wall, or over the range.",
        },
        positionAlongWallInches: {
          type: "number",
          description: "Range hoods/chimneys only: exact center point of the hood measured along the wall in inches.",
        },
        keepWallCabinets: {
          type: "boolean",
          description: "Range hoods/chimneys only: by default, upper (wall) cabinets overlapping the hood are removed automatically so nothing clashes. Set true only if the user explicitly wants to keep them.",
        },
        quantity: {
          type: "number",
          description: "Number of units to place side-by-side along the wall (default 1, e.g. 2, 3, 4)",
        },
        arrangement: {
          type: "string",
          enum: ["both_sides"],
          description:
            "For exactly two wall decorations, position one on each side of the wall center, avoiding occupied space and openings.",
        },
        besideWindow: {
          type: "boolean",
          description: "When adding wall art beside a window, place it in clear space next to the window without covering the opening.",
        },
        windowSide: {
          type: "string",
          enum: ["before", "after"],
          description: "Preferred side along the wall when placing art beside a window.",
        },
        fillWall: {
          type: "boolean",
          description: "Set true when the user wants to fill an entire wall/side with cabinets or units",
        },
        fillSpace: {
          type: "boolean",
          description: "Set true when the user wants to fill available open floor/countertop space in the room with multiple items (e.g. decoration pieces)",
        },
        direction: {
          type: "string",
          description: "Directional target for placement (e.g. left, right, north, south)",
        },
        itemType: {
          type: "string",
          enum: [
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
          ],
        },
        targetSurface: {
          type: "string",
          enum: ["table", "island", "countertop"],
          description:
            "For decor or accessories explicitly requested on a surface, choose the existing target surface (for example, 'table' for a fruit bowl on the dining table). The item rests flush on the surface top. If the same item already exists but is not resting on a surface, it is moved there instead of duplicated.",
        },
        surfaceObjectId: {
          type: "string",
          description: "Exact [id:...] of the table/island/counter to place the item on (when there is more than one).",
        },
        placement: {
          type: "string",
          enum: ["center"],
          description:
            "Set to center when the user explicitly requests the room center or wants a standalone table placed away from the walls.",
        },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "move_object",
    description:
      "Moves, resizes, or rotates an existing placed item on the canvas (supports wall movement, width/height/depth changes, or rotation). Moving a TABLE to a wall/side keeps a deterministic layout: on the east/west side its long axis runs North–South with chairs on its east and west sides; on the north/south side its long axis runs East–West with chairs on its north and south sides. Its chairs and anything resting on it move with it. To put an existing item (e.g. a fruit bowl) ON a table/island/countertop, use targetSurface (and surfaceObjectId for a specific one). To move an item into a room corner pass corner.",
    parameters: {
      type: "object",
      properties: {
        targetName: {
          type: "string",
          description:
            "Name, location, or reference ('it', 'Base Cabinet 36\"', 'vanity', 'fridge') of object to update/move",
        },
        wall: {
          type: "string",
          enum: ["north", "south", "east", "west", "left", "right", "top", "bottom"],
          description: "Target wall direction",
        },
        corner: {
          type: "string",
          enum: ["north_west", "north_east", "south_west", "south_east"],
          description:
            "Room corner. Use whenever the user names a corner in ANY word order: 'northwest'/'north-west'/'west north' = north_west, 'east north'/'NE'/'top right' = north_east, 'south west'/'bottom left' = south_west, 'south east'/'bottom right' = south_east. The tool places the item deterministically in that corner without overlaps (floor items stand in the corner facing into the room; wall art / upper cabinets hang on the corner's north or south wall unless wall is also given; tables bring chairs). Never invent x/z coordinates for corners.",
        },
        widthInches: { type: "number", description: "New width in inches" },
        heightInches: { type: "number", description: "New height in inches" },
        depthInches: { type: "number", description: "New depth in inches" },
        scaleFactor: {
          type: "number",
          description:
            "Uniformly resize all dimensions by a multiplier; use 0.9 to make an item 10% smaller or 1.1 to make it 10% larger.",
        },
        rotation: { type: "number", description: "ABSOLUTE final rotation angle in degrees (0-360). For 'rotate it 90 degrees' use rotateByDegrees instead." },
        rotateByDegrees: { type: "number", description: "RELATIVE turn added to the current rotation, e.g. 90 for 'rotate it 90 degrees', -90 for 'turn it back 90', 180 to flip. Multiples of 90 keep wall items flush." },
        besideWindow: {
          type: "boolean",
          description: "Move wall art beside a window while preserving its current elevation.",
        },
        windowSide: {
          type: "string",
          enum: ["before", "after"],
          description: "Preferred side along the wall when moving art beside a window.",
        },
        targetSurface: {
          type: "string",
          enum: ["table", "island", "countertop"],
          description: "Place the existing item flush on top of this kind of surface (e.g. move a floating fruit bowl onto the table).",
        },
        surfaceObjectId: {
          type: "string",
          description: "Exact [id:...] of the table/island/counter to place the item on.",
        },
      },
      required: ["targetName"],
    },
  },
  {
    type: "function",
    name: "arrange_table_seating",
    description:
      "Arrange the catalog dining chairs around one existing table, on its two LONG sides (e.g. a North–South table gets chairs on its east and west sides, each facing the table). Repositions nearby misplaced chairs and adds only missing seats. If chairs don't fit where the table is (e.g. it is against a wall), the table is shifted to the nearest spot where everything fits. If multiple tables exist, pass tableTarget with the table's id.",
    parameters: {
      type: "object",
      properties: {
        tableTarget: {
          type: "string",
          description: "ID or name of the existing table to arrange seating around.",
        },
        chairCatalogId: {
          type: "string",
          description: "Catalog ID for the dining chair style requested by the user.",
        },
        quantity: {
          type: "integer",
          description: "Optional explicit total number of chairs requested.",
        },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "select_object",
    description: "Selects an existing placed object on the canvas so follow-up commands operate on it.",
    parameters: {
      type: "object",
      properties: {
        targetName: {
          type: "string",
          description: "Name or description of placed object to select",
        },
      },
      required: ["targetName"],
    },
  },
  {
    type: "function",
    name: "customize_object",
    description:
      "Full Property Inspector control over any selected or placed item: resize it, change its 3D finish color/swatch, cabinet door style (shaker, slab, fluted, glass_inset, raised_panel, handleless), countertop & edge (waterfall, beveled, bullnose, ogee, square), hardware pull & finish, appliance/sink/faucet/bath/decor model style, elevation, nudge, duplicate, separate dining set, or apply style to all cabinets.",
    parameters: {
      type: "object",
      properties: {
        targetName: {
          type: "string",
          description: "Object name, category, or 'selected'/'it' for the active selected item",
        },
        finishColor: {
          type: "string",
          description: "Hex code or swatch name (e.g. 'Midnight Blue', 'Coastal Sage', 'Warm Linen', '#1E293B')",
        },
        resetColor: {
          type: "boolean",
          description: "Reset custom item color back to room cabinet theme",
        },
        doorStyle: {
          type: "string",
          enum: ["shaker", "slab", "fluted", "glass_inset", "raised_panel", "handleless"],
          description: "Cabinet/vanity door design theme",
        },
        countertopDesign: {
          type: "string",
          enum: ["calacatta_gold", "carrara_marble", "nero_marquina", "butcher_block", "terrazzo", "concrete_slate", "emerald_quartzite"],
        },
        countertopEdge: {
          type: "string",
          enum: ["square", "waterfall", "beveled", "bullnose", "ogee"],
        },
        hardwareStyle: {
          type: "string",
          enum: ["modern_bar", "traditional_knob", "cup_pull", "handleless_j", "none"],
        },
        hardwareFinish: {
          type: "string",
          enum: ["brass", "matte_black", "chrome", "nickel"],
        },
        applianceStyle: {
          type: "string",
          description: "Fridge/range/hood/dishwasher/microwave style ID (e.g. matte_black, retro_vintage, curved_glass_hood, pro_gas, induction_glass)",
        },
        sinkStyle: {
          type: "string",
          enum: ["double_undermount", "apron_front", "single_basin", "prep_sink"],
        },
        faucetStyle: {
          type: "string",
          enum: ["gooseneck", "commercial_spring", "bridge", "minimalist_l"],
        },
        faucetFinish: {
          type: "string",
          enum: ["chrome", "matte_black", "brass", "nickel"],
        },
        bathStyle: {
          type: "string",
          description: "Bathtub, shower, or toilet style ID (e.g. clawfoot, black_grid, smart_bidet)",
        },
        decorStyle: {
          type: "string",
          enum: ["abstract", "landscape", "bauhaus", "terracotta", "ceramic_white"],
        },
        elevationY: { type: "number", description: "Height above floor in inches (0-120)" },
        scaleFactor: {
          type: "number",
          description:
            "Uniformly resize the selected item by a multiplier; use 0.9 for 10% smaller or 1.1 for 10% larger.",
        },
        nudgeX: { type: "number", description: "Shift left (-) or right (+) along X in inches" },
        nudgeZ: { type: "number", description: "Shift forward (+) or back (-) along Z in inches" },
        applyToAllCabinets: {
          type: "boolean",
          description: "Apply finishColor/doorStyle/hardware/countertop across all placed cabinets/vanities",
        },
        cabinetTypes: {
          type: "array",
          items: { type: "string", enum: ["base", "upper", "tall", "island", "vanity"] },
          description:
            "Apply the style change to EVERY placed cabinet of these types only (e.g. [\"base\"] for \"all base cabinets\", [\"base\",\"upper\",\"tall\"] for \"the cabinets but not the island\"). Use instead of targetName whenever the user means a group of cabinets.",
        },
        avoidOpenings: {
          type: "boolean",
          description: "Shift/reposition cabinets on the target wall so they do not cover or overlap any window or door opening",
        },
        wall: {
          type: "string",
          enum: ["north", "south", "east", "west"],
          description: "Target wall when adjusting cabinets around openings",
        },
        duplicate: { type: "boolean", description: "Duplicate this item next to itself" },
        separateDiningSet: { type: "boolean", description: "Split a dining set into individual table + chairs" },
        doorsCount: { type: "number", description: "Parametric cabinet door count (0-6)" },
        drawersCount: { type: "number", description: "Parametric cabinet drawer count (0-6)" },
        shelfCount: { type: "number", description: "Parametric internal shelf count (0-8)" },
        toeKickHeightInches: { type: "number", description: "Toe kick height in inches (0-8)" },
        fillerLeftInches: { type: "number", description: "Left filler strip width in inches (0-6)" },
        fillerRightInches: { type: "number", description: "Right filler strip width in inches (0-6)" },
        hingeSide: { type: "string", enum: ["left", "right", "double"] },
        endPanelLeft: { type: "boolean" },
        endPanelRight: { type: "boolean" },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "add_wall_opening",
    description: "Adds a window or door to a specified perimeter wall. Doors must always be grounded at floor level (sill height 0).",
    parameters: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["window", "door", "sliding_door", "cased_opening"], description: "Type of opening: door, window, sliding_door, or cased_opening. Doors are always placed on the ground." },
        wall: { type: "string", enum: ["north", "south", "east", "west"], description: "Which perimeter wall to place the opening on" },
        widthInches: { type: "number", description: "Width in inches (default: 36 for doors, 48 for windows)" },
        heightInches: { type: "number", description: "Height in inches (default: 84 for doors, 48 for windows)" },
        sillHeightInches: { type: "number", description: "Sill height in inches above floor (always 0 for doors; typically 36-40 for windows)" },
        centered: { type: "boolean", description: "Center the opening on the wall (\"centered on the south wall\", \"in the middle of the wall\")" },
        offsetInches: {
          type: "number",
          description:
            "Distance in inches from the wall's start to the opening's near edge: from the west end on north/south walls, from the north end on east/west walls. Omit to auto-place.",
        },
      },
      required: ["type", "wall"],
    },
  },
  {
    type: "function",
    name: "manage_opening",
    description: "Updates dimensions/position or deletes an existing window or door on a wall.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["update", "delete"] },
        wall: { type: "string", enum: ["north", "south", "east", "west"] },
        type: { type: "string", enum: ["window", "door", "sliding_door", "cased_opening"] },
        widthInches: { type: "number" },
        heightInches: { type: "number" },
        sillHeightInches: { type: "number" },
        offsetInches: { type: "number" },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "toggle_wall",
    description: "Toggles visibility/presence of a single perimeter wall (north, south, east, or west).",
    parameters: {
      type: "object",
      properties: {
        wall: { type: "string", enum: ["north", "south", "east", "west"] },
      },
      required: ["wall"],
    },
  },
  {
    type: "function",
    name: "apply_materials_palette",
    description:
      "Applies procedural finishes: wall paint/tiles, floor design, ceiling design, cabinet finish, or countertop stone.",
    parameters: {
      type: "object",
      properties: {
        wallDesign: {
          type: "string",
          enum: ["paint", "subway_tile", "slat_wood", "shiplap", "brick", "marble_slab", "venetian_plaster"],
        },
        targetWall: {
          type: "string",
          enum: ["north", "south", "east", "west"],
          description: "Specific wall to apply finish to; omit for all walls",
        },
        countertopMaterial: {
          type: "string",
          enum: ["quartz", "granite", "marble", "butcher_block", "terrazzo", "concrete"],
          description: "Generic countertop material. Prefer countertopDesign when the user names a specific stone.",
        },
        countertopDesign: {
          type: "string",
          enum: ["calacatta_gold", "carrara_marble", "nero_marquina", "butcher_block", "terrazzo", "concrete_slate", "emerald_quartzite", "pure_white_quartz"],
          description: "Named countertop finish for ALL countertops in the room (e.g. 'make the countertops calacatta gold').",
        },
        floorMaterial: {
          type: "string",
          enum: [
            "hardwood_oak",
            "walnut",
            "herringbone",
            "marble_calacatta",
            "slate_hex",
            "terrazzo",
            "checkerboard",
            "polished_concrete",
          ],
          description: "Flooring design pattern or material",
        },
        flooringMaterial: {
          type: "string",
          enum: [
            "hardwood_oak",
            "walnut",
            "herringbone",
            "marble_calacatta",
            "slate_hex",
            "terrazzo",
            "checkerboard",
            "polished_concrete",
          ],
          description: "Flooring design pattern or material (alias for floorMaterial)",
        },
        ceilingDesign: {
          type: "string",
          enum: [
            "smooth_white",
            "coffered_beams",
            "timber_beams",
            "shiplap_wood",
            "tray_cove",
            "slat_wood_ceiling",
          ],
          description: "Architectural ceiling design preset",
        },
        cabinetFinish: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            color: { type: "string" },
            type: { type: "string", enum: ["paint", "wood_stain", "wood", "metal"] },
          },
        },
        colorHex: { type: "string", description: "Hex color code e.g. #FFFFFF (can be applied alone onto the active wall design)" },
        colorName: { type: "string", description: "Optional color name e.g. 'sage green', 'charcoal', 'navy', 'white'" },
        cabinetColor: { type: "string", description: "Room-wide cabinet swatch color name or hex (e.g. 'Midnight Blue', 'Coastal Sage', 'White Oak')" },
        cabinetDoorStyle: { type: "string", enum: ["shaker", "slab", "fluted", "glass_inset", "raised_panel", "handleless"], description: "Room-wide cabinet door design style" },
        hardwareStyle: { type: "string", enum: ["gold-bar", "gold-pull", "matte-black", "nickel"], description: "Room-wide cabinet hardware pull/finish" },
        backsplashMaterial: { type: "string", enum: ["subway_tile", "herringbone", "slab_quartz", "slat_wood"], description: "Room backsplash tile style" },
        wallCurveWall: { type: "string", enum: ["north", "south", "east", "west"], description: "Perimeter wall to bow/curve" },
        wallCurveBowInches: { type: "number", description: "Curvature bow in inches (-48 to 48, 0 = straight)" },
      },
    },
  },
  {
    type: "function",
    name: "set_viewport_mode",
    description: "Silently changes camera perspective or viewport mode.",
    parameters: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["2d", "3d", "split"] },
        action: {
          type: "string",
          enum: [
            "zoom_in",
            "zoom_out",
            "fit",
            "toggle_lighting",
            "toggle_ceiling",
            "toggle_autorotate",
            "undo",
            "redo",
          ],
        },
      },
    },
  },
  {
    type: "function",
    name: "set_3d_camera",
    description:
      "Moves the 3D camera inside the room (e.g. room center), to any corner or wall side, top-down view, or adjusts perspective height (eye level, counter height, bird's eye, raise/lower, or exact feet/inches).",
    parameters: {
      type: "object",
      properties: {
        position: {
          type: "string",
          enum: [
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
          ],
          description:
            "Target camera position: 'center'/'inside' stands inside the middle of the room; 'north_east'/'north_west'/'south_east'/'south_west'/'next_corner' views from room corners; 'north'/'south'/'east'/'west' views from that room side; 'top_down' is overhead.",
        },
        vantage: {
          type: "string",
          enum: ["inside", "outside"],
          description:
            "Optional: 'inside' places the camera inside the room; 'outside' frames the room from exterior cutaway.",
        },
        heightPreset: {
          type: "string",
          enum: ["floor", "low", "counter", "eye_level", "high", "ceiling", "bird_eye"],
          description: "Preset vertical perspective height.",
        },
        heightDelta: {
          type: "string",
          enum: ["higher", "lower"],
          description: "Raise or lower the current camera perspective height.",
        },
        heightInches: {
          type: "number",
          description: "Exact perspective height in inches (6 to 240).",
        },
        heightFeet: {
          type: "number",
          description: "Exact perspective height in feet (e.g. 5.5 for eye level, 3 for counter, 8 for high).",
        },
        lookAtWall: {
          type: "string",
          enum: ["north", "south", "east", "west"],
          description: "When inside the room, rotate gaze toward this wall.",
        },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "show_catalog_shelf",
    description:
      "Opens the visual catalog shelf filtered precisely to what the user asked for: 'templates' (curated full kitchen & bathroom room design templates — ALWAYS use this when user asks to show room design, room templates, or full room designs, NEVER 'flooring'), 'kitchen_templates' (curated kitchen room templates), 'bathroom_templates' (curated bathroom room templates), 'doors' (interior & exterior door designs like Shaker, French glass, Barn, Slat, Slider, Colonial), 'windows' (architectural window designs like Casement, Colonial grid, Picture, Crittall, Transom, Bay), 'doors_windows' (both doors and windows), 'base_cabinets' (base cabinet designs / 'show cabinet design'), 'wall_cabinets' (upper cabinet designs), 'cabinet_finishes' (cabinet swatch colors + door themes together), 'cabinet_colors' (ONLY cabinet finish swatch colors), 'cabinet_themes' (ONLY cabinet door styles/themes like Shaker, Fluted, Slab, Glass, Raised Panel, Handleless — only when user asks for cabinet door design/theme), 'countertops' (stone/wood countertops & edge profiles), 'hardware' (pull styles & finishes), 'item_customizer' (inspector options for the currently selected item), 'chairs' (ONLY chairs/stools), 'tables' (ONLY tables), 'dining_sets' (table+chair sets), 'wall_designs' (ONLY architectural wall textures, NO colors), 'wall_colors' (ONLY wall paint colors, NO textures), 'wall_suites' (coordinated palettes), 'walls' (all wall options), 'flooring', 'ceiling', 'layouts', 'appliances', 'sinks', 'bathroom', 'furniture'. DECOR — always use the most specific decor shelf the user named, never the whole 'decor' shelf: 'decor_wall_art' (paintings, pictures, canvas, wall art, prints), 'decor_plants' (plants, trees, bonsai, herbs, greenery), 'decor_vases' (vases, flowers, urns), 'decor_tabletop' (fruit bowls, centerpieces, candles, serving/cutting boards), 'decor_kitchen' (cookware, pot racks, spice carousel, canisters, utensil crocks), 'decor_mirrors' (mirrors), 'decor_shelves' (wall/display shelves), 'decor_rugs' (rugs, runners). Use 'decor' ONLY when the user asks for decor/decorations in general. For several decor types at once pass decorTypes.",
    parameters: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: [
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
            "doors",
            "windows",
            "doors_windows",
            "item_customizer",
          ],
        },
        decorTypes: {
          type: "array",
          items: {
            type: "string",
            enum: [
              "decor_wall_art",
              "decor_plants",
              "decor_vases",
              "decor_tabletop",
              "decor_kitchen",
              "decor_mirrors",
              "decor_shelves",
              "decor_rugs",
            ],
          },
          description:
            "Only when the user asks for SEVERAL decor types at once (e.g. 'show paintings and plants' -> ['decor_wall_art','decor_plants']). For one type use category instead.",
        },
      },
      required: ["category"],
    },
  },
  {
    type: "function",
    name: "apply_template",
    description:
      "Replaces the current room with a curated template (dimensions, openings, finishes and layout) in the same project; undo restores the previous room. If the room already has items the call is refused unless replaceExisting is true: only set it after the user explicitly asked for a new layout/template or confirmed replacing their items.",
    parameters: {
      type: "object",
      properties: {
        replaceExisting: {
          type: "boolean",
          description: "Required (true) when the room already has items: the user explicitly wants them replaced by the template.",
        },
        templateId: {
          type: "string",
          enum: [
            "kitchen-l-island",
            "kitchen-u-shape-chef",
            "kitchen-single-dining",
            "bath-master-suite",
            "bath-guest-full",
            "bath-powder-room",
          ],
          description: "Template ID to load",
        },
      },
      required: ["templateId"],
    },
  },
  {
    type: "function",
    name: "navigate_studio_tab",
    description: "Switches between studio workspace tabs (Design, Materials, Quotes, Client Review, Notes, CRM).",
    parameters: {
      type: "object",
      properties: {
        tab: {
          type: "string",
          enum: ["design", "materials", "quotes", "review", "notes", "crm"],
        },
      },
      required: ["tab"],
    },
  },
  {
    type: "function",
    name: "clear_room",
    description:
      "Clears every object, door and window and turns all walls off (blank slate). Destructive: calling it only ASKS the user to confirm on screen; the room is cleared after the user confirms. Never claim the room was cleared from this call alone.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function",
    name: "undo_redo",
    description:
      "Undo or redo the user's most recent design change(s) using the real editor history. Use for 'undo', 'undo that', 'go back', 'revert the last change', 'redo', 'bring it back'. Never imitate an undo by calling other tools.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["undo", "redo"] },
        steps: { type: "number", description: "How many changes to undo/redo (default 1, max 10)." },
      },
      required: ["action"],
    },
  },
  {
    type: "function",
    name: "delete_object",
    description:
      "Removes placed items. ALWAYS prefer objectIds using the [id:...] values from the current room state. Use category + wall to remove a group (e.g. all upper cabinets on the north wall). Use overlapsObjectId to remove items that collide with another object (e.g. upper cabinets behind a chimney hood: category 'wall_cabinet', overlapsObjectId '<hood id>'). Upper cabinets are kind 'wall_cabinet'; lower cabinets are 'base_cabinet' — never confuse them. If the result says 'Ambiguous', call again with exact objectIds.",
    parameters: {
      type: "object",
      properties: {
        objectIds: {
          type: "array",
          items: { type: "string" },
          description: "Exact ids of the items to remove, copied from the [id:...] values in the room state. Most reliable option.",
        },
        category: {
          type: "string",
          enum: ["hood", "wall_cabinet", "base_cabinet", "tall_cabinet", "any_cabinet", "island", "appliance", "sink", "furniture", "decor"],
          description: "Kind of item to remove. wall_cabinet = upper/hanging cabinets; base_cabinet = lower floor cabinets.",
        },
        wall: {
          type: "string",
          enum: ["north", "south", "east", "west"],
          description: "Only remove items mounted on this wall.",
        },
        overlapsObjectId: {
          type: "string",
          description: "Only remove items on the same wall whose span overlaps this object (e.g. the chimney hood's id).",
        },
        all: {
          type: "boolean",
          description: "Remove every matching item instead of exactly one.",
        },
        targetName: {
          type: "string",
          description: "Fallback free-text name when no id is known (e.g. 'the fridge', 'it').",
        },
      },
    },
  },
  {
    type: "function",
    name: "validate_design",
    description:
      "Runs NKBA clearance, collision, door/window opening conflict, cabinet dimension bounds, and continuous countertop cutout checks on the current room.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    type: "function",
    name: "generate_design_image",
    description:
      "Generates distinct standalone photorealistic images of architectural designs, surface finishes, or custom items directly in chat. Only call when the user has specified an item, surface, or room type; for a generic request like 'generate some designs', ask what they want designed and do not start generation. For one item type, use prompt/itemType/count. If the user asks for multiple item types, use items with one separate prompt, itemType, and count per type; never combine different items into one image. Preserve the user's requested count for each type. Each image is standalone, never a collage or contact sheet. Maximum 4 images total per request. Set editPrevious true only when changing the most recently generated image itself; a request for new designs is not an edit.",
    parameters: {
      type: "object",
      properties: {
        prompt: {
          type: "string",
          description:
            "Detailed visual prompt describing the item/surface to generate OR the changes to make to the previous generated image.",
        },
        itemType: {
          type: "string",
          description:
            "Category matching studio types: Ceiling, Door, Window, Countertop, Flooring, Wall finish, Backsplash, Tile, Base cabinet, Wall cabinet, Tall cabinet, Island cabinet, Vanity, Sink, Faucet, Range hood, Appliance, Furniture, Wall art (paintings, artwork, canvases, posters, murals), Mirror, Decor, or Other.",
        },
        editPrevious: {
          type: "boolean",
          description:
            "Set true only when changing the most recently generated image itself ('make it darker'). False for a new or different item, including one that should match the current theme.",
        },
        title: {
          type: "string",
          description: "Short display title for the generated design (e.g. 'American Coffered Ceiling').",
        },
        count: {
          type: "number",
          description:
            "How many different images for this one item type. Use the user's exact count when specified; use 3 for a plural request without a number. The app generates at most 4 images total per request and clearly reports any omitted images.",
        },
        items: {
          type: "array",
          description:
            "Use for requests with multiple item types. Add one entry per type in the order requested, each with a prompt describing only that type, its category, and its own count. Map upper/wall cabinets to Wall cabinet, lower/base cabinets to Base cabinet, tables to Furniture, and ovens to Appliance. Example: '2 wall cabinet designs and 2 base cabinet designs' => Wall cabinet count 2, then Base cabinet count 2. Total count across all entries must not exceed 4; never combine different types into one prompt/image.",
          items: {
            type: "object",
            properties: {
              prompt: {
                type: "string",
                description: "Visual prompt for exactly this one item type.",
              },
              itemType: {
                type: "string",
                description:
                  "The category of this entry only: upper/wall cabinet = Wall cabinet; lower/base cabinet = Base cabinet; table = Furniture; oven = Appliance.",
              },
              title: {
                type: "string",
                description: "Short title for this item group.",
              },
              count: {
                type: "number",
                description:
                  "Number of separate images requested for this item type; the app generates at most 4 images total per request.",
              },
            },
            required: ["prompt", "itemType", "count"],
          },
        },
      },
      required: ["prompt"],
    },
  },
  {
    type: "function",
    name: "apply_generated_image",
    description:
      "Saves the active generated chat image to Project Assets and/or places/applies it directly into the live 2D and 3D room design (e.g. 'place this in ceiling', 'apply this countertop', 'put this on the floor', 'apply to walls', 'place this chair in the room', 'save this design'). Objects (furniture, lighting, decor) whose image has a 3D model are placed as a real 3D object with target 'room'.",
    parameters: {
      type: "object",
      properties: {
        target: {
          type: "string",
          enum: ["ceiling", "countertop", "flooring", "wall", "backsplash", "door", "window", "cabinet", "room", "save_only"],
          description:
            "Where to apply the generated image: a surface ('ceiling', 'countertop', 'flooring', 'wall', 'backsplash'), 'door' to rebuild a room door from a generated door design (the first door unless openingId is given), 'window' to rebuild a room window from a generated window design (the first window unless openingId is given), 'cabinet' to place a generated cabinet or island as its 3D model, 'room' to place a generated object (chair, table, lamp, pendant, vase, plant, mirror, art, rug, sofa, storage) as its 3D model, or 'save_only' to save it to Assets without placing yet. Ceilings, doors, windows and cabinets are built as real 3D geometry from the image.",
        },
        openingId: {
          type: "string",
          description: "Optional id of the door or window opening to rebuild when target is 'door' or 'window'.",
        },
        option: {
          type: "number",
          description:
            "Which option of the latest generated set to apply (1-4), e.g. 2 for 'apply option 2' or 'the second one'. Omit to apply the active (or first) option.",
        },
        wall: {
          type: "string",
          enum: ["north", "south", "east", "west", "all"],
          description: "Optional wall side when target is 'wall'.",
        },
        saveToUploads: {
          type: "boolean",
          description: "Also save the image into Project Assets (defaults to true).",
        },
      },
      required: ["target"],
    },
  },
];

/**
 * Returns the LUMA_TOOLS array formatted for the OpenAI Realtime API.
 */
export function getLumaRealtimeTools(): typeof LUMA_TOOLS {
  return LUMA_TOOLS;
}

/**
 * Returns the LUMA_TOOLS array reshaped for the Chat Completions API (GPT-4o fallback).
 */
export function getLumaChatTools(): Array<{
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}> {
  return LUMA_TOOLS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name as string,
      description: t.description as string,
      parameters: t.parameters as Record<string, unknown>,
    },
  }));
}
