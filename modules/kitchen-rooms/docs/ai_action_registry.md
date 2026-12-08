# AI Action Registry & Tool Execution Specification
## Executable Tools, Zod Validation Schemas, Permissions & Safeguards

**Document Status:** Production Engineering Specification  
**Component:** Luma AI Tool Execution Layer  
**Target Security Level:** Zero Client Secrets, Full Server-Side Schema Validation, Two-Step Destructive Confirmations  

---

## 1. Tool Execution Architecture

Every action commanded by natural voice or text is converted into a structured, validated tool call before any canonical state mutation is permitted. Direct unvalidated mutations of the 2D canvas, Three.js 3D scene, or database records are strictly forbidden.

```
AI Agent (OpenAI Realtime / GPT-4o)
      │
      ├── Generates Structured Function Call { name, arguments }
      │
      ▼
Action Dispatcher & Gatekeeper
      │
      ├── 1. Idempotency Check (idempotencyKey)
      ├── 2. User Permission & Role Verification
      ├── 3. Zod Schema Validation (Dimensions, IDs, Coordinates)
      ├── 4. Destructive Action Policy Check (Confirm if Destructive)
      └── 5. Spatial Collision & Room Boundary Verification
      │
      ▼
Execution Engine
      ├── Success: Mutates Canonical State & Pushes to Undo Stack
      └── Failure: Emits Descriptive Tool Error with Safe Recovery Advice
```

---

## 2. Complete Tool Registry & Schema Definitions

All tool arguments are strictly defined and validated using **Zod**.

### 2.1 Room & Geometry Tools

#### `create_or_resize_room`
Modifies the physical interior dimensions and perimeter walls of the active room.
- **Validation Schema**:
  ```typescript
  import { z } from "zod";

  export const ResizeRoomSchema = z.object({
    idempotencyKey: z.string().uuid(),
    dimensions: z.object({
      widthInches: z.number().min(60).max(600).describe("Width along X-axis (5ft to 50ft)"),
      lengthInches: z.number().min(60).max(600).describe("Length along Z-axis (5ft to 50ft)"),
      heightInches: z.number().min(84).max(240).default(108).describe("Ceiling height (7ft to 20ft)"),
      activeWalls: z.object({
        north: z.boolean().default(true),
        south: z.boolean().default(true),
        east: z.boolean().default(true),
        west: z.boolean().default(true),
      }),
      layoutType: z.enum(["empty", "single", "galley", "l_shape", "u_shape", "island", "custom"]).default("custom"),
    }),
  });
  ```
- **Permission**: `editor` or `admin`.
- **Destructive**: No.

---

### 2.2 Object & Fixture Tools

#### `add_catalog_object`
Places a validated catalog item onto the canonical canvas.
- **Validation Schema**:
  ```typescript
  export const AddCatalogObjectSchema = z.object({
    idempotencyKey: z.string().uuid(),
    catalogId: z.string().min(1).describe("Valid SKU or catalog ID from types/catalog.ts"),
    wall: z.enum(["north", "south", "east", "west"]).optional().describe("Perimeter wall alignment target"),
    position: z.object({
      x: z.number().min(0),
      y: z.number().min(0),
      z: z.number().min(0),
    }).optional(),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
    customDimensions: z.object({
      width: z.number().positive(),
      height: z.number().positive(),
      depth: z.number().positive(),
    }).optional(),
  });
  ```
- **Execution Rules**:
  - Automatically calculates wall placement based on target wall boundaries.
  - Checks floor/wall item collision and shifts adjacent items safely if overlap occurs.

#### `add_suite_preset`
Adds an entire pre-configured architectural room suite along room perimeters.
- **Validation Schema**:
  ```typescript
  export const AddSuitePresetSchema = z.object({
    idempotencyKey: z.string().uuid(),
    suiteType: z.enum(["master_bathroom", "standard_kitchen", "galley_kitchen", "l_shape_kitchen"]),
    preferredWall: z.enum(["north", "south", "east", "west"]).default("north"),
  });
  ```
- **Included Presets**:
  - `master_bathroom`: Places `vanity-double-60` (Double Vanity), `bath-shower-walkin-60` (Walk-In Glass Shower), and `bath-toilet-elongated` (Comfort Height Toilet).
  - `standard_kitchen`: Places `appliance-fridge-36`, `base-standard-36`, `appliance-range-30`, `appliance-hood-36`, and `base-sink-36`.

---

### 2.3 Wall Openings & Fenestration

#### `add_wall_opening`
Creates a window, entry door, sliding glass door, or cased opening in a perimeter wall.
- **Validation Schema**:
  ```typescript
  export const AddWallOpeningSchema = z.object({
    idempotencyKey: z.string().uuid(),
    opening: z.object({
      name: z.string().min(1),
      type: z.enum(["door", "double_door", "sliding_door", "bifold_door", "cased_opening", "window", "pass_through"]),
      wall: z.enum(["north", "south", "east", "west"]),
      offsetInches: z.number().min(0).describe("Distance from wall start"),
      widthInches: z.number().min(18).max(144),
      heightInches: z.number().min(24).max(120),
      sillHeightInches: z.number().min(0).max(84).default(0),
    }),
  });
  ```

---

### 2.4 Materials & Finishes

#### `apply_materials_palette`
Updates procedural finishes, paints, tiles, countertop stone, and wood stains across room surfaces.
- **Validation Schema**:
  ```typescript
  export const ApplyMaterialsSchema = z.object({
    idempotencyKey: z.string().uuid(),
    materials: z.object({
      wallPaint: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/),
        design: z.enum(["paint", "subway_tile", "slat_wood", "shiplap", "brick", "marble_slab", "venetian_plaster"]).optional(),
      }).optional(),
      countertop: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        material: z.enum(["quartz", "granite", "marble", "butcher_block", "terrazzo", "concrete"]),
        pricePerSqFt: z.number().positive(),
      }).optional(),
      flooring: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        material: z.enum(["hardwood_oak", "walnut", "herringbone", "marble", "slate_hex", "terrazzo", "checkerboard", "polished_concrete"]),
      }).optional(),
      cabinetFinish: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        type: z.enum(["paint", "wood_stain", "wood", "metal"]),
      }).optional(),
    }),
  });
  ```

---

### 2.5 Viewport & Camera Navigation Tools

#### `set_viewport_mode`
Switches perspectives and camera views.
- **Validation Schema**:
  ```typescript
  export const SetViewportModeSchema = z.object({
    mode: z.enum(["2d", "3d", "split"]),
    cameraAction: z.enum(["orbit", "zoom_in", "zoom_out", "fit_to_view", "toggle_lighting", "toggle_ceiling", "toggle_autorotate"]).optional(),
  });
  ```
- **Execution Rules**: Runs **silently and instantly**. Spoken verbal announcements and notification toasts are suppressed to prevent jarring UI interruptions.

---

### 2.6 Visual Catalog Display

#### `show_catalog_shelf`
Opens the interactive visual catalog drawer with specific design items.
- **Validation Schema**:
  ```typescript
  export const ShowCatalogShelfSchema = z.object({
    category: z.enum(["walls", "chimneys", "wall_cabinets", "base_cabinets", "tall_cabinets", "appliances", "sinks", "bathroom", "furniture"]),
    title: z.string().optional(),
  });
  ```

---

## 3. Destructive Action Policy & Two-Step Confirmation

### 3.1 Classification of Destructive Actions
The following operations are classified as **Destructive**:
1. `clear_room`: Removes all objects, openings, or custom wall configurations from the canvas.
2. `delete_object` / `delete_all_of_category`: Deletes existing placed fixtures or entire suites.
3. `reset_dimensions_to_default`: Reverts a custom room floor plan to a blank template.

### 3.2 Two-Step Confirmation Workflow
Destructive operations **must never execute immediately on first trigger**. The agent must initiate a confirmation flow:

```
User: "Clear my entire room."
      │
      ▼
Action Gatekeeper identifies Destructive Tool: `clear_room`
      │
      ▼
AI Spoken Turn: "Are you sure you want to clear the entire room? This will remove 5 placed items."
UI State: Displays a prominent confirmation prompt with [Confirm Clear] and [Cancel]
      │
      ├── Case A: User says "Yes" / "Confirm" / clicks [Confirm Clear]
      │     ▼
      │   1. Snapshot current state to Undo Stack: `pushState(previousObjects)`
      │   2. Execute `clearRoom()`
      │   3. Voice confirmation: "Room cleared. You can say undo anytime to restore."
      │
      └── Case B: User says "No" / "Stop" / clicks [Cancel]
            ▼
          1. Abort operation. State untouched.
          2. Voice confirmation: "Cancelled. Your layout has been kept intact."
```

### 3.3 Full Reversibility (Undo / Redo Integration)
Every destructive and non-destructive action dispatches a state snapshot to `undoStack`:
- Calling *"Undo"* executes `onUndo()`, immediately popping the last state from `undoStack` and restoring canvas objects and dimensions.
- Calling *"Redo"* executes `onRedo()`, restoring the forward state from `redoStack`.

---

## 4. Security, Authorization & Audit Integrity

### 4.1 Server-Side User Authorization
- Every API route and tool execution validates project access:
  ```typescript
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const hasAccess = await verifyProjectAccess(session.user.id, projectId);
  if (!hasAccess) {
    return NextResponse.json({ error: "Forbidden: Access denied to project" }, { status: 403 });
  }
  ```
- Customer shared links are restricted to **Read-Only / Client Review** permissions; tool mutation APIs reject unauthenticated share-token writes.

### 4.2 Idempotency & Duplicate Request Protection
- Every generated tool call contains a unique UUID (`idempotencyKey`).
- A backend Redis / in-memory cache stores executed keys for 10 minutes:
  ```typescript
  if (await isKeyProcessed(idempotencyKey)) {
    return cachedResult; // Return cached response, do not re-execute mutation
  }
  ```

### 4.3 Action Audit Logging
All executed operations are logged for diagnostic traceability and commercial audit:
```typescript
export interface ActionAuditLog {
  timestamp: string;
  projectId: string;
  userId: string;
  idempotencyKey: string;
  toolName: string;
  arguments: Record<string, unknown>;
  previousStateHash: string;
  newStateHash: string;
  executionDurationMs: number;
}
```

