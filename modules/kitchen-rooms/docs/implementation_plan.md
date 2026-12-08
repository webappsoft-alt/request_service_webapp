# AI Design Assistant & Platform Implementation Plan
## Phased Roadmap, Testing Matrix, and Acceptance Criteria

**Document Status:** Engineering Roadmap & Testing Plan  
**Target Release:** Production AI Design Assistant & Canvas Engine  
**Companion Documents:**
- [`docs/ai_design_assistant_specification.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/ai_design_assistant_specification.md)
- [`docs/voice_engine_specification.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/voice_engine_specification.md)
- [`docs/ai_action_registry.md`](file:///d:/projects/utecho/request_service_webapp/kitchen-rooms/docs/ai_action_registry.md)

---

## 1. Phased Delivery Roadmap

The platform implementation is structured across 5 core delivery milestones to ensure stability before layering on advanced generative features.

```
Phase 1: Voice & Communication Infrastructure
   ├── WebRTC Audio Session Layer (OpenAI Realtime)
   ├── Adaptive Semantic Endpointing & Acoustic Barge-In
   └── Single-Engine Voice Output (OpenAI Nova)
         │
         ▼
Phase 2: Action Registry & Server-Side Security
   ├── Zod Schemas & Parameter Validation
   ├── Two-Step Destructive Confirmations & Undo Stack
   └── Ephemeral Token Authentication & Rate Limiting
         │
         ▼
Phase 3: Canvas Synchronization & 2D/3D Execution
   ├── Parametric Cabinet & Appliance Placement
   ├── Three.js PBR Material & Procedural Wall Sync
   └── Fenestration (Doors, Windows, Sill Heights)
         │
         ▼
Phase 4: Dual-Screen UI & Call Continuity
   ├── Uncluttered Voice Orb Interface
   ├── Synchronized Captions Drawer
   └── Interactive Visual Catalog with Uninterrupted Audio
         │
         ▼
Phase 5: Automated Verification & Production Hardening
   ├── Performance Benchmark Verification
   ├── End-to-End Architectural Test Suite
   └── Error Recovery, Audit Trails & Production Sign-Off
```

---

## 2. Detailed Milestone Deliverables

### Phase 1: Voice & Communication Infrastructure
- **Objective**: Establish reliable, low-latency full-duplex voice communication.
- **Tasks**:
  1. Implement secure ephemeral token handshake (`POST /api/ai/realtime-session`).
  2. Implement client WebRTC manager (`RTCPeerConnection` with 24kHz Opus audio stream).
  3. Configure server-side VAD with semantic turn detection (650ms baseline, expanding to 1200ms on incomplete syntactic clauses).
  4. Implement acoustic barge-in with instant audio sink muting (<100ms) and `response.cancel` event emission.
  5. Enforce single-voice output rule via `VoiceCoordinator`, preventing overlapping audio streams.
- **Exit Criteria**: The user can speak continuously with Luma AI. Spoken turns start smoothly; single-word commands (*"Stop"*, *"Wait"*) instantly interrupt AI speech without voice overlaps or audio clipping.

### Phase 2: Action Registry & Server-Side Security
- **Objective**: Implement secure, validated tool calling for all canvas mutations.
- **Tasks**:
  1. Create Zod schemas for all design actions (`create_or_resize_room`, `add_catalog_object`, `add_suite_preset`, `add_wall_opening`, `apply_materials_palette`, `set_viewport_mode`).
  2. Implement two-step confirmation for destructive tools (`clear_room`, bulk deletions) with voice and visual prompts.
  3. Integrate undo/redo state preservation across every tool execution.
  4. Enforce user authorization and project ownership checks on all tool execution APIs.
  5. Implement idempotency caching to reject duplicate requests within a 2-second window.
- **Exit Criteria**: All tool parameters are validated before execution. Destructive commands prompt for confirmation before touching canvas state and can be reversed via *"Undo"*.

### Phase 3: Canvas Synchronization & 2D/3D Execution
- **Objective**: Connect the tool execution engine to the live 2D CAD and Three.js 3D viewports.
- **Tasks**:
  1. Wire pre-compiled zero-latency shortcuts for common requests (*"add bathroom"*, *"add kitchen suite"*, *"add cabinet in north"*).
  2. Implement directional wall snapping (North, South, East, West) and collision detection.
  3. Synchronize procedural wall materials (Subway Tile, Vertical Slat Wood, Shiplap, Marble Slab, Venetian Plaster, Brick) directly to Three.js PBR shaders.
  4. Wire silent viewport navigation (*"3d view"*, *"2d plan"*, *"split"*, *"zoom in/out"*, *"toggle lighting"*).
- **Exit Criteria**: Saying *"add bathroom"* immediately places the vanity, shower, and toilet into 2D and 3D scenes. Switching perspectives runs silently and smoothly without spoken chatter or toast interruptions.

### Phase 4: Dual-Screen UI & Call Continuity
- **Objective**: Deliver a polished, uncluttered user experience with call continuity.
- **Tasks**:
  1. Build the floating Voice Orb screen: glowing gradient sphere, real-time soundwaves, status indicator, and call controls.
  2. Remove suggestion pills and static quote text from the main orb face.
  3. Implement a collapsible, synchronized captions drawer beneath the orb.
  4. Build the Visual Catalog drawer for design browsing (*"show wall designs"*, *"show cabinets"*).
  5. Preserve continuous WebRTC call state when navigating between the visual catalog and the voice orb.
- **Exit Criteria**: The Voice Orb screen is clean and distraction-free. Browsing and applying items from the visual catalog does not drop or pause the voice call.

### Phase 5: Automated Verification & Production Hardening
- **Objective**: Measure performance against target SLAs and harden against edge cases.
- **Tasks**:
  1. Run automated latency benchmarks for WebRTC turnaround, barge-in, and state mutation.
  2. Execute the 500-command architectural intent test suite.
  3. Validate offline and firewall fallback pipelines.
  4. Audit logging, error boundaries, and telemetry integration.
- **Exit Criteria**: All benchmark criteria pass under simulated network conditions; zero security leaks or unhandled exceptions.

---

## 3. Testing Matrix & Performance Verification

Target performance benchmarks must be confirmed through systematic tests rather than assumed:

### 3.1 Automated Latency & Benchmark Suite
```
Test Suite: Voice & Tool Execution SLAs
───────────────────────────────────────────────────────────────────────────
Test ID   Metric                          Target SLA       Methodology
───────────────────────────────────────────────────────────────────────────
LAT-01    Speech-to-Speech Latency        < 400ms          Timestamp delta: user speech end to remote audio arrival
LAT-02    Acoustic Barge-In Latency       < 100ms          Timestamp delta: local audio energy to speaker output mute
LAT-03    Local Intent Execution          < 15ms           Benchmark direct shortcuts from parse to state dispatch
LAT-04    Canvas 3D Mesh Sync             < 16ms (60fps)   Time to re-render Three.js scene on object add/update
ACC-01    Domain Intent Accuracy          > 95%            500 automated spoken test fixtures across room/catalog vocabulary
CON-01    Voice Concurrency Invariant     0 duplicates     Simultaneous speech injection stress test across 50 iterations
SEC-01    Zod Schema Reject Invariant     100% rejection   Inject invalid dimensions (<60", >600") and corrupt UUIDs
```

### 3.2 End-to-End Architectural Test Scenarios

1. **Scenario 1: Full Master Bathroom Creation**
   - User command: *"Create a 14 by 12 feet room and add a complete master bathroom suite."*
   - Verification:
     - Room dimensions update to 168" × 144".
     - All 4 boundary walls are activated.
     - `vanity-double-60`, `bath-shower-walkin-60`, and `bath-toilet-elongated` appear on canvas.
     - 2D plan and 3D viewport update simultaneously.
     - Assistant speaks concise verbal confirmation (<10 words).

2. **Scenario 2: Directional Cabinet Placement & Disambiguation**
   - User command: *"Add a wall cabinet on the north wall."*
   - Verification:
     - Adds `wall-standard-30` at `z = 0`, `y = 54`, `rotation = 0`.
     - Wall theme colors are **not** triggered.
     - Spoken response confirms wall cabinet placement on North wall.

3. **Scenario 3: Destructive Command Confirmation & Reversibility**
   - User command: *"Clear the room."*
   - Verification:
     - Room is **not** cleared immediately.
     - Assistant asks for confirmation: *"Are you sure you want to clear the room?"*
     - User says: *"Yes, clear it."*
     - State is cleared; snapshot is saved to `undoStack`.
     - User says: *"Undo that."*
     - Previous objects and dimensions are restored.

4. **Scenario 4: Barge-In During Assistant Turn**
   - Assistant is speaking an explanation.
   - User speaks single word: *"Stop"* or *"Wait"*.
   - Verification:
     - Audio output mutes in < 100ms.
     - Server turn is canceled.
     - No subsequent words are spoken.

5. **Scenario 5: Interactive Catalog Browsing with Call Continuity**
   - User command: *"Show wall designs."*
   - Verification:
     - Visual catalog opens displaying wallpaper, slat wood, subway tile, and brick cards.
     - Voice call remains connected with continuous listening.
     - User taps *"Vertical Slat Wood"*.
     - Walls immediately update in 3D scene.
     - View smoothly returns to the Voice Orb without audio disconnection.

---

## 4. Definition of Done (Acceptance Criteria)

A milestone is considered complete only when:
1. **Target SLA Compliance**: All latency and accuracy benchmarks in Section 3.1 pass.
2. **Security & Validation**: Every tool argument passes Zod validation; client secrets are never exposed.
3. **Audio Integrity**: Only one voice (`nova`) is audible; acoustic barge-in interrupts speech instantly.
4. **UI Polished & Clean**: Voice Orb screen is free of text quote clutter and pill buttons; live transcript is contained in a collapsible drawer.
5. **No Style Leaks**: The AI module matches the parent application's theme tokens, typography, and component styling without global CSS side-effects.

