# CP032 — Aragi Creative: cinematic production workflow

This integrates the approved Aragi mockup into the existing local application. Dramasaku is outside this change. The six workflow stages and existing navigation remain in place.

## Operator flow

1. Run `npm install --ignore-scripts`, then `npm run console:start` with Node.js 22 or newer. Install FFmpeg/FFprobe for actual media inspection and local editing. Open the loopback URL printed by the launcher and sign in.
2. In **Workflow → Cerita**, enter a brief or import a supported document. Set the seven production groups: Mood & Style Visual, Dramaturgi Acting, Lighting, Color grading, camera/lens, audio/pronunciation, and movement approach. These are project defaults; each shot can override them.
3. Choose the visual medium, rendering and genre separately. **Live action always enforces Realism / Photorealistic**, including human identity, anatomy, skin, material and temporal consistency clauses. Fantasy is a genre and can still be live action. 3D animation has independent stylized/photorealistic CGI choices.
4. Select **Single Shot Clip**, **Multishot Clip** or **Disesuaikan Otomatis Clip** and a planning cap of 4–30 seconds. Mapping still exposes every shot. Multishot combines consecutive shots in the same scene; auto proposes at most two compatible locked-camera shots. Concurrent FULL/TRIPLE panels stay separate. Nothing truncates a shot to fit a provider.
5. Run local mapping for a structural draft, or explicitly approve the paid AIIDE text analysis. Local mapping is a heuristic, not a generated screenplay or automatic proof of story quality. The AIIDE analysis receives the selected profile, realism, grading instructions, geometry, camera vocabulary and clip format.
6. In **Aset**, use the single upload area for images, MP3 or video. Review suggested mappings from file names. Assign each reference to a requirement and/or project, scene or shot scope. An environment master represents spatial geometry: enter openings, routes, fixed anchors, axis and any known scale. Detaching a reference keeps its physical file in the existing asset library.
7. In **Rencana / Review**, direct each shot: story function, size, framing, angle, movement, attention, motivation, movement timing, start/prop/hand/end state and performance notes. View the illustrative composition/axis diagram or three direction alternatives. A locked shot retains its production-look snapshot when project defaults change; unlock it before changing its direction.
8. Complete the user-defined ten QC criteria with evidence and hard-goal checks. A score is not evidence of actual generated-video quality. Playback-dependent criteria still require inspection. Changes invalidate approval.
9. In **Final prompt**, inspect the full structured prompt, the provider prompt and exact reference manifest. Tags are assigned from actual ordered files as `@Image 1`, `@Audio 1`, `@Video 1`; voice references are associated with named speakers. Missing references and unbound tags block dispatch.
10. Copy the prompts, transfer a clip to **Buat Video**, or explicitly confirm **one** paid clip from Workflow. Transfer and local contract checks do not generate. Existing provider activation, approval, entitlement, public reference URLs and cost consent still apply. Results use the existing task polling, preview and download flow.

## Boundaries

- This change does not enable paid providers by default, spend credits, test a real key or deploy an online application.
- Planning permits 4–30 seconds, while the selected AIIDE contract can be narrower. Existing verified model limits and the 4,000-character provider prompt cap are preserved. Overlong prompts are reported, never silently sliced. Detailed multishot prompts may require shorter clips or more concise direction before dispatch.
- Local files are not public provider URLs. A local asset and its public URL must represent the same media; the existing URL binding/validation remains required.
- Per clip: at most ten images; MP3/audio and video each total at most thirty seconds; audio/video reference files at most five MiB each. Model-specific constraints can be stricter.
- Forty-two normalized camera techniques inform movement, framing, angle, lens and focus controls; the diagram illustrates intent and does not predict a provider result. Visual example thumbnails were extracted from the user-supplied `visual-styles.mp4`.
- Twenty-five ARAGI FL grading recipes are included: C01–C03 retain LOCKED status, the other twenty-two retain REVIEW status. Swatches illustrate palette only. Recipe provenance is retained in source code rather than adding a knowledge menu.
- Team project packages now use backward-compatible version 2 when workflow state is included. Profiles, shot direction, geometry and reference media transfer with remapped IDs; secrets, provider URL bindings, dispatch jobs, source document originals and sender QC approval do not transfer. Accepted brief text remains in the workflow. Recipients review their own imported project.

## Implementation and validation

`packages/workflow` is the shared browser/server compiler. Backend dispatch recompiles the same clip template and validates current media and approval; UI text is not trusted as an alternate payload. Revision checks and durable submission claims protect against duplicate sends.

Run `npm test` for core, persistence, package, mocked provider and HTTP coverage. PostgreSQL integration tests require the CI database environment. Browser QA uses an isolated local server with provider network functions replaced by throwing stubs; no production vault or API key is used.

Source references: [AIShotStudio camera techniques](https://aishotstudio.com/42-camera-movements-ai-prompts/), [Cinematique](https://vvsvs.pro/cinematique), [Atlas Cloud Seedance prompt taxonomy](https://www.atlascloud.ai/prompts-hub/seedance-2-5-prompt), and the user-selected ARAGI FL recipe archive (individual provenance is recorded in `packages/workflow/src/grades.mjs`).
