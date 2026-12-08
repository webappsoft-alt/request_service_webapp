/**
 * Agent Context Manager
 *
 * Maintains a typed, structured conversation context for Luma AI.
 * This replaces the plain `useRef` array in ai-design-assistant-sidebar.tsx
 * for structured intent resolution (follow-up commands, pronoun resolution, etc.)
 *
 * Usage:
 *   const ctx = createAgentContext();
 *   ctx.setLastModifiedObject("obj-123", "Base Cabinet 36\"");
 *   ctx.recordAction("add_catalog_object", args, result);
 *   const refObject = ctx.resolveObjectReference("it"); // → { id: "obj-123", name: "Base Cabinet 36\"" }
 */

export interface ObjectRef {
  id: string;
  name: string;
  category?: string;
  wall?: string;
}

export interface ActionRecord {
  tool: string;
  args: Record<string, unknown>;
  result: { success: boolean; message: string };
  timestamp: number;
}

export interface PendingOperation {
  tool: string;
  partialArgs: Record<string, unknown>;
  missingFields: string[];
  promptedAt: number;
}

export type EditingContext = "room" | "object" | "materials" | "layout" | "viewport" | null;

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
  tool?: string;
  toolArgs?: Record<string, unknown>;
  toolResult?: { success: boolean; message: string };
  timestamp: number;
}

export interface ProjectSnapshot {
  objectCount: number;
  dimensions: { widthInches: number; lengthInches: number; heightInches: number };
  roomType?: string;
}

export interface AgentContext {
  // Object references
  selectedObjectId: string | null;
  selectedObjectName: string | null;
  lastModifiedObject: ObjectRef | null;
  lastCreatedObject: ObjectRef | null;

  // Action history
  lastAction: ActionRecord | null;
  recentActions: ActionRecord[]; // last 10

  // Multi-step state
  pendingOperation: PendingOperation | null;
  currentEditingContext: EditingContext;

  // Conversation history (capped at 20 turns for token budget)
  conversationHistory: ConversationTurn[];

  // Live project snapshot (updated each turn from ProjectProvider state)
  projectSnapshot: ProjectSnapshot;
}

export interface AgentContextManager {
  getContext(): Readonly<AgentContext>;

  // Object tracking
  setSelectedObject(id: string | null, name: string | null): void;
  setLastModifiedObject(id: string, name: string, category?: string, wall?: string): void;
  setLastCreatedObject(id: string, name: string, category?: string, wall?: string): void;

  // Action tracking
  recordAction(tool: string, args: Record<string, unknown>, result: { success: boolean; message: string }): void;

  // Multi-step / context
  setPendingOperation(tool: string, partialArgs: Record<string, unknown>, missingFields: string[]): void;
  clearPendingOperation(): void;
  setEditingContext(ctx: EditingContext): void;

  // Conversation
  addUserTurn(content: string): void;
  addAssistantTurn(content: string, tool?: string, toolArgs?: Record<string, unknown>, toolResult?: { success: boolean; message: string }): void;

  // Project state sync
  updateProjectSnapshot(snap: Partial<ProjectSnapshot>): void;

  /**
   * Resolve natural-language pronoun references ("it", "that", "the last one",
   * "the cabinet", etc.) against context, returning the best matching ObjectRef.
   */
  resolveObjectReference(text: string, placedObjects: Array<{ id: string; name: string; category?: string }>): ObjectRef | null;

  reset(): void;
}

const MAX_HISTORY = 20;
const MAX_RECENT_ACTIONS = 10;

function createDefaultContext(): AgentContext {
  return {
    selectedObjectId: null,
    selectedObjectName: null,
    lastModifiedObject: null,
    lastCreatedObject: null,
    lastAction: null,
    recentActions: [],
    pendingOperation: null,
    currentEditingContext: null,
    conversationHistory: [],
    projectSnapshot: {
      objectCount: 0,
      dimensions: { widthInches: 168, lengthInches: 144, heightInches: 108 },
    },
  };
}

export function createAgentContextManager(): AgentContextManager {
  let ctx: AgentContext = createDefaultContext();

  return {
    getContext: () => ({ ...ctx }),

    setSelectedObject(id, name) {
      ctx.selectedObjectId = id;
      ctx.selectedObjectName = name;
    },

    setLastModifiedObject(id, name, category, wall) {
      ctx.lastModifiedObject = { id, name, category, wall };
    },

    setLastCreatedObject(id, name, category, wall) {
      ctx.lastCreatedObject = { id, name, category, wall };
      // Also update lastModified since creation is a modification
      ctx.lastModifiedObject = { id, name, category, wall };
    },

    recordAction(tool, args, result) {
      const record: ActionRecord = { tool, args, result, timestamp: Date.now() };
      ctx.lastAction = record;
      ctx.recentActions = [record, ...ctx.recentActions].slice(0, MAX_RECENT_ACTIONS);
    },

    setPendingOperation(tool, partialArgs, missingFields) {
      ctx.pendingOperation = { tool, partialArgs, missingFields, promptedAt: Date.now() };
    },

    clearPendingOperation() {
      ctx.pendingOperation = null;
    },

    setEditingContext(c) {
      ctx.currentEditingContext = c;
    },

    addUserTurn(content) {
      const turn: ConversationTurn = { role: "user", content, timestamp: Date.now() };
      ctx.conversationHistory = [...ctx.conversationHistory, turn].slice(-MAX_HISTORY);
    },

    addAssistantTurn(content, tool, toolArgs, toolResult) {
      const turn: ConversationTurn = {
        role: "assistant",
        content,
        tool,
        toolArgs,
        toolResult,
        timestamp: Date.now(),
      };
      ctx.conversationHistory = [...ctx.conversationHistory, turn].slice(-MAX_HISTORY);
    },

    updateProjectSnapshot(snap) {
      ctx.projectSnapshot = { ...ctx.projectSnapshot, ...snap };
    },

    resolveObjectReference(text, placedObjects) {
      const t = text.toLowerCase().trim();
      // A remembered reference is only usable while that object still exists:
      // a deleted item must never be resolved (and silently recreated/edited).
      const alive = (ref: ObjectRef | null): ObjectRef | null =>
        ref && placedObjects.some((o) => o.id === ref.id) ? ref : null;

      // "the last one you added", "the new one", "the previous object"
      if (/\b(?:(?:last|latest|newest)\s+(?:one\s+)?(?:you\s+)?(?:just\s+)?(?:added|placed|created)|(?:you\s+)?just\s+added|new\s+one|previous\s+(?:object|item|one))\b/.test(t)) {
        const created = alive(ctx.lastCreatedObject);
        if (created) return created;
      }

      const selectedObject = ctx.selectedObjectId
        ? placedObjects.find((o) => o.id === ctx.selectedObjectId)
        : undefined;
      const explicitTargets: Array<[RegExp, string]> = [
        [/\b(fridge|refrigerator|freezer)\b/, "appliance"],
        [/\b(range|stove|oven)\b/, "appliance"],
        [/\b(dishwasher)\b/, "appliance"],
        [/\b(sink)\b/, "sink_faucet"],
        [/\b(toilet|wc|commode)\b/, "bath_fixture"],
        [/\b(vanity)\b/, "vanity"],
        [/\b(tub|bathtub)\b/, "bath_fixture"],
        [/\b(shower)\b/, "bath_fixture"],
        [/\b(chimney|hood|range hood)\b/, "chimney"],
        [/\b(upper|wall cabinet)\b/, "wall_cabinet"],
        [/\b(base cabinet|lower cabinet)\b/, "base_cabinet"],
        [/\b(pantry|tall cabinet)\b/, "tall_cabinet"],
        [/\b(island)\b/, "island"],
      ];
      const hasExplicitTarget = explicitTargets.some(([pattern]) => pattern.test(t)) ||
        /\b(table|chair|stool|fruit bowl|fruit ball|bowl|vase|flower|plant|painting|picture|wall art|canvas|artwork)\b/.test(t);

      // An explicit item mentioned in the command takes precedence over an unrelated selection.
      if (selectedObject && !hasExplicitTarget) return selectedObject as ObjectRef;

      // 2. Pronoun / deictic references
      const isPronouns = /\b(it|that|this|the last|the one|that one|this one|previous)\b/.test(t);
      if (isPronouns && alive(ctx.lastModifiedObject) && !hasExplicitTarget) {
        return ctx.lastModifiedObject;
      }

      if (/\b(painting|picture|wall art|canvas|artwork)\b/.test(t)) {
        const art = placedObjects.find(
          (o) =>
            (o.category || "").includes("decor") &&
            /\b(canvas|art|painting|picture)\b/i.test(o.name || ""),
        );
        if (art) return art as ObjectRef;
      }
      if (/\b(fruit bowl|fruit ball|bowl|fruit)\b/.test(t)) {
        const bowl = placedObjects.find(
          (o) =>
            (o.category || "").includes("decor") &&
            /\b(bowl|fruit)\b/i.test(o.name || ""),
        );
        if (bowl) return bowl as ObjectRef;
      }
      if (/\b(vase|flower|centerpiece)\b/.test(t)) {
        const vase = placedObjects.find(
          (o) =>
            (o.category || "").includes("decor") &&
            /\b(vase|flower)\b/i.test(o.name || ""),
        );
        if (vase) return vase as ObjectRef;
      }

      // 3. Category/name hint in text
      const categoryHints: Array<[RegExp, string]> = [
        [/\b(fridge|refrigerator)\b/, "appliance"],
        [/\b(range|stove|oven)\b/, "appliance"],
        [/\b(dishwasher)\b/, "appliance"],
        [/\b(sink)\b/, "sink_faucet"],
        [/\b(toilet|wc|commode)\b/, "bath_fixture"],
        [/\b(vanity)\b/, "vanity"],
        [/\b(tub|bathtub)\b/, "bath_fixture"],
        [/\b(shower)\b/, "bath_fixture"],
        [/\b(chimney|hood|range hood)\b/, "chimney"],
        [/\b(upper|wall cabinet)\b/, "wall_cabinet"],
        [/\b(base cabinet|lower cabinet)\b/, "base_cabinet"],
        [/\b(pantry|tall cabinet)\b/, "tall_cabinet"],
        [/\b(island)\b/, "island"],
      ];

      for (const [pattern, cat] of categoryHints) {
        if (pattern.test(t)) {
          const match = placedObjects.filter((o) => (o.category || "").includes(cat));
          if (match.length > 0) return match[match.length - 1] as ObjectRef; // most recent
        }
      }
      if (/\b(table)\b/.test(t)) {
        const table = placedObjects.find((o) => /\btable\b/i.test(o.name || ""));
        if (table) return table as ObjectRef;
      }
      if (/\b(chair|stool)\b/.test(t)) {
        const chair = placedObjects.find((o) => /\b(chair|stool)\b/i.test(o.name || ""));
        if (chair) return chair as ObjectRef;
      }

      // 4. Direct name substring match
      const byName = placedObjects.find((o) =>
        (o.name || "").toLowerCase().includes(t) || t.includes((o.name || "").toLowerCase())
      );
      if (byName) return byName as ObjectRef;

      if (selectedObject && !hasExplicitTarget) return selectedObject as ObjectRef;

      // 5. Fallback: last modified object (only if it still exists)
      if (alive(ctx.lastModifiedObject) && !hasExplicitTarget) {
        return ctx.lastModifiedObject;
      }

      return null;
    },

    reset() {
      ctx = createDefaultContext();
    },
  };
}

/** Singleton instance for use across the sidebar and action pipeline. */
let _globalContextManager: AgentContextManager | null = null;

export function getGlobalAgentContext(): AgentContextManager {
  if (!_globalContextManager) {
    _globalContextManager = createAgentContextManager();
  }
  return _globalContextManager;
}

export function resetGlobalAgentContext(): void {
  _globalContextManager = createAgentContextManager();
}

