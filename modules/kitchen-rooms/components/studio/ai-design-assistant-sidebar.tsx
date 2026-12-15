"use client";

import { kitchenApiUrl } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import { projectThemeSummary } from "@/modules/kitchen-rooms/lib/ai/project-theme";
import {
  MAX_DESIGN_IMAGES,
  decideImageCount,
  designOptionPrompt,
  hasSpecificDesignTarget,
  isDesignGenerationRequest,
  userNamedImageSubject,
  normalizeImageGenerationRequests,
  resolveImageOptionIndex,
  type ImageGenerationRequest,
  type NormalizedImageGenerationRequest,
} from "@/modules/kitchen-rooms/lib/ai/image-count";
import { useOptionalProject } from "@/modules/kitchen-rooms/context/project-context";
import {
  describeObjectForAI,
  describeSceneForAI,
} from "@/modules/kitchen-rooms/lib/ai/scene-geometry";
import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Sparkles,
  Layers,
  AlertTriangle,
  Palette,
  Check,
  RotateCcw,
  DoorOpen,
  Square,
  ArrowLeft,
  Mic,
  MicOff,
  Keyboard,
  X,
} from "lucide-react";
import { LumaThreeOrb, type LumaOrbState } from "./luma-voice/luma-three-orb";
import {
  GeneratedDesignsPage,
  selectGeneratedDesigns,
} from "./luma-voice/voice-design-gallery";
import {
  LumaVoiceHeader,
  type LumaAssistantMode,
} from "./luma-voice/luma-voice-header";
import {
  LumaCaptionsDrawer,
  type ActionReceiptItem,
  type AgentPhase,
  type CaptionTurn,
  type GeneratedChatImage,
  type PendingImageJob,
} from "./luma-voice/luma-captions-drawer";
import { friendlyConfirmation, toReceiptItem } from "@/modules/kitchen-rooms/lib/ai/receipt";

/** A bare "Done." / "OK." tells the user nothing: drop it so a friendly, specific confirmation is used instead. */
const withoutBareAck = (text: string): string =>
  /^\s*(done|ok|okay|all done|sure|got it)[.!]*\s*$/i.test(text) ? "" : text;
import { createPlacedSpecObject } from "@/modules/kitchen-rooms/lib/3d/parametric/placement";
import { withArtImage } from "@/modules/kitchen-rooms/lib/3d/parametric/art-image";
import { sanitizeObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";
import {
  sanitizeCeilingSpec,
  sanitizeDoorSpec,
  type CeilingSpec,
  type DoorSpec,
} from "@/modules/kitchen-rooms/lib/3d/parametric/architectural-spec";
import { sanitizeWindowSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/window-spec";
import { sanitizeCabinetSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/cabinet-spec";
import {
  applianceCatalogItem,
  hasExplicitWaterDispenserRequest,
  isApplianceItemType,
  sanitizeApplianceSpec,
} from "@/modules/kitchen-rooms/lib/3d/parametric/appliance-spec";
import {
  ceilingMaterialFromSpec,
  planArchitecturalApply,
  type ArchitecturalApplyInput,
} from "@/modules/kitchen-rooms/lib/3d/parametric/apply-architectural";
import { resolveArchitecturalSpecForUpload } from "@/modules/kitchen-rooms/lib/3d/parametric/resolve-architectural-spec";
import { asksToClearRoom, isCapabilityQuestion, isImageEditRequest, isPureQuestion as isPureQuestionText, removalNotRequested, requestedHistorySteps, sanitizeToolResultForModel, voiceToolNotAuthorized } from "@/modules/kitchen-rooms/lib/ai/turn-guards";
import { LumaControlDock } from "./luma-voice/luma-control-dock";
import { WavVoiceRecorder } from "@/modules/kitchen-rooms/lib/voice/wav-recorder";
import {
  loadRecordedVoiceMessages,
  mergeStoredVoiceMessages,
  saveRecordedVoiceMessage,
  updateRecordedVoiceMessage,
} from "@/modules/kitchen-rooms/lib/voice/recorded-voice-message-store";
import {
  ProjectDesign,
  DesignObject,
  MaterialPalette,
  RoomDimensions,
  WallOpening,
} from "@/modules/kitchen-rooms/types/design";
import {
  CATALOG_ITEMS,
  CatalogItem,
  LUXURY_COLOR_SWATCHES,
  PRESET_CEILING_DESIGNS,
  PRESET_COUNTERTOP_EDGES,
  PRESET_COUNTERTOPS,
  PRESET_DECOR_STYLES,
  PRESET_DISHWASHER_DESIGNS,
  PRESET_DOOR_STYLES,
  PRESET_FAUCET_STYLES,
  PRESET_FLOOR_DESIGNS,
  PRESET_FRIDGE_DESIGNS,
  PRESET_HOOD_DESIGNS,
  PRESET_MICROWAVE_DESIGNS,
  PRESET_RANGE_DESIGNS,
  PRESET_SHOWER_DESIGNS,
  PRESET_SINK_DESIGNS,
  PRESET_TOILET_DESIGNS,
  PRESET_TUB_DESIGNS,
  PRESET_DOOR_MODELS,
  PRESET_WINDOW_MODELS,
} from "@/modules/kitchen-rooms/types/catalog";
import { ROOM_TEMPLATES, RoomTemplate } from "@/modules/kitchen-rooms/types/templates";
import { TemplateBlueprint } from "@/modules/kitchen-rooms/components/studio/template-preview-blueprint";
import {
  fileToImageDataUrl,
  getCachedProjectChatImages,
  loadProjectChatImages,
  loadProjectDesignBundle,
  loadProjectMaterials,
  patchProjectChatImageMeta,
  PROJECT_MATERIALS_UPDATED_EVENT,
  saveProjectGeneratedPreview,
  saveProjectMaterials,
  type ProjectDesignBundle,
  type StoredGeneratedPreview,
  type UploadChatEditPayload,
} from "@/modules/kitchen-rooms/lib/projects/project-material-storage";
import { UPLOAD_ITEM_TYPES } from "@/modules/kitchen-rooms/lib/projects/custom-upload-types";
import { CatalogItemVisualPreview } from "./catalog-item-preview";
import {
  AppliancePreview,
  CabinetDoorPreview,
  CeilingDesignPreview,
  CountertopEdgePreview,
  CountertopPreview,
  FloorDesignPreview,
  RoomDoorPreview,
  RoomWindowPreview,
} from "@/modules/kitchen-rooms/components/ui/design-previews";
import {
  OpenAIRealtimeWebRTCClient,
  RealtimeToolCall,
  type PrefetchedRealtimeSession,
  PREWARM_TTL_MS,
} from "@/modules/kitchen-rooms/lib/voice/realtime-webrtc-client";
import { RealtimeStandby } from "@/modules/kitchen-rooms/lib/voice/realtime-standby";
import { VoiceCoordinator } from "@/modules/kitchen-rooms/lib/voice/voice-coordinator";
import {
  DECOR_GROUPS,
  decorGroupOf,
  decorShelfTitle,
  isDecorShelf,
  itemsForDecorShelf,
  parseDecorShelf,
} from "@/modules/kitchen-rooms/lib/catalog/decor-groups";
import {
  executeValidatedAction,
  ActionDispatcherContext,
  Camera3DCommand,
  resolveCatalogItem,
  resolveCeilingDesign,
  resolveFloorDesign,
  findPlacedObject,
  normalizeTargetWall,
  checkAndRecordAction,
  fuzzyMatchAny,
} from "@/modules/kitchen-rooms/lib/ai/action-registry";
import { executeToolCall } from "@/modules/kitchen-rooms/lib/ai/execution/engine";
import { getGlobalAgentContext } from "@/modules/kitchen-rooms/lib/ai/context/agent-context";
import { executePlan } from "@/modules/kitchen-rooms/lib/ai/orchestration/planner";
import { recognizeIntent } from "@/modules/kitchen-rooms/lib/ai/intent/recognizer";
import { traceSession } from "@/modules/kitchen-rooms/lib/ai/tracing/logger";
import { toast } from "sonner";
import { isChimneyItem } from "@/modules/kitchen-rooms/lib/object-stacking";
import { normalizeArchitecturalTranscript } from "@/modules/kitchen-rooms/lib/voice/transcript-normalizer";
import { claimsCompletedChange } from "@/modules/kitchen-rooms/lib/ai/claim-guard";
import {
  notifyProjectAssetsUpdated,
  ProjectApi,
  type ProjectConversationMessage,
} from "@/modules/kitchen-rooms/lib/api/project-api";

export interface AIDesignAssistantSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDesign;
  onApplyMaterials: (mats: Partial<MaterialPalette>) => void;
  onUpdateDimensions?: (dims: Partial<RoomDimensions>) => void;
  onAddObject?: (item: CatalogItem, opts?: any) => void;
  onUpdateObject?: (id: string, updates: Partial<DesignObject>) => void;
  onDeleteObject?: (id: string) => void;
  onAddMultipleObjects?: (objs: DesignObject[]) => void;
  onAddOpening?: (opening: WallOpening) => void;
  onUpdateOpening?: (updated: WallOpening) => void;
  onDeleteOpening?: (id: string) => void;
  onClearRoom?: () => void;
  onApplyLayout?: (
    layoutType:
      | "single"
      | "galley"
      | "l_shape"
      | "u_shape"
      | "island"
      | "empty",
  ) => void;
  onSetAllWalls?: (allActive: boolean) => void;
  onToggleWall?: (wall: "north" | "south" | "east" | "west") => void;
  onSelectTab?: (
    tab: "design" | "materials" | "quotes" | "review" | "notes" | "crm",
  ) => void;
  onApplyTemplate?: (template: RoomTemplate) => void;

  // Viewport, camera, undo/redo controls
  designMode?: "2d" | "3d" | "split" | "elevation";
  onSelectDesignMode?: (mode: "2d" | "3d" | "split" | "elevation") => void;
  onMoveCamera3D?: (command: Camera3DCommand) => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onFitToView?: () => void;
  onToggleLighting?: () => void;
  onToggleCeiling?: () => void;
  onEnsureCeilingVisible?: () => void;
  onToggleAutoRotate?: () => void;
  onUndo?: () => boolean | void;
  onRedo?: () => boolean | void;
  canUndo?: boolean;
  canRedo?: boolean;
  selectedHardware?: "gold-bar" | "gold-pull" | "matte-black" | "nickel";
  onSelectHardware?: (
    hw: "gold-bar" | "gold-pull" | "matte-black" | "nickel",
  ) => void;
  selectedObjectId?: string | null;
  onSelectObject?: (id: string | null) => void;
  externalPrefetchedSession?:
    | (PrefetchedRealtimeSession & { fetchedAt: number })
    | null;
  onConsumeExternalPrefetch?: () => void;
  pendingEditUpload?: UploadChatEditPayload | null;
  onConsumePendingEditUpload?: () => void;
}

// Preset Wall Finishes and Textures
export const WALL_DESIGN_OPTIONS = [
  {
    id: "paint",
    name: "Smooth Matte Paint",
    desc: "Classic interior paint",
    textureType: "paint",
  },
  {
    id: "subway_tile",
    name: "Subway Tile",
    desc: "Glossy white tile",
    textureType: "subway_tile",
  },
  {
    id: "slat_wood",
    name: "Vertical Slat Wood",
    desc: "Warm modern timber",
    textureType: "slat_wood",
  },
  {
    id: "venetian_plaster",
    name: "Venetian Plaster",
    desc: "Artisan textured lime",
    textureType: "venetian_plaster",
  },
  {
    id: "shiplap",
    name: "Shiplap Paneling",
    desc: "Clean horizontal lines",
    textureType: "shiplap",
  },
  {
    id: "marble_slab",
    name: "Marble Slab Wall",
    desc: "Full-height luxury stone",
    textureType: "marble_slab",
  },
  {
    id: "brick",
    name: "Exposed Loft Brick",
    desc: "Industrial warmth",
    textureType: "brick",
  },
];

export const WALL_SWATCH_COLORS = [
  { name: "Alabaster White", color: "#F8FAFC" },
  { name: "Chantilly Lace", color: "#FFFFFF" },
  { name: "Soft Sage", color: "#CCD5C0" },
  { name: "Modern Charcoal", color: "#334155" },
  { name: "Warm Greige", color: "#D4CFC7" },
  { name: "Coastal Navy", color: "#002f5e" },
  { name: "Terracotta Clay", color: "#C26D53" },
  { name: "Oatmeal Sand", color: "#D8C2A7" },
];

export const COORDINATED_PALETTES = [
  {
    id: "pal-coastal-scandi",
    name: "Scandinavian Oak & Slat Wood",
    cabinetColor: "#F4F1EA",
    countertopColor: "#F8FAFC",
    countertopMat: "quartz",
    floorColor: "#D8C2A7",
    wallColor: "#EAE7DF",
    wallDesign: "slat_wood" as const,
  },
  {
    id: "pal-industrial-brick",
    name: "Industrial Loft Brick & Charcoal",
    cabinetColor: "#2A2F35",
    countertopColor: "#334155",
    countertopMat: "concrete",
    floorColor: "#A39E93",
    wallColor: "#D97757",
    wallDesign: "brick" as const,
  },
  {
    id: "pal-luxury-marble",
    name: "Modern Venetian Calacatta Luxury",
    cabinetColor: "#FFFFFF",
    countertopColor: "#F1F5F9",
    countertopMat: "marble",
    floorColor: "#E2E8F0",
    wallColor: "#F8FAFC",
    wallDesign: "marble_slab" as const,
  },
  {
    id: "pal-farmhouse-shiplap",
    name: "Modern Farmhouse Shiplap",
    cabinetColor: "#3A5A40",
    countertopColor: "#FAFAFA",
    countertopMat: "quartz",
    floorColor: "#C2A68D",
    wallColor: "#FFFFFF",
    wallDesign: "shiplap" as const,
  },
];

function toCaptionTurns(
  messages: ProjectConversationMessage[] | undefined,
): CaptionTurn[] {
  return (messages || [])
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") &&
        (message.content.trim().length > 0 || Boolean(message.hasAudio && message.audioPath)),
    )
    .map((message) => ({
      id: message.id,
      sender: message.role as "user" | "assistant",
      text: message.content.trim(),
      createdAt: message.createdAt,
      isVoiceMessage: message.isVoiceMessage === true,
      // Recorded voice messages play from the server, on any device.
      ...(message.hasAudio && message.audioPath
        ? {
            audioUrl: kitchenApiUrl(message.audioPath),
            waveform: Array.isArray(message.audioWaveform) ? message.audioWaveform : undefined,
            durationSec:
              typeof message.audioDurationSec === "number" ? message.audioDurationSec : undefined,
          }
        : {}),
    }));
}

function previewToCaptionTurn(preview: StoredGeneratedPreview): CaptionTurn {
  const itemType = preview.itemTypes?.[0] || "Decor";
  const title =
    preview.title ||
    (preview.notes ? preview.notes.split(":")[0]?.trim() : "") ||
    `Custom ${itemType}`;
  const generatedImage: GeneratedChatImage = {
    id: preview.id,
    imageDataUrl: preview.imageDataUrl,
    imageUrl: preview.imageUrl,
    imageStoragePath: preview.imageStoragePath,
    title,
    itemType,
    prompt: preview.prompt || preview.notes || "",
    isEdit: preview.isEdit,
    savedUploadId: preview.savedUploadId,
    appliedTarget: preview.appliedTarget,
    objectSpec: preview.objectSpec,
    objectSpecNote: preview.objectSpecNote,
    ceilingSpec: preview.ceilingSpec,
    doorSpec: preview.doorSpec,
    windowSpec: preview.windowSpec,
    cabinetSpec: preview.cabinetSpec,
    archSpecNote: preview.archSpecNote,
    applianceSpec: preview.applianceSpec,
    applianceSpecNote: preview.applianceSpecNote,
  };
  return {
    id: preview.id,
    sender: "assistant",
    text:
      preview.assistantText ||
      (preview.isEdit
        ? `Updated ${title}. You can save it, refine it further, or place it in your 2D/3D design.`
        : `Generated ${title}. You can save it, ask for changes, or place it directly in your design.`),
    generatedImage,
  };
}

function mergeChatTurnsPreservingImages(
  baseTurns: CaptionTurn[],
  extraTurns: CaptionTurn[],
): CaptionTurn[] {
  const result = [...baseTurns];
  const seenImageIds = new Set<string>();
  const seenTurnIds = new Set<string>();
  for (const t of result) {
    if (t.id) seenTurnIds.add(t.id);
    if (t.generatedImage?.id) seenImageIds.add(t.generatedImage.id);
  }
  for (const t of extraTurns) {
    const imgId = t.generatedImage?.id;
    if (imgId && seenImageIds.has(imgId)) {
      const idx = result.findIndex((r) => r.generatedImage?.id === imgId);
      if (idx >= 0) {
        result[idx] = { ...result[idx], ...t };
      }
      continue;
    }
    if (t.id && seenTurnIds.has(t.id)) continue;
    if (t.id) seenTurnIds.add(t.id);
    if (imgId) seenImageIds.add(imgId);
    result.push(t);
  }
  const tailStart = Math.max(0, result.length - 80);
  return result.filter(
    (turn, idx) => idx >= tailStart || Boolean(turn.generatedImage),
  );
}

function cleanConversationalText(text: string): string {
  if (!text) return "";
  return text
    .replace(/```(?:json)?[\s\S]*?```/gi, "")
    .replace(/```[\s\S]*?```/gi, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^[ \t]*[-•*]\s+/gm, "")
    .replace(/^[ \t]*\d+\.\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}


/** "apply option 2", "the second one", "use #3": which option of a set. */
function pickImageOption<T>(text: string, set: T[]): T | null {
  const index = resolveImageOptionIndex(text, set.length);
  return index === null ? null : set[index];
}

export function AIDesignAssistantSidebar({
  isOpen,
  onClose,
  project,
  onApplyMaterials,
  onUpdateDimensions,
  onAddObject,
  onUpdateObject,
  onDeleteObject,
  onAddMultipleObjects,
  onAddOpening,
  onUpdateOpening,
  onDeleteOpening,
  onClearRoom,
  onSetAllWalls,
  onToggleWall,
  onSelectTab,
  onApplyTemplate,
  onApplyLayout,
  onSelectDesignMode,
  onMoveCamera3D,
  onZoomIn,
  onZoomOut,
  onFitToView,
  onToggleLighting,
  onToggleCeiling,
  onEnsureCeilingVisible,
  onToggleAutoRotate,
  onUndo,
  onRedo,
  selectedHardware = "gold-pull",
  onSelectHardware,
  selectedObjectId,
  onSelectObject,
  externalPrefetchedSession,
  onConsumeExternalPrefetch,
  pendingEditUpload,
  onConsumePendingEditUpload,
  designMode = "2d",
}: AIDesignAssistantSidebarProps) {
  const cachedConversation = ProjectApi.getCachedProjectConversation(
    project.id,
    100,
  );
  const initialConversationTurns = toCaptionTurns(
    cachedConversation?.data?.messages,
  );
  const initialImageTurns = getCachedProjectChatImages(project.id).map(
    previewToCaptionTurn,
  );
  const initialBaseTurns =
    initialConversationTurns.length > 0
      ? initialConversationTurns
      : [];
  const initialChatMessages = mergeChatTurnsPreservingImages(
    initialBaseTurns,
    initialImageTurns,
  );

  // Panel pages: the assistant ("voice_orb"), a catalog shelf, or (voice
  // mode) the generated-designs gallery.
  const [viewMode, setViewMode] = useState<"voice_orb" | "catalog_designs" | "generated_designs">(
    "voice_orb",
  );
  const [catalogCategory, setCatalogCategory] = useState<string>("walls");
  const [catalogCategoryTitle, setCatalogCategoryTitle] = useState<string>(
    "Wall Colors & Textures",
  );
  const [designBundle, setDesignBundle] = useState<ProjectDesignBundle>({
    projectId: project.id,
    uploads: [],
    generatedPreviews: [],
  });

  useEffect(() => {
    let cancelled = false;
    const refreshBundle = async () => {
      try {
        const b = await loadProjectDesignBundle(project.id);
        if (!cancelled) setDesignBundle(b);
      } catch {
        // Ignore
      }
    };
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ projectId?: string }>).detail;
      if (detail?.projectId === project.id) void refreshBundle();
    };
    window.addEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    void refreshBundle();
    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_MATERIALS_UPDATED_EVENT, onUpdated);
    };
  }, [project.id]);
  const [applyFinishesToAll, setApplyFinishesToAll] = useState<boolean>(false);
  // Call & Voice State
  const [isCallActive, setIsCallActive] = useState<boolean>(false);
  const [isIdlePaused, setIsIdlePaused] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isVoiceMuted, setIsVoiceMuted] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [agentPhase, setAgentPhase] = useState<AgentPhase>("idle");
  const [connectionStatus, setConnectionStatus] = useState<
    "idle" | "connecting" | "connected" | "error" | "closed"
  >("idle");
  const connectionStatusRef = useRef(connectionStatus);
  connectionStatusRef.current = connectionStatus;

  // Assistant Mode: "chat" (text + WhatsApp voice notes + voice replies) vs "voice" (live Orb)
  const [assistantMode, setAssistantMode] = useState<LumaAssistantMode>("chat");
  const assistantModeRef = useRef<LumaAssistantMode>("chat");
  assistantModeRef.current = assistantMode;

  // Synchronized Captions, Visible Chat & WhatsApp Recorder State
  const [synchronizedCaptions, setSynchronizedCaptions] = useState<string>("");
  const [latestAssistantSpeech, setLatestAssistantSpeech] = useState<string>("");
  const [chatMessages, setChatMessages] =
    useState<CaptionTurn[]>(initialChatMessages);
  const [textInput, setTextInput] = useState<string>("");
  const [recordingState, setRecordingState] = useState<
    "idle" | "recording" | "paused"
  >("idle");
  const [liveWaveform, setLiveWaveform] = useState<number[]>(
    Array.from({ length: 28 }, () => 0.18),
  );
  const [recordingDurationSec, setRecordingDurationSec] = useState<number>(0);
  const [pausedPreviewUrl, setPausedPreviewUrl] = useState<string | null>(null);
  const [pausedPeaks, setPausedPeaks] = useState<number[]>([]);
  const [isTranscribingClip, setIsTranscribingClip] = useState<boolean>(false);

  // Destructive Action Confirmation State
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    action: "clear_room" | "bulk_delete";
    details: string;
  } | null>(null);
  // Mirrors pendingConfirmation synchronously: the prompt is raised mid-turn
  // and the user's next message must see it even before a re-render.
  const pendingConfirmationRef = useRef<{
    action: "clear_room" | "bulk_delete";
    details: string;
  } | null>(null);
  // Voice tool calls arrive one by one over the data channel; they are grouped
  // into one history batch that closes shortly after the last call.
  const voiceHistoryBatchOpenRef = useRef(false);
  const voiceHistoryBatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Keep the raw transcript for authorization; normalized text is only for
  // recognition/display and must not silently change the user's intent.
  const voiceUtteranceRef = useRef<{
    text: string | null;
    rawText: string | null;
    ts: number;
    turnId: number;
  }>({ text: null, rawText: null, ts: 0, turnId: 0 });
  const latestConfirmedVoiceTurnRef = useRef(0);
  // Voice undo/redo budget, mirroring the chat path: "undo" moves history one
  // step per spoken request even if the model calls undo_redo again.
  const voiceHistoryStepsRef = useRef<{ requested: number | null; ts: number; used: number }>({
    requested: null,
    ts: 0,
    used: 0,
  });
  const openVoiceHistoryBatch = () => {
    if (voiceHistoryBatchTimerRef.current) {
      clearTimeout(voiceHistoryBatchTimerRef.current);
      voiceHistoryBatchTimerRef.current = null;
    }
    if (!voiceHistoryBatchOpenRef.current) {
      voiceHistoryBatchOpenRef.current = true;
      voiceHistoryStepsRef.current.used = 0;
      projectContext?.beginHistoryBatch?.();
    }
  };
  const scheduleVoiceHistoryBatchEnd = () => {
    if (voiceHistoryBatchTimerRef.current) clearTimeout(voiceHistoryBatchTimerRef.current);
    voiceHistoryBatchTimerRef.current = setTimeout(() => {
      voiceHistoryBatchTimerRef.current = null;
      if (voiceHistoryBatchOpenRef.current) {
        voiceHistoryBatchOpenRef.current = false;
        projectContext?.endHistoryBatch?.();
      }
    }, 1500);
  };
  // Messages sent while a command is still running are queued, never dropped.
  const queuedCommandsRef = useRef<
    Array<{
      query: string;
      options?: {
        silent?: boolean;
        forceApi?: boolean;
        skipUserAppend?: boolean;
        voiceMessage?: boolean;
        typed?: boolean;
        rawTranscript?: string;
      };
    }>
  >([]);

  // Dev/QA-only: expose the visible conversation and busy state to browser automation.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || typeof window === "undefined") return;
    (window as any).__KR_QA_CHAT__ = {
      messages: chatMessages,
      isProcessing,
      isSpeaking,
      pendingConfirmation,
    };
  }, [chatMessages, isProcessing, isSpeaking, pendingConfirmation]);
  const [editingChatImage, setEditingChatImage] =
    useState<GeneratedChatImage | null>(null);
  const editingChatImageRef = useRef<GeneratedChatImage | null>(null);
  editingChatImageRef.current = editingChatImage;
  const activeGeneratedImageRef = useRef<GeneratedChatImage | null>(null);
  // Latest user message, so the number of images follows the user's own words.
  const lastUserTextRef = useRef("");
  // The options from the latest multi-image request, in order.
  const lastImageSetRef = useRef<GeneratedChatImage[]>([]);
  const generatedImageThisTurnRef = useRef<boolean>(false);
  // When design images were last requested/finished. Spoken replies about
  // them ("Here are three door designs") must not open a catalog shelf.
  const lastImageGenAtRef = useRef(0);
  const voiceGenerationStartedTurnsRef = useRef(new Set<number>());

  // References
  const realtimeClientRef = useRef<OpenAIRealtimeWebRTCClient | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const wavRecorderRef = useRef<WavVoiceRecorder | null>(null);
  const lastWaveformUpdateRef = useRef<number>(0);
  const hydratedProjectIdRef = useRef<string | null>(null);
  const persistedVoiceObjectUrlsRef = useRef<Set<string>>(new Set());
  const isCallActiveRef = useRef<boolean>(false);
  isCallActiveRef.current = isCallActive;
  const isOpenRef = useRef<boolean>(isOpen);
  isOpenRef.current = isOpen;
  const isListeningRef = useRef<boolean>(false);
  isListeningRef.current = isListening;
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastMutationToolRef = useRef<number>(0);
  const hoveredTemplateIdRef = useRef<string | null>(null);
  const lastDeterministicIntentRef = useRef<{
    tool: string;
    args: Record<string, any>;
    ts: number;
    /** Number of steps the local recognizer found; compound requests are never overridden. */
    stepCount?: number;
    /** Set once a Realtime tool call was corrected with it: one correction per utterance. */
    consumed?: boolean;
  } | null>(null);
  /** A deterministic command already executed locally for the current utterance. */
  const localDetExecRef = useRef<{
    tool: string;
    args: Record<string, any>;
    ts: number;
    turnId: number;
    promise: Promise<any>;
  } | null>(null);
  const prefetchedSessionRef = useRef<
    (PrefetchedRealtimeSession & { fetchedAt: number }) | null
  >(null);
  const prefetchPromiseRef =
    useRef<Promise<PrefetchedRealtimeSession | null> | null>(null);
  const externalPrefetchedSessionRef = useRef(externalPrefetchedSession);
  externalPrefetchedSessionRef.current = externalPrefetchedSession;
  const consumeExternalPrefetchRef = useRef(onConsumeExternalPrefetch);
  consumeExternalPrefetchRef.current = onConsumeExternalPrefetch;

  const isAssistantSpeakingRef = useRef<boolean>(false);
  const speechWatchdogRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRestartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastExecutedCommandRef = useRef<{ query: string; timestamp: number }>({
    query: "",
    timestamp: 0,
  });
  const lastSpeechEndTimeRef = useRef<number>(0);
  const lastSpokenTextRef = useRef<string>("");
  const isCommandExecutingRef = useRef<boolean>(false);
  const activeCommandIdRef = useRef<number>(0);
  const commandAbortControllerRef = useRef<AbortController | null>(null);
  const ttsAbortControllerRef = useRef<AbortController | null>(null);
  const lastProcessedUtteranceRef = useRef<{ text: string; timestamp: number }>(
    { text: "", timestamp: 0 },
  );
  const projectContext = useOptionalProject();
  const projectRef = useRef(project);
  projectRef.current = project;
  const activeVoiceSessionIdRef = useRef<string>("session-" + Date.now());
  const lastRecordedAssistantSpeechRef = useRef<string>("");
  // Saves one user turn to the project history. Failures are logged and
  // reported once (they used to be swallowed by .catch(() => {})).
  const userTurnSaveWarnedRef = useRef(false);
  const persistUserTurn = useCallback(
    (
      projectId: string,
      turn: {
        clientMessageId: string;
        content: string;
        isVoiceMessage: boolean;
        metadata?: Record<string, unknown>;
      },
    ) => {
      ProjectApi.recordMessageTurn(projectId, {
        sessionId: activeVoiceSessionIdRef.current,
        role: "user",
        ...turn,
      }).catch((error) => {
        console.error("[Conversation History] User turn not saved:", error);
        if (!userTurnSaveWarnedRef.current) {
          userTurnSaveWarnedRef.current = true;
          toast.error(
            "Your message couldn't be saved to the project history. Check the server connection.",
          );
        }
      });
    },
    [],
  );
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const catalogCategoryRef = useRef(catalogCategory);
  catalogCategoryRef.current = catalogCategory;
  const conversationHistoryRef = useRef<
    { sender: "user" | "assistant"; text: string }[]
  >(
    initialConversationTurns.length > 0
      ? initialConversationTurns
          .slice(-12)
          .map(({ sender, text }) => ({ sender, text }))
      : [],
  );

  const appendChatTurn = useCallback(
    (
      sender: "user" | "assistant",
      rawText: string,
      meta?: {
        id?: string;
        audioUrl?: string;
        waveform?: number[];
        durationSec?: number;
        isVoiceMessage?: boolean;
        receipt?: ActionReceiptItem[];
        generatedImage?: GeneratedChatImage;
      },
    ): string => {
      const clean = rawText.trim();
      if (sender === "user") lastUserTextRef.current = clean;
      const id =
        meta?.id ||
        `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (!clean && !meta?.audioUrl && !meta?.generatedImage) return id;
      setChatMessages((prev) => {
        const last = prev[prev.length - 1];
        // Collapse accidental double-appends, but never hide a user who
        // deliberately repeats a command ("undo", then "undo" again).
        const lastTs = Number(String(last?.id || "").split("-")[1]) || 0;
        if (
          last &&
          last.sender === sender &&
          last.text === clean &&
          !meta?.audioUrl &&
          Boolean(last.isVoiceMessage) === Boolean(meta?.isVoiceMessage) &&
          (sender === "assistant" || Date.now() - lastTs < 1500) &&
          !meta?.generatedImage
        ) {
          if (meta?.receipt && sender === "assistant") {
            return prev.map((m, i) => (i === prev.length - 1 ? { ...m, receipt: meta.receipt } : m));
          }
          return prev;
        }
        const appended: CaptionTurn[] = [
          ...prev,
          {
            id,
            sender,
            text: clean,
            audioUrl: meta?.audioUrl,
            waveform: meta?.waveform,
            durationSec: meta?.durationSec,
            isVoiceMessage: meta?.isVoiceMessage,
            receipt: meta?.receipt,
            generatedImage: meta?.generatedImage,
          },
        ];
        const tailStart = Math.max(0, appended.length - 80);
        const next = appended.filter(
          (turn, idx) => idx >= tailStart || Boolean(turn.generatedImage),
        );
        conversationHistoryRef.current = next
          .map((t) => ({ sender: t.sender, text: t.text }))
          .slice(-12);
        return next;
      });
      return id;
    },
    [],
  );

  const attachAudioToTurn = useCallback((turnId: string, audioUrl: string) => {
    setChatMessages((prev) =>
      prev.map((m) => (m.id === turnId ? { ...m, audioUrl } : m)),
    );
  }, []);

  const updateChatTurnText = useCallback((turnId: string, rawText: string) => {
    const clean = rawText.trim();
    setChatMessages((prev) => {
      const next = prev.map((m) =>
        m.id === turnId ? { ...m, text: clean } : m,
      );
      conversationHistoryRef.current = next
        .map((t) => ({ sender: t.sender, text: t.text }))
        .slice(-12);
      return next;
    });
  }, []);

  // Forward refs
  const handleProcessVoiceCommandRef = useRef<
    (
      query: string,
      options?: {
        silent?: boolean;
        forceApi?: boolean;
        skipUserAppend?: boolean;
        voiceMessage?: boolean;
        typed?: boolean;
        rawTranscript?: string;
      },
    ) => Promise<void>
  >(null as any);
  const startFallbackContinuousListeningRef = useRef<() => void>(() => {});

  // Cancel active command pipeline (when user interrupts or issues new command)
  const cancelActiveCommand = useCallback(() => {
    activeCommandIdRef.current++;
    if (commandAbortControllerRef.current) {
      try {
        commandAbortControllerRef.current.abort();
      } catch {}
      commandAbortControllerRef.current = null;
    }
    isCommandExecutingRef.current = false;
  }, []);

  // Stop assistant speech immediately (Zero-threshold acoustic barge-in)
  const stopSpeaking = useCallback(() => {
    lastSpeechEndTimeRef.current = Date.now();
    isAssistantSpeakingRef.current = false;
    isCommandExecutingRef.current = false;
    setIsSpeaking(false);

    if (speechWatchdogRef.current) {
      clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }

    if (ttsAbortControllerRef.current) {
      try {
        ttsAbortControllerRef.current.abort();
      } catch {}
      ttsAbortControllerRef.current = null;
    }

    // Interrupt WebRTC Realtime stream
    if (realtimeClientRef.current) {
      realtimeClientRef.current.interrupt();
    }

    // Stop fallback HTML5 audio
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
        audioPlayerRef.current.src = "";
      } catch {}
      audioPlayerRef.current = null;
    }

    // Stop browser synthesis
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    // Stop all audio elements in document to guarantee zero sound leakage on close/interrupt
    if (typeof document !== "undefined") {
      try {
        document.querySelectorAll("audio").forEach((el) => {
          // The live Realtime element is owned by the WebRTC client: interrupt()
          // above already silenced it. Stopping its remote track here would make
          // the session permanently mute and trigger a reconnect (= 2nd voice).
          if ((el as HTMLAudioElement).dataset?.lumaRealtime === "1") return;
          try {
            el.pause();
            el.currentTime = 0;
            if (el.srcObject) {
              const stream = el.srcObject as MediaStream;
              if (stream && stream.getTracks) {
                stream.getTracks().forEach((tr) => tr.stop());
              }
              el.srcObject = null;
            }
            el.src = "";
          } catch {}
        });
      } catch {}
    }
  }, []);

  // Resume microphone recognition safely after speech ends
  const resumeListeningAfterSpeech = useCallback(() => {
    lastSpeechEndTimeRef.current = Date.now();
    isAssistantSpeakingRef.current = false;
    setIsSpeaking(false);
    isCommandExecutingRef.current = false;
    if (speechWatchdogRef.current) {
      clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
    // Ensure microphone recognition is actively listening
    if (
      isCallActiveRef.current &&
      isOpen &&
      connectionStatusRef.current !== "connected"
    ) {
      try {
        recognitionRef.current?.start();
      } catch {}
    }
  }, [isOpen]);

  // Instant Low-Latency Natural Speech Engine (<50ms delivery) with Single Voice Mutex
  // Always attaches generated Coral voice audio to Luma's chat reply AND speaks aloud unless muted.
  const speakText = useCallback(
    async (
      text: string,
      opts?: {
        targetTurnId?: string;
        skipChatAppend?: boolean;
        receipt?: ActionReceiptItem[];
        forceTts?: boolean;
      },
    ) => {
      if (!isOpenRef.current) return;
      const clean = cleanConversationalText(text);
      if (!clean) return;
      lastSpokenTextRef.current = clean;
      setLatestAssistantSpeech(clean);
      setSynchronizedCaptions(clean);

      const turnId = opts?.skipChatAppend
        ? opts?.targetTurnId || "assistant-voice"
        : appendChatTurn("assistant", clean, opts?.receipt ? { receipt: opts.receipt } : undefined);

      if (
        projectRef.current?.id &&
        clean !== lastRecordedAssistantSpeechRef.current
      ) {
        lastRecordedAssistantSpeechRef.current = clean;
        ProjectApi.recordMessageTurn(projectRef.current.id, {
          sessionId: activeVoiceSessionIdRef.current,
          role: "assistant",
          content: clean,
          metadata: { channel: assistantModeRef.current === "voice" ? "voice" : "chat" },
        }).catch((error) => console.warn("[Conversation History] Assistant turn not saved:", error));
      }

      if (!isOpenRef.current || typeof window === "undefined") return;

      // In Chat mode, respond strictly in text (no TTS audio playback or voice recording attachment)
      if (assistantModeRef.current === "chat") {
        return;
      }

      // In live Voice mode, Realtime delivers audio directly over the stream.
      if (
        !opts?.forceTts &&
        assistantModeRef.current === "voice" &&
        (connectionStatusRef.current === "connected" ||
          connectionStatusRef.current === "connecting")
      ) {
        return;
      }

      // Stop any previous spoken audio before generating/playing the new reply
      if (!isVoiceMuted) {
        stopSpeaking();
      }
      if (!isOpenRef.current) return;

      const abortController = new AbortController();
      ttsAbortControllerRef.current = abortController;

      if (!isVoiceMuted) {
        isAssistantSpeakingRef.current = true;
        setIsSpeaking(true);

        if (speechWatchdogRef.current) clearTimeout(speechWatchdogRef.current);
        const safeDuration = Math.min(
          8000,
          Math.max(2000, clean.split(" ").length * 450),
        );
        speechWatchdogRef.current = setTimeout(() => {
          resumeListeningAfterSpeech();
        }, safeDuration);
      }

      // Primary: OpenAI TTS ("coral" American English)
      try {
        const res = await fetch(kitchenApiUrl("/ai/tts"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, voice: "coral" }),
          signal: abortController.signal,
        });

        if (!isOpenRef.current || abortController.signal.aborted) {
          resumeListeningAfterSpeech();
          return;
        }

        if (res.ok) {
          const blob = await res.blob();
          if (!isOpenRef.current || abortController.signal.aborted) {
            resumeListeningAfterSpeech();
            return;
          }

          const audioUrl = URL.createObjectURL(blob);
          attachAudioToTurn(turnId, audioUrl);

          if (isVoiceMuted) {
            return;
          }

          const audio = new Audio(audioUrl);
          audioPlayerRef.current = audio;
          VoiceCoordinator.claimPlayback(audio);

          audio.onplay = () => {
            if (!isOpenRef.current) {
              audio.pause();
              audioPlayerRef.current = null;
              return;
            }
            isAssistantSpeakingRef.current = true;
            setIsSpeaking(true);
          };

          audio.onended = () => {
            VoiceCoordinator.releasePlayback(audio);
            audioPlayerRef.current = null;
            resumeListeningAfterSpeech();
          };

          audio.onerror = () => {
            VoiceCoordinator.releasePlayback(audio);
            audioPlayerRef.current = null;
            resumeListeningAfterSpeech();
          };

          if (!isOpenRef.current) {
            audioPlayerRef.current = null;
            return;
          }

          await audio.play();
          return;
        }
      } catch (err: any) {
        if (err.name === "AbortError" || abortController.signal.aborted) {
          return;
        }
      }

      if (isVoiceMuted) return;

      // Last-Resort Browser Fallback: SpeechSynthesis (only if /api/ai/tts fails and still open)
      if (isOpenRef.current && "speechSynthesis" in window) {
        try {
          VoiceCoordinator.stopPlayback();
          const utterance = new SpeechSynthesisUtterance(clean);
          utterance.lang = "en-US";
          utterance.rate = 1.05;
          utterance.pitch = 1.0;

          const voices = window.speechSynthesis.getVoices();
          const naturalVoice =
            voices.find(
              (v) =>
                v.lang.startsWith("en") &&
                (v.name.includes("Natural") ||
                  v.name.includes("Google") ||
                  v.name.includes("Samantha") ||
                  v.name.includes("Jenny") ||
                  v.name.includes("Aria") ||
                  v.name.includes("Guy")),
            ) || voices.find((v) => v.lang.startsWith("en"));

          if (naturalVoice) utterance.voice = naturalVoice;

          utterance.onstart = () => {
            isAssistantSpeakingRef.current = true;
            setIsSpeaking(true);
          };

          utterance.onend = () => {
            resumeListeningAfterSpeech();
          };

          utterance.onerror = () => {
            resumeListeningAfterSpeech();
          };

          window.speechSynthesis.speak(utterance);
          return;
        } catch (synthErr) {
          console.warn("SpeechSynthesis fallback playback notice:", synthErr);
        }
      }

      resumeListeningAfterSpeech();
    },
    [isVoiceMuted, stopSpeaking, resumeListeningAfterSpeech],
  );

  const dataUrlToImageFile = useCallback(
    (dataUrl: string, fileName: string): File => {
      const [header, b64] = dataUrl.split(",");
      const mimeMatch = /data:(image\/[^;]+)/i.exec(header || "");
      const mime = mimeMatch ? mimeMatch[1] : "image/png";
      const binary = atob(b64 || "");
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new File([bytes], fileName, { type: mime });
    },
    [],
  );

  const updateGeneratedImageMeta = useCallback(
    (imageId: string, patch: Partial<GeneratedChatImage>) => {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.generatedImage?.id === imageId
            ? {
                ...m,
                ...(patch.cabinetSpec
                  ? { text: m.text.replace(/3D cabinet is ready \([^)]*\)/, "3D cabinet is ready") }
                  : {}),
                generatedImage: { ...m.generatedImage, ...patch },
              }
            : m,
        ),
      );
      if (activeGeneratedImageRef.current?.id === imageId) {
        activeGeneratedImageRef.current = {
          ...activeGeneratedImageRef.current,
          ...patch,
        };
      }
      if (editingChatImageRef.current?.id === imageId) {
        setEditingChatImage((prev) => (prev ? { ...prev, ...patch } : prev));
      }
      if (projectRef.current?.id) {
        void patchProjectChatImageMeta(projectRef.current.id, imageId, patch);
      }
    },
    [],
  );

  const inferApplyTargetFromType = useCallback(
    (
      itemType: string,
    ):
      | "ceiling"
      | "countertop"
      | "flooring"
      | "wall"
      | "backsplash"
      | "door"
      | "window"
      | "cabinet"
      | "save_only" => {
      const lower = itemType.trim().toLowerCase();
      if (lower.includes("ceiling")) return "ceiling";
      if (/cabinet|\bisland\b|\bpantry\b/.test(lower)) return "cabinet";
      if (/\bwindows?\b/.test(lower)) return "window";
      if (/\bdoors?\b/.test(lower)) return "door";
      if (lower.includes("counter")) return "countertop";
      if (lower.includes("floor") || lower === "tile") return "flooring";
      if (lower.includes("backsplash")) return "backsplash";
      if (lower.includes("wall finish") || lower === "wall") return "wall";
      return "save_only";
    },
    [],
  );

  const mapTargetToUploadType = useCallback(
    (target: string, fallbackItemType: string): string => {
      switch (target) {
        case "ceiling":
          return "Ceiling";
        case "countertop":
          return "Countertop";
        case "flooring":
          return "Flooring";
        case "wall":
          return "Wall finish";
        case "backsplash":
          return "Backsplash";
        case "door":
          return "Door";
        case "window":
          return "Window";
        default:
          return fallbackItemType || "Decor";
      }
    },
    [],
  );

  const saveChatImageToUploads = useCallback(
    async (
      img: GeneratedChatImage,
      options?: { markApplied?: boolean; overrideItemType?: string },
    ): Promise<string> => {
      const proj = projectRef.current;
      const effectiveItemType =
        options?.overrideItemType || img.itemType || "Decor";
      const matchedTypeOption = UPLOAD_ITEM_TYPES.find(
        (t) =>
          t.value !== "Other" &&
          t.value.toLowerCase() === effectiveItemType.toLowerCase(),
      );
      const existing = await loadProjectMaterials(proj.id).catch(() => []);
      const uploadId = img.savedUploadId || `ai-gen-${img.id}`;
      const existingIdx = existing.findIndex((u) => u.id === uploadId);
      const safeName = `${(img.title || effectiveItemType).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      const imageFile = img.imageUrl
        ? undefined
        : dataUrlToImageFile(img.imageDataUrl, safeName);

      const nextList = existing.map((u) => {
        if (
          options?.markApplied &&
          u.id !== uploadId &&
          u.itemType.toLowerCase() === effectiveItemType.toLowerCase()
        ) {
          return { ...u, applied: false };
        }
        return u;
      });

      const entry = {
        id: uploadId,
        file: imageFile,
        imageUrl: img.imageUrl,
        imageStoragePath: img.imageStoragePath,
        itemType: effectiveItemType,
        typeKey: matchedTypeOption ? matchedTypeOption.value : "Other",
        notes: img.title ? `${img.title} — ${img.prompt}` : img.prompt,
        selected: true,
        applied: Boolean(options?.markApplied),
        aiEnhanced: true,
        source: "ai_generated" as const,
        ...(img.objectSpec ? { objectSpec: img.objectSpec } : {}),
        ...(img.ceilingSpec ? { ceilingSpec: img.ceilingSpec } : {}),
        ...(img.doorSpec ? { doorSpec: img.doorSpec } : {}),
        ...(img.windowSpec ? { windowSpec: img.windowSpec } : {}),
        ...(img.cabinetSpec ? { cabinetSpec: img.cabinetSpec } : {}),
        ...(img.applianceSpec ? { applianceSpec: img.applianceSpec } : {}),
        createdAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        nextList[existingIdx] = entry;
      } else {
        nextList.push(entry);
      }

      await saveProjectMaterials(proj.id, nextList);
      updateGeneratedImageMeta(img.id, { savedUploadId: uploadId });
      return uploadId;
    },
    [dataUrlToImageFile, updateGeneratedImageMeta],
  );

  const handleApplyGeneratedImageToDesign = useCallback(
    async (
      img: GeneratedChatImage,
      explicitTarget?:
        | "ceiling"
        | "countertop"
        | "flooring"
        | "wall"
        | "backsplash"
        | "door"
        | "window"
        | "cabinet"
        | "room"
        | "save_only",
      wall?: "north" | "south" | "east" | "west" | "all",
      openingId?: string,
    ): Promise<{ success: boolean; message: string }> => {
      const inferred = inferApplyTargetFromType(img.itemType);
      // Everything placed from this image is tagged with its project asset,
      // so a later edit of the image can update it in the room.
      const generatedAssetId = img.projectAssetId || undefined;
      // Appliances: place the catalog appliance styled as the image.
      if (
        (img.applianceSpec || isApplianceItemType(img.itemType)) &&
        (!explicitTarget || explicitTarget === "room" || explicitTarget === "save_only" && false)
      ) {
        const applianceSpec = img.applianceSpec
          ? {
              ...img.applianceSpec,
              hasWaterDispenser: img.isEdit
                ? img.applianceSpec.hasWaterDispenser
                : hasExplicitWaterDispenserRequest(img.prompt),
            }
          : null;
        const item = applianceSpec ? applianceCatalogItem(applianceSpec, CATALOG_ITEMS) : null;
        if (!item) {
          const msg = `"${img.title}" was not placed: ${img.applianceSpecNote || "the appliance in the image could not be matched to a 3D appliance model"}. Generate it again to retry.`;
          toast.error(msg);
          return { success: false, message: msg };
        }
        if (!onAddObject) {
          return { success: false, message: "Adding objects is unavailable in this view." };
        }
        onAddObject(item, { name: img.title || item.name, generatedAssetId });
        const uploadId = await saveChatImageToUploads(img, { markApplied: true });
        updateGeneratedImageMeta(img.id, { appliedTarget: "3D Appliance", savedUploadId: uploadId });
        if (designMode === "2d") onSelectDesignMode?.("split");
        toast.success(`Placed "${img.title || item.name}" in the room`);
        return {
          success: true,
          message: `Placed "${img.title || item.name}" as a 3D ${img.applianceSpec!.appliance.replace(/_/g, " ")} (${item.defaultDimensions.width}" W, finish ${img.applianceSpec!.finishColor}).`,
        };
      }
      // Objects with a 3D model are placed as that model; "room" without a
      // model is reported, never faked with a flat image.
      // "Put this painting on the wall" hangs the piece; it must not turn the
      // whole wall surface into the picture.
      const objectOnWall =
        explicitTarget === "wall" &&
        Boolean(img.objectSpec) &&
        !/wall\s*finish|^wall$/i.test(String(img.itemType || "").trim());
      if (
        explicitTarget === "room" ||
        objectOnWall ||
        (!explicitTarget && img.objectSpec && inferred === "save_only")
      ) {
        if (!img.objectSpec) {
          const msg = img.objectSpecNote
            ? `"${img.title}" has no 3D model (${img.objectSpecNote.replace(/^No 3D model:\s*/, "")}). It was not placed.`
            : `"${img.title}" has no 3D model, so it cannot be placed in the room. Generate it as furniture, lighting or decor.`;
          toast.error(msg);
          return { success: false, message: msg };
        }
        // Paintings show the generated picture itself, not a stand-in pattern.
        const spec = await withArtImage(img.objectSpec, img.imageDataUrl);
        const live = projectContext?.getLatestProject?.() ?? projectRef.current;
        const placed = createPlacedSpecObject(spec, {
          dimensions: live.dimensions,
          objects: live.objects || [],
          openings: live.openings || [],
        });
        if (!placed.ok) {
          toast.error(placed.reason);
          return { success: false, message: `Not placed: ${placed.reason}` };
        }
        if (!onAddMultipleObjects) {
          return { success: false, message: "Adding objects is unavailable in this view." };
        }
        onAddMultipleObjects([{ ...placed.object, generatedAssetId }]);
        const uploadId = await saveChatImageToUploads(img, { markApplied: true });
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "3D Model",
          savedUploadId: uploadId,
        });
        if (designMode === "2d") onSelectDesignMode?.("split");
        const s = placed.object.dimensions;
        toast.success(`Placed "${placed.object.name}" ${placed.where}`);
        return {
          success: true,
          message: `Placed "${placed.object.name}" as a 3D model ${placed.where} (${Math.round(s.width)}" W x ${Math.round(s.depth)}" D x ${Math.round(s.height)}" H) [id:${placed.object.id}].`,
        };
      }
      // "room" was fully handled above, so only surface targets remain.
      const target = explicitTarget || inferred;
      const overrideType = mapTargetToUploadType(target, img.itemType);
      const shouldApply = target !== "save_only";

      const uploadId = await saveChatImageToUploads(img, {
        markApplied: shouldApply,
        overrideItemType: overrideType,
      });

      const liveMats = projectRef.current.materials;
      const liveProject = projectContext?.getLatestProject?.() ?? projectRef.current;
      const roomSize = {
        width: liveProject.dimensions.widthInches,
        length: liveProject.dimensions.lengthInches,
        height: liveProject.dimensions.heightInches,
      };
      if (target === "ceiling") {
        // Real 3D ceiling from the design spec; images without one (older
        // assets) are read by the vision model first.
        let spec: CeilingSpec | undefined = img.ceilingSpec;
        let readNote = "";
        if (!spec) {
          toast.info("Reading the ceiling design to build it in 3D...");
          const resolved = await resolveArchitecturalSpecForUpload(projectRef.current.id, uploadId, "ceiling", roomSize);
          if (resolved.ok && resolved.kind === "ceiling") {
            spec = resolved.spec;
            updateGeneratedImageMeta(img.id, { ceilingSpec: spec, archSpecNote: undefined });
          } else if (!resolved.ok) {
            readNote = resolved.error;
          }
        }
        if (!spec) {
          const msg = `"${img.title}" was not placed: its 3D ceiling could not be built (${readNote || "no design spec"}).`;
          toast.error(msg);
          return { success: false, message: msg };
        }
        onApplyMaterials({ ceiling: { ...ceilingMaterialFromSpec(spec, uploadId, img.title || spec.name), generatedAssetId } });
        onEnsureCeilingVisible?.();
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "Ceiling",
          savedUploadId: uploadId,
        });
        toast.success(`Built "${img.title}" as a 3D ceiling`);
        return {
          success: true,
          message: `Built "${img.title}" as a 3D ceiling (${spec.style.replace(/_/g, " ")}${spec.centerFixture !== "none" ? `, ${spec.centerFixture.replace(/_/g, " ")}` : ""}) in 2D and 3D.`,
        };
      }
      if (target === "door" || target === "window" || target === "cabinet") {
        // Real 3D geometry from the design spec; images without one (older
        // assets) are read by the vision model first.
        const kind = target;
        const metaKey = kind === "door" ? "doorSpec" : kind === "window" ? "windowSpec" : "cabinetSpec";
        const refreshSinkSpec =
          kind === "cabinet" &&
          !img.cabinetSpec?.sinkBasins &&
          /\bsink\b/i.test(`${img.title} ${img.prompt} ${img.cabinetSpec?.name || ""} ${img.cabinetSpec?.description || ""}`);
        let input: ArchitecturalApplyInput | null =
          kind === "door" && img.doorSpec
            ? { kind, spec: img.doorSpec }
            : kind === "window" && img.windowSpec
              ? { kind, spec: img.windowSpec }
              : kind === "cabinet" && img.cabinetSpec && !refreshSinkSpec
                ? { kind, spec: img.cabinetSpec }
                : null;
        let readNote = "";
        if (!input) {
          toast.info(`${refreshSinkSpec ? "Re-reading" : "Reading"} the ${kind} design to build it in 3D...`);
          const resolved = await resolveArchitecturalSpecForUpload(projectRef.current.id, uploadId, kind, roomSize, refreshSinkSpec);
          if (resolved.ok && resolved.kind !== "ceiling") {
            input = resolved as ArchitecturalApplyInput;
            updateGeneratedImageMeta(img.id, { [metaKey]: resolved.spec, archSpecNote: undefined });
          } else if (!resolved.ok) {
            readNote = resolved.error;
          }
        }
        if (!input) {
          const msg = `"${img.title}" was not applied: its 3D ${kind} could not be built (${readNote || "no design spec"}).`;
          toast.error(msg);
          return { success: false, message: msg };
        }
        const plan = planArchitecturalApply(input, {
          uploadId,
          label: img.title,
          project: {
            dimensions: liveProject.dimensions,
            openings: liveProject.openings || [],
            objects: liveProject.objects || [],
          },
          openingId: kind === "cabinet" ? undefined : openingId,
        });
        if (!plan.ok) {
          toast.error(plan.reason);
          return { success: false, message: `${kind[0].toUpperCase()}${kind.slice(1)} not applied: ${plan.reason}` };
        }
        let id = "";
        let size = "";
        if (plan.action === "add_object") {
          if (!onAddMultipleObjects) return { success: false, message: "Adding objects is unavailable in this view." };
          onAddMultipleObjects([{ ...plan.object, generatedAssetId }]);
          id = plan.object.id;
          const d = plan.object.dimensions;
          size = `${Math.round(d.width)}" W x ${Math.round(d.depth)}" D x ${Math.round(d.height)}" H`;
        } else if (plan.action === "add_opening" || plan.action === "update_opening") {
          if (plan.action === "add_opening") {
            if (!onAddOpening) return { success: false, message: `Adding ${kind}s is unavailable in this view.` };
            onAddOpening({ ...plan.opening, generatedAssetId });
          } else {
            if (!onUpdateOpening) return { success: false, message: `Updating ${kind}s is unavailable in this view.` };
            onUpdateOpening({ ...plan.opening, generatedAssetId });
          }
          id = plan.opening.id;
          size = `${Math.round(plan.opening.widthInches)}" W x ${Math.round(plan.opening.heightInches)}" H`;
        }
        if (designMode === "2d") onSelectDesignMode?.("split");
        const label = kind === "door" ? "Door" : kind === "window" ? "Window" : "3D Cabinet";
        updateGeneratedImageMeta(img.id, { appliedTarget: label, savedUploadId: uploadId });
        toast.success(plan.message);
        return { success: true, message: `${plan.message} (${size}) [id:${id}].` };
      }
      if (target === "countertop") {
        onApplyMaterials({
          countertop: {
            ...liveMats.countertop,
            id: `custom-top-${uploadId}`,
            generatedAssetId,
            name: img.title || "Custom AI Countertop",
            customUploadId: uploadId,
          },
        });
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "Countertop",
          savedUploadId: uploadId,
        });
        toast.success(`Applied "${img.title}" to countertops`);
        return {
          success: true,
          message: `Applied "${img.title}" to your countertops in 2D and 3D.`,
        };
      }
      if (target === "flooring") {
        onApplyMaterials({
          flooring: {
            ...liveMats.flooring,
            id: `custom-floor-${uploadId}`,
            generatedAssetId,
            name: img.title || "Custom AI Flooring",
            customUploadId: uploadId,
          },
        });
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "Flooring",
          savedUploadId: uploadId,
        });
        toast.success(`Applied "${img.title}" to flooring`);
        return {
          success: true,
          message: `Applied "${img.title}" to your room flooring in 2D and 3D.`,
        };
      }
      if (target === "wall") {
        onApplyMaterials({
          wallPaint: {
            ...liveMats.wallPaint,
            id: `custom-wall-${uploadId}`,
            generatedAssetId,
            name: img.title || "Custom AI Wall Finish",
            accentWall: wall || "all",
            customUploadId: uploadId,
          },
        });
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "Walls",
          savedUploadId: uploadId,
        });
        toast.success(`Applied "${img.title}" to walls`);
        return {
          success: true,
          message: `Applied "${img.title}" to the room walls.`,
        };
      }
      if (target === "backsplash") {
        onApplyMaterials({
          backsplash: {
            ...liveMats.backsplash,
            id: `custom-bs-${uploadId}`,
            generatedAssetId,
            name: img.title || "Custom AI Backsplash",
            customUploadId: uploadId,
          },
        });
        updateGeneratedImageMeta(img.id, {
          appliedTarget: "Backsplash",
          savedUploadId: uploadId,
        });
        toast.success(`Applied "${img.title}" to backsplash`);
        return {
          success: true,
          message: `Applied "${img.title}" to your backsplash.`,
        };
      }

      toast.success(`Saved "${img.title}" to Project Assets`);
      return {
        success: true,
        message: `Saved "${img.title}" to Project Assets under ${overrideType}.`,
      };
    },
    [
      designMode,
      onAddMultipleObjects,
      onAddObject,
      onSelectDesignMode,
      projectContext,
      inferApplyTargetFromType,
      mapTargetToUploadType,
      onApplyMaterials,
      onEnsureCeilingVisible,
      onAddOpening,
      onUpdateOpening,
      saveChatImageToUploads,
      updateGeneratedImageMeta,
    ],
  );

  /**
   * After an image is edited, every place it was used in the room (3D models,
   * appliances, cabinets, doors, windows, ceiling and surface finishes) is
   * switched to the edited version, keeping each item's position. Items are
   * found by the project asset they were placed from (generatedAssetId).
   * Returns a short label for each thing that was updated.
   */
  const syncPlacedDesignVersions = useCallback(
    async (assetId: string, next: GeneratedChatImage): Promise<string[]> => {
      const live = projectContext?.getLatestProject?.() ?? projectRef.current;
      const updated: string[] = [];
      // Fields that make up an object's identity in the room, never replaced.
      const keepPlacement = ({ id: _id, position: _p, rotation: _r, name: _n, ...rest }: DesignObject) => rest;

      for (const obj of (live.objects || []).filter((o) => o.generatedAssetId === assetId)) {
        if (!onUpdateObject) break;
        let fresh: Partial<DesignObject> | null = null;
        if (obj.cabinetSpec && next.cabinetSpec) {
          const uploadId = await saveChatImageToUploads(next, { markApplied: true });
          const plan = planArchitecturalApply(
            { kind: "cabinet", spec: next.cabinetSpec },
            {
              uploadId,
              label: next.title,
              project: {
                dimensions: live.dimensions,
                openings: live.openings || [],
                objects: (live.objects || []).filter((o) => o.id !== obj.id),
              },
            },
          );
          if (plan.ok && plan.action === "add_object") fresh = keepPlacement(plan.object);
        } else if (obj.parametricSpec && next.objectSpec) {
          const spec = await withArtImage(next.objectSpec, next.imageDataUrl);
          const placed = createPlacedSpecObject(spec, {
            dimensions: live.dimensions,
            objects: (live.objects || []).filter((o) => o.id !== obj.id),
            openings: live.openings || [],
          });
          if (placed.ok) fresh = keepPlacement(placed.object);
        } else if (!obj.parametricSpec && !obj.cabinetSpec && next.applianceSpec) {
          const item = applianceCatalogItem(next.applianceSpec, CATALOG_ITEMS);
          if (item) {
            fresh = {
              catalogId: item.id,
              category: item.category,
              subcategory: (item as any).subcategory,
              renderType: (item as any).renderType,
              dimensions: { ...item.defaultDimensions },
              applianceStyle: (item as any).applianceStyle,
              hasWaterDispenser: item.hasWaterDispenser,
              waterDispenserRequested: item.waterDispenserRequested,
              applianceFinish: item.applianceFinish,
              finishColor: (item as any).finishColor,
              secondaryColor: (item as any).secondaryColor,
              unitPrice: item.price,
              laborHours: item.laborHours,
            };
          }
        }
        if (fresh) {
          onUpdateObject(obj.id, { ...fresh, generatedAssetId: assetId });
          updated.push(obj.name);
        }
      }

      for (const opening of (live.openings || []).filter((o) => o.generatedAssetId === assetId)) {
        const kind = opening.windowSpec || opening.type === "window" ? "window" : "door";
        if ((kind === "door" && !next.doorSpec) || (kind === "window" && !next.windowSpec)) continue;
        const res = await handleApplyGeneratedImageToDesign(next, kind, undefined, opening.id);
        if (res.success) updated.push(opening.name || kind);
      }

      // A finish counts only while it is still the custom image (a catalog
      // finish chosen later replaces the id, and must not be overwritten).
      const mats = live.materials as unknown as Record<string, { id?: string; generatedAssetId?: string; accentWall?: string } | undefined>;
      const slots = [
        ["countertop", "countertop", "countertops"],
        ["flooring", "flooring", "flooring"],
        ["backsplash", "backsplash", "backsplash"],
        ["wallPaint", "wall", "walls"],
        ["ceiling", "ceiling", "ceiling"],
      ] as const;
      for (const [key, target, label] of slots) {
        const mat = mats?.[key];
        if (mat?.generatedAssetId !== assetId || !String(mat.id || "").startsWith("custom-")) continue;
        const wall = key === "wallPaint" ? (mat.accentWall as "north" | "south" | "east" | "west" | "all" | undefined) : undefined;
        const res = await handleApplyGeneratedImageToDesign(next, target, wall);
        if (res.success) updated.push(label);
      }
      return updated;
    },
    [handleApplyGeneratedImageToDesign, onUpdateObject, projectContext, saveChatImageToUploads],
  );

  // Images still being generated, shown in chat as placeholder cards.
  const [pendingImageJobs, setPendingImageJobs] = useState<PendingImageJob[]>([]);
  const [galleryImageIds, setGalleryImageIds] = useState<string[] | null>(null);
  const [galleryJobId, setGalleryJobId] = useState<string | null>(null);
  const galleryJobIdRef = useRef<string | null>(null);

  // Keep the hydrated latest set until a new generation starts; afterward the
  // gallery is scoped to the image IDs produced by that generation only.
  const latestDesignSet = useMemo(() => {
    if (galleryImageIds !== null) {
      return selectGeneratedDesigns(chatMessages, galleryImageIds);
    }
    const set: GeneratedChatImage[] = [];
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      const turn = chatMessages[i];
      if (turn.generatedImage) set.unshift(turn.generatedImage);
      else if (turn.sender === "user" && set.length > 0) break;
    }
    return set.slice(-MAX_DESIGN_IMAGES);
  }, [chatMessages, galleryImageIds]);
  const activePendingImageJobs = pendingImageJobs.filter(
    (job) => job.id === galleryJobId,
  );
  const startImageJob = useCallback((label: string, total: number, isEdit = false) => {
    const id = `img-job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    galleryJobIdRef.current = id;
    setGalleryJobId(id);
    setGalleryImageIds([]);
    lastImageSetRef.current = [];
    if (assistantModeRef.current === "voice") setViewMode("generated_designs");
    setPendingImageJobs((prev) => [...prev, { id, label, total, done: 0, isEdit }]);
    return id;
  }, []);
  const tickImageJob = useCallback((id: string) => {
    setPendingImageJobs((prev) => prev.map((j) => (j.id === id ? { ...j, done: j.done + 1 } : j)));
  }, []);
  const endImageJob = useCallback((id: string) => {
    setPendingImageJobs((prev) => prev.filter((j) => j.id !== id));
  }, []);

  // Generate independently and show each successful image as soon as it is ready.
  const generateDesignImageSet = useCallback(
    async (
      requests: NormalizedImageGenerationRequest[],
      requestedTotal?: number,
    ): Promise<{ success: boolean; message: string; userMessage?: string }> => {
      const proj = projectRef.current;
      setEditingChatImage(null);
      // Chat shows the images in the conversation; voice opens the designs
      // page (skeletons first, then the options). Voice stays connected.
      if (assistantModeRef.current !== "voice") setViewMode("voice_orb");
      const total = requests.reduce((sum, request) => sum + request.count, 0);
      const jobId = startImageJob(
        requests.map((request) => request.itemType || "design").join(", "),
        total,
      );
      const errors: string[] = [];
      const persistenceWarnings: string[] = [];
      // Images whose 3D model could not be built with them (backend model3d).
      const modelFailures: string[] = [];
      const buildImage = (
        data: any,
        request: NormalizedImageGenerationRequest,
        optionIndex: number,
      ): GeneratedChatImage => {
        const rawTitle =
          typeof data.title === "string"
            ? data.title
            : request.title || "Custom Design";
        // "Kitchen Island Design Options" names the set, not one option.
        const baseTitle =
          rawTitle
            .replace(/\s+(?:options|concepts|variations|ideas|alternatives)(?=\s*(?:\(option\s*\d+\))?\s*$)/i, "")
            .replace(/\bDesigns(?=\s*(?:\(option\s*\d+\))?\s*$)/i, "Design")
            .trim() || rawTitle;
        return {
          id: `gen-${Date.now()}-${optionIndex}-${Math.random().toString(36).slice(2, 6)}`,
          projectAssetId:
            typeof data.projectAsset?.id === "string"
              ? data.projectAsset.id
              : undefined,
          imageDataUrl:
            typeof data.image === "string" ? data.image : data.imageUrl,
          imageUrl:
            typeof data.imageUrl === "string" ? data.imageUrl : undefined,
          imageStoragePath:
            typeof data.imageStoragePath === "string"
              ? data.imageStoragePath
              : undefined,
          title: /option\s*\d/i.test(baseTitle)
            ? baseTitle
            : request.count > 1
              ? `${baseTitle} (Option ${optionIndex + 1})`
              : baseTitle,
          itemType:
            typeof data.itemType === "string"
              ? data.itemType
              : request.itemType || "Decor",
          prompt: request.prompt,
          isEdit: false,
          objectSpec: data.objectSpec && typeof data.objectSpec === "object" ? sanitizeObjectSpec(data.objectSpec) : undefined,
          objectSpecNote: typeof data.objectSpecNote === "string" ? data.objectSpecNote : undefined,
          ceilingSpec: data.ceilingSpec && typeof data.ceilingSpec === "object" ? sanitizeCeilingSpec(data.ceilingSpec) : undefined,
          doorSpec: data.doorSpec && typeof data.doorSpec === "object" ? sanitizeDoorSpec(data.doorSpec) : undefined,
          windowSpec: data.windowSpec && typeof data.windowSpec === "object" ? sanitizeWindowSpec(data.windowSpec) : undefined,
          cabinetSpec: data.cabinetSpec && typeof data.cabinetSpec === "object" ? sanitizeCabinetSpec(data.cabinetSpec) : undefined,
          archSpecNote: typeof data.archSpecNote === "string" ? data.archSpecNote : undefined,
          applianceSpec: data.applianceSpec && typeof data.applianceSpec === "object" ? sanitizeApplianceSpec(data.applianceSpec) : undefined,
          applianceSpecNote: typeof data.applianceSpecNote === "string" ? data.applianceSpecNote : undefined,
        };
      };
      const showImage = (genImg: GeneratedChatImage) => {
        appendChatTurn("assistant", `${genImg.title}`, { id: genImg.id, generatedImage: genImg });
        if (
          !genImg.projectAssetId ||
          !genImg.imageUrl ||
          !genImg.imageStoragePath
        ) {
          persistenceWarnings.push(genImg.title);
          return;
        }
        void saveProjectGeneratedPreview(proj.id, {
          id: genImg.id,
          imageDataUrl: genImg.imageUrl || genImg.imageDataUrl,
          imageUrl: genImg.imageUrl,
          imageStoragePath: genImg.imageStoragePath,
          viewMode: "chat",
          notes: `${genImg.title}: ${genImg.prompt}`,
          itemTypes: [genImg.itemType],
          uploadIds: [],
          createdAt: new Date().toISOString(),
          title: genImg.title,
          prompt: genImg.prompt,
          isEdit: false,
          assistantText: genImg.title,
          objectSpec: genImg.objectSpec,
          objectSpecNote: genImg.objectSpecNote,
          ceilingSpec: genImg.ceilingSpec,
          doorSpec: genImg.doorSpec,
          windowSpec: genImg.windowSpec,
          cabinetSpec: genImg.cabinetSpec,
          archSpecNote: genImg.archSpecNote,
          applianceSpec: genImg.applianceSpec,
          applianceSpecNote: genImg.applianceSpecNote,
        }).catch((error: unknown) => {
          console.error("Could not save the generated Firebase image reference:", error);
          toast.error(
            "The image was uploaded, but its preview could not be saved to this project's history.",
          );
        });
      };
      const tasks = requests.flatMap((request, requestIndex) =>
        Array.from({ length: request.count }, (_, optionIndex) => ({
          request,
          requestIndex,
          optionIndex,
        })),
      );
      const byOption: (GeneratedChatImage | null)[] = new Array(tasks.length).fill(null);
      try {
        await Promise.all(
          tasks.map(async ({ request, optionIndex }, taskIndex) => {
            const optionPrompt =
              request.count > 1
                ? designOptionPrompt(request.prompt, optionIndex)
                : request.prompt;
            try {
              const res = await fetch(kitchenApiUrl("/ai/generate-item-image"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  prompt: optionPrompt,
                  projectId: proj.id,
                  itemType: request.itemType,
                  theme: projectThemeSummary(proj.materials),
                  title: request.title
                    ? request.count > 1
                      ? `${request.title} (Option ${optionIndex + 1})`
                      : request.title
                    : undefined,
                  roomType: proj.roomType || "kitchen",
                  room: {
                    width: proj.dimensions?.widthInches,
                    length: proj.dimensions?.lengthInches,
                    height: proj.dimensions?.heightInches,
                  },
                }),
              });
              const data = await res.json().catch(() => ({}));
              const imageSource =
                typeof data.image === "string"
                  ? data.image
                  : typeof data.imageUrl === "string"
                    ? data.imageUrl
                    : null;
              if (
                !res.ok ||
                !imageSource
              ) {
                errors.push(
                  `${request.title || request.itemType || "Design"} option ${optionIndex + 1}: ${typeof data.error === "string" ? data.error : `HTTP ${res.status}`}`,
                );
                return;
              }
              if (
                typeof data.projectAsset?.id === "string" &&
                typeof data.imageUrl === "string" &&
                typeof data.imageStoragePath === "string"
              ) {
                notifyProjectAssetsUpdated(proj.id);
              }
              const generatedImage = buildImage(data, request, optionIndex);
              if (data.model3d?.status === "failed") modelFailures.push(generatedImage.title);
              byOption[taskIndex] = generatedImage;
              showImage(generatedImage);
              if (galleryJobIdRef.current === jobId) {
                const currentSet = byOption.filter(
                  (image): image is GeneratedChatImage => image !== null,
                );
                setGalleryImageIds(currentSet.map((image) => image.id));
                lastImageSetRef.current = currentSet;
                activeGeneratedImageRef.current = currentSet[0] || null;
              }
            } catch (err) {
              errors.push(
                `${request.title || request.itemType || "Design"} option ${optionIndex + 1}: ${err instanceof Error ? err.message : String(err)}`,
              );
            } finally {
              tickImageJob(jobId);
            }
          }),
        );
      } finally {
        endImageJob(jobId);
        lastImageGenAtRef.current = Date.now();
      }
      const made = byOption.filter((g): g is GeneratedChatImage => g !== null);

      const groupSummary = requests
        .map((request, requestIndex) => {
          const madeCount = tasks.reduce(
            (sum, task, taskIndex) =>
              task.requestIndex === requestIndex && byOption[taskIndex]
                ? sum + 1
                : sum,
            0,
          );
          if (madeCount === 0) return null;
          const label = (request.title || request.itemType || "custom")
            .replace(/\s+design$/i, "")
            .trim()
            .toLowerCase();
          return `${madeCount} ${label} design${madeCount === 1 ? "" : "s"}`;
        })
        .filter((part): part is string => part !== null)
        .join(" and ");
      const askedTotal =
        requestedTotal ?? requests.reduce((sum, request) => sum + request.count, 0);
      const omittedByLimit = Math.max(0, askedTotal - total);
      const capNote = omittedByLimit
        ? ` You asked for ${askedTotal}; ${omittedByLimit} were omitted because the limit is ${MAX_DESIGN_IMAGES} images total per request.`
        : "";
      if (made.length === 0) {
        const msg = `Could not generate the requested designs. ${errors.join("; ")}`;
        toast.error(msg);
        return { success: false, message: msg };
      }
      toast.success(
        made.length === total
          ? made.length === 1
            ? "Image generated successfully"
            : `${made.length} images generated successfully`
          : `${made.length} of ${total} images generated`,
      );
      if (persistenceWarnings.length > 0) {
        toast.error(
          `${persistenceWarnings.length} generated image(s) could not be saved to this project's assets. Update or restart the backend and try again.`,
        );
      }

      if (galleryJobIdRef.current === jobId) {
        setGalleryImageIds(made.map((image) => image.id));
        lastImageSetRef.current = made;
        activeGeneratedImageRef.current = made[0];
      }
      generatedImageThisTurnRef.current = true;

      errors.sort();
      const failedNote =
        errors.length > 0 ? ` ${errors.length} image(s) failed: ${errors.join("; ")}.` : "";
      if (errors.length > 0) toast.error(`${errors.length} design images failed to generate`);
      const summary = `Generated ${groupSummary}: ${made.map((g) => `"${g.title}"`).join(", ")}.${failedNote}${capNote}`;
      const countLabel = groupSummary;
      const shortNote =
        made.length === 1
          ? `Here's your ${groupSummary}. Tap Apply when you like it.`
          : `Here are ${groupSummary}. Choose an image and tap Apply.`;
      const userMessage =
        shortNote +
        (errors.length > 0 ? ` (${errors.length} couldn't be generated.)` : "") +
        (modelFailures.length > 0
          ? ` The 3D model for ${modelFailures.length === 1 ? `"${modelFailures[0]}"` : `${modelFailures.length} of them`} couldn't be built, so ask me to generate ${modelFailures.length === 1 ? "it" : "them"} again before placing.`
          : "") +
        (omittedByLimit
          ? ` ${omittedByLimit} additional image${omittedByLimit === 1 ? " was" : "s were"} omitted by the ${MAX_DESIGN_IMAGES}-image request limit.`
          : "");
      appendChatTurn("assistant", userMessage);
      return {
        success: true,
        userMessage: countLabel,
        message: `${summary} None of them is in the room until applied: call apply_generated_image with option = the number the user names ("option 2", "the second one" -> option 2); without one it applies option 1. Options appear in the requested group order. The images and a short note are already shown in chat: reply in ONE short friendly sentence and do not list the titles or repeat these instructions.`,
      };
    },
    [appendChatTurn, startImageJob, tickImageJob, endImageJob],
  );

  const handleGenerateDesignImageAction = useCallback(
    async (args: {
      prompt: string;
      itemType?: string;
      editPrevious?: boolean;
      title?: string;
      count?: number;
      items?: ImageGenerationRequest[];
    }): Promise<{ success: boolean; message: string; userMessage?: string }> => {
      const proj = projectRef.current;
      const cleanPrompt = args.prompt?.trim();
      if (!cleanPrompt) {
        return {
          success: false,
          message: "Please describe the design image to generate.",
        };
      }

      lastImageGenAtRef.current = Date.now();
      const countText =
        assistantModeRef.current === "voice"
          ? voiceUtteranceRef.current.text || cleanPrompt
          : lastUserTextRef.current;
      const isNewDesignRequest =
        isDesignGenerationRequest(countText) ||
        isDesignGenerationRequest(cleanPrompt);
      // Never generate until the USER has said what to generate. The model's
      // prompt is not evidence: for "can you generate an image?" it invents a
      // subject. Only edits of an existing image are exempt.
      const isEditOfExisting =
        !isNewDesignRequest &&
        Boolean(
          editingChatImageRef.current ||
            (args.editPrevious && activeGeneratedImageRef.current),
        );
      if (
        !isEditOfExisting &&
        !userNamedImageSubject({
          // The user's latest words (typed, spoken or a voice note), never
          // the model's prompt.
          userText: lastUserTextRef.current,
          recentTurns: conversationHistoryRef.current,
          hasActiveImage: Boolean(activeGeneratedImageRef.current),
        })
      ) {
        const ask =
          "Sure! What would you like me to create: a whole room style, or a specific item like a ceiling, door, countertop, cabinet, lighting or decor?";
        return {
          success: false,
          userMessage: ask,
          message: `NOT EXECUTED: the user has not said what the image should show, so no image was generated. Ask them in one short friendly sentence, for example: "${ask}" Do not suggest or pick a subject yourself, and do not call generate_design_image until they name one.`,
        };
      }

      if (isNewDesignRequest && args.items?.length) {
        const normalized = normalizeImageGenerationRequests(args.items);
        if (normalized.requests.length === 0) {
          return {
            success: false,
            message: "Please describe at least one item type to generate.",
          };
        }
        return await generateDesignImageSet(
          normalized.requests,
          normalized.requestedTotal,
        );
      }

      // "make option 2 darker": edit that option of the latest set.
      if (
        !isNewDesignRequest &&
        args.editPrevious &&
        !editingChatImageRef.current &&
        lastImageSetRef.current.length > 1
      ) {
        const picked = pickImageOption(lastUserTextRef.current, lastImageSetRef.current);
        if (picked) activeGeneratedImageRef.current = picked;
      }
      const sourceImage = isNewDesignRequest
        ? null
        : editingChatImageRef.current ||
          (args.editPrevious ? activeGeneratedImageRef.current : null);

      // How many images: the user's own words decide (1 for one item, their
      // number up to 4, 3 for a plural request); edits are always one.
      const countDecision = decideImageCount({
        userText: countText,
        modelCount: args.count,
        isEdit: Boolean(sourceImage),
      });
      if (countDecision.count > 1) {
        return await generateDesignImageSet(
          [
            {
              prompt: cleanPrompt,
              itemType: args.itemType,
              title: args.title,
              count: countDecision.count,
            },
          ],
          countDecision.requested,
        );
      }

      const jobId = startImageJob(args.itemType || sourceImage?.itemType || "design", 1, Boolean(sourceImage));
      let res: Response;
      let data: any;
      try {
      res = await fetch(kitchenApiUrl("/ai/generate-item-image"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: cleanPrompt,
          projectId: proj.id,
          // The server decides the item type from the prompt first and only
          // falls back to the source image's type, so a door request made
          // while another image is active becomes a new door.
          itemType: args.itemType,
          sourceItemType: sourceImage?.itemType,
          theme: projectThemeSummary(proj.materials),
          title: args.title,
          roomType: proj.roomType || "kitchen",
          sourceImageDataUrl: sourceImage?.imageStoragePath
            ? undefined
            : sourceImage?.imageDataUrl,
          sourceImageStoragePath: sourceImage?.imageStoragePath,
          // The edit replaces this asset in Project Assets instead of adding a copy.
          sourceProjectAssetId: sourceImage?.projectAssetId,
          previousObjectSpec: sourceImage?.objectSpec,
          previousCeilingSpec: sourceImage?.ceilingSpec,
          previousDoorSpec: sourceImage?.doorSpec,
          previousWindowSpec: sourceImage?.windowSpec,
          previousCabinetSpec: sourceImage?.cabinetSpec,
          room: {
            width: proj.dimensions?.widthInches,
            length: proj.dimensions?.lengthInches,
            height: proj.dimensions?.heightInches,
          },
        }),
      });
      data = await res.json().catch(() => ({}));
      } catch (err) {
        endImageJob(jobId);
        const errMsg = `Could not generate design image: ${err instanceof Error ? err.message : String(err)}`;
        toast.error(errMsg);
        return { success: false, message: errMsg };
      }
      endImageJob(jobId);
      lastImageGenAtRef.current = Date.now();
      const imageSource =
        typeof data.image === "string"
          ? data.image
          : typeof data.imageUrl === "string"
            ? data.imageUrl
            : null;
      if (!res.ok || !imageSource) {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : "Could not generate design image.";
        toast.error(errMsg);
        return { success: false, message: errMsg };
      }

      const genImg: GeneratedChatImage = {
        id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        projectAssetId:
          typeof data.projectAsset?.id === "string"
            ? data.projectAsset.id
            : undefined,
        imageDataUrl: imageSource,
        imageUrl:
          typeof data.imageUrl === "string" ? data.imageUrl : undefined,
        imageStoragePath:
          typeof data.imageStoragePath === "string"
            ? data.imageStoragePath
            : undefined,
        title:
          typeof data.title === "string"
            ? data.title
            : args.title || "Custom Design",
        itemType:
          typeof data.itemType === "string"
            ? data.itemType
            : args.itemType || "Decor",
        prompt: cleanPrompt,
        isEdit: Boolean(data.isEdit),
        objectSpec:
          data.objectSpec && typeof data.objectSpec === "object"
            ? sanitizeObjectSpec(data.objectSpec)
            : undefined,
        objectSpecNote:
          typeof data.objectSpecNote === "string" ? data.objectSpecNote : undefined,
        ceilingSpec:
          data.ceilingSpec && typeof data.ceilingSpec === "object"
            ? sanitizeCeilingSpec(data.ceilingSpec)
            : undefined,
        doorSpec:
          data.doorSpec && typeof data.doorSpec === "object"
            ? sanitizeDoorSpec(data.doorSpec)
            : undefined,
        windowSpec:
          data.windowSpec && typeof data.windowSpec === "object"
            ? sanitizeWindowSpec(data.windowSpec)
            : undefined,
        cabinetSpec:
          data.cabinetSpec && typeof data.cabinetSpec === "object"
            ? sanitizeCabinetSpec(data.cabinetSpec)
            : undefined,
        archSpecNote:
          typeof data.archSpecNote === "string" ? data.archSpecNote : undefined,
        applianceSpec:
          data.applianceSpec && typeof data.applianceSpec === "object"
            ? sanitizeApplianceSpec(data.applianceSpec)
            : undefined,
        applianceSpecNote:
          typeof data.applianceSpecNote === "string" ? data.applianceSpecNote : undefined,
      };
      const hasProjectAsset =
        Boolean(genImg.projectAssetId) &&
        Boolean(genImg.imageUrl) &&
        Boolean(genImg.imageStoragePath);
      if (hasProjectAsset) {
        notifyProjectAssetsUpdated(proj.id);
      } else {
        toast.error(
          "Image generated, but it could not be saved to this project's assets. Update or restart the backend to enable project image saving.",
        );
      }

      if (galleryJobIdRef.current === jobId) {
        setGalleryImageIds([genImg.id]);
        lastImageSetRef.current = [];
        activeGeneratedImageRef.current = genImg;
      }
      generatedImageThisTurnRef.current = true;

      // The edit replaced its source asset: update everything already placed
      // from it in the room so 2D/3D show the edited version too.
      let syncedPlaces: string[] = [];
      if (genImg.isEdit && data.projectAsset?.replacedSource && genImg.projectAssetId) {
        try {
          syncedPlaces = await syncPlacedDesignVersions(genImg.projectAssetId, genImg);
        } catch (err) {
          console.error("Could not update the placed versions of the edited image:", err);
        }
      }
      const syncedLine = syncedPlaces.length
        ? ` I also updated it in your room (${syncedPlaces.join(", ")}).`
        : "";
      setEditingChatImage(null);
      // Voice: show it on the designs page (the call stays connected).
      setViewMode(assistantModeRef.current === "voice" ? "generated_designs" : "voice_orb");

      const archLine = genImg.ceilingSpec
        ? ` Its 3D ceiling is ready (${genImg.ceilingSpec.style.replace(/_/g, " ")}${genImg.ceilingSpec.centerFixture !== "none" ? ` with ${genImg.ceilingSpec.centerFixture.replace(/_/g, " ")}` : ""}): press Place in Ceiling to build it.`
        : genImg.doorSpec
          ? ` Its 3D door is ready (${Math.round(genImg.doorSpec.width)}" W x ${Math.round(genImg.doorSpec.height)}" H): press Apply to Door to build it.`
          : genImg.windowSpec
            ? ` Its 3D window is ready (${Math.round(genImg.windowSpec.width)}" W x ${Math.round(genImg.windowSpec.height)}" H, ${genImg.windowSpec.windowType.replace(/_/g, " ")}): press Apply to Window to build it.`
            : genImg.cabinetSpec
              ? " Its 3D cabinet is ready; press Place to add it to the room."
              : "";
      const applianceLine = genImg.applianceSpec
        ? ` Its 3D appliance is ready (${genImg.applianceSpec.width}" ${genImg.applianceSpec.appliance.replace(/_/g, " ")}, ${genImg.applianceSpec.finishColor}): press Place 3D Appliance to add it to the room.`
        : genImg.applianceSpecNote
          ? ` ${genImg.applianceSpecNote}`
          : "";
      const modelLine =
        applianceLine ||
        (genImg.objectSpec
          ? ` Its 3D model is ready (${Math.round(genImg.objectSpec.width)}" W x ${Math.round(genImg.objectSpec.depth)}" D x ${Math.round(genImg.objectSpec.height)}" H): press Place 3D Model to add it to the room.`
          : genImg.objectSpecNote
            ? ` ${genImg.objectSpecNote}`
            : archLine + (genImg.archSpecNote ? ` ${genImg.archSpecNote}` : ""));
      const assistantSummaryText = genImg.isEdit
        ? `Updated ${genImg.title}.${syncedLine || modelLine || " You can save it, refine it further, or place it in your 2D/3D design."}`
        : `Generated ${genImg.title}.${modelLine || " You can save it, ask for changes, or place it directly in your design."}`;

      appendChatTurn("assistant", assistantSummaryText, {
        id: genImg.id,
        generatedImage: genImg,
      });
      toast.success("Image generated successfully");

      if (hasProjectAsset) void saveProjectGeneratedPreview(proj.id, {
        id: genImg.id,
        imageDataUrl: genImg.imageUrl || genImg.imageDataUrl,
        imageUrl: genImg.imageUrl,
        imageStoragePath: genImg.imageStoragePath,
        viewMode: "chat",
        notes: `${genImg.title}: ${cleanPrompt}`,
        itemTypes: [genImg.itemType],
        uploadIds: [],
        createdAt: new Date().toISOString(),
        title: genImg.title,
        prompt: cleanPrompt,
        isEdit: genImg.isEdit,
        assistantText: assistantSummaryText,
        objectSpec: genImg.objectSpec,
        objectSpecNote: genImg.objectSpecNote,
        ceilingSpec: genImg.ceilingSpec,
        doorSpec: genImg.doorSpec,
        windowSpec: genImg.windowSpec,
        cabinetSpec: genImg.cabinetSpec,
        archSpecNote: genImg.archSpecNote,
        applianceSpec: genImg.applianceSpec,
        applianceSpecNote: genImg.applianceSpecNote,
      }).catch((error: unknown) => {
        console.error("Could not save the generated Firebase image reference:", error);
        toast.error(
          "The image was uploaded, but its preview could not be saved to this project's history.",
        );
      });

      // "...and apply it to our door" / "for the window": build it straight
      // away instead of leaving it as a picture in chat.
      const wantsApplyNow =
        syncedPlaces.length === 0 &&
        Boolean(genImg.doorSpec || genImg.windowSpec || genImg.ceilingSpec || genImg.cabinetSpec) &&
        /\b(apply|put|install|use|place|replace)\b[^.]*\b(door|window|ceiling|cabinet|island|room|design|it)\b|\b(on|to|for)\s+(?:our|my|the|this)\s+(?:existing\s+|current\s+)?(?:front\s+|entry\s+)?(door|window|ceiling)\b/i.test(
          cleanPrompt,
        );
      let appliedLine = "";
      let appliedOk = false;
      if (wantsApplyNow) {
        const applied = await handleApplyGeneratedImageToDesign(genImg);
        appliedOk = applied.success;
        appliedLine = applied.success
          ? ` Applied to the room: ${applied.message}`
          : ` It was NOT applied: ${applied.message}`;
        appendChatTurn("assistant", applied.success ? applied.message : `Not applied: ${applied.message}`);
      }
      const droppedLine = data.editDropped
        ? " A new image was generated instead of editing the previous one, because the request is for a different item."
        : "";

      return {
        success: true,
        userMessage: appliedOk
          ? `${genImg.title} applied`
          : `${genImg.isEdit ? "Updated" : "Generated"} ${genImg.title}`,
        message:
          droppedLine +
          appliedLine +
          (syncedPlaces.length
            ? `Every placed copy in the room was updated to the edited version: ${syncedPlaces.join(", ")}. `
            : "") +
          (genImg.isEdit
            ? `Updated the ${genImg.itemType} image "${genImg.title}" and displayed it in chat.`
            : `Generated the ${genImg.itemType} image "${genImg.title}" and displayed it in chat.`) +
          (appliedOk
            ? ""
            : genImg.ceilingSpec
            ? " A matching 3D ceiling is ready; it is NOT in the room until applied (apply_generated_image target ceiling)."
            : genImg.doorSpec
              ? " A matching 3D door is ready; it is NOT in the room until applied (apply_generated_image target door)."
              : genImg.windowSpec
                ? " A matching 3D window is ready; it is NOT in the room until applied (apply_generated_image target window)."
                : genImg.cabinetSpec
                  ? " A matching 3D cabinet is ready; it is NOT in the room until placed (apply_generated_image target cabinet)."
                  : "") +
          (genImg.applianceSpec
            ? " A matching 3D appliance is ready; it is NOT in the room until placed (apply_generated_image target room)."
            : genImg.objectSpec
            ? " A matching 3D model is ready; it is NOT in the room until placed (apply_generated_image target room)."
            : genImg.objectSpecNote
              ? ` ${genImg.objectSpecNote}`
              : ""),
      };
    },
    [appendChatTurn, handleApplyGeneratedImageToDesign, generateDesignImageSet, startImageJob, endImageJob, syncPlacedDesignVersions],
  );

  // Context bundle for action registry tool execution
  const actionDispatcherContext: ActionDispatcherContext = {
    onUpdateDimensions,
    onSetAllWalls,
    onToggleWall,
    onSelectTab,
    onSelectObject,
    selectedObjectId,
    onAddMultipleObjects,
    onAddObject,
    onUpdateObject,
    onAddOpening,
    onUpdateOpening,
    onDeleteOpening,
    onApplyMaterials,
    onSelectHardware,
    onSelectDesignMode,
    onMoveCamera3D,
    onZoomIn,
    onZoomOut,
    onFitToView,
    onToggleLighting,
    onToggleCeiling,
    onToggleAutoRotate,
    onUndo,
    onRedo,
    onClearRoom,
    onDeleteObject,
    onApplyTemplate,
    activeTemplateId: hoveredTemplateIdRef.current || undefined,
    onApplyLayout: onApplyLayout as any,
    openCatalogShelf: (category: string) => {
      setCatalogCategory(category);
      if (category === "flooring") {
        setCatalogCategoryTitle("Flooring Designs & Materials");
      } else if (category === "ceiling") {
        setCatalogCategoryTitle("Architectural Ceiling Designs");
      } else if (category === "wall_designs") {
        setCatalogCategoryTitle("Architectural Wall Designs");
      } else if (category === "wall_colors") {
        setCatalogCategoryTitle("Wall Paint Colors");
      } else if (category === "wall_suites") {
        setCatalogCategoryTitle("Curated Designer Suites");
      } else if (category === "walls") {
        setCatalogCategoryTitle("Wall Colors & Textures");
      } else if (category === "cabinet_finishes") {
        setCatalogCategoryTitle("Cabinet Colors & Door Themes");
      } else if (category === "cabinet_colors") {
        setCatalogCategoryTitle("Cabinet Finish & 3D Colors");
      } else if (category === "cabinet_themes") {
        setCatalogCategoryTitle("Cabinet Door Designs & Themes");
      } else if (category === "countertops") {
        setCatalogCategoryTitle("Countertop Surfaces & Edges");
      } else if (category === "hardware") {
        setCatalogCategoryTitle("Hardware Pulls & Finishes");
      } else if (category === "item_customizer") {
        setCatalogCategoryTitle("Selected Item Customizer");
      } else if (isDecorShelf(category)) {
        setCatalogCategoryTitle(decorShelfTitle(category));
      } else if (category === "chairs") {
        setCatalogCategoryTitle("Dining Chairs & Stools");
      } else if (category === "tables") {
        setCatalogCategoryTitle("Dining Tables");
      } else if (category === "dining_sets") {
        setCatalogCategoryTitle("Dining Table Sets");
      } else if (category === "doors") {
        setCatalogCategoryTitle("Interior & Exterior Door Designs");
      } else if (category === "windows") {
        setCatalogCategoryTitle("Architectural Window Designs");
      } else if (category === "doors_windows" || category === "openings") {
        setCatalogCategoryTitle("Door & Window Collections");
      } else if (category === "templates") {
        setCatalogCategoryTitle("Kitchen & Bathroom Templates");
      } else if (category === "kitchen_templates") {
        setCatalogCategoryTitle("Kitchen Room Templates");
      } else if (category === "bathroom_templates") {
        setCatalogCategoryTitle("Bathroom Room Templates");
      } else if (category === "layouts") {
        setCatalogCategoryTitle("Kitchen Layout Options");
      } else if (
        category === "american_collection" ||
        category === "american"
      ) {
        setCatalogCategoryTitle("American Kitchen & Bath Collection");
      } else {
        setCatalogCategoryTitle(
          category.charAt(0).toUpperCase() +
            category.slice(1).replace(/_/g, " "),
        );
      }
      setViewMode("catalog_designs");
    },
    currentShelf: viewMode === "catalog_designs" ? catalogCategory : undefined,
    requestDestructiveConfirmation: (actionType, details) => {
      setPendingConfirmation({ action: actionType, details });
      pendingConfirmationRef.current = { action: actionType, details };
    },
    onGenerateDesignImage: handleGenerateDesignImageAction,
    onApplyGeneratedImage: async (args) => {
      const set = lastImageSetRef.current;
      const selectedByText = pickImageOption(lastUserTextRef.current, set);
      const picked =
        selectedByText ||
        (args.option && args.option >= 1 && args.option <= set.length ? set[args.option - 1] : null) ||
        (args.imageId && set.find((g) => g.id === args.imageId)) ||
        (set.length > 1 ? pickImageOption(lastUserTextRef.current, set) : null);
      if (picked) activeGeneratedImageRef.current = picked;
      const targetImg = activeGeneratedImageRef.current;
      if (!targetImg) {
        return {
          success: false,
          message:
            "No generated design image is active yet. Ask me to generate a design image first.",
        };
      }
      return await handleApplyGeneratedImageToDesign(
        targetImg,
        args.target,
        args.wall,
        args.openingId,
      );
    },
    // Live getter: consecutive tool calls in the same turn must see each other's
    // changes, not the snapshot from the last render.
    get project() {
      return projectContext?.getLatestProject?.() ?? projectRef.current;
    },
    liveProject: Boolean(projectContext?.getLatestProject),
  };

  const actionDispatcherContextRef = useRef(actionDispatcherContext);
  actionDispatcherContextRef.current = actionDispatcherContext;

  // Add complete kitchen suite along walls
  const addCompleteKitchenSuite = () => {
    const timestamp = Date.now();
    const suiteObjects: DesignObject[] = [
      {
        id: `kitchen-fridge-${timestamp}`,
        catalogId: "appliance-fridge-36",
        name: 'French Door Refrigerator 36"',
        category: "appliance",
        renderType: "appliance_fridge",
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 70, depth: 30 },
        unitPrice: 2200,
      },
      {
        id: `kitchen-base-1-${timestamp}`,
        catalogId: "base-standard-36",
        name: 'Base Cabinet 36"',
        category: "base_cabinet",
        renderType: "cabinet_base",
        position: { x: 36, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
        unitPrice: 460,
      },
      {
        id: `kitchen-range-${timestamp}`,
        catalogId: "appliance-range-30",
        name: 'Pro Gas Range 30"',
        category: "appliance",
        renderType: "appliance_range",
        position: { x: 72, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 30, height: 36, depth: 26 },
        unitPrice: 1650,
      },
      {
        id: `kitchen-hood-${timestamp}`,
        catalogId: "appliance-hood-36",
        name: 'Pyramid Canopy Range Hood 36"',
        category: "appliance",
        renderType: "appliance_hood",
        position: { x: 72, y: 60, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 28, depth: 20 },
        unitPrice: 750,
      },
      {
        id: `kitchen-sink-${timestamp}`,
        catalogId: "base-sink-36",
        name: 'Double Bowl Undermount Sink 36"',
        category: "base_cabinet",
        renderType: "cabinet_base",
        position: { x: 102, y: 0, z: 0 },
        rotation: 0,
        dimensions: { width: 36, height: 34.5, depth: 24 },
        unitPrice: 680,
      },
    ];

    if (onAddMultipleObjects) {
      onAddMultipleObjects(suiteObjects);
    } else if (onAddObject) {
      suiteObjects.forEach((o) => {
        const item = CATALOG_ITEMS.find((c) => c.id === o.catalogId);
        if (item) onAddObject(item);
      });
    }
    toast.success("Placed complete kitchen cabinetry suite");
  };

  // Add complete master bathroom suite along walls
  const addCompleteBathroomSuite = () => {
    const timestamp = Date.now();
    const suiteObjects: DesignObject[] = [
      {
        id: `bath-vanity-${timestamp}`,
        catalogId: "vanity-double-60",
        name: 'Double Sink Vanity 60"',
        category: "vanity",
        renderType: "vanity_double",
        position: { x: 12, y: 0, z: 4 },
        rotation: 0,
        dimensions: { width: 60, height: 34, depth: 21 },
        unitPrice: 1580,
      },
      {
        id: `bath-toilet-${timestamp}`,
        catalogId: "bath-toilet-elongated",
        name: 'Elongated Toilet 20" x 28"',
        category: "bath_fixture",
        renderType: "toilet_elongated",
        position: { x: 84, y: 0, z: 4 },
        rotation: 0,
        dimensions: { width: 20, height: 30, depth: 28 },
        unitPrice: 380,
      },
      {
        id: `bath-shower-${timestamp}`,
        catalogId: "bath-shower-glass-48",
        name: 'Walk-In Glass Shower 48" x 36"',
        category: "bath_fixture",
        renderType: "shower_glass",
        position: { x: 112, y: 0, z: 4 },
        rotation: 0,
        dimensions: { width: 48, height: 80, depth: 36 },
        unitPrice: 1850,
      },
      {
        id: `bath-tub-${timestamp}`,
        catalogId: "bath-tub-freestanding",
        name: 'Freestanding Soaking Tub 66"',
        category: "bath_fixture",
        renderType: "bathtub_freestanding",
        position: { x: 16, y: 0, z: 96 },
        rotation: 0,
        dimensions: { width: 66, height: 24, depth: 32 },
        unitPrice: 1450,
      },
    ];

    if (onAddMultipleObjects) {
      onAddMultipleObjects(suiteObjects);
    } else if (onAddObject) {
      suiteObjects.forEach((o) => {
        const item = CATALOG_ITEMS.find((c) => c.id === o.catalogId);
        if (item) onAddObject(item);
      });
    }
    toast.success("Placed complete bathroom suite");
  };

  // Destructive Action User Confirmation Handlers
  const handleConfirmDestructiveAction = async () => {
    const pending = pendingConfirmationRef.current || pendingConfirmation;
    setPendingConfirmation(null);
    pendingConfirmationRef.current = null;
    if (pending?.action !== "clear_room") return;
    // Run through the same engine as every other tool so the outcome is
    // verified against the real room state before Luma says anything.
    const before = actionDispatcherContextRef.current?.project?.objects?.length ?? 0;
    const res = await executeToolCall("clear_room", {}, {
      contextManager: getGlobalAgentContext(),
      dispatcherContext: actionDispatcherContextRef.current,
      dedupCooldownMs: 0,
      confirmedDestructive: true,
    });
    const after = actionDispatcherContextRef.current?.project?.objects?.length ?? 0;
    const msg =
      res.success && after === 0
        ? `Room cleared${before ? ` (${before} item${before === 1 ? "" : "s"} removed)` : ""}. Say undo to bring it back.`
        : `The room was not cleared: ${res.message}`;
    appendChatTurn("assistant", msg);
    speakText(msg);
    if (res.success && after === 0) toast.success("Room cleared");
    else toast.error(msg);
  };

  const handleCancelDestructiveAction = () => {
    setPendingConfirmation(null);
    pendingConfirmationRef.current = null;
    const msg = "Canceled. Nothing was removed.";
    appendChatTurn("assistant", msg);
    speakText(msg);
  };

  // Main voice & text command processor (supports silent execution for real-time WebRTC audio sync)
  const handleProcessVoiceCommand = async (
    query: string,
    options?: {
      silent?: boolean;
      forceApi?: boolean;
      skipUserAppend?: boolean;
      voiceMessage?: boolean;
      /** Typed by the user: send verbatim (no speech-transcript rewriting). */
      typed?: boolean;
      /** Original final speech transcript used for authorization and history. */
      rawTranscript?: string;
      /** The caller already saved this user turn (live voice, voice notes). */
      skipPersist?: boolean;
    },
  ) => {
    // Concurrency: a command that arrives while another is executing is queued
    // and runs right after it (it used to be silently dropped).
    if (isCommandExecutingRef.current) {
      if (options?.forceApi && !options?.silent) {
        const shown =
          options?.rawTranscript ||
          (options?.typed ? query.trim() : normalizeArchitecturalTranscript(query));
        if (shown && !options?.skipUserAppend) {
          appendChatTurn("user", shown, {
            isVoiceMessage: Boolean(
              options?.voiceMessage ||
                (options?.rawTranscript && !options?.typed),
            ),
          });
        }
        queuedCommandsRef.current.push({ query, options: { ...options, skipUserAppend: true } });
      }
      return;
    }

    const commandId = ++activeCommandIdRef.current;
    if (commandAbortControllerRef.current) {
      try {
        commandAbortControllerRef.current.abort();
      } catch {}
    }
    const abortController = new AbortController();
    commandAbortControllerRef.current = abortController;

    const speak = (
      txt: string,
      speakOpts?: { skipChatAppend?: boolean; receipt?: ActionReceiptItem[] },
    ) => {
      if (
        commandId !== activeCommandIdRef.current ||
        abortController.signal.aborted
      )
        return;
      if (
        !options?.silent &&
        (options?.forceApi || connectionStatusRef.current !== "connected")
      ) {
        if (
          options?.forceApi &&
          assistantModeRef.current === "voice" &&
          connectionStatusRef.current === "connected" &&
          realtimeClientRef.current?.speakAssistantReply(txt)
        ) {
          lastSpokenTextRef.current = cleanConversationalText(txt);
          setLatestAssistantSpeech(lastSpokenTextRef.current);
        } else {
          speakText(txt, {
            skipChatAppend: speakOpts?.skipChatAppend,
            receipt: speakOpts?.receipt && speakOpts.receipt.length ? speakOpts.receipt : undefined,
            forceTts: options?.forceApi && assistantModeRef.current === "voice",
          });
        }
      }
    };
    generatedImageThisTurnRef.current = false;

    // Speech transcripts get domain mishearing fixes; typed text is the user's
    // exact words and is never rewritten.
    const rawTranscript = (options?.rawTranscript ?? query).trim();
    const isVoiceTranscript = Boolean(
      options?.voiceMessage ||
        (options?.rawTranscript && !options?.typed),
    );
    const normalizedQuery = options?.typed
      ? query.trim()
      : normalizeArchitecturalTranscript(query);
    const lower = normalizedQuery.toLowerCase().trim();
    if (!lower) return;
    // Voice notes and queued turns skip appendChatTurn; keep the latest user
    // words current for the guards that read them.
    lastUserTextRef.current = rawTranscript;

    // Architectural domain parsing tokens
    const hasCabinetSize = /\b(12|18|24|30|36|42|48)\b/.test(lower);
    const mentionsWallType =
      lower.includes("wall") ||
      lower.includes("upper") ||
      lower.includes("overhead");

    // Deduplicate rapid consecutive triggers (<2500ms unless triggered explicitly by typed/clip chat)
    const cleanCmd = lower.replace(/[.,?!]/g, "").trim();
    const now = Date.now();
    if (
      !options?.forceApi &&
      lastExecutedCommandRef.current.query === cleanCmd &&
      now - lastExecutedCommandRef.current.timestamp < 2500
    ) {
      return;
    }
    lastExecutedCommandRef.current = { query: cleanCmd, timestamp: now };

    setSynchronizedCaptions(rawTranscript);
    if (!options?.skipUserAppend) {
      appendChatTurn("user", rawTranscript, { isVoiceMessage: isVoiceTranscript });
    }
    // Every user turn is saved once, by id (a repeated "undo" is two turns).
    if (projectRef.current?.id && !options?.skipPersist) {
      persistUserTurn(projectRef.current.id, {
        clientMessageId: `turn-${commandId}-${now}`,
        content: rawTranscript,
        isVoiceMessage: isVoiceTranscript,
        metadata: {
          channel: isVoiceTranscript ? "live_voice" : "chat",
          typed: Boolean(options?.typed),
        },
      });
    }
    const agentCtx = getGlobalAgentContext();
    agentCtx.addUserTurn(rawTranscript);
    agentCtx.updateProjectSnapshot({
      objectCount: project.objects.length,
      dimensions: project.dimensions,
      roomType: project.roomType,
    });
    setIsProcessing(true);
    isCommandExecutingRef.current = true;
    setAgentPhase("thinking");
    // Everything this command changes becomes ONE undo step.
    projectContext?.beginHistoryBatch?.();
    let historyBatchOpen = true;

    const isShelfOpen = viewModeRef.current === "catalog_designs";
    const activeShelfCat = isShelfOpen ? catalogCategoryRef.current : "";

    // Detect explanatory, advisory, conversational, or compound multi-domain requests so
    // they are routed directly to GPT-4o NLU instead of being hijacked by single-keyword rules.
    const isAdvisoryOrQuestion =
      /^(?:what|why|how|which|where|who|when|can\s+you|could\s+you|would\s+you|should\s+i|do\s+you|do\s+we|tell\s+me|explain|suggest|recommend|help\s+me|is\s+there|are\s+there)\b/i.test(
        lower,
      ) &&
      !/\b(?:show|open|display|view|browse)\b/i.test(lower) &&
      !lower.includes("what is your name") &&
      !lower.includes("what's your name") &&
      !lower.includes("whats your name") &&
      !lower.includes("how are you");

    const mentionsCountertopOrCabinetColor =
      lower.includes("countertop") ||
      lower.includes("counter top") ||
      lower.includes("backsplash") ||
      ((lower.includes("cabinet") || lower.includes("cupboard")) &&
        (lower.includes("color") ||
          lower.includes("finish") ||
          lower.includes("paint") ||
          lower.includes("navy") ||
          lower.includes("green") ||
          lower.includes("white")));

    try {
      // 0. Explicit Voice Interruption / Stop Commands
      if (
        lower === "stop" ||
        lower === "pause" ||
        lower === "cancel" ||
        lower === "quiet" ||
        lower.includes("be quiet") ||
        lower.includes("stop talking") ||
        lower.includes("shut up") ||
        lower.includes("hold on") ||
        lower.includes("wait a second")
      ) {
        stopSpeaking();
        cancelActiveCommand();
        setIsProcessing(false);
        return;
      }

      // 1. Destructive Confirmation Turn Handling (whole words only: "know",
      // "nothing" or "ensure" must never confirm or cancel anything).
      if (pendingConfirmationRef.current || pendingConfirmation) {
        const saysNo =
          /\b(no|nope|cancel|don'?t|do\s+not|stop|wait|keep\s+it|never\s*mind)\b/i.test(lower);
        const saysYes =
          !saysNo &&
          /\b(yes|yeah|yep|confirm(?:ed)?|proceed|go\s+ahead|do\s+it|sure)\b/i.test(lower);
        if (saysYes) {
          await handleConfirmDestructiveAction();
          setIsProcessing(false);
          return;
        }
        if (saysNo) {
          handleCancelDestructiveAction();
          setIsProcessing(false);
          return;
        }
        // Anything else leaves the prompt open and is handled normally.
      }

      // Bypass hardcoded regex/keyword shortcuts so GPT-4o NLU handles all natural-language requests intelligently.
      // All natural-language commands are routed directly to GPT-4o NLU below.

      // 14. Conversational NLU with Multi-Turn Memory & Native Tool Execution (GPT-4o)
      // If silent or WebRTC is connected (and not an explicit text/clip fallback), the Realtime agent handles speech natively!
      if (
        !options?.forceApi &&
        (options?.silent || connectionStatusRef.current === "connected")
      ) {
        return;
      }

      try {
        const prevHistory = conversationHistoryRef.current || [];
        const lastHist = prevHistory[prevHistory.length - 1];
        const outboundMessages =
          lastHist?.sender === "user" && lastHist?.text === rawTranscript
            ? prevHistory
            : [
                ...prevHistory,
                { sender: "user" as const, text: rawTranscript },
              ];

        // Always describe the LATEST room (including changes made by tool calls
        // earlier in this same turn), never the stale render-time snapshot.
        const buildChatProjectContext = () => {
          const live = (actionDispatcherContextRef.current?.project ||
            project) as typeof project;
          return {
            name: live.name,
            roomType: live.roomType || "kitchen",
            dimensions: live.dimensions,
            objectsCount: live.objects.length,
            activeShelf: isShelfOpen ? activeShelfCat : null,
            placedObjects: live.objects.map((o) => ({
              id: o.id,
              catalogId: o.catalogId,
              name: o.name,
              category: o.category,
              subcategory: (o as any).subcategory,
              renderType: (o as any).renderType,
              applianceStyle: (o as any).applianceStyle,
              dimensions: o.dimensions,
              position: o.position,
              rotation: o.rotation,
              doorStyle: o.doorStyle,
              finishColor: o.finishColor,
            })),
            openings: formatOpeningsSummary(live),
            activeWalls: live.dimensions.activeWalls,
            materials: live.materials,
            selectedObject: (() => {
              const selId = actionDispatcherContextRef.current?.selectedObjectId;
              const sel = selId ? live.objects.find((o) => o.id === selId) : undefined;
              return sel ? `${sel.name} [id:${sel.id}]` : null;
            })(),
            // Real executed tool calls (oldest first) so "the last one you
            // added" / "undo what you just did" resolve to exact ids.
            recentActions: [...(getGlobalAgentContext().getContext().recentActions || [])]
              .slice(0, 8)
              .reverse()
              .map((a) => `${a.tool}: ${a.result.success ? "SUCCESS" : "FAILED"} - ${String(a.result.message || "").slice(0, 260)}`),
            lastCreatedObject: (() => {
              const lc = getGlobalAgentContext().getContext().lastCreatedObject;
              return lc && live.objects.some((o) => o.id === lc.id) ? `${lc.name} [id:${lc.id}]` : null;
            })(),
            activeGeneratedImage: activeGeneratedImageRef.current
              ? {
                  id: activeGeneratedImageRef.current.id,
                  title: activeGeneratedImageRef.current.title,
                  itemType: activeGeneratedImageRef.current.itemType,
                  prompt: activeGeneratedImageRef.current.prompt,
                  hasModel: Boolean(activeGeneratedImageRef.current.objectSpec),
                }
              : null,
          };
        };

        const res = await fetch(kitchenApiUrl("/ai/assistant"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortController.signal,
          body: JSON.stringify({
            messages: outboundMessages,
            projectContext: buildChatProjectContext(),
          }),
        });

        if (
          commandId !== activeCommandIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }

        let data = await res.json().catch(() => ({}));
        if (
          commandId !== activeCommandIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }
        if (!res.ok) {
          // A server/network failure is not a misunderstanding: say plainly
          // that nothing ran instead of asking the user to rephrase.
          data = {
            reply:
              (typeof data?.reply === "string" && data.reply.trim()) ||
              "I couldn't reach the design assistant just now, so nothing in your room changed. Please send that again.",
            actions: [],
          };
        }
        // Hallucinated execution guard: a reply that says something was done
        // while no tool was called gets one corrective round; if the model
        // still makes no call, the claim is replaced by an honest answer.
        const noTools = !Array.isArray(data.actions) || data.actions.length === 0;
        if (noTools && claimsCompletedChange(String(data.reply || ""))) {
          try {
            const retryRes = await fetch(kitchenApiUrl("/ai/assistant"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: abortController.signal,
              body: JSON.stringify({
                messages: outboundMessages,
                projectContext: buildChatProjectContext(),
                correction:
                  "You called no tool in this turn, so NOTHING in the room changed, but your draft reply said something was done. If the user asked for a change, call the correct tool(s) now. Otherwise reply without claiming any change happened.",
              }),
            });
            const retry = await retryRes.json();
            const retryNoTools = !Array.isArray(retry.actions) || retry.actions.length === 0;
            if (retryNoTools && claimsCompletedChange(String(retry.reply || ""))) {
              retry.reply =
                "I haven't changed anything yet. Tell me exactly what you'd like changed and I'll do it.";
            }
            data = retry;
          } catch (err) {
            if (abortController.signal.aborted) return;
            data = {
              ...data,
              reply: "I haven't changed anything yet. Tell me exactly what you'd like changed and I'll do it.",
            };
          }
          if (
            commandId !== activeCommandIdRef.current ||
            abortController.signal.aborted
          ) {
            return;
          }
        }
        const rawReply = typeof data.reply === "string" ? data.reply : "";

        // Execute all native OpenAI tool_calls returned by GPT-4o via Deterministic Engine
        const fallbackAgentCtx = getGlobalAgentContext();
        const chatDeterministic = recognizeIntent(
          normalizedQuery,
          fallbackAgentCtx,
          project.objects,
        );
        const detShelfStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) => s.tool === "show_catalog_shelf",
              )
            : undefined;
        const detAddStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) =>
                  s.tool === "add_catalog_object" &&
                  (Boolean(s.args?.targetSurface) ||
                    s.args?.placement === "center" ||
                    s.args?.besideWindow === true ||
                    String(s.args?.catalogId || "").startsWith(
                      "dining-table-",
                    ) ||
                    String(s.args?.catalogId || "").startsWith(
                      "decor-wall-art-",
                    )),
              )
            : undefined;
        const detWindowMoveStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) =>
                  s.tool === "move_object" && s.args?.besideWindow === true,
              )
            : undefined;
        const detSeatingStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) => s.tool === "arrange_table_seating",
              )
            : undefined;
        const detSizeStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) =>
                  s.tool === "update_object" &&
                  typeof s.args?.scaleFactor === "number",
              )
            : undefined;
        const detAvoidStep =
          chatDeterministic.type === "tool_plan"
            ? chatDeterministic.steps.find(
                (s) =>
                  s.tool === "customize_object" &&
                  s.args?.avoidOpenings === true,
              )
            : undefined;

        let executedAvoidOpenings = false;
        let executedDetAdd = false;
        let executedDetSize = false;
        let executedDetWindowMove = false;
        let executedDetSeating = false;
        let deterministicFailureMessage: string | null = null;
        // Real outcome of every tool call, reported back to the model.
        const firstRoundResults: Array<{
          tool_call_id: string;
          content: string;
        }> = [];
        const allResultLines: string[] = [];
        const receipt: ActionReceiptItem[] = [];
        // History moves are capped at what the user asked for in this turn:
        // "undo" = one step, even if the model calls undo again while
        // verifying (that silently undid the change before as well).
        const historySteps = requestedHistorySteps(rawTranscript);
        let historyStepsUsed = 0;
        // A pure question ("what did you just change?") must never edit the
        // room; the model once re-applied a style while answering one.
        const isPureQuestion = isPureQuestionText(rawTranscript);
        const READ_ONLY_TOOLS = new Set(["validate_design", "show_catalog_shelf", "set_viewport_mode", "set_3d_camera", "navigate_studio_tab", "select_object"]);
        const runChatTool = async (name: string, args: any) => {
          if (
            commandId !== activeCommandIdRef.current ||
            abortController.signal.aborted
          ) {
            return {
              success: false,
              skipped: true,
              message: "Superseded by the user's latest request.",
            } as any;
          }
          if (
            isDesignGenerationRequest(rawTranscript) &&
            !hasSpecificDesignTarget(rawTranscript) &&
            (name === "generate_design_image" ||
              name === "show_catalog_shelf" ||
              name === "add_catalog_object")
          ) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message:
                "NOT EXECUTED: No item, surface, or room was specified. Ask what the user wants designed before generating an image.",
            }) as any;
          }
          if (isPureQuestion && !READ_ONLY_TOOLS.has(name)) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message: "NOT EXECUTED: the user asked a question, so the room must not change. Answer the question from the room state and Recent Executed Actions.",
            }) as any;
          }
          const authorizationRefusal = voiceToolNotAuthorized(
            name,
            rawTranscript,
            args,
          );
          if (authorizationRefusal) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message: authorizationRefusal,
            }) as any;
          }
          const removalRefusal = removalNotRequested(name, args, rawTranscript);
          if (removalRefusal) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message: removalRefusal,
            }) as any;
          }
          if (name === "undo_redo" || (name === "set_viewport_mode" && (args?.action === "undo" || args?.action === "redo"))) {
            const want = Math.max(1, Math.round(Number(args?.steps) || 1));
            const allowed = historySteps - historyStepsUsed;
            if (allowed <= 0) {
              return {
                success: false,
                skipped: true,
                message: `Not repeated: already ${args?.action === "redo" ? "redid" : "undid"} ${historyStepsUsed} change${historyStepsUsed === 1 ? "" : "s"} this turn, which is what the user asked for. Nothing else changed.`,
              } as any;
            }
            historyStepsUsed += Math.min(want, allowed);
            args = { ...args, steps: Math.min(want, allowed) };
          }
          const execution = executeToolCall(name, args, {
            contextManager: fallbackAgentCtx,
            dispatcherContext: actionDispatcherContextRef.current,
            dedupCooldownMs: 0,
          });
          if (options?.forceApi && name === "generate_design_image") {
            void execution.then(
              (result) => {
                const note = result.success
                  ? `The requested design image generation has completed: ${result.message}`
                  : `The requested design image generation failed: ${result.message}`;
                realtimeClientRef.current?.sendContextNote(note);
              },
              (error) => {
                console.error("Background voice design generation failed:", error);
                realtimeClientRef.current?.sendContextNote(
                  "The requested design image could not be generated. Tell the user briefly and honestly.",
                );
              },
            );
            return {
              success: true,
              pending: true,
              message: "Image generation is still in progress.",
            };
          }
          return execution;
        };
        const recordResult = (
          toolCallId: string | undefined,
          tool: string,
          r: { success: boolean; message?: string; skipped?: boolean; pending?: boolean; requiresConfirmation?: boolean },
          bucket: Array<{ tool_call_id: string; content: string }>,
        ) => {
          const line = `${r.pending ? "PENDING" : r.skipped ? "SKIPPED" : r.success ? "SUCCESS" : "FAILED"} (${tool}): ${r.message || ""}`;
          allResultLines.push(line);
          const item = r.pending ? null : toReceiptItem(tool, r);
          if (item) receipt.push(item);
          if (toolCallId) bucket.push({ tool_call_id: toolCallId, content: line });
        };
        // "Create some painting designs" asks for NEW AI images: if the model
        // opened the catalog or added a stock item instead, generate them.
        const wantsNewDesigns =
          isDesignGenerationRequest(normalizedQuery) &&
          hasSpecificDesignTarget(normalizedQuery);
        let generationRedirected = false;
        if (Array.isArray(data.actions) && data.actions.length > 0) {
          setAgentPhase("applying");
          for (const act of data.actions) {
            if (act?.__parseError) {
              recordResult(
                act.toolCallId,
                act.action,
                {
                  success: false,
                  message: "Arguments were not valid JSON; nothing ran.",
                },
                firstRoundResults,
              );
              continue;
            }
            if (act?.action) {
              try {
                let actionName = act.action;
                const modelArgs = act.toolArgs && typeof act.toolArgs === "object" ? act.toolArgs : act;
                let effectiveArgs =
                  act.action === "show_catalog_shelf" && detShelfStep
                    ? { ...modelArgs, ...detShelfStep.args }
                    : modelArgs;
                if (act.action === "add_catalog_object" && detAddStep) {
                  effectiveArgs = { ...effectiveArgs, ...detAddStep.args };
                }
                if (
                  detWindowMoveStep &&
                  ["customize_object", "move_object", "update_object"].includes(
                    act.action,
                  )
                ) {
                  actionName = detWindowMoveStep.tool;
                  effectiveArgs = {
                    ...effectiveArgs,
                    ...detWindowMoveStep.args,
                  };
                }
                if (
                  detSeatingStep &&
                  [
                    "add_catalog_object",
                    "move_object",
                    "update_object",
                  ].includes(act.action)
                ) {
                  actionName = detSeatingStep.tool;
                  effectiveArgs = {
                    ...effectiveArgs,
                    ...detSeatingStep.args,
                  };
                }
                if (
                  detSizeStep &&
                  ["customize_object", "move_object", "update_object"].includes(
                    act.action,
                  )
                ) {
                  actionName = detSizeStep.tool;
                  effectiveArgs = { ...effectiveArgs, ...detSizeStep.args };
                }
                if (
                  detAvoidStep &&
                  ["customize_object", "move_object", "update_object"].includes(
                    act.action,
                  )
                ) {
                  effectiveArgs = { ...effectiveArgs, ...detAvoidStep.args };
                }
                if (
                  wantsNewDesigns &&
                  (act.action === "show_catalog_shelf" || act.action === "add_catalog_object")
                ) {
                  if (generationRedirected) {
                    recordResult(
                      act.toolCallId,
                      act.action,
                      { success: true, skipped: true, message: "Skipped: the user asked for new AI designs, which are being generated." },
                      firstRoundResults,
                    );
                    continue;
                  }
                  generationRedirected = true;
                  actionName = "generate_design_image";
                  effectiveArgs = { prompt: rawTranscript };
                }
                if (effectiveArgs?.avoidOpenings === true) {
                  executedAvoidOpenings = true;
                }
                const resAct = await runChatTool(actionName, effectiveArgs);
                recordResult(act.toolCallId, actionName, resAct, firstRoundResults);
                if (
                  resAct.success &&
                  !resAct.skipped &&
                  !resAct.pending &&
                  actionName !== "generate_design_image" &&
                  resAct.message &&
                  resAct.message !== "OK"
                ) {
                  // No toast: the assistant's reply already confirms the change.
                } else if (!resAct.success && resAct.message) {
                  if (!((resAct as any).requiresConfirmation) && !(resAct as any).skipped) toast.error(resAct.message);
                }
                if (detAddStep && actionName === detAddStep.tool) {
                  executedDetAdd = true;
                }
                if (
                  detWindowMoveStep &&
                  actionName === detWindowMoveStep.tool &&
                  !resAct.skipped
                ) {
                  executedDetWindowMove = true;
                }
                if (
                  detSeatingStep &&
                  actionName === detSeatingStep.tool &&
                  !resAct.skipped
                ) {
                  executedDetSeating = true;
                }
                if (
                  (detAddStep && actionName === detAddStep.tool) ||
                  (detWindowMoveStep &&
                    actionName === detWindowMoveStep.tool) ||
                  (detSeatingStep && actionName === detSeatingStep.tool)
                ) {
                  if (!resAct.success) {
                    if (!(resAct as any).skipped) deterministicFailureMessage = resAct.message;
                    if (!((resAct as any).requiresConfirmation) && !(resAct as any).skipped) toast.error(resAct.message);
                  }
                }
                if (
                  detSizeStep &&
                  actionName === detSizeStep.tool &&
                  resAct.success &&
                  !resAct.skipped
                ) {
                  executedDetSize = true;
                }
              } catch (err: any) {
                console.error("Tool execution notice:", err);
                recordResult(
                  act.toolCallId,
                  act.action,
                  {
                    success: false,
                    message: `Error: ${err?.message || "execution failed"}`,
                  },
                  firstRoundResults,
                );
              }
            }
          }
        } else {
          // Fallback: Parse embedded JSON action block if returned
          const jsonMatch = rawReply.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
          if (jsonMatch) {
            try {
              const action = JSON.parse(jsonMatch[1]);
              if (action?.avoidOpenings === true) executedAvoidOpenings = true;
              let actionName = action?.action;
              let effectiveAction = action;
              if (action?.action === "add_catalog_object" && detAddStep) {
                effectiveAction = { ...effectiveAction, ...detAddStep.args };
              }
              if (
                detWindowMoveStep &&
                ["customize_object", "move_object", "update_object"].includes(
                  action?.action,
                )
              ) {
                actionName = detWindowMoveStep.tool;
                effectiveAction = {
                  ...effectiveAction,
                  ...detWindowMoveStep.args,
                };
              }
              if (
                detSeatingStep &&
                ["add_catalog_object", "move_object", "update_object"].includes(
                  action?.action,
                )
              ) {
                actionName = detSeatingStep.tool;
                effectiveAction = {
                  ...effectiveAction,
                  ...detSeatingStep.args,
                };
              }
              if (
                detSizeStep &&
                ["customize_object", "move_object", "update_object"].includes(
                  action?.action,
                )
              ) {
                actionName = detSizeStep.tool;
                effectiveAction = { ...effectiveAction, ...detSizeStep.args };
              }
              const actionResult = await runChatTool(actionName, effectiveAction);
              if (detAddStep && actionName === detAddStep.tool) {
                executedDetAdd = true;
              }
              if (
                detSizeStep &&
                actionName === detSizeStep.tool &&
                !actionResult.skipped
              ) {
                executedDetSize = true;
              }
              if (
                detWindowMoveStep &&
                actionName === detWindowMoveStep.tool &&
                !actionResult.skipped
              ) {
                executedDetWindowMove = true;
              }
              if (
                detSeatingStep &&
                actionName === detSeatingStep.tool &&
                !actionResult.skipped
              ) {
                executedDetSeating = true;
              }
              if (
                (detAddStep && actionName === detAddStep.tool) ||
                (detWindowMoveStep && actionName === detWindowMoveStep.tool) ||
                (detSeatingStep && actionName === detSeatingStep.tool)
              ) {
                if (!actionResult.success) {
                  if (!(actionResult as any).skipped) {
                    deterministicFailureMessage = actionResult.message;
                    toast.error(actionResult.message);
                  }
                }
              }
            } catch (err) {
              console.error("Action execution notice:", err);
            }
          }
        }

        // "Clear the room" must always reach the on-screen confirmation, even
        // when the model only answered in words. Raising the prompt changes
        // nothing by itself, so this fallback is safe.
        const asksToClear = asksToClearRoom(rawTranscript);
        const modelCalledClear =
          Array.isArray(data.actions) && data.actions.some((a: any) => a?.action === "clear_room");
        if (asksToClear && !modelCalledClear && !pendingConfirmationRef.current) {
          const clearRes = await runChatTool("clear_room", {});
          if (!clearRes.requiresConfirmation && clearRes.message) {
            deterministicFailureMessage = clearRes.message;
          }
        }

        // Deterministic fallbacks only complete work the model already set out
        // to do. When the model made no tool call (it asked a clarifying
        // question or declined a contradictory/impossible request) nothing may
        // change behind its back.
        const modelActed = !isPureQuestion && Array.isArray(data.actions) && data.actions.length > 0;

        if (modelActed && detAddStep && !executedDetAdd) {
          try {
            const result = await runChatTool(detAddStep.tool, detAddStep.args);
            if (result.success && !result.skipped && result.message) {
              // No toast: the assistant's reply already confirms the change.
            } else if (!result.success && result.message) {
              if (!(result as any).skipped) deterministicFailureMessage = result.message;
              if (!((result as any).requiresConfirmation) && !(result as any).skipped) toast.error(result.message);
            }
          } catch (err) {
            console.error("Deterministic decor placement notice:", err);
          }
        }

        if (modelActed && detSizeStep && !executedDetSize) {
          try {
            const result = await runChatTool(detSizeStep.tool, detSizeStep.args);
            if (result.success && !result.skipped && result.message) {
              // No toast: the assistant's reply already confirms the change.
            } else if (!result.success && result.message) {
              if (!((result as any).requiresConfirmation) && !(result as any).skipped) toast.error(result.message);
            }
          } catch (err) {
            console.error("Deterministic object resize notice:", err);
          }
        }

        for (const [step, executed] of [
          [detWindowMoveStep, executedDetWindowMove],
          [detSeatingStep, executedDetSeating],
        ] as const) {
          if (!modelActed || !step || executed) continue;
          try {
            const result = await runChatTool(step.tool, step.args);
            if (result.success && !result.skipped && result.message) {
              // No toast: the assistant's reply already confirms the change.
            } else if (!result.success && result.message) {
              if (!(result as any).skipped) deterministicFailureMessage = result.message;
              if (!((result as any).requiresConfirmation) && !(result as any).skipped) toast.error(result.message);
            }
          } catch (err) {
            console.error("Deterministic room placement notice:", err);
          }
        }

        if (modelActed && detAvoidStep && !executedAvoidOpenings) {
          try {
            const resAvoid = await runChatTool(
              "customize_object",
              detAvoidStep.args,
            );
            if (
              resAvoid.success &&
              !resAvoid.skipped &&
              resAvoid.message &&
              resAvoid.message !== "OK"
            ) {
              // No toast: the assistant's reply already confirms the change.
            }
          } catch (err) {
            console.error("Avoid openings fallback notice:", err);
          }
        }

        const ranImageTool =
          generatedImageThisTurnRef.current ||
          (Array.isArray(data.actions) &&
            data.actions.some(
              (a: any) =>
                a?.action === "generate_design_image" ||
                a?.action === "apply_generated_image",
            ));

        // If the model answered in words without calling a tool, nothing is
        // applied behind its back. The one exception is a design request that
        // names its subject in the user's own words ("please create sofa
        // design"): the image is generated, and the reply then comes from that
        // real result, never from the model's text, so the two always agree.
        const modelAnsweredWithoutTools =
          !modelActed && cleanConversationalText(rawReply).trim().length > 0;
        let fallbackGeneration: { success: boolean; pending?: boolean; message?: string } | null = null;
        if (!ranImageTool) {
          const wantsPlaceActiveImage =
            !modelAnsweredWithoutTools &&
            Boolean(activeGeneratedImageRef.current) &&
            /\b(place|put|apply|use|set|install|save)\b.*\b(ceiling|ceil|countertop|counter|floor(?:ing)?|wall|backsplash|door|window|cabinet|island|uploads?|this|it)\b/i.test(
              normalizedQuery,
            );
          const namesNewDesign =
            !isCapabilityQuestion(normalizedQuery) &&
            hasSpecificDesignTarget(normalizedQuery) &&
            isDesignGenerationRequest(normalizedQuery);
          const wantsGenerateImage = modelAnsweredWithoutTools
            ? namesNewDesign
            : !isCapabilityQuestion(normalizedQuery) &&
            ((hasSpecificDesignTarget(normalizedQuery) &&
              (isDesignGenerationRequest(normalizedQuery) ||
                /\b(generate|render|draw|create\s+(?:an?\s+)?(?:custom\s+)?image)\b.*\b(ceiling|ceil|countertop|counter|floor(?:ing)?|wall|backsplash|tile|vanity|sink|faucet|chandelier|hood|design|image)\b/i.test(
                  normalizedQuery,
                ))) ||
              (Boolean(activeGeneratedImageRef.current) &&
                /\b(change|modify|edit|refine|make\s+it|add\s+.*\s+to\s+(?:it|that|the\s+image)|darker|lighter|warmer|cooler)\b/i.test(
                  normalizedQuery,
                ) &&
                !/\b(cabinets?|appliances?|table|chair|wall\s+opening|window|door)\b/i.test(
                  normalizedQuery,
                )));

          if (wantsPlaceActiveImage) {
            const inferredTarget = /\b(ceil|ceiling)\b/i.test(normalizedQuery)
              ? "ceiling"
              : /\b(counter|countertop)\b/i.test(normalizedQuery)
                ? "countertop"
                : /\b(floor|flooring)\b/i.test(normalizedQuery)
                  ? "flooring"
                  : /\b(backsplash)\b/i.test(normalizedQuery)
                    ? "backsplash"
                    : /\b(cabinets?|island|pantry)\b/i.test(normalizedQuery)
                      ? "cabinet"
                    : /\bwindows?\b/i.test(normalizedQuery)
                      ? "window"
                    : /\bdoors?\b/i.test(normalizedQuery)
                      ? "door"
                    : /\b(wall|walls)\b/i.test(normalizedQuery)
                      ? "wall"
                      : /\bsave\b/i.test(normalizedQuery)
                        ? "save_only"
                        : inferApplyTargetFromType(
                            activeGeneratedImageRef.current?.itemType || "",
                          );
            const r = await runChatTool(
              "apply_generated_image",
              { target: inferredTarget, saveToUploads: true },
            );
            allResultLines.push(
              `${r.success ? "SUCCESS" : "FAILED"} (apply_generated_image): ${r.message || ""}`,
            );
          } else if (wantsGenerateImage) {
            // "generate stunning door design ..." is a new image; only
            // wording that refers back to the picture is an edit.
            const isFollowUpEdit =
              Boolean(activeGeneratedImageRef.current) &&
              !/\b(generate|create|design|render|show\s+me)\b/i.test(normalizedQuery) &&
              /\b(it|that|this|the\s+(?:image|picture|design|one))\b|\b(change|modify|edit|refine|darker|lighter|warmer|cooler)\b/i.test(
                normalizedQuery,
              );
            const r = await runChatTool("generate_design_image", {
              prompt: rawTranscript,
              editPrevious: isFollowUpEdit,
            });
            fallbackGeneration = r as typeof fallbackGeneration;
            allResultLines.push(
              `${r.success ? "SUCCESS" : "FAILED"} (generate_design_image): ${r.message || ""}`,
            );
          }
        }

        if (
          commandId !== activeCommandIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }

        // ── Verified follow-up rounds ──────────────────────────────────────
        // Send the real tool results (and the updated room) back to the model so
        // it can fix anything missed/wrong and write a reply based on facts.
        let finalReply: string = data.assistantMessage ? "" : rawReply;
        // Voice speed: when every first-round action really ran, confirm NOW
        // instead of waiting for the verification round(s) (each one is a full
        // model round trip). Verification still runs; it only speaks again if
        // it actually changed something more.
        const isVoiceTurn = Boolean(options?.forceApi) && assistantModeRef.current === "voice";
        const firstRoundLines = [...allResultLines];
        let spokeEarly = false;
        let followUpChangedRoom = false;
        if (
          isVoiceTurn &&
          data.assistantMessage &&
          !deterministicFailureMessage &&
          firstRoundLines.length > 0 &&
          firstRoundLines.every((l) => l.startsWith("SUCCESS"))
        ) {
          const modelText = withoutBareAck(data.reply ? cleanConversationalText(data.reply) : "");
          speak(modelText || friendlyConfirmation(receipt) || "All set! Anything else you'd like to change?", { skipChatAppend: generatedImageThisTurnRef.current, receipt });
          spokeEarly = true;
        }
        if (data.assistantMessage) {
          const rounds: any[] = [
            {
              assistantMessage: data.assistantMessage,
              results: firstRoundResults,
            },
          ];
          for (let round = 0; round < 3; round++) {
            if (
              commandId !== activeCommandIdRef.current ||
              abortController.signal.aborted
            ) {
              return;
            }
            setAgentPhase("verifying");
            let follow: any;
            try {
              const followRes = await fetch(kitchenApiUrl("/ai/assistant"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: abortController.signal,
                body: JSON.stringify({
                  messages: outboundMessages,
                  projectContext: buildChatProjectContext(),
                  toolRounds: rounds,
                }),
              });
              follow = await followRes.json();
            } catch (err) {
              console.warn("Follow-up round failed:", err);
              break;
            }
            const followActions: any[] = Array.isArray(follow?.actions)
              ? follow.actions
              : [];
            if (!follow?.assistantMessage || followActions.length === 0) {
              finalReply = follow?.reply || "";
              break;
            }
            const roundResults: Array<{
              tool_call_id: string;
              content: string;
            }> = [];
            for (const act of followActions) {
              if (act?.__parseError || !act?.action) {
                recordResult(
                  act?.toolCallId,
                  act?.action || "unknown",
                  {
                    success: false,
                    message: "Invalid tool call; nothing ran.",
                  },
                  roundResults,
                );
                continue;
              }
              try {
                const r = await runChatTool(act.action, act.toolArgs && typeof act.toolArgs === "object" ? act.toolArgs : act);
                recordResult(act.toolCallId, act.action, r, roundResults);
                if (r.success && !r.skipped) followUpChangedRoom = true;
                if (
                  r.success &&
                  !r.skipped &&
                  !(r as { pending?: boolean }).pending &&
                  act.action !== "generate_design_image" &&
                  r.message &&
                  r.message !== "OK"
                ) {
                  // No toast: the assistant's reply already confirms the change.
                } else if (!r.success && r.message) {
                  if (!((r as any).requiresConfirmation) && !(r as any).skipped) toast.error(r.message);
                }
              } catch (err: any) {
                recordResult(
                  act.toolCallId,
                  act.action,
                  {
                    success: false,
                    message: `Error: ${err?.message || "execution failed"}`,
                  },
                  roundResults,
                );
              }
            }
            rounds.push({
              assistantMessage: follow.assistantMessage,
              results: roundResults,
            });
            finalReply = follow?.reply || finalReply;
          }
        }

        if (
          commandId !== activeCommandIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }

        // Fallback reply built only from real results (never canned success text).
        const resultsSummary = (() => {
          if (allResultLines.length === 0) return "";
          const failed = allResultLines.filter((l) => l.startsWith("FAILED"));
          if (failed.length === 0) {
            return allResultLines.some((line) => line.startsWith("PENDING"))
              ? ""
              : friendlyConfirmation(receipt) || "All set! Anything else you'd like to change?";
          }
          return `Some changes didn't go through: ${failed
            .map((l) => l.replace(/^FAILED \([^)]*\):\s*/, ""))
            .join(" ")}`;
        })();

        // The app generated the image itself: report that real outcome, not
        // the model's text (which may have declined or asked a question).
        const fallbackReply = fallbackGeneration
          ? fallbackGeneration.pending
            ? "I'm creating that design for you now."
            : fallbackGeneration.success
              ? String((fallbackGeneration as any).userMessage || "Here's your design.").replace(/([^.!?])$/, "$1.")
              : `I couldn't create that design: ${fallbackGeneration.message || "the image could not be generated"}`
          : "";
        const clean =
          deterministicFailureMessage ||
          fallbackReply ||
          withoutBareAck(cleanConversationalText(finalReply || "")) ||
          resultsSummary ||
          cleanConversationalText(rawReply) ||
          "I didn't quite understand that. Could you rephrase your question?";
        // Already confirmed after round 1 and verification changed nothing more.
        if (spokeEarly && !followUpChangedRoom && !deterministicFailureMessage) return;
        speak(clean, { skipChatAppend: generatedImageThisTurnRef.current, receipt });
      } catch (err: any) {
        if (
          commandId !== activeCommandIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }
        console.warn("AI assistant fallback notice:", err);
        // Never leave the user without an answer: say plainly that nothing ran.
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        const msg = offline
          ? "You're offline, so I couldn't reach the design assistant. Nothing in your room changed."
          : "I couldn't reach the design assistant just now. Nothing in your room changed; please try again.";
        const realtimeWillSpeak =
          options?.forceApi &&
          assistantModeRef.current === "voice" &&
          connectionStatusRef.current === "connected" &&
          realtimeClientRef.current?.speakAssistantReply(msg);
        if (realtimeWillSpeak) {
          lastSpokenTextRef.current = msg;
          setLatestAssistantSpeech(msg);
        } else {
          appendChatTurn("assistant", msg);
          if (options?.forceApi && assistantModeRef.current === "voice") {
            speakText(msg, { skipChatAppend: true, forceTts: true });
          }
        }
        toast.error(msg);
      }
    } finally {
      if (historyBatchOpen) {
        historyBatchOpen = false;
        projectContext?.endHistoryBatch?.();
      }
      if (commandId === activeCommandIdRef.current) setAgentPhase("idle");
      if (commandId === activeCommandIdRef.current) {
        setIsProcessing(false);
        isCommandExecutingRef.current = false;
      }
      const next = queuedCommandsRef.current.shift();
      if (next && !isCommandExecutingRef.current) {
        setTimeout(() => {
          handleProcessVoiceCommandRef.current?.(next.query, next.options);
        }, 0);
      }
    }
  };

  handleProcessVoiceCommandRef.current = handleProcessVoiceCommand;

  const formatPlacedObjectsSummary = useCallback((proj: typeof project) => {
    return proj.objects.map((o) =>
      describeObjectForAI(o, proj.dimensions, proj.objects),
    );
  }, []);

  const formatOpeningsSummary = useCallback((proj: typeof project) => {
    return (proj.openings || []).map((op) => {
      const sill = op.sillHeightInches ?? (op.type === "window" ? 36 : 0);
      const spanEnd = Math.round(
        (op.offsetInches || 0) + (op.widthInches || 36),
      );
      return `${op.name || op.type} [id=${op.id}, type=${op.type}, wall=${op.wall}, offset=${Math.round(op.offsetInches || 0)}"-${spanEnd}", width=${op.widthInches}", height=${op.heightInches}", sill=${sill}"]`;
    });
  }, []);

  // ── Early ears ──────────────────────────────────────────────────────────
  // WebRTC needs ~1-3s (key, SDP exchange, ICE, data channel) before the model
  // can hear anything. The browser's on-device speech recognizer starts in
  // ~100ms, so it listens from the moment voice opens; whatever the user says
  // while connecting is handed to the live session the instant it is ready
  // (and answered instead of the intro). It only captures - it never runs
  // commands or speaks - so there is still exactly one voice answering.
  const earlyCaptureRef = useRef<{
    recognition: any;
    finalText: string;
    interimText: string;
    lastResultAt: number;
    blocked: boolean;
    onFinal: (() => void) | null;
  } | null>(null);

  const stopEarlyCapture = useCallback(() => {
    const cap = earlyCaptureRef.current;
    earlyCaptureRef.current = null;
    if (!cap) return null;
    try {
      cap.recognition.onresult = null;
      cap.recognition.onend = null;
      cap.recognition.onerror = null;
      cap.recognition.abort();
    } catch {}
    return cap;
  }, []);

  const startEarlyCapture = useCallback(() => {
    if (typeof window === "undefined") return;
    stopEarlyCapture();
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) return;
    try {
      const recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      const cap = {
        recognition,
        finalText: "",
        interimText: "",
        lastResultAt: 0,
        blocked: false,
        onFinal: null as (() => void) | null,
      };
      recognition.onresult = (event: any) => {
        if (earlyCaptureRef.current !== cap) return;
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const t = String(event.results[i][0]?.transcript || "");
          if (event.results[i].isFinal) {
            cap.finalText = `${cap.finalText} ${t}`.trim();
          } else {
            interim += t;
          }
        }
        cap.interimText = interim.trim();
        cap.lastResultAt = Date.now();
        const shown = normalizeArchitecturalTranscript(
          `${cap.finalText} ${cap.interimText}`.trim(),
        );
        if (shown) setSynchronizedCaptions(shown);
        if (!cap.interimText) cap.onFinal?.();
      };
      recognition.onerror = (e: any) => {
        if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
          cap.blocked = true;
        }
      };
      recognition.onend = () => {
        if (earlyCaptureRef.current !== cap) return;
        // Chrome stops after a pause; keep listening until the session is ready.
        if (!cap.blocked && earlyCaptureRef.current === cap) {
          try {
            recognition.start();
          } catch {}
        }
      };
      earlyCaptureRef.current = cap;
      recognition.start();
      isListeningRef.current = true;
      setIsListening(true);
    } catch (err) {
      earlyCaptureRef.current = null;
      console.warn("Early voice capture unavailable:", err);
    }
  }, [stopEarlyCapture]);

  /** Words heard while connecting; waits (max 2s) if the user is mid-sentence. */
  const takeEarlyUtterance = useCallback((): Promise<string> => {
    const cap = earlyCaptureRef.current;
    if (!cap) return Promise.resolve("");
    const finish = () => {
      const c = stopEarlyCapture();
      return c ? c.finalText.trim() : "";
    };
    const midSentence =
      !!cap.interimText && Date.now() - cap.lastResultAt < 1500;
    if (!midSentence) return Promise.resolve(finish());
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(finish()), 2000);
      cap.onFinal = () => {
        cap.onFinal = null;
        clearTimeout(timer);
        resolve(finish());
      };
    });
  }, [stopEarlyCapture]);

  // Initialize OpenAI Realtime WebRTC Client
  const initWebRTC = useCallback(async () => {
    try {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      setConnectionStatus("connecting");
      connectionStatusRef.current = "connecting";
      if (realtimeClientRef.current) {
        const staleClient = realtimeClientRef.current;
        realtimeClientRef.current = null;
        staleClient.disconnect();
      }
      const client = new OpenAIRealtimeWebRTCClient({
        onStatusChange: (status) => {
          if (realtimeClientRef.current !== client) return;
          connectionStatusRef.current = status;
          setConnectionStatus(status);
          if (status === "connected") {
            reconnectAttemptsRef.current = 0;
            // WebRTC audio + data stream connected! Safely terminate fallback listener
            if (recognitionRef.current) {
              try {
                recognitionRef.current.abort();
              } catch {}
              recognitionRef.current = null;
            }
            // Cancel any residual fallback TTS or browser speech synthesis without interrupting WebRTC
            if (ttsAbortControllerRef.current) {
              try {
                ttsAbortControllerRef.current.abort();
              } catch {}
              ttsAbortControllerRef.current = null;
            }
            if (audioPlayerRef.current) {
              try {
                audioPlayerRef.current.pause();
                audioPlayerRef.current.currentTime = 0;
                audioPlayerRef.current.src = "";
              } catch {}
              audioPlayerRef.current = null;
            }
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
              try {
                window.speechSynthesis.cancel();
              } catch {}
            }
          } else if (status === "closed") {
            isAssistantSpeakingRef.current = false;
            setIsSpeaking(false);
            if (isOpenRef.current && isCallActiveRef.current) {
              startFallbackContinuousListeningRef.current?.();
              if (
                reconnectAttemptsRef.current < 3 &&
                !reconnectTimerRef.current
              ) {
                reconnectAttemptsRef.current += 1;
                const delayMs = reconnectAttemptsRef.current * 2000;
                reconnectTimerRef.current = setTimeout(() => {
                  reconnectTimerRef.current = null;
                  if (
                    isOpenRef.current &&
                    isCallActiveRef.current &&
                    connectionStatusRef.current !== "connected" &&
                    connectionStatusRef.current !== "connecting"
                  ) {
                    initWebRTC();
                  }
                }, delayMs);
              }
            }
          }
        },
        onListeningChange: (listening) => {
          // A new spoken turn starts: its words are not known yet.
          if (listening) {
            voiceUtteranceRef.current = {
              text: null,
              rawText: null,
              ts: Date.now(),
              turnId: latestConfirmedVoiceTurnRef.current + 1,
            };
          }
          isListeningRef.current = listening;
          setIsListening(listening);
        },
        onSpeakingChange: (speaking) => {
          setIsSpeaking(speaking);
          isAssistantSpeakingRef.current = speaking;
          if (speaking) {
            setIsProcessing(false);
            // Cut off any competing HTML5 audio or speech synthesis immediately
            if (audioPlayerRef.current) {
              try {
                audioPlayerRef.current.pause();
                audioPlayerRef.current.currentTime = 0;
              } catch {}
              audioPlayerRef.current = null;
            }
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
              try {
                window.speechSynthesis.cancel();
              } catch {}
            }
          }
        },
        onReady: () => {
          if (realtimeClientRef.current !== client) return;
          void takeEarlyUtterance().then((early) => {
            if (realtimeClientRef.current !== client) return;
            client.holdMic(false);
            const spoken = normalizeArchitecturalTranscript(early || "");
            const alnum = spoken.replace(/[^a-z0-9]/gi, "");
            if (
              alnum.length >= 2 &&
              !/^(?:uh+|um+|hm+|ah+|oh+|er+)$/i.test(alnum)
            ) {
              // Hand over speech captured while the live session was connecting.
              client.sendEarlyUtterance(spoken);
            }
          });
        },
        onSessionReady: ({ dbSessionId }) => {
          if (dbSessionId) {
            activeVoiceSessionIdRef.current = dbSessionId;
          }
        },
        onTranscriptDelta: (delta) => setSynchronizedCaptions(delta),
        onTranscriptComplete: (transcript) => {
          setIsProcessing(false);
          setSynchronizedCaptions(transcript);
          setLatestAssistantSpeech(transcript);
          appendChatTurn("assistant", transcript);
          getGlobalAgentContext().addAssistantTurn(transcript);

          // Asynchronously persist turn into project chat history in DB (deduplicated)
          if (
            transcript &&
            projectRef.current?.id &&
            transcript !== lastRecordedAssistantSpeechRef.current
          ) {
            lastRecordedAssistantSpeechRef.current = transcript;
            ProjectApi.recordMessageTurn(projectRef.current.id, {
              sessionId: activeVoiceSessionIdRef.current,
              role: "assistant",
              content: transcript,
              metadata: { channel: "voice" },
            }).catch((error) => console.warn("[Conversation History] Assistant turn not saved:", error));
          }

        },
        onUserInputTranscript: (transcript, turnId) => {
          const rawText = transcript.trim();
          const clean = normalizeArchitecturalTranscript(rawText);
          if (!clean) return false;
          if (isCommandExecutingRef.current) {
            commandAbortControllerRef.current?.abort();
            queuedCommandsRef.current.length = 0;
          }
          latestConfirmedVoiceTurnRef.current = turnId;
          voiceUtteranceRef.current = {
            text: clean,
            rawText,
            ts: Date.now(),
            turnId,
          };
          setSynchronizedCaptions(rawText);
          appendChatTurn("user", rawText, { isVoiceMessage: true });
          voiceHistoryStepsRef.current = { requested: requestedHistorySteps(rawText), ts: Date.now(), used: 0 };
          lastMutationToolRef.current = 0;
          lastDeterministicIntentRef.current = null;
          localDetExecRef.current = null;

          // Save the spoken turn (idempotent on the Realtime turn id, so a
          // repeated phrase is still its own message).
          if (rawText && projectRef.current?.id) {
            persistUserTurn(projectRef.current.id, {
              clientMessageId: `live-${turnId || Date.now()}`,
              content: rawText,
              isVoiceMessage: true,
              metadata: { channel: "live_voice", turnId, normalized: clean !== rawText ? clean : undefined },
            });
          }
          const processVoiceCommand = handleProcessVoiceCommandRef.current;
          if (!processVoiceCommand) return false;
          processVoiceCommand(clean, {
            forceApi: true,
            skipUserAppend: true,
            skipPersist: true,
            rawTranscript: rawText,
          });
          return true;
        },
        onToolCall: async (toolCall: RealtimeToolCall) => {
          try {
          const isSuperseded = () =>
            toolCall.turnId < latestConfirmedVoiceTurnRef.current;
          if (isSuperseded()) {
            return {
              success: false,
              skipped: true,
              message: "Superseded by the user's latest request.",
            };
          }
          let effectiveToolName = toolCall.name;
          let effectiveToolArgs = toolCall.arguments || {};
          const currentTurn =
            voiceUtteranceRef.current.turnId === toolCall.turnId;
          const heard = currentTurn ? voiceUtteranceRef.current.text : null;
          const rawHeard = currentTurn ? voiceUtteranceRef.current.rawText : null;
          if (
            isDesignGenerationRequest(rawHeard) &&
            !hasSpecificDesignTarget(rawHeard) &&
            (toolCall.name === "generate_design_image" ||
              toolCall.name === "show_catalog_shelf" ||
              toolCall.name === "add_catalog_object")
          ) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message:
                "NOT EXECUTED: No item, surface, or room type was specified. Ask what the user wants designed before generating an image.",
            });
          }
          // "Create some door designs" means NEW AI designs, like in chat. If
          // the model opened a catalog shelf instead, generate them.
          // Same for a stock catalog item ("create some painting designs" must
          // not just hang the catalog painting).
          if (toolCall.name === "show_catalog_shelf" || toolCall.name === "add_catalog_object") {
            if (
              isDesignGenerationRequest(heard) &&
              hasSpecificDesignTarget(heard)
            ) {
              effectiveToolName = "generate_design_image";
              effectiveToolArgs = { prompt: heard };
            }
          }
          const authorizationRefusal = voiceToolNotAuthorized(
            effectiveToolName,
            rawHeard,
            effectiveToolArgs,
          );
          if (authorizationRefusal) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message: authorizationRefusal,
            });
          }
          // The local regex intent may correct ONE tool call of a simple
          // (single-step) utterance. It never touches later calls of the same
          // turn, compound requests, or the item the model explicitly chose.
          const freshDet = lastDeterministicIntentRef.current;
          const det =
            freshDet &&
            !freshDet.consumed &&
            (freshDet.stepCount ?? 1) <= 1 &&
            Date.now() - freshDet.ts < 12000
              ? freshDet
              : null;
          const IDENTITY_KEYS = [
            "catalogId",
            "catalogIds",
            "objectId",
            "objectIds",
            "surfaceObjectId",
            "tableId",
          ];
          let detUsed = false;
          const mergeDet = (
            modelArgs: Record<string, any>,
            detArgs: Record<string, any>,
          ) => {
            detUsed = true;
            const merged = { ...modelArgs, ...detArgs };
            for (const k of IDENTITY_KEYS) {
              if (
                modelArgs[k] !== undefined &&
                modelArgs[k] !== null &&
                modelArgs[k] !== ""
              )
                merged[k] = modelArgs[k];
            }
            return merged;
          };
          if (effectiveToolName === "show_catalog_shelf") {
            const recentDet = lastDeterministicIntentRef.current;
            if (
              recentDet &&
              Date.now() - recentDet.ts < 6000 &&
              recentDet.tool === "show_catalog_shelf" &&
              (recentDet.stepCount ?? 1) <= 1 &&
              recentDet.args?.category
            ) {
              if (recentDet.consumed) {
                return {
                  success: true,
                  skipped: true,
                  message: "Skipped: this request's exact catalog shelf is already open.",
                };
              }
              effectiveToolArgs = {
                ...effectiveToolArgs,
                category: recentDet.args.category,
                decorTypes: recentDet.args.decorTypes,
              };
              recentDet.consumed = true;
            }
          }
          if (
            (toolCall.name === "customize_object" ||
              toolCall.name === "move_object" ||
              toolCall.name === "update_object") &&
            det &&
            det.args?.avoidOpenings === true
          ) {
            effectiveToolArgs = {
              ...mergeDet(effectiveToolArgs, det.args),
            };
          }
          if (
            det &&
            det.tool === "move_object" &&
            det.args?.besideWindow === true &&
            ["customize_object", "move_object", "update_object"].includes(
              toolCall.name,
            )
          ) {
            effectiveToolName = "move_object";
            effectiveToolArgs = {
              ...mergeDet(effectiveToolArgs, det.args),
            };
          }
          if (
            det &&
            det.tool === "arrange_table_seating" &&
            [
              "add_catalog_object",
              "customize_object",
              "move_object",
              "update_object",
            ].includes(toolCall.name)
          ) {
            effectiveToolName = "arrange_table_seating";
            effectiveToolArgs = {
              ...mergeDet(effectiveToolArgs, det.args),
            };
          }
          if (
            toolCall.name === "add_catalog_object" &&
            det &&
            det.tool === "add_catalog_object" &&
            det.args?.fillWall === true
          ) {
            effectiveToolArgs = {
              ...effectiveToolArgs,
              fillWall: true,
              ...(det.args?.wall && !effectiveToolArgs.wall
                ? { wall: det.args.wall }
                : {}),
            };
          }
          if (
            toolCall.name === "add_catalog_object" &&
            det &&
            det.tool === "add_catalog_object" &&
            (det.args?.targetSurface ||
              det.args?.placement === "center" ||
              String(det.args?.catalogId || "").startsWith("dining-table-") ||
              String(det.args?.catalogId || "").startsWith("decor-wall-art-") ||
              det.args?.besideWindow === true)
          ) {
            effectiveToolArgs = {
              ...mergeDet(effectiveToolArgs, det.args),
            };
          }
          if (
            [
              "add_catalog_object",
              "customize_object",
              "move_object",
              "update_object",
            ].includes(toolCall.name) &&
            det &&
            det.tool === "update_object" &&
            typeof det.args?.scaleFactor === "number"
          ) {
            effectiveToolName = "update_object";
            effectiveToolArgs = {
              ...mergeDet(effectiveToolArgs, det.args),
            };
          }
          // fillWall-only hints may apply to every cabinet add of the turn
          // ("base AND upper cabinets" arrives as two calls); real rewrites are single-use.
          if (det && (detUsed || effectiveToolName !== toolCall.name)) {
            det.consumed = true;
          }
          const rewrittenAuthorizationRefusal = voiceToolNotAuthorized(
            effectiveToolName,
            rawHeard,
            effectiveToolArgs,
          );
          if (rewrittenAuthorizationRefusal) {
            return sanitizeToolResultForModel({
              success: false,
              skipped: true,
              message: rewrittenAuthorizationRefusal,
            });
          }
          // All authorized tool calls of one spoken request form ONE undo step.
          openVoiceHistoryBatch();
          if (
            [
              "customize_object",
              "move_object",
              "update_object",
              "delete_object",
              "add_catalog_object",
              "arrange_table_seating",
              "duplicate_object",
              "clear_room",
            ].includes(effectiveToolName)
          ) {
            lastMutationToolRef.current = Date.now();
          }
          if (effectiveToolName === "generate_design_image") {
            if (voiceGenerationStartedTurnsRef.current.has(toolCall.turnId)) {
              return {
                success: true,
                skipped: true,
                message: "Skipped: image generation is already running for this request.",
              };
            }
            voiceGenerationStartedTurnsRef.current.add(toolCall.turnId);
            if (voiceGenerationStartedTurnsRef.current.size > 64) {
              const oldestTurn = voiceGenerationStartedTurnsRef.current.values().next().value;
              if (oldestTurn !== undefined) {
                voiceGenerationStartedTurnsRef.current.delete(oldestTurn);
              }
            }
            realtimeClientRef.current?.preserveToolCallInBackground(toolCall.callId);
          }
          // The same deterministic command already ran locally for this utterance:
          // reuse that result instead of applying it a second time.
          const localExec = localDetExecRef.current;
          if (
            localExec &&
            localExec.tool === effectiveToolName &&
            localExec.turnId === toolCall.turnId &&
            (effectiveToolName !== "show_catalog_shelf" ||
              localExec.args.category === effectiveToolArgs.category) &&
            Date.now() - localExec.ts < 12000
          ) {
            localDetExecRef.current = null;
            const localResult = await localExec.promise.catch((e: any) => ({
              success: false,
              message: e instanceof Error ? e.message : "Local command failed.",
            }));
            if (isSuperseded() && effectiveToolName !== "generate_design_image") {
              return {
                success: false,
                skipped: true,
                message: "Superseded by the user's latest request.",
              };
            }
            const liveLocal =
              actionDispatcherContextRef.current?.project || projectRef.current;
            return {
              ...localResult,
              message: `${localResult?.message || "Done"} (already applied for this request)`,
              roomAfter: describeSceneForAI(
                Array.isArray(liveLocal?.objects)
                  ? liveLocal.objects.slice(-80)
                  : [],
                liveLocal.dimensions,
              ),
            };
          }
          if (
            effectiveToolName === "undo_redo" ||
            (effectiveToolName === "set_viewport_mode" &&
              (effectiveToolArgs?.action === "undo" || effectiveToolArgs?.action === "redo"))
          ) {
            const budget = voiceHistoryStepsRef.current;
            const want = Math.max(1, Math.round(Number(effectiveToolArgs?.steps) || 1));
            // The transcript can arrive after the tool call; without a fresh
            // one, the first history call of the request keeps its own step
            // count and any repeat is refused.
            const fresh = budget.requested != null && Date.now() - budget.ts < 20000;
            const allowed = fresh ? (budget.requested as number) - budget.used : budget.used > 0 ? 0 : want;
            if (allowed <= 0) {
              return {
                success: false,
                skipped: true,
                message: `Not repeated: already moved history ${budget.used} step${budget.used === 1 ? "" : "s"} for this request, which is what the user asked for. Nothing else changed.`,
              } as any;
            }
            const steps = Math.min(want, allowed);
            budget.used += steps;
            effectiveToolArgs = { ...effectiveToolArgs, steps };
          }
          // Never remove the user's items unless they actually asked for it.
          if (
            effectiveToolName === "delete_object" ||
            (effectiveToolName === "apply_template" && effectiveToolArgs?.replaceExisting === true)
          ) {
            const refusal = removalNotRequested(
              effectiveToolName,
              effectiveToolArgs,
              rawHeard,
            );
            if (refusal) {
              return { success: false, skipped: true, message: refusal } as any;
            }
          }
          if (isSuperseded() && effectiveToolName !== "generate_design_image") {
            return {
              success: false,
              skipped: true,
              message: "Superseded by the user's latest request.",
            };
          }
          const result = await executeToolCall(
            effectiveToolName,
            effectiveToolArgs,
            {
              contextManager: getGlobalAgentContext(),
              dispatcherContext: actionDispatcherContextRef.current,
              // The Realtime client already de-duplicates by call_id; an
              // argument-based cooldown would drop legitimate repeats such as
              // two identical "add a chair" calls in one response.
              dedupCooldownMs: 0,
            },
          );
          if (isSuperseded() && effectiveToolName !== "generate_design_image") {
            return {
              success: false,
              skipped: true,
              message: "Superseded by the user's latest request.",
            };
          }
          if (effectiveToolName === "generate_design_image") {
            const completionNote = result.success
              ? isSuperseded()
                ? "A design image from an earlier request has finished generating and is visible. Briefly acknowledge it, but do not repeat or undo the user's latest action."
                : "The requested design image has finished generating and is visible. Briefly confirm completion."
              : `The requested design image could not be generated. ${result.message || "Briefly explain that generation failed."}`;
            realtimeClientRef.current?.sendContextNote(completionNote);
          }
          if (
            result.success &&
            !result.skipped &&
            effectiveToolName !== "generate_design_image" &&
            result.message !== "OK"
          ) {
            // No toast: the assistant's reply already confirms the change.
          } else if (!result.success && result.message) {
            if (!((result as any).requiresConfirmation) && !(result as any).skipped) toast.error(result.message);
          }

          // Only persist meaningful design mutation tools into DB history
          // Exclude client-side UI navigation tools (e.g. shelf drawer opening, camera angle changes)
          const isUiNavTool = [
            "show_catalog_shelf",
            "set_viewport_mode",
            "set_3d_camera",
            "navigate_studio_tab",
          ].includes(toolCall.name);

          if (!isUiNavTool && projectRef.current?.id) {
            ProjectApi.recordMessageTurn(projectRef.current.id, {
              sessionId: activeVoiceSessionIdRef.current,
              role: "tool",
              content: result.message || "OK",
              toolName: toolCall.name,
              toolArguments: toolCall.arguments,
              toolResult: result,
            }).catch((error) => console.warn("[Conversation History] Tool turn not saved:", error));
          }

          // Hand the model the room AFTER this call, so its next step/reply is
          // based on the real state (the session instructions update lags).
          if (!isUiNavTool) {
            const live =
              actionDispatcherContextRef.current?.project || projectRef.current;
            const objs = Array.isArray(live?.objects) ? live.objects : [];
            return {
              ...result,
              roomAfter:
                objs.length > 80
                  ? `${objs.length} items (showing last 80):
${describeSceneForAI(objs.slice(-80), live.dimensions)}`
                  : describeSceneForAI(objs, live.dimensions),
            };
          }
          return result;
                  } finally {
            scheduleVoiceHistoryBatchEnd();
          }
        },
        onError: (err) => {
          // A superseded client must never start the fallback listener: it would
          // answer the user in parallel with the live session.
          if (realtimeClientRef.current !== client) return;
          console.warn(
            "Realtime WebRTC warning, maintaining fallback voice:",
            err,
          );
          startFallbackContinuousListening();
        },
      });

      const currentProj = projectRef.current;
      const placedSummary = formatPlacedObjectsSummary(currentProj);
      const openingsSummary = formatOpeningsSummary(currentProj);
      const selObjInit = selectedObjectId
        ? currentProj.objects.find((o) => o.id === selectedObjectId)
        : null;
      const selectedSummaryInit = selObjInit
        ? `${selObjInit.name} (category=${selObjInit.category}, color=${selObjInit.finishColor || currentProj.materials?.cabinetFinish?.color || "#FFFFFF"}, door=${selObjInit.doorStyle || "shaker"})`
        : null;
      const contextPayload = {
        projectId: currentProj.id,
        name: currentProj.name,
        roomType: currentProj.roomType,
        dimensions: currentProj.dimensions,
        objectsCount: currentProj.objects.length,
        activeShelf:
          viewModeRef.current === "catalog_designs"
            ? catalogCategoryRef.current
            : null,
        selectedObject: selectedSummaryInit,
        placedObjects: placedSummary,
        openings: openingsSummary,
      };

      // Consume pre-warmed ephemeral session if still fresh (< 7 minutes) for near-instant startup
      let prewarmed: PrefetchedRealtimeSession | null = null;
      const cached = prefetchedSessionRef.current;
      const standbyReady = RealtimeStandby.isReady(currentProj.id);
      if (standbyReady) {
        // The page already holds a live background connection; no key needed.
      } else if (cached && Date.now() - cached.fetchedAt < PREWARM_TTL_MS) {
        prewarmed = cached;
        prefetchedSessionRef.current = null;
      } else if (
        externalPrefetchedSessionRef.current &&
        Date.now() - externalPrefetchedSessionRef.current.fetchedAt <
          PREWARM_TTL_MS
      ) {
        prewarmed = externalPrefetchedSessionRef.current;
        consumeExternalPrefetchRef.current?.();
      } else if (prefetchPromiseRef.current) {
        // Register the client BEFORE awaiting, so a teardown or a second
        // initWebRTC (StrictMode double mount, reconnect, mode switch) during
        // this wait can find and disconnect it instead of leaving it alive.
        realtimeClientRef.current = client;
        prewarmed = await prefetchPromiseRef.current.catch(() => null);
        prefetchedSessionRef.current = null;
        if (realtimeClientRef.current !== client) {
          client.disconnect();
          return;
        }
      }

      realtimeClientRef.current = client;
      if (earlyCaptureRef.current) client.holdMic(true);
      // Pre-warmed/background sessions were created with minimal context: queue
      // the current room so it is applied the moment the channel is ready,
      // before the user's first words are answered.
      if (prewarmed || standbyReady) {
        client.updateCanvasMemory(
          {
            placedItems: placedSummary,
            openings: openingsSummary,
            dimensions: currentProj.dimensions,
            activeShelf:
              viewModeRef.current === "catalog_designs"
                ? catalogCategoryRef.current
                : null,
            selectedObject: selectedSummaryInit,
            roomType: currentProj.roomType,
            projectName: currentProj.name,
          },
          undefined,
          true,
        );
      }
      await client.connect(contextPayload, prewarmed);
      if (realtimeClientRef.current !== client) {
        client.disconnect();
        return;
      }
    } catch (err) {
      if (
        !isOpenRef.current ||
        !isCallActiveRef.current ||
        (realtimeClientRef.current &&
          connectionStatusRef.current === "connected")
      ) {
        return;
      }
      console.warn(
        "WebRTC connection blocked, maintaining fallback voice system:",
        err,
      );
      startFallbackContinuousListening();
    }
  }, [formatPlacedObjectsSummary, takeEarlyUtterance]);

  // Realtime voice/chat sessions are initiated strictly on-demand when the user opens the assistant or speaks,
  // preventing slow background OpenAI session calls from blocking or delaying 2D/3D canvas rendering.

  // Synchronize live canvas + active shelf state via session.update & AgentContextManager
  useEffect(() => {
    const ctxMgr = getGlobalAgentContext();
    ctxMgr.updateProjectSnapshot({
      objectCount: project.objects.length,
      dimensions: project.dimensions,
      roomType: project.roomType,
    });
    const selObj = selectedObjectId
      ? project.objects.find((o) => o.id === selectedObjectId)
      : null;
    ctxMgr.setSelectedObject(
      selObj ? selObj.id : null,
      selObj ? selObj.name : null,
    );

    if (realtimeClientRef.current && isCallActiveRef.current) {
      const currentProj = project;
      const selSummary = selObj
        ? `${selObj.name} (category=${selObj.category}, color=${selObj.finishColor || currentProj.materials?.cabinetFinish?.color || "#FFFFFF"}, door=${selObj.doorStyle || "shaker"})`
        : null;
      realtimeClientRef.current.updateCanvasMemory({
        placedItems: formatPlacedObjectsSummary(currentProj),
        openings: formatOpeningsSummary(currentProj),
        dimensions: currentProj.dimensions,
        activeShelf: viewMode === "catalog_designs" ? catalogCategory : null,
        selectedObject: selSummary,
        roomType: currentProj.roomType,
        projectName: currentProj.name,
      });
    }
  }, [
    project.objects,
    project.openings,
    project.dimensions,
    project.roomType,
    project.name,
    selectedObjectId,
    viewMode,
    catalogCategory,
    formatPlacedObjectsSummary,
    formatOpeningsSummary,
  ]);

  // Fallback Continuous Speech Recognition (when WebRTC is blocked by firewall)
  const startFallbackContinuousListening = useCallback(() => {
    if (typeof window === "undefined") return;
    if (
      connectionStatusRef.current === "connected" ||
      connectionStatusRef.current === "connecting"
    )
      return;

    // WebRTC failed while early capture was listening: hand its words to the
    // fallback pipeline instead of dropping them.
    const earlyCap = stopEarlyCapture();
    const earlyText = earlyCap?.finalText.trim() || "";
    if (earlyText.replace(/[^a-z0-9]/gi, "").length >= 3) {
      handleProcessVoiceCommandRef.current?.(earlyText, { voiceMessage: true });
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    if (recognitionRestartTimeoutRef.current) {
      clearTimeout(recognitionRestartTimeoutRef.current);
      recognitionRestartTimeoutRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onstart = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      // Robust Acoustic Echo Cancellation: Filters microphone pickup of computer speakers
      const isLikelySpeakerEcho = (candidate: string): boolean => {
        const cand = candidate.toLowerCase().trim();
        if (!cand) return true;
        const now = Date.now();
        const timeSinceSpeech = now - lastSpeechEndTimeRef.current;
        const isSpeakingNow = isAssistantSpeakingRef.current;

        // Active echo gate: when actively speaking or within 2200ms after speech ends
        if (isSpeakingNow || timeSinceSpeech < 2200) {
          const spoken = (lastSpokenTextRef.current || latestAssistantSpeech)
            .toLowerCase()
            .trim();
          if (!spoken) return false;

          const cleanSpoken = spoken.replace(/[.,?!'"]/g, "").trim();
          const cleanCand = cand.replace(/[.,?!'"]/g, "").trim();

          // Direct containment
          if (
            cleanSpoken.includes(cleanCand) ||
            cleanCand.includes(cleanSpoken)
          ) {
            return true;
          }

          // Token overlap check (>40% of candidate words match assistant speech)
          const spokenWords = new Set(cleanSpoken.split(/\s+/).filter(Boolean));
          const candWords = cleanCand.split(/\s+/).filter(Boolean);
          if (candWords.length === 0) return true;

          const matchedWords = candWords.filter((w) => spokenWords.has(w));
          const overlapRatio = matchedWords.length / candWords.length;

          const hasDistinctUserAction =
            /\b(add|remove|delete|stop|cancel|wait|undo|clear|change|move|resize|first|second|third|fourth|fifth|sixth|seventh|eighth|1st|2nd|3rd|4th|5th|6th|7th|8th|number\s*\d|option\s*\d)\b/i.test(
              cand,
            );

          if (overlapRatio >= 0.4 && !hasDistinctUserAction) {
            return true;
          }
        }
        return false;
      };

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let interim = "";
        let final = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        const rawCandidate = (final || interim).trim();
        if (!rawCandidate) return;

        // 1. Strict Echo & Noise Artifact Discard: Drop speaker feedback & tiny noise pops immediately
        const alnumChars = rawCandidate.replace(/[^a-z0-9]/gi, "");
        if (
          alnumChars.length < 3 ||
          /^(?:uh+|um+|hm+|ah+|oh+|er+)$/i.test(alnumChars)
        ) {
          return;
        }
        if (isLikelySpeakerEcho(rawCandidate)) {
          return;
        }

        // 2. Sustained Barge-In: Cut off assistant speech when user speaks a real command
        if (isAssistantSpeakingRef.current && final.trim()) {
          stopSpeaking();
          cancelActiveCommand();
        }

        setSynchronizedCaptions(rawCandidate);

        // CANONICAL PATH: When SpeechRecognition completes an utterance (final === true)
        if (final.trim()) {
          const textToRun = normalizeArchitecturalTranscript(final.trim());
          if (!textToRun) return;

          // Avoid processing duplicate final events from browser recognition.
          const now = Date.now();
          if (
            lastProcessedUtteranceRef.current.text === textToRun &&
            now - lastProcessedUtteranceRef.current.timestamp < 2500
          ) {
            return;
          }
          lastProcessedUtteranceRef.current = {
            text: textToRun,
            timestamp: now,
          };
          handleProcessVoiceCommandRef.current?.(final.trim(), {
            voiceMessage: true,
          });
        }
      };

      recognition.onerror = (e: any) => {
        if (e.error !== "no-speech" && e.error !== "aborted") {
          console.warn("Speech recognition notice:", e.error);
        }
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        setIsListening(false);
        if (recognitionRestartTimeoutRef.current) {
          clearTimeout(recognitionRestartTimeoutRef.current);
          recognitionRestartTimeoutRef.current = null;
        }

        // Safe loop-protected continuous recognition restart (800ms spacing to prevent rapid UI blinking)
        if (
          isCallActiveRef.current &&
          isOpen &&
          connectionStatusRef.current !== "connected" &&
          connectionStatusRef.current !== "connecting"
        ) {
          recognitionRestartTimeoutRef.current = setTimeout(() => {
            recognitionRestartTimeoutRef.current = null;
            if (
              isCallActiveRef.current &&
              isOpen &&
              connectionStatusRef.current !== "connected" &&
              connectionStatusRef.current !== "connecting"
            ) {
              try {
                recognition.start();
              } catch {
                // Rebuild a fresh SpeechRecognition instance if Chrome invalidated the previous one
                startFallbackContinuousListeningRef.current?.();
              }
            }
          }, 800);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      isListeningRef.current = false;
      setIsListening(false);
      console.warn("Could not start fallback recognition:", err);
    }
  }, [
    isOpen,
    latestAssistantSpeech,
    stopSpeaking,
    cancelActiveCommand,
    stopEarlyCapture,
  ]);

  startFallbackContinuousListeningRef.current =
    startFallbackContinuousListening;

  // Manage WebRTC Live Voice lifecycle (active only in "voice" mode; Chat mode uses TTS + WhatsApp voice notes)
  useEffect(() => {
    const teardownVoiceSession = () => {
      stopEarlyCapture();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (realtimeClientRef.current) {
        realtimeClientRef.current.disconnect();
        realtimeClientRef.current = null;
      }
      if (recognitionRestartTimeoutRef.current) {
        clearTimeout(recognitionRestartTimeoutRef.current);
        recognitionRestartTimeoutRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onresult = null;
          recognitionRef.current.onstart = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      setIsListening(false);
      isListeningRef.current = false;
    };

    if (!isOpen) {
      isOpenRef.current = false;
      setIsCallActive(false);
      setIsIdlePaused(false);
      isCallActiveRef.current = false;
      reconnectAttemptsRef.current = 0;
      teardownVoiceSession();
      if (wavRecorderRef.current) {
        wavRecorderRef.current.cancel();
        wavRecorderRef.current = null;
      }
      setRecordingState("idle");
      stopSpeaking();
      cancelActiveCommand();
      return;
    }

    isOpenRef.current = true;

    if (assistantMode === "voice") {
      reconnectAttemptsRef.current = 0;
      setIsCallActive(true);
      isCallActiveRef.current = true;
      setIsIdlePaused(false);
      if (wavRecorderRef.current) {
        wavRecorderRef.current.cancel();
        wavRecorderRef.current = null;
        setRecordingState("idle");
      }
      // Listen from the first moment; WebRTC connects in parallel.
      // (Skipped when a background connection is ready: it is live at once.)
      if (
        connectionStatusRef.current !== "connected" &&
        !RealtimeStandby.isReady(projectRef.current?.id)
      ) {
        startEarlyCapture();
      }
      initWebRTC();
    } else {
      // Chat mode: keep live hands-free mic paused and stay immediately ready for user input
      setIsCallActive(false);
      isCallActiveRef.current = false;
      setIsIdlePaused(false);
      teardownVoiceSession();

      // Pre-warm ephemeral Realtime session in background so switching to Voice mode is near-instant
      const cached = prefetchedSessionRef.current;
      const externalCached = externalPrefetchedSessionRef.current;
      if (
        (!cached || Date.now() - cached.fetchedAt >= PREWARM_TTL_MS) &&
        (!externalCached ||
          Date.now() - externalCached.fetchedAt >= PREWARM_TTL_MS) &&
        !prefetchPromiseRef.current &&
        // The page's background connection already covers voice start.
        !RealtimeStandby.isReady(projectRef.current?.id)
      ) {
        const curProj = projectRef.current;
        const promise = fetch(kitchenApiUrl("/ai/realtime-session"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: curProj?.id,
            projectContext: {
              projectId: curProj?.id,
              name: curProj?.name,
              roomType: curProj?.roomType,
              dimensions: curProj?.dimensions,
              objectsCount: curProj?.objects?.length || 0,
            },
          }),
        })
          .then(async (res) => {
            if (!res.ok) return null;
            const data = await res.json();
            const val = data.value || data.client_secret?.value;
            if (!val) return null;
            const entry = {
              value: val,
              dbSessionId: data.dbSessionId,
              systemInstructions: data.systemInstructions,
              model: typeof data.session?.model === "string" ? data.session.model : undefined,
              fetchedAt: Date.now(),
            };
            prefetchedSessionRef.current = entry;
            return entry;
          })
          .catch(() => null)
          .finally(() => {
            prefetchPromiseRef.current = null;
          });
        prefetchPromiseRef.current = promise;
      }
    }

    return () => {
      isOpenRef.current = false;
      isCallActiveRef.current = false;
      stopSpeaking();
      cancelActiveCommand();
      teardownVoiceSession();
      if (wavRecorderRef.current) {
        wavRecorderRef.current.cancel();
        wavRecorderRef.current = null;
      }
    };
  }, [isOpen, assistantMode]);

  // Fallback Listener Watchdog: Active only in Voice mode
  useEffect(() => {
    if (!isOpen || assistantMode !== "voice" || !isCallActive) return;
    if (connectionStatus === "connected" || connectionStatus === "connecting")
      return;

    const watchdog = setInterval(() => {
      if (
        isOpen &&
        assistantModeRef.current === "voice" &&
        isCallActiveRef.current &&
        connectionStatusRef.current !== "connected" &&
        connectionStatusRef.current !== "connecting" &&
        !isListeningRef.current &&
        !isAssistantSpeakingRef.current &&
        !recognitionRestartTimeoutRef.current
      ) {
        startFallbackContinuousListeningRef.current?.();
      }
    }, 2500);

    return () => clearInterval(watchdog);
  }, [isOpen, assistantMode, isCallActive, connectionStatus]);

  // 60s Inactivity Auto-Pause: Keeps WebRTC session warm (0ms resume) while muting mic
  useEffect(() => {
    if (
      !isOpen ||
      assistantMode !== "voice" ||
      !isCallActive ||
      isListening ||
      isSpeaking ||
      isProcessing
    ) {
      return;
    }

    const idleTimer = setTimeout(() => {
      if (!isOpenRef.current || !isCallActiveRef.current) return;
      if (
        isListeningRef.current ||
        isAssistantSpeakingRef.current ||
        isCommandExecutingRef.current
      )
        return;

      setIsCallActive(false);
      isCallActiveRef.current = false;
      setIsIdlePaused(true);

      if (realtimeClientRef.current) {
        realtimeClientRef.current.setMicMuted(true);
      }
      if (recognitionRestartTimeoutRef.current) {
        clearTimeout(recognitionRestartTimeoutRef.current);
        recognitionRestartTimeoutRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      isListeningRef.current = false;
      setIsListening(false);
      toast.info("Mic paused after 60s idle — tap mic to resume");
    }, 60_000);

    return () => clearTimeout(idleTimer);
  }, [isOpen, isCallActive, isListening, isSpeaking, isProcessing, viewMode]);

  // Toggle Call Active/Pause
  const toggleCallState = () => {
    const nextState = !isCallActive;
    setIsCallActive(nextState);
    isCallActiveRef.current = nextState;
    setIsIdlePaused(false);

    if (realtimeClientRef.current) {
      realtimeClientRef.current.setMicMuted(!nextState);
    }

    if (nextState) {
      if (
        connectionStatusRef.current !== "connected" &&
        connectionStatusRef.current !== "connecting" &&
        !isListeningRef.current
      ) {
        startFallbackContinuousListeningRef.current?.();
      }
      toast.info("Voice call active");
    } else {
      if (recognitionRestartTimeoutRef.current) {
        clearTimeout(recognitionRestartTimeoutRef.current);
        recognitionRestartTimeoutRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      isListeningRef.current = false;
      setIsListening(false);
      stopSpeaking();
      cancelActiveCommand();
      toast.info("Voice call paused");
    }
  };

  // Card Selection Handlers (Applies item, returns to Voice Orb, CONTINUES CALL)
  const handleSelectWallDesign = (
    designId: string,
    designName: string,
    specificWall?: "north" | "south" | "east" | "west",
  ) => {
    const currentColor = project.materials.wallPaint?.color || "#F8FAFC";
    if (specificWall) {
      onApplyMaterials({
        wallPaint: {
          ...project.materials.wallPaint,
          id: `wall-${designId}-${specificWall}`,
          name: `${designName} (${specificWall.toUpperCase()} Wall)`,
          color: currentColor,
          accentWall: specificWall,
          walls: {
            ...project.materials.wallPaint?.walls,
            [specificWall]: { design: designId as any, color: currentColor },
          },
        },
      });
      toast.success(
        `Applied ${designName} to ${specificWall.toUpperCase()} wall`,
      );
      speakText(`Applied ${designName} to the ${specificWall} wall.`);
    } else {
      onApplyMaterials({
        wallPaint: {
          id: `wall-${designId}`,
          name: designName,
          color: currentColor,
          design: designId as any,
          accentWall: "all",
          walls: {},
        },
      });
      toast.success(`Applied ${designName} to walls`);
      speakText(`Applied ${designName} to your walls.`);
    }
    setViewMode("voice_orb");
  };

  const handleSelectWallColor = (
    colorHex: string,
    colorName: string,
    specificWall?: "north" | "south" | "east" | "west",
  ) => {
    const currentDesign = project.materials.wallPaint?.design || "paint";
    if (specificWall) {
      onApplyMaterials({
        wallPaint: {
          ...project.materials.wallPaint,
          id: `wall-color-${specificWall}-${Date.now()}`,
          name: `${colorName} (${specificWall.toUpperCase()} Wall)`,
          color: project.materials.wallPaint?.color || "#F8FAFC",
          accentWall: specificWall,
          walls: {
            ...project.materials.wallPaint?.walls,
            [specificWall]: { design: currentDesign, color: colorHex },
          },
        },
      });
      toast.success(
        `Applied ${colorName} to ${specificWall.toUpperCase()} wall`,
      );
      speakText(`Applied ${colorName} to the ${specificWall} wall.`);
    } else {
      onApplyMaterials({
        wallPaint: {
          id: `wall-color-${Date.now()}`,
          name: `${colorName} (${currentDesign})`,
          color: colorHex,
          design: currentDesign,
          accentWall: "all",
          walls: {},
        },
      });
      toast.success(`Applied ${colorName} wall color`);
      speakText(`Applied ${colorName} wall color.`);
    }
    setViewMode("voice_orb");
  };

  const handleSelectFloorDesign = (floor: (typeof PRESET_FLOOR_DESIGNS)[0]) => {
    onApplyMaterials({
      flooring: {
        id: `flr-${floor.id}`,
        name: floor.name,
        material: floor.material as any,
        color: floor.color,
      },
    });
    toast.success(`Applied ${floor.name}`);
    speakText(`Applied ${floor.name} flooring.`);
    setViewMode("voice_orb");
  };

  const handleSelectCeilingDesign = (
    ceiling: (typeof PRESET_CEILING_DESIGNS)[0],
  ) => {
    onApplyMaterials({
      ceiling: {
        id: ceiling.id,
        name: ceiling.name,
        design: ceiling.design,
        color: ceiling.color,
      },
    });
    toast.success(`Applied ${ceiling.name}`);
    speakText(`Applied ${ceiling.name}.`);
    setViewMode("voice_orb");
  };

  const handleSelectPalette = (palette: (typeof COORDINATED_PALETTES)[0]) => {
    onApplyMaterials({
      cabinetFinish: {
        id: "p-cab",
        name: "Designer Finish",
        color: palette.cabinetColor,
        type: "paint",
      },
      countertop: {
        id: "p-top",
        name: "Designer Top",
        color: palette.countertopColor,
        material: palette.countertopMat as any,
        pricePerSqFt: 85,
      },
      flooring: {
        id: "p-flr",
        name: "Plank Flooring",
        color: palette.floorColor,
        material: "hardwood_oak",
      },
      wallPaint: {
        id: "p-wall",
        name: "Accent Wall",
        color: palette.wallColor,
        design: palette.wallDesign,
      },
    });
    toast.success(`Applied ${palette.name}`);
    speakText(`Applied ${palette.name} finishes.`);
    setViewMode("voice_orb");
  };

  const handleSelectCatalogItem = (
    item: CatalogItem & {
      baseCatalogId?: string;
      finishColor?: string;
      doorStyle?: string;
      applianceStyle?: string;
    },
  ) => {
    const resolvedItem: CatalogItem & Record<string, any> = item.baseCatalogId
      ? {
          ...item,
          id: item.baseCatalogId,
          finishColor: item.finishColor,
          doorStyle: item.doorStyle,
          applianceStyle: item.applianceStyle,
        }
      : item;
    if (isChimneyItem(resolvedItem)) {
      const existing = project.objects.find((o) => isChimneyItem(o));
      if (existing && onUpdateObject) {
        onUpdateObject(existing.id, {
          catalogId: resolvedItem.id,
          name: resolvedItem.name,
          dimensions: { ...resolvedItem.defaultDimensions },
          unitPrice: resolvedItem.price,
          ...(resolvedItem.finishColor
            ? { finishColor: resolvedItem.finishColor }
            : {}),
        });
        toast.success(`Swapped to ${resolvedItem.name}`);
        speakText(`Swapped to ${resolvedItem.name}.`);
        setViewMode("voice_orb");
        return;
      }
    }

    if (onAddObject) {
      onAddObject(resolvedItem);
      toast.success(`Added ${resolvedItem.name}`);
      speakText(`Added ${resolvedItem.name} to your room.`);
    }

    setViewMode("voice_orb");
  };

  const isSidebarMountedRef = useRef(true);
  useEffect(() => {
    isSidebarMountedRef.current = true;
    return () => {
      isSidebarMountedRef.current = false;
      persistedVoiceObjectUrlsRef.current.forEach((url) =>
        URL.revokeObjectURL(url),
      );
      persistedVoiceObjectUrlsRef.current.clear();
    };
  }, []);

  const handledEditUploadRef = useRef<UploadChatEditPayload | null>(null);

  // Load an uploaded project image directly into the chat editor when triggered from the Uploads panel
  useEffect(() => {
    if (!isOpen || !pendingEditUpload) return;
    if (handledEditUploadRef.current === pendingEditUpload) return;
    handledEditUploadRef.current = pendingEditUpload;
    const targetPayload = pendingEditUpload;

    (targetPayload.file
      ? fileToImageDataUrl(targetPayload.file)
      : Promise.resolve(targetPayload.imageUrl || ""))
      .then((imageDataUrl) => {
        if (!isSidebarMountedRef.current) return;
        if (!imageDataUrl) {
          toast.error("Could not load uploaded image into AI Chat.");
          onConsumePendingEditUpload?.();
          return;
        }
        const editId = `upload-edit-${targetPayload.uploadId || "pending"}-${Date.now()}`;
        const title =
          targetPayload.title || targetPayload.itemType || "Uploaded Design";
        const editTarget: GeneratedChatImage = {
          id: editId,
          imageDataUrl,
          imageUrl: targetPayload.imageUrl,
          imageStoragePath: targetPayload.imageStoragePath,
          title,
          itemType: targetPayload.itemType || "Decor",
          prompt: targetPayload.notes || "",
          savedUploadId: targetPayload.uploadId,
          // Project Assets entries are keyed by their asset id, so editing one
          // replaces that asset (the server checks it belongs to this project).
          projectAssetId: targetPayload.uploadId,
        };
        const assistantText = `Loaded "${title}" from Uploads. Add your prompt below to edit this image.`;

        activeGeneratedImageRef.current = editTarget;
        setEditingChatImage(editTarget);
        setAssistantMode("chat");
        setViewMode("voice_orb");
        stopSpeaking();

        appendChatTurn("assistant", assistantText, {
          id: editId,
          generatedImage: editTarget,
        });

        if (projectRef.current?.id) {
          void saveProjectGeneratedPreview(projectRef.current.id, {
            id: editId,
            imageDataUrl: targetPayload.imageUrl || imageDataUrl,
            imageUrl: targetPayload.imageUrl,
            imageStoragePath: targetPayload.imageStoragePath,
            viewMode: "chat",
            notes: targetPayload.notes
              ? `${title}: ${targetPayload.notes}`
              : title,
            itemTypes: [editTarget.itemType],
            uploadIds: targetPayload.uploadId ? [targetPayload.uploadId] : [],
            createdAt: new Date().toISOString(),
            title,
            prompt: editTarget.prompt,
            savedUploadId: editTarget.savedUploadId,
            assistantText,
          }).catch(() => {});
        }
        onConsumePendingEditUpload?.();
      })
      .catch(() => {
        if (isSidebarMountedRef.current) {
          toast.error("Could not load uploaded image into AI Chat.");
          onConsumePendingEditUpload?.();
        }
      });
  }, [
    isOpen,
    pendingEditUpload,
    onConsumePendingEditUpload,
    appendChatTurn,
    stopSpeaking,
  ]);

  // Hydrate saved project conversation AND persistent chat images when panel opens for a project
  useEffect(() => {
    if (!isOpen || !project?.id) return;
    if (hydratedProjectIdRef.current === project.id) return;
    hydratedProjectIdRef.current = project.id;
    persistedVoiceObjectUrlsRef.current.forEach((url) =>
      URL.revokeObjectURL(url),
    );
    persistedVoiceObjectUrlsRef.current.clear();

    Promise.all([
      ProjectApi.getProjectConversation(project.id, 100).catch((error) => {
        console.warn("[Conversation History] Load failed:", error);
        return { data: { messages: [] as ProjectConversationMessage[] } };
      }),
      loadProjectChatImages(project.id).catch(
        () => [] as StoredGeneratedPreview[],
      ),
      loadRecordedVoiceMessages(project.id).catch((error) => {
        console.error("[Voice History] Load failed:", error);
        toast.error("Saved voice messages could not be restored.");
        return [];
      }),
    ]).then(([res, savedPreviews, recordedVoiceMessages]) => {
      if (!isSidebarMountedRef.current) return;
      const rows = res?.data?.messages || [];
      const persistedImageTurns = savedPreviews.map(previewToCaptionTurn);

      if (persistedImageTurns.length > 0 && !activeGeneratedImageRef.current) {
        const lastImg =
          persistedImageTurns[persistedImageTurns.length - 1]?.generatedImage;
        if (lastImg) activeGeneratedImageRef.current = lastImg;
      }

      const hydratedBase = Array.isArray(rows) ? toCaptionTurns(rows) : [];
      const hydrated = mergeStoredVoiceMessages(
        hydratedBase,
        recordedVoiceMessages,
        (blob) => {
          const audioUrl = URL.createObjectURL(blob);
          persistedVoiceObjectUrlsRef.current.add(audioUrl);
          return audioUrl;
        },
        (message, audioUrl): CaptionTurn => ({
          id: message.id,
          sender: "user",
          text: message.transcript,
          audioUrl,
          waveform: message.waveform,
          durationSec: message.durationSec,
          isVoiceMessage: true,
          createdAt: new Date(message.createdAt).toISOString(),
        }),
      );
      const baseTurns =
        hydrated.length > 0
          ? hydrated.slice(-100)
          : [];

      setChatMessages((prev) => {
        const localMediaTurns = prev.filter(
          (m) =>
            m.id?.startsWith("upload-edit-") || Boolean(m.generatedImage),
        );
        const next = mergeChatTurnsPreservingImages(baseTurns, [
          ...persistedImageTurns,
          ...localMediaTurns,
        ]);
        conversationHistoryRef.current = next
          .map((t) => ({ sender: t.sender, text: t.text }))
          .slice(-12);
        return next;
      });

      if (hydrated.length > 0) {
        const ctx = getGlobalAgentContext();
        hydrated.slice(-8).forEach((turn) => {
          if (turn.sender === "user") ctx.addUserTurn(turn.text);
          else ctx.addAssistantTurn(turn.text);
        });
      }
    });
  }, [isOpen, project?.id]);

  if (!isOpen) return null;

  const selectedObject = selectedObjectId
    ? project.objects.find((o) => o.id === selectedObjectId) || null
    : null;
  const cabinetCategories = new Set([
    "base_cabinet",
    "wall_cabinet",
    "tall_cabinet",
    "island_cabinet",
    "vanity",
  ]);
  const isCabinetSelection = Boolean(
    selectedObject && cabinetCategories.has(selectedObject.category),
  );
  const useSelectedItemTarget = Boolean(selectedObject && !applyFinishesToAll);
  const activeCabinetColor =
    (selectedObject && selectedObject.finishColor) ||
    project.materials.cabinetFinish?.color ||
    "#F8FAFC";
  const activeDoorStyle =
    selectedObject?.doorStyle ||
    (project.materials.cabinetFinish?.name?.toLowerCase().includes("fluted")
      ? "fluted"
      : project.materials.cabinetFinish?.name?.toLowerCase().includes("slab")
        ? "slab"
        : project.materials.cabinetFinish?.name?.toLowerCase().includes("glass")
          ? "glass_inset"
          : project.materials.cabinetFinish?.name
                ?.toLowerCase()
                .includes("raised")
            ? "raised_panel"
            : project.materials.cabinetFinish?.name
                  ?.toLowerCase()
                  .includes("handleless")
              ? "handleless"
              : "shaker");

  const handleSelectCabinetColor = (hex: string, name: string) => {
    if (useSelectedItemTarget && selectedObject && onUpdateObject) {
      onUpdateObject(selectedObject.id, { finishColor: hex });
      toast.success(`Applied ${name} to ${selectedObject.name}`);
      speakText(`Applied ${name} to ${selectedObject.name}.`);
    } else {
      if (onUpdateObject) {
        project.objects
          .filter((o) => cabinetCategories.has(o.category))
          .forEach((cab) => onUpdateObject(cab.id, { finishColor: hex }));
      }
      onApplyMaterials({
        cabinetFinish: {
          ...project.materials.cabinetFinish,
          id: name.toLowerCase().replace(/\s+/g, "-"),
          color: hex,
          type: "paint",
        },
      });
      toast.success(`Applied ${name} to cabinets`);
      speakText(`Applied ${name} finish to your cabinets.`);
    }
    setViewMode("voice_orb");
  };

  const handleSelectDoorTheme = (
    style: (typeof PRESET_DOOR_STYLES)[number],
  ) => {
    if (useSelectedItemTarget && selectedObject && onUpdateObject) {
      onUpdateObject(selectedObject.id, { doorStyle: style.id as any });
      toast.success(`Door style: ${style.name}`);
      speakText(`Applied ${style.name} door style to ${selectedObject.name}.`);
    } else {
      if (onUpdateObject) {
        project.objects
          .filter((o) => cabinetCategories.has(o.category))
          .forEach((cab) =>
            onUpdateObject(cab.id, { doorStyle: style.id as any }),
          );
      }
      onApplyMaterials({
        cabinetFinish: {
          ...project.materials.cabinetFinish,
          name: style.name,
        },
      });
      toast.success(`Applied ${style.name} door design`);
      speakText(`Applied ${style.name} door design.`);
    }
    setViewMode("voice_orb");
  };

  const handleAddDoorFromShelf = (
    preset: (typeof PRESET_DOOR_MODELS)[number],
  ) => {
    if (!onAddOpening) return;
    const availableWalls: Array<"south" | "north" | "east" | "west"> = [
      "south",
      "north",
      "east",
      "west",
    ];
    let chosenWall: "south" | "north" | "east" | "west" = "south";
    let chosenOffset = 24;

    for (const w of availableWalls) {
      const wLen =
        w === "north" || w === "south"
          ? project.dimensions?.widthInches || 168
          : project.dimensions?.lengthInches || 144;
      const sameOps = project.openings.filter((o) => o.wall === w);
      if (sameOps.length === 0) {
        chosenWall = w;
        chosenOffset = 24;
        break;
      }
      const sorted = [...sameOps].sort(
        (a, b) =>
          (a.offsetInches ?? a.offset ?? 0) - (b.offsetInches ?? b.offset ?? 0),
      );
      const last = sorted[sorted.length - 1];
      const lastEnd =
        (last.offsetInches ?? last.offset ?? 24) +
        (last.widthInches ?? last.width ?? 36);
      if (lastEnd + 16 + preset.width <= wLen - 8) {
        chosenWall = w;
        chosenOffset = lastEnd + 16;
        break;
      }
    }

    const wallName = chosenWall.charAt(0).toUpperCase() + chosenWall.slice(1);
    onAddOpening({
      id: `door-${Date.now()}`,
      name: preset.name,
      type:
        preset.style === "french" ||
        preset.style === "double_barn" ||
        preset.style === "plantation_pantry"
          ? "double_door"
          : preset.style === "patio_slider" ||
              preset.style === "barn_door" ||
              preset.style === "barn_kbrace" ||
              preset.style === "pocket_door"
            ? "sliding_door"
            : "door",
      style: preset.style,
      wall: chosenWall,
      offsetInches: Math.round(chosenOffset),
      widthInches: preset.width,
      heightInches: preset.height,
      sillHeightInches: 0,
      elevation: 0,
    });
    toast.success(`Placed ${preset.name} on ${wallName} Wall`);
    speakText(`Placed ${preset.name} on ${wallName} Wall.`);
    setViewMode("voice_orb");
  };

  const handleAddWindowFromShelf = (
    preset: (typeof PRESET_WINDOW_MODELS)[number],
  ) => {
    if (!onAddOpening) return;
    const availableWalls: Array<"south" | "north" | "east" | "west"> = [
      "south",
      "north",
      "east",
      "west",
    ];
    let chosenWall: "south" | "north" | "east" | "west" = "south";
    let chosenOffset = 48;

    for (const w of availableWalls) {
      const wLen =
        w === "north" || w === "south"
          ? project.dimensions?.widthInches || 168
          : project.dimensions?.lengthInches || 144;
      const sameOps = project.openings.filter((o) => o.wall === w);
      if (sameOps.length === 0) {
        chosenWall = w;
        chosenOffset = Math.max(16, Math.round((wLen - preset.width) / 2));
        break;
      }
      const sorted = [...sameOps].sort(
        (a, b) =>
          (a.offsetInches ?? a.offset ?? 0) - (b.offsetInches ?? b.offset ?? 0),
      );
      const last = sorted[sorted.length - 1];
      const lastEnd =
        (last.offsetInches ?? last.offset ?? 24) +
        (last.widthInches ?? last.width ?? 36);
      if (lastEnd + 16 + preset.width <= wLen - 8) {
        chosenWall = w;
        chosenOffset = lastEnd + 16;
        break;
      }
    }

    const wallName = chosenWall.charAt(0).toUpperCase() + chosenWall.slice(1);
    onAddOpening({
      id: `win-${Date.now()}`,
      name: preset.name,
      type: "window",
      style: preset.style,
      wall: chosenWall,
      offsetInches: Math.round(chosenOffset),
      widthInches: preset.width,
      heightInches: preset.height,
      sillHeightInches: preset.sillHeight,
      elevation: preset.sillHeight,
    });
    toast.success(`Placed ${preset.name} on ${wallName} Wall`);
    speakText(`Placed ${preset.name} on ${wallName} Wall.`);
    setViewMode("voice_orb");
  };

  const handleSelectCountertop = (top: (typeof PRESET_COUNTERTOPS)[number]) => {
    if (useSelectedItemTarget && selectedObject && onUpdateObject) {
      onUpdateObject(selectedObject.id, {
        countertopDesign: top.id as any,
        secondaryColor: top.color,
      });
      toast.success(`Countertop: ${top.name}`);
      speakText(`Applied ${top.name} to ${selectedObject.name}.`);
    } else {
      onApplyMaterials({
        countertop: {
          id: top.id,
          name: top.name,
          color: top.color,
          material: top.material,
          pricePerSqFt: top.pricePerSqFt,
        },
      });
      toast.success(`Applied ${top.name}`);
      speakText(`Applied ${top.name} countertops.`);
    }
    setViewMode("voice_orb");
  };

  const displayedCatalogItems =
    catalogCategory === "chimneys"
      ? CATALOG_ITEMS.filter((i) => isChimneyItem(i))
      : catalogCategory === "wall_cabinets"
        ? CATALOG_ITEMS.filter((i) => i.category === "wall_cabinet")
        : catalogCategory === "base_cabinets"
          ? CATALOG_ITEMS.filter((i) => i.category === "base_cabinet")
          : catalogCategory === "appliances"
            ? CATALOG_ITEMS.filter(
                (i) => i.category === "appliance" && !isChimneyItem(i),
              )
            : catalogCategory === "sinks"
              ? CATALOG_ITEMS.filter(
                  (i) => i.category === "sink_faucet" || i.id.includes("sink"),
                )
              : catalogCategory === "bathroom"
                ? CATALOG_ITEMS.filter(
                    (i) =>
                      i.category === "vanity" || i.category === "bath_fixture",
                  )
                : catalogCategory === "chairs"
                  ? CATALOG_ITEMS.filter((i) => i.subcategory === "chair")
                  : catalogCategory === "tables"
                    ? CATALOG_ITEMS.filter((i) => i.subcategory === "table")
                    : catalogCategory === "dining_sets"
                      ? CATALOG_ITEMS.filter(
                          (i) => i.subcategory === "dining_set",
                        )
                      : catalogCategory === "furniture"
                        ? CATALOG_ITEMS.filter(
                            (i) => i.category === "furniture",
                          )
                        : isDecorShelf(catalogCategory)
                          ? itemsForDecorShelf(catalogCategory, CATALOG_ITEMS)
                          : catalogCategory === "american_collection" ||
                              catalogCategory === "american"
                            ? CATALOG_ITEMS.filter(
                                (i) =>
                                  i.id.includes("american") ||
                                  i.name?.toLowerCase().includes("american") ||
                                  i.description
                                    ?.toLowerCase()
                                    .includes("american") ||
                                  i.category === "vanity" ||
                                  i.category === "bath_fixture" ||
                                  i.category === "base_cabinet" ||
                                  i.category === "wall_cabinet" ||
                                  i.category === "appliance",
                              )
                            : [];

  const orbState: LumaOrbState =
    connectionStatus === "error"
      ? "error"
      : isSpeaking
        ? "speaking"
        : isProcessing || (connectionStatus === "connecting" && !isListening)
          ? "thinking"
          : isListening && isCallActive
            ? "listening"
            : "idle";

  const dynamicStatusLabel =
    connectionStatus === "error"
      ? "Connection lost · Tap mic to reconnect"
      : connectionStatus === "connecting"
        ? isListening
          ? "Listening..."
          : "Connecting to RS Remodeling AI..."
        : isSpeaking
          ? "Speaking..."
          : isProcessing
            ? "Thinking..."
            : isListening && isCallActive
              ? "Listening..."
              : isCallActive
                ? "Ready to assist"
                : isIdlePaused
                  ? "Paused (idle) · Tap mic to resume"
                  : "Microphone paused";

  const handleToggleMute = () => {
    const next = !isVoiceMuted;
    setIsVoiceMuted(next);
    realtimeClientRef.current?.setSpeakerMuted(next);
    if (next) stopSpeaking();
    toast.info(next ? "Audio muted" : "Audio enabled");
  };

  const handleChangeAssistantMode = (nextMode: LumaAssistantMode) => {
    if (nextMode === assistantMode) return;
    stopSpeaking();
    setAssistantMode(nextMode);
  };

  const runActiveImageEditPrompt = useCallback(
    async (cleanPrompt: string, selectedForEdit: GeneratedChatImage) => {
      setIsProcessing(true);
      try {
        const res = await handleGenerateDesignImageAction({
          prompt: cleanPrompt,
          itemType: selectedForEdit.itemType,
          editPrevious: true,
        });
        if (!res.success) {
          appendChatTurn("assistant", res.message);
          toast.error(res.message);
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [appendChatTurn, handleGenerateDesignImageAction],
  );

  // Text submission always runs through Chat/API so both text reply + Coral voice reply are delivered
  const handleSendTextMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textInput.trim();
    if (!clean) return;
    setTextInput("");
    stopSpeaking();

    const selectedForEdit = editingChatImageRef.current;
    if (
      selectedForEdit &&
      isImageEditRequest(clean)
    ) {
      appendChatTurn("user", clean);
      await runActiveImageEditPrompt(clean, selectedForEdit);
      return;
    }

    await handleProcessVoiceCommandRef.current?.(clean, { forceApi: true, typed: true });
  };

  // WhatsApp-style Voice Recording with live waveform bars, pause + preview + speed, cancel & send
  const clearPausedPreview = () => {
    if (pausedPreviewUrl) {
      try {
        URL.revokeObjectURL(pausedPreviewUrl);
      } catch {}
    }
    setPausedPreviewUrl(null);
    setPausedPeaks([]);
  };

  const handleStartRecording = async () => {
    try {
      stopSpeaking();
      clearPausedPreview();
      setLiveWaveform(Array.from({ length: 28 }, () => 0.16));
      setRecordingDurationSec(0);

      const recorder = new WavVoiceRecorder((peak, durationSec) => {
        const now = Date.now();
        if (now - lastWaveformUpdateRef.current < 55) return;
        lastWaveformUpdateRef.current = now;
        setLiveWaveform((prev) => [...prev.slice(-27), peak]);
        setRecordingDurationSec(durationSec);
      });

      await recorder.start();
      wavRecorderRef.current = recorder;
      setRecordingState("recording");
    } catch {
      toast.error(
        "Microphone permission is required to record voice messages.",
      );
    }
  };

  const handlePauseRecording = () => {
    const recorder = wavRecorderRef.current;
    if (!recorder) return;
    clearPausedPreview();
    const preview = recorder.pause();
    setPausedPreviewUrl(preview.url);
    setPausedPeaks(preview.peaks);
    setRecordingDurationSec(preview.durationSec);
    setRecordingState("paused");
  };

  const handleResumeRecording = () => {
    const recorder = wavRecorderRef.current;
    if (!recorder) return;
    clearPausedPreview();
    recorder.resume();
    setRecordingState("recording");
  };

  const handleCancelRecording = () => {
    clearPausedPreview();
    if (wavRecorderRef.current) {
      wavRecorderRef.current.cancel();
      wavRecorderRef.current = null;
    }
    setRecordingState("idle");
    setRecordingDurationSec(0);
    setLiveWaveform(Array.from({ length: 28 }, () => 0.18));
  };

  const handleSendRecording = async () => {
    const recorder = wavRecorderRef.current;
    if (!recorder) return;
    wavRecorderRef.current = null;
    clearPausedPreview();

    const result = recorder.stop();
    setRecordingState("idle");
    setRecordingDurationSec(0);
    setLiveWaveform(Array.from({ length: 28 }, () => 0.18));

    if (result.durationSec < 0.35 || result.blob.size < 1000) {
      URL.revokeObjectURL(result.url);
      toast.info("Recording too short. Speak clearly and try again.");
      return;
    }

    // Show user's voice note bubble immediately upon sending (before STT completes)
    const userAudioTurnId = appendChatTurn("user", "", {
      audioUrl: result.url,
      waveform: result.peaks,
      durationSec: result.durationSec,
      isVoiceMessage: true,
    });
    const voiceProjectId = projectRef.current?.id;
    if (!voiceProjectId) {
      toast.error("This voice message cannot be saved because the project is unavailable.");
    }
    const localAudioSaved = voiceProjectId
      ? saveRecordedVoiceMessage({
          id: userAudioTurnId,
          projectId: voiceProjectId,
          blob: result.blob,
          waveform: result.peaks,
          durationSec: result.durationSec,
          transcript: "",
          createdAt: Date.now(),
        })
          .then(() => true)
          .catch((error) => {
            console.error("[Voice History] Could not save recording locally:", error);
            toast.error(
              "This voice message could not be saved for playback after refresh.",
            );
            return false;
          })
      : Promise.resolve(false);

    setIsTranscribingClip(true);
    try {
      const savedLocally = await localAudioSaved;
      let rawTranscript = "";
      let savedOnServer = false;
      if (voiceProjectId) {
        // One request: the server stores the audio, transcribes it and saves
        // the message, so audio, transcript and metadata stay together. The
        // recording is kept even if the transcription hears nothing.
        let saved: Awaited<ReturnType<typeof ProjectApi.recordVoiceMessage>> | null = null;
        try {
          saved = await ProjectApi.recordVoiceMessage(voiceProjectId, {
            blob: result.blob,
            clientMessageId: `voice-${userAudioTurnId}`,
            sessionId: activeVoiceSessionIdRef.current,
            durationSec: result.durationSec,
            waveform: result.peaks,
            metadata: { channel: "voice_note", assistantMode: assistantModeRef.current },
          });
        } catch (error) {
          console.error("[Voice History] Voice message not saved on the server:", error);
          toast.error(
            savedLocally
              ? "The voice message is saved on this device, but it couldn't be saved to the project. Check the server connection."
              : "The voice message couldn't be saved. Check the server connection and try again.",
          );
        }
        if (saved) {
          savedOnServer = true;
          rawTranscript = saved.transcript.trim();
          if (savedLocally) {
            await updateRecordedVoiceMessage(voiceProjectId, userAudioTurnId, {
              transcript: rawTranscript,
              serverMessageId: saved.message.id,
            }).catch((error) =>
              console.warn("[Voice History] Local copy could not be linked to the saved message:", error),
            );
          }
        } else {
          // Not saved on the server: still answer the user from a direct
          // transcription so the request is not lost.
          const formData = new FormData();
          formData.append("file", result.blob, "voice-message.wav");
          const sttRes = await fetch(kitchenApiUrl("/ai/stt"), { method: "POST", body: formData });
          const sttData = await sttRes.json().catch(() => ({}));
          rawTranscript = typeof sttData.transcript === "string" ? sttData.transcript.trim() : "";
          if (savedLocally) {
            await updateRecordedVoiceMessage(voiceProjectId, userAudioTurnId, {
              transcript: rawTranscript,
            }).catch(() => {});
          }
        }
      } else {
        const formData = new FormData();
        formData.append("file", result.blob, "voice-message.wav");
        const sttRes = await fetch(kitchenApiUrl("/ai/stt"), { method: "POST", body: formData });
        const sttData = await sttRes.json().catch(() => ({}));
        rawTranscript = typeof sttData.transcript === "string" ? sttData.transcript.trim() : "";
      }

      updateChatTurnText(userAudioTurnId, rawTranscript);

      if (!rawTranscript) {
        speakText(
          "I couldn't quite catch that clearly. Could you say or type it again?",
        );
        return;
      }

      setIsTranscribingClip(false);
      const selectedForEdit = editingChatImageRef.current;
      if (
        selectedForEdit &&
        !/\b(place|put|apply|install|save)\b.*\b(ceiling|ceil|countertop|counter|floor(?:ing)?|wall|backsplash|uploads?)\b/i.test(
          rawTranscript,
        ) &&
        isImageEditRequest(rawTranscript)
      ) {
        await runActiveImageEditPrompt(rawTranscript, selectedForEdit);
        return;
      }
      await handleProcessVoiceCommandRef.current?.(rawTranscript, {
        forceApi: true,
        skipUserAppend: true,
        // Saved above together with its audio; otherwise save the text now.
        skipPersist: savedOnServer,
        voiceMessage: true,
        rawTranscript,
      });
    } catch (error) {
      console.error("[Voice Message] Processing failed:", error);
      toast.error("Failed to transcribe recorded audio.");
    } finally {
      setIsTranscribingClip(false);
    }
  };

  return (
    <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-4 bottom-28 sm:top-4 sm:bottom-[134px] z-40 flex justify-center sm:flex-col sm:items-end sm:justify-start pointer-events-none luma-panel-enter">
      {/* ===================================================================== */}
      {/* SCREEN 1: VOICE MODE OR CHAT SECTION                                  */}
      {/* ===================================================================== */}
      {viewMode === "voice_orb" ? (
        <div className="pointer-events-auto relative w-full max-w-[412px] sm:w-[404px] h-[calc(100dvh-11rem)] sm:h-full max-h-[calc(100dvh-11rem)] sm:max-h-full overflow-hidden rounded-[28px] bg-[#f8fafc] px-4 py-4 sm:px-5 sm:py-5 border border-slate-200/80 ring-1 ring-slate-900/[0.06] shadow-[0_24px_64px_-12px_rgba(0,35,80,0.22),0_4px_20px_-4px_rgba(15,23,42,0.08)] flex flex-col gap-3 text-center">
          {/* Header with Chat | Voice Mode Switch */}
          <div className="relative z-10 w-full shrink-0">
            <LumaVoiceHeader
              assistantMode={assistantMode}
              onChangeAssistantMode={handleChangeAssistantMode}
              isVoiceMuted={isVoiceMuted}
              onToggleMute={handleToggleMute}
            />
          </div>
          {assistantMode === "voice" ? (
            /* ============================================================= */
            /* VOICE MODE: Sleek Animated 3D Orb + Quick Actions + Mic Dock  */
            /* ============================================================= */
            <>
              <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-2 overflow-hidden px-1 py-3">
                <div className="relative flex items-center justify-center">
                  <div
                    className={`pointer-events-none absolute w-56 h-56 rounded-full bg-[#003f7d]/[0.08] blur-2xl transition-opacity duration-500 ${
                      orbState === "speaking" || orbState === "listening"
                        ? "opacity-100"
                        : "opacity-50"
                    }`}
                  />
                  <LumaThreeOrb
                    state={orbState}
                    size={144}
                    onClick={isSpeaking ? stopSpeaking : toggleCallState}
                    title={
                      isSpeaking
                        ? "Tap to interrupt speech"
                        : "Tap to toggle voice"
                    }
                  />
                </div>

                {/* Live status pill */}
                <div
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                    orbState === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : orbState === "speaking"
                        ? "border-[#003f7d]/20 bg-[#003f7d]/[0.06] text-[#003f7d]"
                        : orbState === "listening"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : orbState === "thinking"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  {orbState === "speaking" || orbState === "listening" ? (
                    <span className="flex h-3 items-center gap-[2px]" aria-hidden>
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className="luma-voice-bar h-3 w-[2px] rounded-full bg-current"
                          style={{ animationDelay: `${i * 120}ms` }}
                        />
                      ))}
                    </span>
                  ) : (
                    <span
                      className={`h-1.5 w-1.5 rounded-full bg-current ${
                        orbState === "thinking" ? "animate-pulse" : ""
                      }`}
                      aria-hidden
                    />
                  )}
                  <span>{dynamicStatusLabel}</span>
                </div>

                {/* What the assistant is saying right now */}
                <p className="max-w-[300px] text-[13px] leading-relaxed text-slate-600 line-clamp-3">
                  {(synchronizedCaptions || latestAssistantSpeech || "").trim() ||
                    (isCallActive
                      ? "Go ahead, I'm listening. Ask me to add, change or show anything in your room."
                      : "Tap the microphone to start talking with RS Remodeling AI.")}
                </p>
              </div>

              {/* Quick Voice / Tap Prompts for Instant 1-Tap Execution */}
              {latestDesignSet.length === 0 && activePendingImageJobs.length === 0 && (
              <div className="relative z-10 w-full shrink-0 text-left">
                <p className="mb-1.5 px-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Try saying
                </p>
                <div className="flex flex-wrap gap-1.5">
                {[
                  "Full European design",
                  "Full American design",
                  "Fill north wall cabinets",
                  "Show countertops",
                ].map((quickCmd) => (
                  <button
                    key={quickCmd}
                    type="button"
                    onClick={() => {
                      if (
                        connectionStatusRef.current === "connected" &&
                        realtimeClientRef.current
                      ) {
                        realtimeClientRef.current.sendTextMessage(quickCmd);
                      } else {
                        void handleProcessVoiceCommandRef.current?.(quickCmd, {
                          forceApi: true,
                        });
                      }
                    }}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-[#003f7d]/30 hover:bg-[#003f7d]/[0.06] hover:text-[#003f7d] cursor-pointer"
                  >
                    “{quickCmd}”
                  </button>
                ))}
                </div>
              </div>
              )}

              {pendingConfirmation && (
                <div className="relative z-10 w-full shrink-0 bg-amber-50/95 rounded-2xl p-3 text-left animate-in fade-in-50 zoom-in-95">
                  <div className="flex items-center gap-1.5 text-amber-900 font-semibold text-xs mb-1">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Confirm action</span>
                  </div>
                  <p className="text-[12px] text-amber-800 font-medium mb-2.5 leading-snug">
                    {pendingConfirmation.details}. Are you sure?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmDestructiveAction}
                      className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      Yes, clear room
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelDestructiveAction}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Voice Mode Control Dock */}
              <div className="relative z-10 w-full shrink-0 pt-3 border-t border-slate-100 flex items-start justify-center gap-8">
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleChangeAssistantMode("chat")}
                      className="w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
                      title="Switch to typing"
                      aria-label="Switch to typing"
                    >
                      <Keyboard className="w-[18px] h-[18px]" />
                    </button>
                    <span className="text-[10.5px] font-medium text-slate-500">Type</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                  <div className="relative flex items-center justify-center">
                    {isCallActive && isListening && (
                      <span className="pointer-events-none absolute inset-0 rounded-full bg-[#003f7d]/25 luma-mic-halo" />
                    )}
                    <button
                      type="button"
                      onClick={toggleCallState}
                      className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        isCallActive
                          ? "bg-gradient-to-br from-[#0a5cad] to-[#002f5e] text-white shadow-[0_8px_20px_-6px_rgba(0,63,125,0.6)]"
                          : "bg-white border border-slate-200 hover:border-[#003f7d]/40 text-[#003f7d] shadow-sm"
                      }`}
                      title={
                        isCallActive ? "Pause voice mic" : "Activate voice mic"
                      }
                      aria-label={
                        isCallActive ? "Pause voice mic" : "Activate voice mic"
                      }
                    >
                      {isCallActive ? (
                        <Mic className="w-6 h-6" />
                      ) : (
                        <MicOff className="w-6 h-6" />
                      )}
                    </button>
                  </div>
                    <span className="text-[10.5px] font-medium text-slate-500">
                      {isCallActive ? "Pause" : "Start"}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-11 h-11 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                      title="End and close"
                      aria-label="End and close"
                    >
                      <X className="w-[18px] h-[18px]" />
                    </button>
                    <span className="text-[10.5px] font-medium text-slate-500">End</span>
                  </div>
              </div>
            </>
          ) : (
            /* ============================================================= */
            /* CHAT SECTION: Full Conversation + WhatsApp Voice Recording    */
            /* ============================================================= */
            <>
              {pendingConfirmation && (
                <div className="relative z-10 w-full shrink-0 bg-amber-50/95 rounded-2xl p-3 text-left animate-in fade-in-50 zoom-in-95">
                  <div className="flex items-center gap-1.5 text-amber-900 font-semibold text-xs mb-1">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Confirm action</span>
                  </div>
                  <p className="text-[12px] text-amber-800 font-medium mb-2.5 leading-snug">
                    {pendingConfirmation.details}. Are you sure?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmDestructiveAction}
                      className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      Yes, clear room
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelDestructiveAction}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <LumaCaptionsDrawer
                history={chatMessages}
                liveCaption={synchronizedCaptions || latestAssistantSpeech}
                isSpeaking={isSpeaking}
                isProcessing={isProcessing || isTranscribingClip}
                phase={isTranscribingClip && !isProcessing ? "thinking" : agentPhase}
                awaitingConfirmation={Boolean(pendingConfirmation)}
                editingImageId={editingChatImage?.id || null}
                pendingImages={pendingImageJobs}
                onSelectImageForEdit={(img) => {
                  activeGeneratedImageRef.current = img;
                  setEditingChatImage((prev) =>
                    prev?.id === img.id ? null : img,
                  );
                }}
                onApplyGeneratedImage={(img) => {
                  activeGeneratedImageRef.current = img;
                  void handleApplyGeneratedImageToDesign(img);
                }}
              />

              <div className="relative z-10 w-full shrink-0">
                <LumaControlDock
                  textInput={textInput}
                  onTextInputChange={setTextInput}
                  onSendMessage={handleSendTextMessage}
                  isSending={isProcessing}
                  recordingState={recordingState}
                  isTranscribingClip={isTranscribingClip}
                  liveWaveform={liveWaveform}
                  recordingDurationSec={recordingDurationSec}
                  pausedPreviewUrl={pausedPreviewUrl}
                  pausedPeaks={pausedPeaks}
                  onStartRecording={handleStartRecording}
                  onPauseRecording={handlePauseRecording}
                  onResumeRecording={handleResumeRecording}
                  onCancelRecording={handleCancelRecording}
                  onSendRecording={handleSendRecording}
                  activeEditImage={editingChatImage}
                  onClearEditImage={() => setEditingChatImage(null)}
                />
              </div>
            </>
          )}
        </div>
      ) : viewMode === "generated_designs" ? (
        /* ===================================================================== */
        /* SCREEN 3: GENERATED DESIGNS (voice "generate / create ... designs")  */
        /* ===================================================================== */
        <GeneratedDesignsPage
          images={latestDesignSet}
          pending={activePendingImageJobs}
          onApply={(img) => {
            activeGeneratedImageRef.current = img;
            void handleApplyGeneratedImageToDesign(img);
          }}
          onBack={() => setViewMode("voice_orb")}
          statusLabel={dynamicStatusLabel}
          caption={(synchronizedCaptions || latestAssistantSpeech || "").trim()}
          isCallActive={isCallActive}
          onToggleMic={toggleCallState}
        />
      ) : (
        /* ===================================================================== */
        /* SCREEN 2: VISUAL CATALOG DESIGN VIEW                                 */
        /* ===================================================================== */
        <div className="pointer-events-auto w-full max-w-[412px] sm:w-[404px] h-[calc(100dvh-11rem)] sm:h-full max-h-[calc(100dvh-11rem)] sm:max-h-full bg-white rounded-[28px] p-4 border border-slate-200/80 ring-1 ring-slate-900/[0.06] shadow-[0_24px_64px_-12px_rgba(0,35,80,0.22),0_4px_20px_-4px_rgba(15,23,42,0.08)] flex flex-col overflow-hidden luma-panel-enter">
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("voice_orb")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-medium text-slate-700 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#003f7d]" />
              <span>Back to chat</span>
            </button>
            <span className="text-xs font-semibold text-slate-900 truncate">
              {catalogCategoryTitle}
            </span>
          </div>
          {/* Visual Shelf Scrollable Area */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-4">
            {(catalogCategory === "walls" ||
              catalogCategory === "wall_designs" ||
              catalogCategory === "wall_colors" ||
              catalogCategory === "wall_suites") && (
              <>
                {(catalogCategory === "walls" ||
                  catalogCategory === "wall_suites") && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 mb-2.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      <span>Curated Designer Suites</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {COORDINATED_PALETTES.map((pal) => (
                        <div
                          key={pal.id}
                          onClick={() => handleSelectPalette(pal)}
                          className="p-2.5 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/20 cursor-pointer transition-all group active:scale-95 shadow-xs"
                        >
                          <div className="flex gap-1 h-3 rounded-full overflow-hidden mb-2">
                            <span
                              className="flex-1"
                              style={{ backgroundColor: pal.cabinetColor }}
                            />
                            <span
                              className="flex-1"
                              style={{ backgroundColor: pal.countertopColor }}
                            />
                            <span
                              className="flex-1"
                              style={{ backgroundColor: pal.wallColor }}
                            />
                          </div>
                          <p className="text-[11.5px] font-bold text-slate-800 leading-tight group-hover:text-blue-600">
                            {pal.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(catalogCategory === "walls" ||
                  catalogCategory === "wall_designs") && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 mb-2.5 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      <span>Architectural Wall Finishes & Textures</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      {WALL_DESIGN_OPTIONS.map((design) => (
                        <div
                          key={design.id}
                          onClick={() =>
                            handleSelectWallDesign(design.id, design.name)
                          }
                          className="rounded-2xl border border-slate-200 hover:border-blue-500 overflow-hidden bg-white hover:shadow-md cursor-pointer transition-all group active:scale-95"
                        >
                          <div className="h-20 bg-slate-100 relative overflow-hidden flex items-center justify-center">
                            {design.id === "subway_tile" && (
                              <div className="w-full h-full bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:16px_8px] bg-white" />
                            )}
                            {design.id === "slat_wood" && (
                              <div className="w-full h-full bg-[repeating-linear-gradient(90deg,#b45309,#b45309_6px,#78350f_6px,#78350f_10px)]" />
                            )}
                            {design.id === "brick" && (
                              <div className="w-full h-full bg-[#991b1b] bg-[repeating-linear-gradient(0deg,transparent,transparent_8px,#fecaca_8px,#fecaca_10px)]" />
                            )}
                            {design.id === "shiplap" && (
                              <div className="w-full h-full bg-slate-50 bg-[repeating-linear-gradient(0deg,transparent,transparent_12px,#cbd5e1_12px,#cbd5e1_13px)]" />
                            )}
                            {design.id === "marble_slab" && (
                              <div className="w-full h-full bg-gradient-to-tr from-slate-100 via-white to-slate-200 flex items-center justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                  Calacatta
                                </span>
                              </div>
                            )}
                            {design.id === "venetian_plaster" && (
                              <div className="w-full h-full bg-[#f1f5f9] flex items-center justify-center">
                                <span className="text-[10px] font-medium text-slate-400">
                                  Artisan Plaster
                                </span>
                              </div>
                            )}
                            {design.id === "paint" && (
                              <div className="w-full h-full bg-slate-50 flex items-center justify-center">
                                <span className="text-[10px] font-medium text-slate-400">
                                  Matte Paint
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="p-2 text-left">
                            <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                              {design.name}
                            </p>
                            <p className="text-[10.5px] text-slate-400 truncate">
                              {design.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(catalogCategory === "walls" ||
                  catalogCategory === "wall_colors") && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 mb-2">
                      Designer Paint Swatches
                    </h4>
                    <div className="grid grid-cols-4 gap-2">
                      {WALL_SWATCH_COLORS.map((c) => (
                        <div
                          key={c.color}
                          onClick={() => handleSelectWallColor(c.color, c.name)}
                          className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95"
                        >
                          <span
                            className="w-10 h-10 rounded-xl border border-slate-200 group-hover:scale-105 transition-transform shadow-2xs"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="text-[9.5px] text-slate-600 text-center font-medium leading-tight truncate w-full">
                            {c.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {(catalogCategory === "templates" ||
              catalogCategory === "kitchen_templates" ||
              catalogCategory === "bathroom_templates") &&
              (() => {
                const filteredTemplates = ROOM_TEMPLATES.filter((t) => {
                  if (catalogCategory === "kitchen_templates")
                    return t.category === "kitchen";
                  if (catalogCategory === "bathroom_templates")
                    return t.category === "bathroom";
                  return true;
                });
                const kitchenTemplates = filteredTemplates.filter(
                  (t) => t.category === "kitchen",
                );
                const bathroomTemplates = filteredTemplates.filter(
                  (t) => t.category === "bathroom",
                );

                const renderTemplateCard = (tmpl: RoomTemplate) => {
                  const widthFt = Math.round(tmpl.dimensions.widthInches / 12);
                  const lengthFt = Math.round(
                    tmpl.dimensions.lengthInches / 12,
                  );
                  const sqFt = Math.round(
                    (tmpl.dimensions.widthInches *
                      tmpl.dimensions.lengthInches) /
                      144,
                  );
                  return (
                    <div
                      key={tmpl.id}
                      onMouseEnter={() => {
                        hoveredTemplateIdRef.current = tmpl.id;
                      }}
                      onClick={() => {
                        hoveredTemplateIdRef.current = tmpl.id;
                        onApplyTemplate?.(tmpl);
                        toast.success(`Applied ${tmpl.name}`);
                        speakText(`Applied ${tmpl.name} template.`);
                        setViewMode("voice_orb");
                      }}
                      className="rounded-2xl border border-slate-200 hover:border-[#003f7d]/70 bg-white cursor-pointer transition-all duration-200 group active:scale-[0.98] overflow-hidden flex flex-col"
                    >
                      {/* Blueprint Preview */}
                      <div className="w-full h-32 relative overflow-hidden bg-slate-50/80 border-b border-slate-100">
                        <TemplateBlueprint
                          templateId={tmpl.id}
                          category={tmpl.category}
                          borderless
                          className="w-full h-full"
                        />
                        {/* Hover overlay */}
                        <div className="absolute inset-0 bg-[#003f7d]/0 group-hover:bg-[#003f7d]/5 transition-colors duration-200 flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-bold text-[#003f7d] bg-white/90 px-3 py-1.5 rounded-full shadow-sm">
                            Apply Template →
                          </span>
                        </div>
                        {/* Category pill */}
                        <span
                          className={`absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            tmpl.category === "kitchen"
                              ? "text-[#003f7d] bg-blue-50/90 border border-blue-200/80"
                              : "text-teal-800 bg-teal-50/90 border border-teal-200/80"
                          }`}
                        >
                          {tmpl.category === "kitchen" ? "🍳" : "🛁"}{" "}
                          {tmpl.category}
                        </span>
                      </div>

                      {/* Info */}
                      <div className="p-3 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-[#003f7d] transition-colors leading-snug">
                            {tmpl.name}
                          </p>
                          <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                            {widthFt}′×{lengthFt}′
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-blue-600/90 leading-snug">
                          {tmpl.tagline}
                        </p>
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                          {tmpl.description}
                        </p>
                        {/* Material pills */}
                        <div className="flex flex-wrap gap-1 pt-1">
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                            <span
                              className="w-2 h-2 rounded-full border border-black/10 shrink-0"
                              style={{
                                backgroundColor:
                                  tmpl.materials.cabinetFinish.color,
                              }}
                            />
                            {tmpl.materials.cabinetFinish.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                            {sqFt} sq ft · {tmpl.objects.length} fixtures
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-3 -mx-1">
                    {/* Your Specific Design Card */}
                    <div className="mx-1 rounded-2xl border border-blue-200 bg-blue-50/40 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex rounded bg-[#003f7d] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                            Your Design
                          </span>
                          <p className="mt-1 truncate text-xs font-bold text-slate-900">
                            {project.name}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-500">
                          {designBundle.uploads.length} uploads ·{" "}
                          {designBundle.generatedPreviews.length} AI
                        </span>
                      </div>
                      {designBundle.generatedPreviews.length > 0 && (
                        <img
                          src={designBundle.generatedPreviews[0].imageDataUrl}
                          alt="Latest AI design preview"
                          className="w-full h-24 rounded-xl object-cover border border-slate-200"
                        />
                      )}
                    </div>

                    {/* Header */}
                    <div className="flex items-center justify-between px-1">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        <span>
                          {catalogCategory === "kitchen_templates"
                            ? "Kitchen Templates"
                            : catalogCategory === "bathroom_templates"
                              ? "Bathroom Templates"
                              : "Room Design Templates"}
                        </span>
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        {filteredTemplates.length} templates
                      </span>
                    </div>

                    {kitchenTemplates.length > 0 && (
                      <div className="space-y-2 px-1">
                        {catalogCategory === "templates" && (
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1">
                            🍳 Kitchen Templates
                          </p>
                        )}
                        <div className="grid grid-cols-1 gap-2.5">
                          {kitchenTemplates.map(renderTemplateCard)}
                        </div>
                      </div>
                    )}

                    {bathroomTemplates.length > 0 && (
                      <div className="space-y-2 px-1">
                        {catalogCategory === "templates" && (
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-1">
                            🛁 Bathroom Templates
                          </p>
                        )}
                        <div className="grid grid-cols-1 gap-2.5">
                          {bathroomTemplates.map(renderTemplateCard)}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

            {catalogCategory === "layouts" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span>Kitchen Layout Options</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">5 layouts</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    {
                      id: "l_shape",
                      name: "L-Shape with Island",
                      desc: "Corner efficiency with island prep & seating",
                      icon: "📐",
                    },
                    {
                      id: "u_shape",
                      name: "U-Shape Gourmet Chef",
                      desc: "Maximum 3-wall counter wrap & storage capacity",
                      icon: "🔲",
                    },
                    {
                      id: "galley",
                      name: "Galley / H-Shape",
                      desc: "Parallel dual-wall corridor layout",
                      icon: "⏸️",
                    },
                    {
                      id: "single",
                      name: "Single Wall (Linear)",
                      desc: "Streamlined open-concept full linear run",
                      icon: "➖",
                    },
                    {
                      id: "island",
                      name: "Waterfall Island",
                      desc: "Central entertainment & seating hub",
                      icon: "🏝️",
                    },
                  ].map((lay) => (
                    <div
                      key={lay.id}
                      onClick={() => {
                        onApplyLayout?.(lay.id as any);
                        toast.success(`Applied ${lay.name}`);
                        speakText(`Applied ${lay.name} layout.`);
                        setViewMode("voice_orb");
                      }}
                      className="p-3 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/20 cursor-pointer transition-all group active:scale-95 shadow-xs flex items-center gap-3"
                    >
                      <span className="text-2xl p-2 rounded-xl bg-slate-50 border border-slate-100">
                        {lay.icon}
                      </span>
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {lay.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {lay.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {catalogCategory === "flooring" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span>Architectural Flooring Materials</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {PRESET_FLOOR_DESIGNS.length} options
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {PRESET_FLOOR_DESIGNS.map((floor) => (
                    <div
                      key={floor.id}
                      onClick={() => handleSelectFloorDesign(floor)}
                      className="p-2.5 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group active:scale-95"
                    >
                      <div className="h-20 w-full rounded-xl overflow-hidden mb-2 relative">
                        <FloorDesignPreview
                          material={floor.material}
                          color={floor.color}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {floor.name}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {floor.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {catalogCategory === "ceiling" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span>Architectural Ceiling Designs</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {PRESET_CEILING_DESIGNS.length} options
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {PRESET_CEILING_DESIGNS.map((ceil) => (
                    <div
                      key={ceil.id}
                      onClick={() => handleSelectCeilingDesign(ceil)}
                      className="p-2.5 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group active:scale-95"
                    >
                      <div className="h-20 w-full rounded-xl overflow-hidden mb-2 relative">
                        <CeilingDesignPreview
                          design={ceil.design}
                          color={ceil.color}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {ceil.name}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {ceil.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(catalogCategory === "cabinet_finishes" ||
              catalogCategory === "cabinet_colors" ||
              catalogCategory === "cabinet_themes" ||
              catalogCategory === "item_customizer") && (
              <div className="space-y-4">
                {/* Contextual Target Banner: Selected Item vs All Room Cabinets */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="min-w-0 text-left">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Target
                    </span>
                    <span className="text-xs font-bold text-slate-800 truncate block">
                      {useSelectedItemTarget && selectedObject
                        ? selectedObject.name
                        : "All Room Cabinets"}
                    </span>
                  </div>
                  {selectedObject && (
                    <button
                      type="button"
                      onClick={() => setApplyFinishesToAll((p) => !p)}
                      className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold border transition-all cursor-pointer shrink-0 ${
                        applyFinishesToAll
                          ? "bg-[#003f7d] text-white border-[#003f7d]"
                          : "bg-white text-slate-700 border-slate-200 hover:border-blue-400"
                      }`}
                    >
                      {applyFinishesToAll ? "All Cabinets" : "Apply to All"}
                    </button>
                  )}
                </div>

                {(catalogCategory === "cabinet_finishes" ||
                  catalogCategory === "cabinet_colors" ||
                  catalogCategory === "item_customizer") && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-blue-600" />
                        <span>Cabinet Finish &amp; 3D Color</span>
                      </h4>
                      {useSelectedItemTarget &&
                        selectedObject?.finishColor &&
                        onUpdateObject && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateObject(selectedObject.id, {
                                finishColor: undefined,
                              });
                              toast.success("Reset to room theme");
                              setViewMode("voice_orb");
                            }}
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset
                          </button>
                        )}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {LUXURY_COLOR_SWATCHES.map((swatch) => {
                        const isSelected =
                          activeCabinetColor.toLowerCase() ===
                          swatch.hex.toLowerCase();
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            onClick={() =>
                              handleSelectCabinetColor(swatch.hex, swatch.name)
                            }
                            className={`flex flex-col items-center p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50/70 ring-1 ring-[#003f7d]"
                                : "border-slate-200 hover:border-blue-400 bg-white"
                            }`}
                            title={`${swatch.name} (${swatch.hex})`}
                          >
                            <span
                              className="w-6 h-6 rounded-lg border border-black/15 shadow-2xs flex items-center justify-center"
                              style={{ backgroundColor: swatch.hex }}
                            >
                              {isSelected && (
                                <Check
                                  className={`h-3 w-3 ${
                                    swatch.hex === "#FFFFFF" ||
                                    swatch.hex === "#F8F7F2" ||
                                    swatch.hex === "#EFECE6"
                                      ? "text-slate-900"
                                      : "text-white"
                                  }`}
                                />
                              )}
                            </span>
                            <span className="text-[9px] text-slate-600 font-medium truncate w-full text-center mt-1">
                              {swatch.name.split(" ")[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(catalogCategory === "cabinet_finishes" ||
                  catalogCategory === "cabinet_themes" ||
                  (catalogCategory === "item_customizer" &&
                    (!selectedObject || isCabinetSelection))) && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        <span>Cabinet Door Design</span>
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        {PRESET_DOOR_STYLES.length} themes
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_DOOR_STYLES.map((style) => {
                        const isSelected = activeDoorStyle === style.id;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => handleSelectDoorTheme(style)}
                            className={`p-2 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between active:scale-95 ${
                              isSelected
                                ? "border-[#003f7d] bg-blue-50/70 ring-1 ring-[#003f7d]/40"
                                : "border-slate-200 hover:border-blue-500 bg-white"
                            }`}
                          >
                            <CabinetDoorPreview
                              style={style.id}
                              finishColor={activeCabinetColor}
                              className="w-full h-11 rounded-xl mb-1.5"
                            />
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {style.name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {style.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Contextual Appliance / Fixture / Decor inspector inside item_customizer */}
                {catalogCategory === "item_customizer" &&
                  selectedObject &&
                  !isCabinetSelection && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                      {selectedObject.catalogId?.includes("fridge") && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Refrigerator Model
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {PRESET_FRIDGE_DESIGNS.map((fDef) => (
                              <button
                                key={fDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    applianceStyle: fDef.id,
                                  });
                                  toast.success(`Fridge: ${fDef.name}`);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <AppliancePreview
                                  applianceType="fridge"
                                  style={fDef.id}
                                  className="w-full h-10 rounded-lg mb-1"
                                />
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {fDef.name}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {(selectedObject.catalogId?.includes("range") ||
                        selectedObject.catalogId?.includes("cooktop")) && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Burner &amp; Range Design
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {PRESET_RANGE_DESIGNS.map((rDef) => (
                              <button
                                key={rDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    applianceStyle: rDef.id,
                                  });
                                  toast.success(`Range: ${rDef.name}`);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <AppliancePreview
                                  applianceType="range"
                                  style={rDef.id}
                                  className="w-full h-10 rounded-lg mb-1"
                                />
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {rDef.name}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {isChimneyItem(selectedObject) && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Range Hood Design
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {PRESET_HOOD_DESIGNS.map((hDef) => (
                              <button
                                key={hDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    applianceStyle: hDef.id,
                                  });
                                  toast.success(`Hood: ${hDef.name}`);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <AppliancePreview
                                  applianceType="hood"
                                  style={hDef.id}
                                  className="w-full h-10 rounded-lg mb-1"
                                />
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {hDef.name}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {selectedObject.category === "sink_faucet" && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Sink &amp; Faucet Designs
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {PRESET_SINK_DESIGNS.map((sDef) => (
                              <button
                                key={sDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    sinkStyle: sDef.id,
                                  });
                                  toast.success(`Sink: ${sDef.name}`);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {sDef.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {sDef.desc}
                                </p>
                              </button>
                            ))}
                            {PRESET_FAUCET_STYLES.map((fDef) => (
                              <button
                                key={fDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    faucetStyle: fDef.id,
                                  });
                                  toast.success(`Faucet: ${fDef.name}`);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {fDef.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {fDef.desc}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {selectedObject.category === "bath_fixture" && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Bathroom Fixture Style
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {(selectedObject.catalogId?.includes("tub")
                              ? PRESET_TUB_DESIGNS
                              : selectedObject.catalogId?.includes("shower")
                                ? PRESET_SHOWER_DESIGNS
                                : PRESET_TOILET_DESIGNS
                            ).map((bDef) => (
                              <button
                                key={bDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    bathStyle: bDef.id,
                                  });
                                  toast.success(bDef.name);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {bDef.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {bDef.desc}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {(selectedObject.catalogId?.includes("dishwasher") ||
                        selectedObject.catalogId?.includes("microwave")) && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Appliance Style
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {(selectedObject.catalogId?.includes("dishwasher")
                              ? PRESET_DISHWASHER_DESIGNS
                              : PRESET_MICROWAVE_DESIGNS
                            ).map((aDef) => (
                              <button
                                key={aDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    applianceStyle: aDef.id,
                                  });
                                  toast.success(aDef.name);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {aDef.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {aDef.desc}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {selectedObject.category === "decor" && (
                        <>
                          <h4 className="text-xs font-bold text-slate-800">
                            Decor &amp; Art Theme
                          </h4>
                          <div className="grid grid-cols-2 gap-2">
                            {PRESET_DECOR_STYLES.map((dDef) => (
                              <button
                                key={dDef.id}
                                type="button"
                                onClick={() => {
                                  onUpdateObject?.(selectedObject.id, {
                                    decorStyle: dDef.id,
                                    artStyle: dDef.id as any,
                                  });
                                  toast.success(dDef.name);
                                  setViewMode("voice_orb");
                                }}
                                className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                              >
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {dDef.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {dDef.desc}
                                </p>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
              </div>
            )}

            {catalogCategory === "countertops" && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      <span>Countertop Surface Designs</span>
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {PRESET_COUNTERTOPS.length} options
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_COUNTERTOPS.map((top) => (
                      <button
                        key={top.id}
                        type="button"
                        onClick={() => handleSelectCountertop(top)}
                        className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer transition-all active:scale-95"
                      >
                        <CountertopPreview
                          material={top.material}
                          color={top.color}
                          name={top.name}
                          className="w-full h-11 rounded-xl mb-1.5"
                        />
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {top.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          ${top.pricePerSqFt}/sq.ft
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedObject && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-800">
                      Edge Profile ({selectedObject.name})
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {PRESET_COUNTERTOP_EDGES.map((edge) => (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => {
                            onUpdateObject?.(selectedObject.id, {
                              countertopEdge: edge.id as any,
                            });
                            toast.success(`Edge: ${edge.name}`);
                            speakText(`Applied ${edge.name}.`);
                            setViewMode("voice_orb");
                          }}
                          className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left cursor-pointer"
                        >
                          <CountertopEdgePreview
                            edge={edge.id}
                            color={selectedObject.secondaryColor || "#F1F0EA"}
                            className="w-full h-8 rounded-lg mb-1"
                          />
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {edge.name}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {catalogCategory === "hardware" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    Room Hardware Style
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "gold-bar" as const, name: "Gold Bar" },
                      { id: "gold-pull" as const, name: "Gold Pull" },
                      { id: "matte-black" as const, name: "Matte Black" },
                      { id: "nickel" as const, name: "Brushed Nickel" },
                    ].map((hw) => (
                      <button
                        key={hw.id}
                        type="button"
                        onClick={() => {
                          onSelectHardware?.(hw.id);
                          toast.success(`Hardware: ${hw.name}`);
                          speakText(`Applied ${hw.name} hardware.`);
                          setViewMode("voice_orb");
                        }}
                        className={`p-2.5 rounded-2xl border text-left cursor-pointer ${
                          selectedHardware === hw.id
                            ? "border-[#003f7d] bg-blue-50/70 font-bold"
                            : "border-slate-200 hover:border-blue-500 bg-white"
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-800">
                          {hw.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedObject && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-800">
                      Pull Profile ({selectedObject.name})
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: "modern_bar", name: "Modern Bar Pull" },
                        { id: "traditional_knob", name: "Classic Round Knob" },
                        { id: "cup_pull", name: "Vintage Cup Pull" },
                        { id: "handleless_j", name: "Integrated J-Pull" },
                        { id: "none", name: "None (Clean Touch)" },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onUpdateObject?.(selectedObject.id, {
                              hardwareStyle: p.id as any,
                            });
                            toast.success(`Pull: ${p.name}`);
                            setViewMode("voice_orb");
                          }}
                          className="p-2 rounded-xl border border-slate-200 hover:border-blue-500 bg-white text-left text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(catalogCategory === "doors" ||
              catalogCategory === "doors_windows" ||
              catalogCategory === "openings") && (
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <DoorOpen className="w-3.5 h-3.5 text-blue-600" />
                    <span>Interior & Exterior Door Designs</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {PRESET_DOOR_MODELS.length} styles
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_DOOR_MODELS.map((door) => (
                    <div
                      key={door.id}
                      onClick={() => handleAddDoorFromShelf(door)}
                      className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/20 cursor-pointer transition-all group active:scale-95 shadow-xs flex flex-col justify-between"
                    >
                      <RoomDoorPreview
                        style={door.style}
                        width={door.width}
                        height={door.height}
                        className="w-full h-32 rounded-xl mb-1.5 shadow-xs"
                      />
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {door.name}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {door.desc}
                        </p>
                        <span className="text-[9px] font-mono text-blue-600 font-semibold">
                          {door.width}&quot; × {door.height}&quot;
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(catalogCategory === "windows" ||
              catalogCategory === "doors_windows" ||
              catalogCategory === "openings") && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Square className="w-3.5 h-3.5 text-blue-600" />
                    <span>Architectural Window Designs</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {PRESET_WINDOW_MODELS.length} styles
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_WINDOW_MODELS.map((win) => (
                    <div
                      key={win.id}
                      onClick={() => handleAddWindowFromShelf(win)}
                      className="p-2 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:bg-blue-50/20 cursor-pointer transition-all group active:scale-95 shadow-xs flex flex-col justify-between"
                    >
                      <RoomWindowPreview
                        style={win.style}
                        width={win.width}
                        height={win.height}
                        className="w-full h-16 rounded-xl mb-1.5"
                      />
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {win.name}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {win.desc}
                        </p>
                        <span className="text-[9px] font-mono text-blue-600 font-semibold">
                          {win.width}&quot; × {win.height}&quot; (Sill:{" "}
                          {win.sillHeight}&quot;)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {![
              "walls",
              "wall_designs",
              "wall_colors",
              "wall_suites",
              "layouts",
              "flooring",
              "ceiling",
              "cabinet_finishes",
              "cabinet_colors",
              "cabinet_themes",
              "countertops",
              "hardware",
              "item_customizer",
              "doors",
              "windows",
              "doors_windows",
              "openings",
            ].includes(catalogCategory) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1 gap-2">
                  <h4 className="text-xs font-bold text-slate-800 truncate">
                    {catalogCategoryTitle}
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {displayedCatalogItems.length}
                  </span>
                </div>

                {isDecorShelf(catalogCategory) && (
                  <div
                    className="flex gap-1.5 overflow-x-auto pb-1 -mx-0.5 px-0.5"
                    role="tablist"
                    aria-label="Decor type"
                  >
                    {[{ id: "decor", label: "All decor" }, ...DECOR_GROUPS].map(
                      (g) => {
                        const active =
                          g.id === "decor"
                            ? catalogCategory === "decor"
                            : parseDecorShelf(catalogCategory).includes(
                                g.id as any,
                              );
                        const count =
                          g.id === "decor"
                            ? CATALOG_ITEMS.filter(
                                (i) => i.category === "decor",
                              ).length
                            : CATALOG_ITEMS.filter(
                                (i) => decorGroupOf(i) === g.id,
                              ).length;
                        if (count === 0) return null;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                              setCatalogCategory(g.id);
                              setCatalogCategoryTitle(decorShelfTitle(g.id));
                            }}
                            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? "border-blue-600 bg-blue-600 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600"
                            }`}
                          >
                            {g.label}
                            <span
                              className={`ml-1 ${active ? "text-blue-100" : "text-slate-400"}`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      },
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  {displayedCatalogItems.map((item: any) => (
                    <div
                      key={item.id}
                      onClick={() => handleSelectCatalogItem(item)}
                      className="p-2.5 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white hover:shadow-md cursor-pointer transition-all flex flex-col justify-between group active:scale-95 relative"
                    >
                      <div className="h-24 w-full bg-slate-50 rounded-xl flex items-center justify-center overflow-hidden mb-2">
                        <CatalogItemVisualPreview
                          item={item}
                          finishColor={item.finishColor}
                          doorStyle={item.doorStyle}
                        />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between mt-1 text-[11px]">
                          <span className="font-semibold text-slate-900">
                            ${item.price}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {item.defaultDimensions.width}&quot;W
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
