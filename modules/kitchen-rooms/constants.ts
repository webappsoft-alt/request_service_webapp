export const DB_NAME = "kitchen_pro_db";
export const DEFAULT_ROOM_WIDTH = 168; // 14 feet
export const DEFAULT_ROOM_LENGTH = 144; // 12 feet
export const DEFAULT_ROOM_HEIGHT = 108; // 9 feet

export const VOICE_AGENT_ROLES = {
  ARCHITECT: "Architect AI",
  ESTIMATOR: "Estimator AI",
  INTERIOR_DESIGNER: "Interior Designer AI",
} as const;

export const PROJECT_STATUS = {
  ACTIVE: "active",
  ARCHIVED: "archived",
  COMPLETED: "completed",
} as const;

export const ROOM_TYPES = {
  KITCHEN: "kitchen",
  BATHROOM: "bathroom",
} as const;

export const MESSAGE_ROLES = {
  USER: "user",
  ASSISTANT: "assistant",
  SYSTEM: "system",
  TOOL: "tool",
} as const;

