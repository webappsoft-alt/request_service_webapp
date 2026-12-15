import type { CeilingSpec, DoorSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import type { CabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import type { WindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";
import type { ParametricObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
export type RoomType = "kitchen" | "master_bathroom" | "guest_bathroom" | "kitchenette" | "laundry" | "bathroom";

export type WallOpeningType =
  | "door"
  | "double_door"
  | "sliding_door"
  | "bifold_door"
  | "cased_opening"
  | "window"
  | "pass_through";

export interface WallOpening {
  id: string;
  name?: string;
  type: WallOpeningType;
  wall: "north" | "south" | "east" | "west";
  offsetInches: number; // distance from wall start
  offset?: number; // alias
  widthInches: number;
  width?: number; // alias
  heightInches: number;
  height?: number; // alias
  sillHeightInches?: number; // for windows
  elevation?: number; // alias
  swingSide?: "inswing" | "outswing";
  swingDirection?: "left" | "right";
  color?: string;
  frameColor?: string;
  style?: string;
  /** AI-generated door design; when present the 3D door is built from it. */
  doorSpec?: DoorSpec;
  /** AI-generated window design; when present the 3D window is built from it. */
  windowSpec?: WindowSpec;
  /** Project asset (AI image) this was applied from; an edit of that image updates it. */
  generatedAssetId?: string;
}

export interface WallCurves {
  north?: number; // center bow outward in inches (+ outward, - inward)
  south?: number;
  east?: number;
  west?: number;
}

export interface RoomDimensions {
  widthInches: number;  // X-axis (e.g. 168" = 14ft)
  lengthInches: number; // Z-axis (e.g. 144" = 12ft)
  heightInches: number; // Ceiling height (e.g. 108" = 9ft)
  curves?: WallCurves;  // Optional curved/bowed walls from center
  layoutType?: "empty" | "single" | "galley" | "l_shape" | "u_shape" | "island" | "custom";
  activeWalls?: {
    north?: boolean;
    south?: boolean;
    east?: boolean;
    west?: boolean;
  };
}

export type ObjectCategory =
  | "base_cabinet"
  | "wall_cabinet"
  | "tall_cabinet"
  | "island_cabinet"
  | "countertop"
  | "appliance"
  | "sink_faucet"
  | "vanity"
  | "bath_fixture"
  | "furniture"
  | "decor"
  | "wall"
  | "pillar";

export interface Dimensions3D {
  width: number;  // in inches
  height: number; // in inches
  depth: number;  // in inches
}

export type ApplianceFinishMaterial =
  | "stainless_steel"
  | "black_stainless"
  | "matte_black"
  | "painted";

export interface Vector3D {
  x: number; // in inches (0 at room center or top-left)
  y: number; // height off floor in inches
  z: number; // in inches
}

export interface DesignObject {
  id: string;
  catalogId: string;
  name: string;
  category: ObjectCategory;
  subcategory?: string;
  renderType?: string;
  position: Vector3D;
  rotation: number; // degrees: 0, 90, 180, 270
  dimensions: Dimensions3D;
  doorStyle?:
    | "shaker"
    | "slim_shaker"
    | "slab"
    | "raised_panel"
    | "beaded_shaker"
    | "beadboard"
    | "cathedral_arch"
    | "glass_inset"
    | "louvered"
    | "craftsman_slab"
    | "fluted"
    | "handleless"
    | string;
  finishColor?: string; // custom hex color for 3D view
  secondaryColor?: string; // accent / countertop / upholstery color
  countertopDesign?:
    | "calacatta_gold"
    | "carrara_marble"
    | "nero_marquina"
    | "butcher_block"
    | "terrazzo"
    | "concrete_slate"
    | "emerald_quartzite";
  hardwareStyle?: "modern_bar" | "traditional_knob" | "cup_pull" | "handleless_j" | "none";
  hardwareFinish?: "brass" | "matte_black" | "chrome" | "nickel";
  artStyle?: "abstract" | "landscape" | "minimalist" | "bauhaus";
  countertopEdge?: "square" | "waterfall" | "beveled" | "bullnose" | "ogee";
  applianceStyle?:
    | "french_door"
    | "matte_black"
    | "retro_vintage"
    | "integrated_panel"
    | "beverage_glass"
    | "pro_gas"
    | "induction_glass"
    | "commercial_range"
    | "t_box_hood"
    | "curved_glass_hood"
    | "sloped_pyramid"
    | "rustic_wood_hood"
    | "pocket_handle"
    | "bar_handle"
    | "glass_touch"
    | "otr_vent"
    | "builtin_trim"
    | "drawer_micro"
    | "countertop_sleek"
    | string;
  hasWaterDispenser?: boolean;
  waterDispenserRequested?: boolean;
  applianceFinish?: ApplianceFinishMaterial;
  decorStyle?: "abstract" | "landscape" | "minimalist" | "bauhaus" | "terracotta" | "ceramic_white" | string;
  sinkStyle?: "double_undermount" | "apron_front" | "single_basin" | "prep_sink" | string;
  faucetStyle?: "gooseneck" | "commercial_spring" | "bridge" | "minimalist_l" | string;
  faucetFinish?: "chrome" | "matte_black" | "brass" | "nickel" | string;
  bathStyle?: string;
  cabinetConfig?: CabinetConfiguration;
  unitPrice?: number;
  laborHours?: number;
  modelUrl?: string;
  thumbnailUrl?: string;
  /** AI-generated object built in Three.js from this spec (see lib/3d/parametric). */
  parametricSpec?: ParametricObjectSpec;
  /** AI-generated cabinet built in Three.js from this spec (lib/3d/parametric/build-cabinet). */
  cabinetSpec?: CabinetSpec;
  /** Project asset (AI image) this was placed from; an edit of that image updates it. */
  generatedAssetId?: string;
}

export interface CabinetConfiguration {
  doorsCount: number;
  drawersCount: number;
  shelfCount: number;
  toeKickHeightInches: number;
  fillerLeftInches: number;
  fillerRightInches: number;
  hingeSide: "left" | "right" | "double";
  endPanelLeft: boolean;
  endPanelRight: boolean;
  hasSinkCutout?: boolean;
}

export interface DesignValidationIssue {
  id: string;
  severity: "error" | "warning" | "info";
  code:
    | "OUT_OF_BOUNDS"
    | "OBJECT_COLLISION"
    | "OPENING_CONFLICT"
    | "AISLE_CLEARANCE"
    | "APPLIANCE_CLEARANCE"
    | "VENTILATION_MISSING"
    | "PARAMETRIC_BOUNDS";
  title: string;
  message: string;
  objectId?: string;
  openingId?: string;
  suggestion?: string;
  point?: { x: number; y: number; z: number };
}

export interface MaterialPalette {
  cabinetFinish: {
    id: string;
    name: string;
    color: string;
    type: "paint" | "wood_stain" | "wood" | "metal";
  };
  countertop: {
    id: string;
    name: string;
    color: string;
    material: "quartz" | "granite" | "marble" | "butcher_block" | "terrazzo" | "concrete";
    pricePerSqFt: number;
    customUploadId?: string;
    /** Project asset (AI image) this was applied from; an edit of that image updates it. */
    generatedAssetId?: string;
  };
  backsplash: {
    id: string;
    name: string;
    color: string;
    material: "subway_tile" | "herringbone" | "slab_quartz" | "slat_wood";
    customUploadId?: string;
    /** Project asset (AI image) this was applied from; an edit of that image updates it. */
    generatedAssetId?: string;
  };
  flooring: {
    id: string;
    name: string;
    color: string;
    material:
      | "hardwood_oak"
      | "walnut"
      | "herringbone"
      | "marble"
      | "marble_calacatta"
      | "slate_hex"
      | "terrazzo"
      | "checkerboard"
      | "polished_concrete"
      | "porcelain_tile"
      | "luxury_vinyl"
      | "tile";
    customUploadId?: string;
    /** Project asset (AI image) this was applied from; an edit of that image updates it. */
    generatedAssetId?: string;
  };
  wallPaint: {
    id: string;
    name: string;
    color: string;
    design?: "paint" | "subway_tile" | "slat_wood" | "shiplap" | "brick" | "marble_slab" | "venetian_plaster";
    accentWall?: "north" | "south" | "east" | "west" | "all";
    customUploadId?: string;
    /** Project asset (AI image) this was applied from; an edit of that image updates it. */
    generatedAssetId?: string;
    walls?: {
      north?: { design?: string; color?: string };
      south?: { design?: string; color?: string };
      east?: { design?: string; color?: string };
      west?: { design?: string; color?: string };
    };
  };
  ceiling?: {
    id: string;
    name: string;
    design: "smooth_white" | "coffered_beams" | "timber_beams" | "shiplap_wood" | "tray_cove" | "slat_wood_ceiling";
    color?: string;
    customUploadId?: string;
    /** Project asset (AI image) this was applied from; an edit of that image updates it. */
    generatedAssetId?: string;
    /** AI-generated ceiling design; when present the 3D ceiling is built from it. */
    ceilingSpec?: CeilingSpec;
  };
  doorsWindows?: {
    id: string;
    name: string;
    doorColor: string;
    windowColor: string;
    trimColor?: string;
  };
}

export interface BOMItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitCost: number;
  laborHours: number;
  totalMaterialCost: number;
  totalLaborCost: number;
  totalCost: number;
}

export interface EstimateSummary {
  subtotalMaterials: number;
  subtotalLabor: number;
  wasteMarginPercent: number; // e.g. 10%
  wasteMarginAmount: number;
  countertopSqFt: number;
  countertopTotal: number;
  taxPercent: number; // e.g. 8.25%
  taxAmount: number;
  grandTotal: number;
}

export type EstimateLineCategory =
  | "cabinetry"
  | "appliances"
  | "fixtures"
  | "surfaces"
  | "trim"
  | "labor"
  | "custom";

export interface CustomEstimateLineItem {
  id: string;
  name: string;
  description?: string;
  category: EstimateLineCategory;
  quantity: number;
  unit: string;
  unitCost: number;
  unitPrice: number;
}

export interface EstimateSettings {
  laborHourlyRate: number;
  wasteMarginPct: number;
  overheadPct: number;
  markupPct: number;
  discountAmount: number;
  taxPct: number;
  customLineItems: CustomEstimateLineItem[];
  catalogPriceOverrides?: Record<
    string,
    { unitCost?: number; unitPrice?: number; laborHours?: number }
  >;
}

export interface EstimateSnapshot {
  id: string;
  version: number;
  label: string;
  createdAt: string;
  designRevision: number;
  grandTotal: number;
  internalCostTotal: number;
  grossMarginPct: number;
  lineCount: number;
  status: "draft" | "sent" | "approved";
  isOfficialApproved?: boolean;
  summaryNote?: string;
  snapshotData?: {
    objects: DesignObject[];
    materials: MaterialPalette;
    openings: WallOpening[];
    dimensions: RoomDimensions;
  };
}

export interface DesignMarkupReply {
  id: string;
  author: string;
  role: "owner" | "client";
  message: string;
  createdAt: string;
}

export interface DesignMarkupPoint {
  x: number;
  y: number;
  z?: number;
  view: "2d" | "3d";
  label?: string;
}

export interface DesignMarkupPin {
  id: string;
  objectId?: string;
  objectName?: string;
  point?: DesignMarkupPoint;
  comment: string;
  author: string;
  createdAt: string;
  resolved?: boolean;
  resolutionStatus?: "open" | "done" | "rejected";
  resolutionReason?: string;
  resolvedAt?: string;
  changeOrderId?: string;
  replies?: DesignMarkupReply[];
}

export interface RoomSnapshotData {
  objects: DesignObject[];
  materials: MaterialPalette;
  openings: WallOpening[];
  dimensions: RoomDimensions;
}

export interface ChangeOrderItem {
  id: string;
  number: string;
  title: string;
  reason: string;
  designImpact: string;
  type?: "scope" | "design_revision";
  costDelta: number;
  amountDelta: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  approvedAt?: string;
  sourceCommentIds?: string[];
  clientNotes?: string;
  clientAuthor?: string;
  beforeSnapshot?: RoomSnapshotData;
  afterSnapshotId?: string;
}

export interface ActiveChangeOrderDraft {
  id: string;
  targetChangeOrderId?: string;
  targetChangeOrderNumber?: string;
  title?: string;
  designImpact?: string;
  reason?: string;
  manualCostDelta?: number;
  manualAmountDelta?: number;
  startedAt: string;
  baseGrandTotal: number;
  baseInternalCost: number;
  baselineSnapshot: RoomSnapshotData;
}

export interface ProposalApproval {
  status: "pending" | "sent" | "approved";
  sentAt?: string;
  approvedAt?: string;
  signerName?: string;
  signerEmail?: string;
  signatureText?: string;
  signatureDataUrl?: string;
  lockedGrandTotal?: number;
  approvedSnapshotId?: string;
  clientDecision?: "approved" | "changes_requested" | "rejected";
  clientFeedback?: string;
  clientFeedbackStatus?: "open" | "done" | "rejected";
  reviewedAt?: string;
  ownerReply?: string;
  ownerRepliedAt?: string;
  shareToken?: string;
  shareEnabled?: boolean;
  markupPins?: DesignMarkupPin[];
  activeChangeOrderDraft?: ActiveChangeOrderDraft;
}

export interface ProjectDesign {
  id: string;
  name: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  clientAddress?: string;
  roomType: RoomType;
  dimensions: RoomDimensions;
  openings: WallOpening[];
  objects: DesignObject[];
  materials: MaterialPalette;
  revision: number;
  status: "draft" | "estimate_sent" | "approved" | "in_production";
  estimateSettings?: EstimateSettings;
  estimateSnapshots?: EstimateSnapshot[];
  changeOrders?: ChangeOrderItem[];
  proposalApproval?: ProposalApproval;
  createdAt: string;
  updatedAt: string;
}
