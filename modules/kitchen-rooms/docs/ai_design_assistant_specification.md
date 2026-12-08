# AI Design Assistant — Overall Architecture & System Specification

**Document Status:** Target System Architecture & Requirements Specification  
**System Identity:** Luma AI — Conversational Interior Design & Architectural Supervisor  
**Module Integration:** Kitchen, Bathroom & Home Remodeling Design Platform  
**Companion Documents:**
- [`docs/voice_engine_specification.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/voice_engine_specification.md) (STT, TTS, WebRTC, VAD & Audio Pipeline)
- [`docs/ai_action_registry.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/ai_action_registry.md) (Tools, Schemas, Permissions & Destructive Actions)
- [`docs/implementation_plan.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/implementation_plan.md) (Phases, Testing Matrix & Acceptance Criteria)

---

## 1. System Vision & Persona

### 1.1 Executive Overview
**Luma AI** is the integrated conversational design supervisor for the Kitchen, Bathroom, and Home Remodeling Design Platform. It acts as an expert co-pilot for homeowners, interior designers, and project managers. Rather than behaving as an isolated chatbot, Luma AI executes real-time mutations on the canonical room state, controlling the 2D CAD floor plan, Three.js 3D viewport, parametric cabinet engine, material selections, and dynamic Bill of Materials (BOM).

### 1.2 Core Architectural Objectives
- **Conversational Fluidity**: Low-latency, full-duplex communication powered primarily by the **OpenAI Realtime API over WebRTC**.
- **Acoustic Reliability**: Server-side Voice Activity Detection (VAD) with semantic endpointing, enabling natural pauses without premature interruptions.
- **Immediate Barge-In**: Zero-threshold interruption on acoustic speech onset, allowing the user to halt AI speech instantly with single-word commands like *"Stop"*, *"No"*, or *"Wait"*.
- **Synchronized Voice & Visual State**: Spoken responses are paired with synchronized visual captions and live transcript feeds in a clean, non-intrusive drawer.
- **Safety & Reversibility**: Destructive operations (such as clearing a room or bulk item deletions) require explicit user confirmation and push to an undo/redo history stack.
- **Strict Server-Side Validation**: All tool invocations are checked via Zod schemas, authorization gates, and spatial boundary constraints.

---

## 2. System Architecture & Component Topology

```
┌────────────────────────────────────────────────────────────────────────┐
│                        BROWSER CLIENT (React 19)                       │
│                                                                        │
│   ┌────────────────────────┐         ┌─────────────────────────────┐   │
│   │     User Interface     │         │      Design Workspaces      │   │
│   │ ────────────────────── │         │ ─────────────────────────── │   │
│   │ • Voice Orb Screen     │◄───────►│ • 2D CAD Plan (SVG/Canvas)  │   │
│   │ • Captions & Drawer    │         │ • 3D Viewport (Three.js)    │   │
│   │ • Visual Catalog Shelf │         │ • Property Inspector        │   │
│   └───────────┬────────────┘         └──────────────┬──────────────┘   │
│               │                                     │                  │
│               ▼                                     ▼                  │
│   ┌────────────────────────┐         ┌─────────────────────────────┐   │
│   │  WebRTC Voice Client   │         │    Canonical State Model    │   │
│   │  (OpenAI Realtime API) │         │       (ProjectContext)      │   │
│   └───────────┬────────────┘         └──────────────▲──────────────┘   │
└───────────────┼─────────────────────────────────────┼──────────────────┘
                │ WebRTC Data & Audio Channels        │
                ▼                                     │ Validated Actions
┌─────────────────────────────────────────────────────┼──────────────────┐
│                         NEXT.JS APP ROUTER BACKEND  │                  │
│                                                     │                  │
│   ┌────────────────────────┐         ┌──────────────┴──────────────┐   │
│   │ /api/ai/realtime-token │         │   Tool Execution & Registry │   │
│   │ • Ephemeral Token Auth │         │   • Zod Schema Validation   │   │
│   │ • Rate Limiting & Logs │         │   • Boundary & Collision    │   │
│   │ • Project Permissions  │         │   • Undo / Audit Log        │   │
│   └───────────┬────────────┘         └──────────────▲──────────────┘   │
└───────────────┼─────────────────────────────────────┼──────────────────┘
                │ Ephemeral Session Handshake         │ Tool Call RPC
                ▼                                     │
┌─────────────────────────────────────────────────────┴──────────────────┐
│                      OPENAI REALTIME API (Cloud)                       │
│   • Speech-to-Speech Processing (WebRTC)                               │
│   • Server-Side Semantic VAD & Turn Detection                          │
│   • Function Calling & Tool Invocation RPC                             │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. The 7 Core Production Requirements

### 3.1 Primary Speech Recognition Architecture (OpenAI Realtime API via WebRTC)
- **Primary Transport**: OpenAI Realtime API over WebRTC (`model: "gpt-4o-realtime-preview"`).
- **Audio Pipeline**: Bidirectional peer connection streaming 24kHz PCM audio directly between the browser microphone and OpenAI's audio servers.
- **Fallback Architecture**: If WebRTC fails due to firewall/network restrictions, the client falls back to streaming HTTP audio transcription with OpenAI TTS (`tts-1`, voice `"nova"`).
- *Details defined in [`docs/voice_engine_specification.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/voice_engine_specification.md).*

### 3.2 Semantic & Adaptive Endpointing
- **Anti-Interruption Strategy**: Replaces fixed millisecond silence timers with **server-side semantic endpointing**.
- **Context-Aware Pauses**: When a user pauses mid-thought (e.g., *"Add a 36-inch base cabinet... [pause]... next to the refrigerator"*), syntactic completeness analysis prevents the agent from cutting in until the thought is grammatically complete.

### 3.3 Zero-Threshold Interruption & Barge-In
- **Acoustic Energy Detection**: Interruption detection triggers on raw acoustic energy without waiting for transcription or character-count thresholds.
- **Single-Word Commands**: Short utterances like *"Stop"*, *"No"*, *"Wait"*, or *"Hold on"* immediately cancel audio playback and stop queued operations.

### 3.4 Synchronized Spoken Audio & Visual Captions
- **Dual Representation**: Spoken output is accompanied by synchronized captions on screen.
- **Clean Aesthetic**: Captions appear in an unobtrusive, collapsible transcript feed below the glowing orb. The orb itself remains uncluttered.

### 3.5 Destructive Action Safeguards & Undo Protection
- **Two-Step Confirmation**: Destructive operations (*"clear room"*, bulk deletions, wall reconfigurations) require explicit spoken or clicked confirmation.
- **Full Reversibility**: All applied operations push previous states onto an undo stack (`canUndo`, `undo()`, `redo()`).

### 3.6 Target Performance Benchmarks (SLAs)
Performance targets are defined as engineering goals to be measured in production testing:
- **Audio Turnaround Latency**: Target < 400ms from user speech cessation to AI audio response.
- **Local State Mutation**: Target < 16ms (60 FPS frame-budget) from tool validation to 2D/3D render update.
- **Intent Recognition Accuracy**: Target > 95% on domain-specific architectural queries.

### 3.7 Enterprise Security, Validation & Audit
- **Zero Permanent Client Secrets**: Client obtains ephemeral, short-lived WebRTC tokens via authenticated backend route (`/api/ai/realtime-session`).
- **Server-Side Validation**: Every tool argument is verified via Zod before touching canvas state.
- **Audit Trail & Idempotency**: All mutations carry unique idempotency IDs to prevent duplicate execution.

---

## 4. Canonical Canvas & Model Schema

Both 2D CAD and Three.js 3D viewports reflect a single canonical state structure:

### 4.1 Room Model (`types/design.ts`)
```typescript
export interface RoomDimensions {
  widthInches: number;   // X-axis (West-to-East span)
  lengthInches: number;  // Z-axis (North-to-South span)
  heightInches: number;  // Y-axis (Ceiling height)
  activeWalls?: {
    north?: boolean;
    south?: boolean;
    east?: boolean;
    west?: boolean;
  };
}
```

### 4.2 Object Model (`types/design.ts`)
```typescript
export interface DesignObject {
  id: string;
  catalogId: string;
  name: string;
  category: ObjectCategory;
  position: { x: number; y: number; z: number };
  rotation: number; // 0, 90, 180, 270 degrees
  dimensions: { width: number; height: number; depth: number };
  doorStyle?: "shaker" | "slab" | "fluted" | "glass_inset";
  finishColor?: string;
  unitPrice?: number;
  laborHours?: number;
}
```

---

## 5. Dual-Screen Experience & Call Continuity

1. **Voice Orb Mode (Primary Call Screen)**
   - Center glowing gradient sphere that animates dynamically during listening, processing, and speaking.
   - Synchronized soundwave bars indicating real-time audio energy.
   - Discreet captions drawer displaying the conversation history.
   - Floating action controls: Mute audio, center microphone toggle, and end call.

2. **Visual Catalog Shelf (Interactive Design Browsing)**
   - Triggered when the user asks to see options (*"show wall designs"*, *"show cabinets"*, *"show range hoods"*).
   - Displays visual cards with pricing, dimensions, and material details.
   - **Continuous Call State**: Selecting any item applies it to the canvas, transitions the view back to the Voice Orb, and **keeps the audio connection active without interruption**.

---

## 6. Document Governance

This specification serves as the architectural foundation. Refer to companion documents for specific subsystem details:
- **Audio & Streaming**: [`docs/voice_engine_specification.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/voice_engine_specification.md)
- **Tool Registry & Validation**: [`docs/ai_action_registry.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/ai_action_registry.md)
- **Phasing & Acceptance**: [`docs/implementation_plan.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/implementation_plan.md)
