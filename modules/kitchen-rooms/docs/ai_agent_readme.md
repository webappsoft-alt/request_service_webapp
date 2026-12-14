# Luma AI Agent - Implementation README

**Scope:** RS Remodeling AI in the Kitchen Rooms studio  
**Last checked:** 2026-12-11  
**Purpose:** Describe the behavior implemented in the repository, including voice input, speech timing, tools, output audio, limits, and troubleshooting. This is an as-built guide, not a latency or accuracy guarantee.

> The older `voice_engine_specification.md` contains design targets and settings that no longer match the live code. Use this README for current implementation details.

## At a glance

The primary live voice agent is a browser WebRTC client connected directly to the OpenAI Realtime API. The backend creates an ephemeral session secret and supplies the model instructions, tools, speech recognition settings, and voice settings. The browser sends microphone audio to Realtime, receives transcripts and audio, and executes tool calls against the live studio.

```text
Microphone
  -> browser echo cancellation / noise suppression / automatic gain control
  -> WebRTC audio to OpenAI Realtime
  -> English transcription + turn detection
  -> finalized transcript goes to the same assistant model and tool pipeline used by chat
  -> browser validates/runs the selected tool against the current studio state
  -> verified assistant reply returns to Realtime for spoken playback
  -> streamed Realtime audio + transcript captions
```

For the primary voice path, speech recognition and speech generation happen inside the Realtime session. Finalized transcripts are sent through the same assistant model and tool execution path used by chat, so voice and chat share the assistant's reasoning model and tool authority. The separate `/ai/stt` and `/ai/tts` endpoints support recorded voice messages and non-Realtime/fallback speech; they are not the normal live WebRTC audio path.

## Components and source map

| Component | Location | Responsibility |
| --- | --- | --- |
| Voice UI, lifecycle, fallback handling, tool callback | `components/studio/ai-design-assistant-sidebar.tsx` | Starts/stops voice, captions, session setup, fallback recognition, UI actions |
| WebRTC client | `lib/voice/realtime-webrtc-client.ts` | Microphone, data channel events, transcripts, VAD coordination, tool results, playback lifecycle, interruption |
| VAD and interruption rules | `lib/voice/barge-in.ts` | Timing constants, local speech detector, echo/noise/transcript filters |
| Realtime session endpoint | `backend/src/modules/kitchenRooms/api/ai/realtime-session/route.ts` | Ephemeral key, model session settings, system prompt, project context, tool definitions |
| Function tool schemas (mirrored copies) | `web/modules/kitchen-rooms/lib/ai/tools/definitions.ts`, `backend/src/modules/kitchenRooms/lib/ai/tools/definitions.ts` | Tool names, descriptions, argument schemas, catalog categories; the Realtime endpoint loads the backend copy |
| Tool validation and dispatch | `lib/ai/tools/registry.ts`, `lib/ai/execution/engine.ts`, `lib/ai/action-registry.ts` | Schema validation, safety checks, execution, result verification |
| Shared behavior prompt | `lib/ai/prompt-rules.ts` and backend copy | Intent rules, supported capabilities, catalog and safety instructions |
| Text assistant endpoint | `backend/src/modules/kitchenRooms/api/ai/assistant/route.ts` | Non-Realtime model and chat tool-call path |
| Recorded-clip transcription | `backend/src/modules/kitchenRooms/api/ai/stt/route.ts` | Whisper transcription for uploaded/recorded voice clips |
| Non-Realtime speech synthesis | `backend/src/modules/kitchenRooms/api/ai/tts/route.ts` | Full-file TTS fallback for text replies |
| One-session/one-playback coordination | `lib/voice/voice-coordinator.ts` | Prevents overlapping voice clients and competing audio |

The backend module is mounted below `/api/kitchen-rooms`; for example, the Realtime endpoint is `/api/kitchen-rooms/ai/realtime-session`.

## Models and audio paths

### Primary live voice

| Stage | Current configuration |
| --- | --- |
| Voice audio session | `gpt-realtime` by default; the endpoint tries `gpt-4o-realtime-preview` if session creation fails for a non-authentication error. It handles the live audio session and speaks replies prepared by the assistant pipeline. |
| Input transcription | `gpt-4o-transcribe`, language `en` |
| Input noise reduction | Realtime `near_field`, tuned for a microphone close to the user |
| Output voice | `coral` |
| Output rate | `0.95` |
| Transport | WebRTC audio plus an `oai-events` data channel |

The application does not set a fixed audio codec or sample rate in its WebRTC code; the negotiated Realtime transport handles that.

The backend keeps the permanent OpenAI API key. It returns an ephemeral client secret to the browser. The secret is configured to expire after 1,800 seconds. Session initialization also includes current room/project state, the active shelf and selected object, the active generated image, and up to 12 recent project messages when available. The history lookup is capped at a 400 ms wait so a slow history query does not hold session creation indefinitely.

### Text chat and voice fallbacks

| Path | Recognition/generation | Behavior |
| --- | --- | --- |
| Chat and finalized live-voice reasoning | Chat model defaults to `gpt-5.5`, with `gpt-5.4` as its default availability fallback | Model selection can be overridden with the assistant environment variables described below. |
| Recorded voice message | `/ai/stt` uses `whisper-1`, English, plus an interior-design vocabulary prompt | The transcript is normalized, shown in chat, and sent through the text assistant path. Empty/noisy results are not treated as commands. |
| Non-Realtime assistant speech | `/ai/tts` first uses `gpt-4o-mini-tts` with `coral`; if that request fails it tries `tts-1` (`nova` when the requested voice is `coral`) | The endpoint returns a complete audio file; the browser waits for it, then plays it. |
| Last-resort browser speech | Browser `SpeechSynthesis` | English-US, rate `1.05`, pitch `1.0`, preferring a natural English system voice where one is available. |
| Continuous browser recognition fallback | `SpeechRecognition` / `webkitSpeechRecognition` when available | Used if WebRTC is unavailable/disconnected and during reconnection. Browser support and accuracy vary. |

The browser fallback recognizer is configured for continuous `en-US` recognition with interim results. Interim text is shown as a caption only; actions are dispatched only after a finalized browser recognition result. This avoids treating a partial phrase or silence during an unfinished phrase as authorization.

In the browser fallback, assistant speech is stopped only after a finalized user transcript, and short-noise and assistant-echo filters still apply. The browser API cannot identify speakers, so background speech may still be mistaken for the user.

## How a live voice turn works

1. The sidebar requests microphone permission with echo cancellation, noise suppression, and automatic gain control enabled.
2. The browser obtains or reuses a Realtime session secret, negotiates WebRTC, and waits for the event data channel to open before reporting the voice session ready.
3. Realtime streams the audio transcription event to the browser. The client rejects empty/filler transcripts, known transcription hallucinations, echoes of the assistant, and prompt echoes.
4. The client accepts the complete recognized turn, increments its turn ID, updates captions/chat history, and suppresses Realtime's independent response so two models cannot answer or execute the same command.
5. The finalized transcript is sent through the same `/ai/assistant` model, prompt, tool selection, validation, and verification path used by chat. The chat assistant model (`gpt-5.5` by default) handles voice intent and tool selection; `gpt-realtime` handles the live audio session and spoken rendering.
6. The shared tool engine validates arguments, applies intent and safety rules, dispatches through studio callbacks, and checks results against current room state where supported.
7. The verified assistant reply is sent to Realtime with tool calling disabled. Realtime speaks it, and its actual speech transcript is used for captions and chat history.
8. A newer user turn supersedes pending older non-image actions. Image generation is acknowledged as pending and continues in the background without holding the next voice turn; its completion or failure is reported when it finishes.

Opening a visual catalog shelf is treated as the visible action; the voice agent is instructed not to announce that it will open the shelf or redundantly narrate the visible result.

Voice tool execution is checked against the raw, finalized transcript for the current turn. Questions, hypotheticals, and preferences do not authorize a room mutation; catalog calls must match the spoken category. Unclear categories are refused for clarification rather than silently rewritten. System context updates cannot call tools.

## Turn detection and pause timings

These are configured timings, not guaranteed end-to-end response times. Model latency, network quality, microphone hardware, browser behavior, and tool execution add time.

### While the assistant is silent

The Realtime session uses server VAD with:

| Setting | Value | Meaning |
| --- | ---: | --- |
| `threshold` | `0.65` | Server speech-detection sensitivity |
| `prefix_padding_ms` | `500` ms | Audio retained before detected speech; this is look-back, not an added pause |
| `silence_duration_ms` | `1500` ms | Silence required before server VAD ends a turn |
| `create_response` | `false` | Client waits for a transcript and decides whether to request a response |
| `interrupt_response` | `false` | Interruption is decided by the client rather than automatic server VAD |

In the ordinary idle path, expect roughly 1.5 seconds of silence after speech before VAD marks the audio turn ended, followed by transcription/model/network time. A pause shorter than this should remain part of the same turn, but actual endpointing can still be affected by the recognition service.

### While the assistant is speaking

To avoid server VAD clearing the assistant's outgoing audio on every acoustic onset, the client switches input turn detection to manual mode while the assistant is speaking or audio is pending. A local microphone-level detector then:

- Samples the microphone about every 30 ms.
- Requires about 180 ms of sustained sound above an adaptive noise floor (at least a 12 dB rise, with a -55 dBFS minimum).
- Lowers assistant playback to 35% while the possible interruption is checked.
- Ends a detected segment after about 1,200 ms below its hang threshold.
- Ignores detected segments shorter than 200 ms.
- Commits the segment for transcription; if no transcript arrives within 2,500 ms, the unknown audio is deleted and is not used as a command.

The transcript and current assistant transcript are then checked to decide whether to interrupt. If the transcript matches the control/question/design heuristics and is not classified as assistant echo, playback is canceled and the output buffer is cleared. If it looks like filler, a known hallucination, or the assistant's own echo, the audio item is discarded and playback resumes.

The 2,500 ms value is a transcript deadline, not a deliberate wait applied to every clear turn: an earlier transcript is handled as soon as it arrives.

### Startup and image generation

- Session-secret creation has an 8-second request timeout.
- If the WebRTC data channel does not open within 12 seconds, the client reports an error and can use the browser recognition fallback.
- In the browser fallback, reconnect attempts are spaced at 2, 4, and 6 seconds.
- Image generation starts only when the assistant issues an authorized generation tool call for the current user turn. There is no timer-based fallback that can initiate an operation independently.

## Voice style and response policy

The live Realtime voice is `coral` at `0.95` speed. The system prompt requests warm, calm, natural American English, contractions, a comfortable pace, and brief pauses only between complete thoughts. The normal spoken response is intended to be concise (usually one short sentence), with no opening greeting before the user speaks. The tool result—not the model's intention—is the source of truth for claims that an action succeeded.

The non-Realtime TTS path uses its own voice/rate settings as listed above. It is not identical to live WebRTC delivery, and the browser synthesis fallback may sound different depending on the installed operating-system voices.

## Tools available to the agent

Chat and Realtime schemas are projections of the same canonical `LUMA_TOOLS` list. Normal finalized voice turns use the chat assistant's tool selection and the same browser execution engine as chat. The Realtime session still receives the Realtime-formatted schemas, but user-turn responses are suppressed and externally prepared replies are spoken with tool calling disabled. The current list has 23 tools:

| Tool | Purpose |
| --- | --- |
| `apply_kitchen_layout` | Apply a kitchen layout preset. |
| `create_or_resize_room` | Set room width/length/height or enclose the room with perimeter walls. |
| `add_suite_preset` | Place a preconfigured kitchen or bathroom suite. |
| `add_catalog_object` | Place supported catalog objects, optionally on a wall, in a corner, or on an existing surface. |
| `move_object` | Move, resize, rotate, or place an existing object on a surface/corner. |
| `arrange_table_seating` | Place/rearrange chairs around an existing dining table. |
| `select_object` | Select an existing room object. |
| `customize_object` | Change supported item properties such as finishes, cabinet style, hardware, fixtures, or dimensions. |
| `add_wall_opening` | Add a door or window opening. |
| `manage_opening` | Move, resize, or delete a door/window opening. |
| `toggle_wall` | Turn a perimeter wall on or off. |
| `apply_materials_palette` | Apply supported wall, floor, ceiling, countertop, and cabinet materials/colors. |
| `set_viewport_mode` | Switch the studio viewport between supported modes. |
| `set_3d_camera` | Move/adjust the 3D camera. |
| `show_catalog_shelf` | Open the visual catalog drawer for a requested category. |
| `apply_template` | Apply a curated room template; replacing a populated room is guarded. |
| `navigate_studio_tab` | Switch to a supported studio tab. |
| `clear_room` | Request a room clear through the app's confirmation flow. |
| `undo_redo` | Use the editor's undo/redo history. |
| `delete_object` | Delete supported placed objects, usually by exact object ID. |
| `validate_design` | Check design clearances, collisions, openings, and dimensional bounds. |
| `generate_design_image` | Generate or edit custom design images (up to four images per request). |
| `apply_generated_image` | Save an active generated image or apply it to a supported surface/object. |

### Execution and safety

Tool schemas are validated before dispatch. The execution engine resolves supported aliases and room context, applies browse-versus-place guards, duplicate suppression and destructive-action rules, then executes through the studio callbacks. Results are returned to the model and verified against live state where the tool supports verification.

- A catalog browse request opens a shelf; it does not place an object.
- The model is instructed to use existing catalog IDs/options for catalog placement and to report unavailable items instead of claiming unsupported work.
- Custom generated images are separate from catalog items. They must be generated and then explicitly applied/saved to affect the room.
- Clearing the room requires the app's confirmation flow; a model tool call alone does not clear it.
- If a tool is absent, its schema rejects the request, or the studio cannot perform it, the agent cannot reliably make that change. It should report the limitation or ask a short clarification when required rather than claim success.
- The agent is scoped to the studio's supported kitchen/bathroom design, catalog, image-generation, and navigation operations. It is not a general controller for arbitrary external services or devices.

## Noise, interruption, and known limitations

The microphone path requests browser echo cancellation, noise suppression, automatic gain control, and Realtime near-field noise reduction. This is intended for a user speaking near a desktop or laptop microphone; it may be less suitable if the microphone is several feet away. The implementation filters filler, empty/noisy transcripts, known transcription hallucinations, assistant echo, and some prompt echoes. While the assistant is speaking, recognized text is also checked before canceling playback.

These protections do not provide speaker identification. VAD can detect speech but cannot tell whether it came from the user, a TV, or another person. The app uses transcript content and overlap with the assistant's recent words as heuristics. Background speech that resembles a command can still be mistaken for the user, and very quiet/far-away speech can still be missed. Microphone selection, OS input gain, browser permissions, room acoustics, network quality, and transcription errors all affect results.

No end-to-end transcription accuracy, interruption latency, or first-audio SLA is guaranteed by the source code. The voice tests simulate WebRTC events; they do not prove audibility or recognition quality on a user's physical device.

## Troubleshooting

1. **No transcript or no response:** Check browser microphone permission and selected input device; confirm the UI reaches `connected`; inspect the browser console and the `/ai/realtime-session` request. The client waits for the data channel to open and reports connection errors instead of treating an SDP answer alone as ready.
2. **The wrong words appear:** Check the live caption before investigating tool selection. Live input uses `gpt-4o-transcribe` in English; recorded clips use `whisper-1`. Check microphone distance/gain and background sound. The app intentionally does not send a vocabulary prompt to the live transcriber because testing found that prompt echoes could be mistaken for speech.
3. **A short pause ends a sentence:** Confirm the deployed session uses `silence_duration_ms: 1500` and that the browser is on the Realtime path. In the browser fallback, interim results are captions only and do not dispatch actions.
4. **Background speech interrupts:** While live speech is playing, inspect the detected segment, transcript, assistant transcript, and `shouldInterruptFor()` decision. The detector cannot identify speakers; a semantically command-like background transcript may pass the heuristic.
5. **The transcript is correct but the room action is wrong:** Inspect the tool name/arguments, originating response/turn ID, current live workspace state, validation result, and returned tool result. Check that the exact requested catalog category exists and that the model used the right browse/add/generate operation.
6. **Live voice is unavailable:** Check permission and network/WebRTC connectivity. Browser recognition and synthesis are fallbacks, not equivalent replacements for the Realtime path; support depends on the browser and operating system.

## Configuration and validation

The backend reads `KITCHEN_OPENAI_API_KEY`, falling back to `OPENAI_API_KEY`. The chat model can be configured with `OPENAI_ASSISTANT_MODEL`, `OPENAI_ASSISTANT_FALLBACK_MODEL`, `OPENAI_ASSISTANT_REASONING_EFFORT`, and `OPENAI_ASSISTANT_STRICT_TOOLS`. The live Realtime model, transcription model, voice, and rate are currently configured in the Realtime session route.

Useful checks from the `web` directory:

```powershell
npm run typecheck
npm run test:kitchen-rooms -- modules/kitchen-rooms/lib/voice/__tests__/single-voice.test.ts modules/kitchen-rooms/lib/voice/__tests__/barge-in.test.ts
npm run test:kitchen-rooms
```

The voice regression tests cover single-session behavior, turn superseding, stale response/tool events, background image generation, playback completion, explicit tool authorization, transcript ambiguity, and interruption policy. The prompt-copy parity test checks that the shared listening rules remain aligned between frontend and backend.
