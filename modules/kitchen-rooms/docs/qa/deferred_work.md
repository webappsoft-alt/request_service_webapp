# Deferred work: AI accuracy items not done in the cloud sandbox

These items could not be completed or verified in the sandbox where the QA and AI pass ran. Each entry says why, and what "done" means.

Status key:
- **Blocked:** needs hardware, a network or access the sandbox does not have.
- **Decision:** needs a product decision before engineering.
- **Open:** can be done later with no blocker.

## 1. Voice

| # | Item | Status | Why it was deferred | Done when |
|---|---|---|---|---|
| V1 | End-to-end test of Realtime WebRTC voice | Blocked | The sandbox blocks UDP, so ICE stays in `checking`. The session is minted but no audio flows. | On a real laptop and phone (Chrome, Safari), 20 spoken commands give the same final room state as the same commands typed in chat. Record the pass rate. |
| V2 | Barge-in, echo cancellation, real microphones | Blocked | There is no real microphone; tests used a fake `getUserMedia` playing WAV files. | Interrupting Luma mid-reply stops TTS within 300 ms, and speaker echo does not trigger tool calls (test with speakers on, no headphones). |
| V3 | The `?model=gpt-realtime` URL parameter | Blocked | It was needed only through the sandbox proxy. Production behaviour is unknown. | Confirm production realtime calls work with and without it, then keep only the needed form. |
| V4 | Voice latency (recorder path: 9–14 s per command) | Open | The fix changes the audio pipeline (stream TTS sentence by sentence, or make Realtime the primary path). Judging it needs real-device listening tests, which V1 blocks. | Median time from end of speech to the first audible reply is under 3 s on a real device. |
| V5 | Evaluate newer realtime models (`gpt-realtime-2`, `gpt-realtime-2.1`) for voice | Blocked | It depends on V1. The chat path was moved to a newer model, but voice still uses `gpt-realtime`. | Run the V1 command set on each model and pick by state accuracy first, then latency. |
| V6 | Verify the voice undo cap on a live Realtime session | Blocked | The cap is implemented and type-checked (`ai-design-assistant-sidebar.tsx`, `voiceHistoryStepsRef`), but it can only run inside a live WebRTC session (V1). | Saying "undo" once after a two-step change moves history exactly one step, even when the model calls `undo_redo` twice. |

## 2. Agent intelligence

| # | Item | Status | Why it was deferred | Done when |
|---|---|---|---|---|
| A1 | Lighting tool (colour temperature, brightness, on/off per fixture) | Decision | The 3D viewer builds about 20 hardcoded light rigs (`components/editor/viewer-3d.tsx`), and the project data model has no lighting field. This needs: a `project.lighting` schema and a migration; deciding which controls users get; plumbing through every rig; and visual checks on a real GPU (headless software GL is not representative). Only `toggle_lighting` exists today. | The controls are agreed, the schema is persisted, a `set_lighting` tool is added, and the eval suite has lighting cases. |
| A2 | Relative placement ("put the dishwasher next to the sink", "left of the fridge") | Open | `add_catalog_object` and `move_object` can only target a wall, a corner, the centre or a window side. There is no "adjacent to object X" parameter, so the model approximates. | Add an `adjacentTo` (object id or name) plus `side` parameter, solved in `action-registry.ts`, with eval cases. |
| A3 | Catalog beyond kitchen and bath (living room, bedroom) | Decision | The agent honestly declines these requests because the catalog has no such items. This needs 3D assets and catalog data, which a model change cannot provide. | The product decides the scope, and the assets, catalog entries and eval cases exist. |
| A4 | Raise the eval bar and run it in CI | Blocked | The repo has no CI workflow. The eval needs a real OpenAI key, a Postgres database and a browser in CI, which require repository secrets. | A CI job runs `npm run eval` on changes to `lib/ai/**`, `app/api/ai/**` or the sidebar, and fails below the agreed pass rate. |
| A5 | Production trace review loop | Blocked | `[luma-trace]` lines are now emitted, but nobody has access to production logs from here. | Each week, review turns with `prevResults.failed > 0`, `claimGuard: true`, `fellBack: true` or `finish: "length"`, and turn every distinct failure into a case in `scripts/eval/cases.js`. |
| A7 | Relative nudges on the fallback model | Open | gpt-5.4, which is used only when gpt-5.5 is unavailable, moved the island to the south wall for "move the island 12 inches south". gpt-5.5 passes this case. `move_object` has no explicit nudge-by-inches parameter, while `customize_object` has `nudgeX`/`nudgeZ`. | Add a direction-plus-distance parameter to `move_object`, or a prompt rule routing "N inches <direction>" to `nudgeX`/`nudgeZ`, and make case `move-inches` pass on both models. |
| A6 | Choose a reasoning effort for hard multi-step requests | Open | All eval runs used `reasoning_effort: "none"` for latency. `low` may help complex redesigns at the cost of speed. | Run `node scripts/eval/run-eval.js --reasoning low` and compare pass rate and p50 latency, then set `OPENAI_ASSISTANT_REASONING_EFFORT` accordingly. |

## 3. UI and performance (carried over from `agent_qa_report.md`, section H)

| # | Item | Status | Why it was deferred | Done when |
|---|---|---|---|---|
| U1 | Switching to 3D, Split or Elevations blocks the main thread for 9–16 s | Blocked | This was measured with headless software GL, so real-GPU numbers are unknown. | Measured on a real GPU. If it is over 1 s, profile and split the scene build. |
| U2 | Production canvas load time (8.6 s in dev) | Blocked | Needs a production deployment. | Measure Largest Contentful Paint and time-to-interactive on the deployed build. |
| U3 | Mobile catalog drawer cards are clipped at 390 px | Open | Found in QA but not fixed, to avoid unrelated UI changes during the AI pass. | No clipping at 360–430 px widths. |
| U4 | 2D labels render oddly (`SHAKER 162.5"`) | Open | Same reason as U3. | Labels show the item name and width only. |
| U5 | The zoom step jumps from 106% to 217% | Open | Same reason as U3. | Zoom steps are uniform. |
| U6 | Chat header text is truncated | Open | Same reason as U3. | The full title is visible, or it has a tooltip. |
| U7 | Standby prewarm creates a realtime session and a DB row on every prewarm | Open | Changing session lifecycle needs V1 to verify there is no regression. | A DB row is written only when the user actually starts voice. |

## 4. Research

| # | Item | Status | Done when |
|---|---|---|---|
| R1 | Interior AI was not covered in the competitive table | Open | Add a row to `agent_qa_report.md`, section G. |

## 5. AI-generated 3D objects (spec-first image + Three.js model)

How it works: for furniture, lighting and decor, `generate-item-image` first asks the model for a parametric spec (`lib/3d/parametric/spec.ts`). The image is then generated *from that spec*, and the 3D model is built from the same spec (`build-object.ts`). Placement goes through `placement.ts`. Surfaces (ceiling, floor, walls, backsplash, countertop) and catalog-built types (cabinets, appliances, sinks, faucets, vanities, hoods, doors, windows) stay image-only.

Verified live (headless Chromium against the real API):
- Chair, pendant and wall art were each generated, then placed from the chat card, from a typed "place it in the room" command (agent tool `apply_generated_image` with target `room`), and from the Assets tab.
- Placement was checked from project state: the pendant at ceiling height minus its drop, art on a free wall slot at eye level, the floor item in clear floor space.
- A refrigerator stayed image-only, with no fake model.

| # | Item | Status | Why | Done when |
|---|---|---|---|---|
| M1 | 2D plan draws spec objects as a plain rectangle | Open | No 2D symbols exist per kind yet. | Each kind has a top-view symbol (chair, round table, lamp, rug pattern). |
| M2 | Templates are approximations | By design | Curves, carving and mixed-material details beyond the spec fields are not modelled; the image can still add small details (e.g. a lower back rail). | New enum values are added only together with builder support. |
| M3 | Metals are toned down (metalness 0.5) | Open | The viewer has no environment map, so true metals render near-black. | Add a PMREM room environment to the viewer, then restore metalness to 0.85 or higher. |
| M4 | Object generation takes about 4 s longer | Accepted | The spec call runs before the image call (measured 3.4–4.6 s). | Consider running the spec and image calls in parallel only if picture/model drift is acceptable. |
| M5 | Assets live in browser IndexedDB | Pre-existing | Same storage as the old uploads, so they don't sync across devices. | Assets are stored server-side with the project. |
| M6 | Old AI images saved before this change have no spec | Open | Clicking one shows an error asking to regenerate. | Optional backfill: run the spec step on saved image prompts. |
| M7 | User-uploaded images are hidden, not deleted | By design | Protects existing project data; the Assets tab and materials list show only `source: "ai_generated"` (or legacy `ai-gen-` ids). | The product decides whether to purge them. |
| M8 | Sandbox only: Node `fetch` needs `NODE_USE_ENV_PROXY=1` here | Env | The cloud proxy is not used by undici by default. Not needed in production. | n/a |
