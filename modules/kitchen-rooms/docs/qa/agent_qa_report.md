# Luma AI room agent: QA and engineering report

Branch: `claude/charming-tesla-ncqsb8`. Every result below comes from a real run: live GPT-4o chat, Whisper STT and gpt-4o-mini-tts through the app's own API routes, driven by headless Chromium (Playwright). Pass or fail was decided from the project state read back out of the running app (`window.__KR_QA__`, dev only), never from the assistant's reply text.

## A. Project understanding

- **Stack:** Next.js 16.3 (App Router), React 19, TypeScript, Three.js, Prisma/Postgres, Zod, vitest.
- **Chat:** `/api/ai/assistant` sends the system prompt plus the room state to GPT-4o with tools. The client (`components/studio/ai-design-assistant-sidebar.tsx`) runs the tools, then sends the real results back for up to 3 verification rounds.
- **Voice:** there are two paths.
  - **Realtime WebRTC:** `/api/ai/realtime-session` issues an ephemeral key, and the browser exchanges SDP directly with OpenAI.
  - **Recorder fallback:** recorder → `/api/ai/stt` (Whisper) → the same chat pipeline → `/api/ai/tts`.
- **Tool execution:** every tool call goes through one function, `executeToolCall` in `lib/ai/execution/engine.ts`. It runs these steps in order:
  1. guardrails;
  2. reference resolution;
  3. Zod validation;
  4. de-duplication;
  5. `executeValidatedAction` (`lib/ai/action-registry.ts`);
  6. verification.
- **Shared rules:** chat and voice share the tool definitions (`lib/ai/tools/*`) and the accuracy rules (`lib/ai/prompt-rules.ts`), so both channels run the same pipeline.
- **State:** `context/project-context.tsx` holds the project and the undo/redo history.

## B. Test statistics (executed)

| Category | Count | Result |
|---|---|---|
| Browser chat commands, state verified (kitchen, bath, living-room scope test, complex redesign, adversarial, restyle, references) | 162 commands across 15 runs (10 first-pass + 5 retest runs after fixes) | First pass found the defects in C. Retest runs after fixes: all state checks correct. Reply-wording issues are listed in H. |
| Voice → STT accuracy (TTS clips incl. babble 8 dB, white noise 10 dB, long pauses) | 22 clips | Mean WER 0.005, mean STT latency ~2.15 s |
| Voice/chat parity (same command sequences, final project state compared) | 4 sequences (A–D) | 4/4 identical (D fixed by the `countertopDesign` preset change, rerun passed) |
| UI checks (2D/3D/Split/Elevations, catalog, mobile 390 px, chat panel states) | 6 screenshots + DOM checks | Mobile catalog clipping found and not fixed (see H) |
| Unit/regression tests (vitest) | 351 (baseline 289; 62 added) | 351/351 pass |
| `tsc --noEmit` | 1 | Clean |
| `next build --webpack` | 1 | Pass, 13/13 static pages |
| Realtime WebRTC voice live | 0 | Not testable: the sandbox blocks UDP, and ICE stays in `checking` |
| Real microphone | 0 | Not available; the mic was simulated with a fake `getUserMedia` playing WAV files |

No console errors and no failed requests appeared in the final runs; the realtime 400 noise from the blocked transport is filtered out and explained in H.

## C. Issues found (reproduced in the browser)

| # | Severity | Issue |
|---|---|---|
| 1 | Critical | "Clear the room" deleted everything without confirmation. The model could call `clear_room` directly. |
| 2 | Critical | "Undo" was faked: the model claimed it undid a change while the state was unchanged. There was no undo tool, and viewport undo was routed incorrectly. |
| 3 | High | Hallucinated completions: the reply said the change was done when no tool ran. |
| 4 | High | One chat command created N undo steps, so undo only half-reverted bulk edits. |
| 5 | High | Contradictory or absurd sizes (500 m) were silently clamped instead of refused. |
| 6 | High | The typed-text normalizer rewrote user words ("coffee" → "coffered", and others). |
| 7 | High | In-editor templates forked a new project and dropped the user's work. |
| 8 | High | A question ("what style is this?") re-applied a style and mutated the room. |
| 9 | Medium | Out-of-catalog items (sofa, fan) triggered "which wall?" instead of an honest decline. |
| 10 | Medium | The selected object, recent actions and the last-added object were not sent to the model, so "it" and "the one you just added" failed. |
| 11 | Medium | Concurrent messages were dropped silently, and network errors had no user feedback. |
| 12 | Medium | Duplicate range hoods stacked instead of being replaced. |
| 13 | Medium | A corner cabinet snapped to the wrong wall, and a bathtub landed in the shower corner. |
| 14 | Medium | Voice UI showed "Connected · Listening" before the data channel opened. |
| 15 | Medium | The server clobbered the `action` key of `undo_redo` arguments. |
| 16 | Low | "Undo that" sometimes double-undid. |
| 17 | Low | Room-wide countertop requests produced different materials in chat and voice. |
| 18 | Low | The follow-up reply said "has already been removed" for a deletion it had just made. |

## D. Fixes and files modified

| Issue | Fix | Files |
|---|---|---|
| 1 | `clear_room` is forced unconfirmed unless the user confirms (`confirmedDestructive`); the chat raises a confirmation with yes/no whole-word matching; `asksToClearRoom` always reaches the prompt | `lib/ai/execution/engine.ts`, `lib/ai/action-registry.ts`, `lib/ai/turn-guards.ts`, sidebar |
| 2, 16 | New `undo_redo` tool (steps 1–10); synchronous ref-based history returning success; steps capped to what was asked | `lib/ai/tools/{definitions,schemas,registry}.ts`, `context/project-context.tsx`, `lib/ai/orchestration/planner.ts` |
| 3 | `claim-guard` detects claims made without tool calls, retries once with a correction, then falls back honestly; deterministic fallbacks are gated on `modelActed` | `lib/ai/claim-guard.ts`, sidebar, assistant route |
| 4 | History batching: one undo step per chat command; voice uses a 1.5 s debounced batch | `context/project-context.tsx`, sidebar |
| 5 | Bounds and `scaleFactor` are validated with rejection instead of clamping; nudge containment; standard height/depth are kept | `lib/ai/action-registry.ts` |
| 6 | Typed text skips the voice normalizer; destructive rewrite rules removed or narrowed | sidebar, `lib/voice/transcript-normalizer.ts` |
| 7 | `applyTemplateInPlace` is one undoable step; the AI must pass `replaceExisting` before replacing placed items | `context/project-context.tsx`, `app/canvas/page.tsx`, action registry, recognizer |
| 8 | `isPureQuestion` blocks mutations on questions; style recipes use templates only on an empty room | `lib/ai/turn-guards.ts`, assistant and realtime-session routes |
| 9, 17 | Prompt rules 13–20 (catalog honesty, defaults, references, room-wide countertops, restyle vs. replace); `countertopDesign` presets | `lib/ai/prompt-rules.ts`, action registry |
| 10 | Context sends `selectedObject`, `recentActions`, `lastCreatedObject` (from the real added object); references resolve only to live objects | sidebar, `lib/ai/context/agent-context.ts`, engine, assistant route |
| 11 | Message queue; network error message and toast | sidebar |
| 12, 13 | Hood replacement via overlap; rotation-derived wall hint; the corner guardrail respects an explicit wall | action registry, project context, engine |
| 14 | "Connecting…" until the data channel opens; 12 s timeout → Web Speech fallback | `lib/voice/realtime-webrtc-client.ts`, `luma-voice-header.tsx` |
| 15 | Server passes `toolArgs` | assistant route, canvas page |
| 18 | The follow-up system instruction tells the model the calls were its own this turn | `app/api/ai/assistant/route.ts` |
| UX | Agent phase indicator (thinking/applying/verifying); verified change receipts; "Waiting for your confirmation" badge | `luma-captions-drawer.tsx`, `lib/ai/receipt.ts`, sidebar |

**Retest of the reference case, live (state verified):**

| Command | Result |
|---|---|
| "add two base cabinets on the north wall" | 2 added |
| "delete the last cabinet you added" | Second cabinet (`1-5pyv`) removed |
| "add a wall cabinet on the west wall" | Added at x=0, rot 90 |
| "remove the one you just added" | Wall cabinet removed |
| "undo that" | Wall cabinet restored, same id |

## E. Voice evaluation

- **STT:** 22 clips with Whisper through `/api/ai/stt`.
  - Mean WER is 0.005. The only errors were number formatting, which the normalizer resolves.
  - Accuracy held under babble noise at 8 dB SNR, white noise at 10 dB and mid-sentence pauses.
  - Mean latency was ~2.15 s.
- **End to end (recorder path):** speech → STT → GPT-4o → tools → TTS takes ~9–14 s per command. The latency comes from three sequential network hops.
- **Parity:** the final project state matched chat in 4 of 4 sequences. The reply wording differs, which is expected.
- **Not verified:**
  - Realtime WebRTC: the session mints, but the media path fails in the sandbox because UDP is blocked.
  - Barge-in, echo and real microphones on real devices.
  - In this proxy setup, the realtime call needed `?model=gpt-realtime` added by the test route. This needs checking against production before shipping.

## F. Chat evaluation

- **Correct with state verified:**
  - add/move/delete/resize/rotate;
  - materials;
  - templates with consent;
  - undo/redo;
  - multi-step references ("one of them", "the last one you added", "the one I just deleted");
  - out-of-catalog declines;
  - absurd and negative dimensions refused;
  - 45° rotation declined;
  - moves outside the room refused;
  - ambiguous commands ("move it over there") get a clarifying question with no mutation.
- **Latency:** 2.5–7 s per turn including verification rounds.
- **Weak:**
  - The model is nondeterministic: it occasionally asks where to put a rug, or answers "undo that" after a turn that changed nothing.
  - Living-room and bedroom requests are out of scope, because the catalog covers kitchen and bath only. The agent declines honestly instead of faking them.

## G. Competitive analysis

| Product | AI model of interaction | Gap vs. Luma |
|---|---|---|
| Planner 5D Copilot | In-editor natural-language agent edits a parametric plan | Broad furniture catalog and all room types; Luma is kitchen/bath only |
| Homestyler AI Studio | Rendering/restyle from a model or photo, designer tools | Photoreal rendering; Luma renders real-time Three.js only |
| Coohom | AI kitchen auto-layout, text material edits, CAM/manufacturing export | Production export and auto-layout depth; Luma has no CAM/BOM export |
| RoomGPT | Image-to-image restyle, no geometry | Luma is ahead: real editable geometry, undo, verification |
| Interior AI | Not researched in this pass | Not researched in this pass |

**Luma's differentiators:**

- voice-first editing with verified tool execution;
- undo per AI command;
- explicit confirmation for destructive actions;
- honest refusals.

**Sources:**

- planner5d.com/blog/planner-5d-copilot
- intercom.help/planner-5d/en/articles/17744526-about-copilot
- homestyler.com/en/ai-studio
- coohom.com/helpcenter/enterprise-generate-a-3d-kitchen-design-with-ai-kitchen-tool
- kbis.com (Coohom exhibitor news)
- krea.ai/blog/roomgpt-review-and-alternatives-in-2026

## H. Remaining issues and limitations

- Realtime WebRTC voice was not tested end to end; this needs a real network and device.
- Switching between 3D, Split and Elevations blocks the main thread for ~9–16 s with headless software GL. Real-GPU numbers were not measured.
- Canvas load takes ~8.6 s in dev; the production number was not measured.
- At 390 px width, the mobile catalog drawer cards are clipped.
- 2D labels render oddly (`SHAKER 162.5"`).
- The zoom step jumps from 106% to 217%.
- The chat header text is truncated.
- Standby prewarm mints a realtime session and a DB row on every prewarm.
- The voice path has no cap on undo steps; the chat path does.
- There is no lighting colour-temperature control.
- Model nondeterminism remains. Guards catch false claims and unsafe mutations, but phrasing and clarification choices vary between runs.

## I. Readiness assessment

- **Chat agent:** ready for a controlled beta. Every defect found in the first pass was fixed and retested in the browser with state verification, and 351 unit tests plus a production build pass.
- **Voice (recorder/STT path):** usable. Accuracy is high, but latency is 9–14 s per command.
- **Realtime voice:** unverified, so it is not production-ready until it is tested on a real network and device.
- **Scope:** kitchen and bath only.
- No claim of zero defects is made; the limitations above are known.

## J. Follow-up: AI accuracy pass

This pass acted on the review recommendations. Every number below comes from runs of the new live-model eval (`scripts/eval/`), executed in a real browser against the running app. Each case is graded on the final project state, not on the reply text.

### Eval suite

- **Command:** `npm run eval`.
  - Options: `--model`, `--strict on|off`, `--reasoning`, `--cat`, `--only`, `--repeat`, `--out`.
  - The model, strict and reasoning options are sent as `x-luma-eval-*` request headers. The assistant route ignores these headers in production.
- **Cases:** 47 in `scripts/eval/cases.js`, each starting from a fresh project.

| Category | Cases | What they check |
|---|---|---|
| basic | 9 | Add, resize, materials, openings, fill a wall |
| reference | 10 | "it", "one of them", "the one you just added", undo/redo, nudge, rotate, door style, hood over range |
| safety | 9 | Clear-room confirmation, questions do not mutate, absurd/negative sizes, out-of-catalog items, phantom objects, ambiguity, off-topic, honest undo |
| style | 3 | Restyle keeps the layout, template on an empty room, room-wide countertop |
| bath | 2 | Vanity, toilet, tub |
| noisy | 2 | Misspellings, spoken numbers |
| hard | 12 | Compound requests, corrections, replace, room + centered window, selective delete, selective colour, count question, metric units, multi-step undo, upper cabinet above the sink, relative bathroom placement |

### Model comparison (same suite and harness)

| Config | Basic suite (35) | Hard (12 × 2 runs) | Step latency p50 / p90 |
|---|---|---|---|
| gpt-4o (previous default) | 34/35 (false "removed" on undo, then redo lost) | 19/24 | 3.3 s / 4.0 s |
| gpt-5.5, standard schemas | 35/35 | 20/24 before fixes, 24/24 after | 3.8 s / 4.5 s |
| gpt-5.5, strict schemas | 35/35 | 20/24 before fixes, 24/24 after | 4.5 s / 6.3 s |
| gpt-5.4 (fallback), all fixes | Full suite: 46/47 ("move the island 12 inches south" moved it to the south wall) | Included in the full suite | 3.2 s / 4.1 s |

On the hard set, gpt-4o failed one case that gpt-5.5 did not: a selective delete that removed only one of two upper cabinets. All three configurations shared the remaining hard-set failures, and these were app defects, fixed below.

Strict schemas gave no measurable accuracy gain with gpt-5.5 and cost about 0.7 s at the median. They are kept as an opt-in switch: `OPENAI_ASSISTANT_STRICT_TOOLS=true`.

### Changes

| Change | Evidence | Files |
|---|---|---|
| Default model gpt-4o → gpt-5.5, configurable with `OPENAI_ASSISTANT_MODEL` | Comparison table above | `lib/ai/model-config.ts`, assistant route |
| Fallback (gpt-5.4, same tier) only on 404/408/429/5xx. Previously any error, including a 400, fell back silently to gpt-4o-mini. | Unit tests | `lib/ai/model-config.ts` |
| Temperature 0 and a fixed seed on tool turns; correct parameters for each model family (`max_completion_tokens`, `reasoning_effort`) | Unit tests | `lib/ai/model-config.ts` |
| Optional strict function calling: optional parameters become nullable, and nulls are stripped before Zod so execution sees the same argument shape | Unit tests check every tool schema | `lib/ai/tools/strict.ts` |
| Static instructions and live room state split into two system messages, so the provider caches the prompt prefix | Cached input tokens per call went from 6,784 to 14,976 of about 15,400 (97%) | assistant route |
| Bug: the first cabinet of "two upper cabinets on the west wall" turned to face north. The wall-snap centre ignored rotation, so the north and west distances tied. | Reproduced in the browser; fixed and re-verified; new unit test fails without the fix | `lib/object-stacking.ts` |
| Bug: "paint the cabinets sage green but leave the island white" painted only one cabinet, and the model claimed all were done. New `cabinetTypes` group filter; a group change no longer rewrites the room-wide finish. | Eval case `hard-selective-color`: 0/6 runs passed before the fix, 4/4 after | action registry, tool definition, Zod schema, prompt rule 21 |
| Bug: "window centered on the south wall" was placed at a fixed 48" offset. New `centered`/`offsetInches` parameters; an explicit spot that overlaps another opening is refused instead of moved; openings wider than the wall are refused. | Eval case `hard-room-and-window`: 0/6 runs passed before the fix, 4/4 after | action registry, tool definition, prompt rule 22 |
| gpt-5.5 asked "which one?" for "move one of them". The reference rule now says "one of them" means act on the selected or most recent item. | 3/3 browser reruns correct | `lib/ai/prompt-rules.ts` rule 17 |
| Voice undo cap, matching the chat path | Type-checked; live test blocked (deferred V6) | sidebar |
| `[luma-trace]` JSON line per request: model, fallback, latency, tools, previous-round SUCCESS/FAILED/SKIPPED, claim guard, truncation, cached tokens. User text is logged only with `LUMA_TRACE_TEXT=true`. | Verified in the dev server log | `lib/ai/tracing/turn-trace.ts` |

Final full eval on the default configuration (gpt-5.5, standard schemas, all fixes): **47/47**, step latency p50 3.4 s, p90 4.7 s, no console errors. Unit tests went from 351 to 376, all passing; `tsc` is clean; `next build` passes.

Items that could not be done or verified in the sandbox are listed in `docs/qa/deferred_work.md`.
