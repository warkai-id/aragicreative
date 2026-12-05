# CP034 — Image generation and mini Motion Control workspace

Scope: Aragi Creative local console. Dramasaku and Studio Film are outside this checkpoint. Studio Suara retains its TTS function and existing capability gates.

## Studio Gambar

1. Start the local console and sign in. Image and text calls use only the **Teks & Gambar** key group. Video uses only the **Video** group. There is no cross-group fallback. Credentials remain encrypted.
2. Click **Periksa API gambar**. The initial supported image contract is **gpt-image-2** at **1024 × 1024**, one output per request. The key's current model catalog must contain that exact model. Other catalog image models are not advertised as supported until their request and response contracts are implemented.
3. Enter a prompt, select shot size/framing/angle and attach zero to ten local reference images. Keep the total reference payload at or below 20 MiB. Import normalization and per-file limits from CP033 still apply.
4. Click **Hasilkan Gambar** and confirm the named account/model and provider charges. Text-only requests use JSON `/v1/images/generations`; references use multipart `/v1/images/edits`, with actual local file bytes in attachment order. Image references do not require public URLs in this contract.
5. The page polls the local job record while the synchronous provider call runs in the backend. Success displays the image and **Unduh gambar**, stores it in Aset, and allows attaching the result for another variation or video. Actual returned dimensions are reported separately from requested size.
6. Saving a draft still makes no provider request. Draft direction and references remain portable in team project packages.

Dispatch includes a request hash, selected account, project ID, consent and idempotency token. The backend saves intent before a paid POST. It never retries an uncertain POST automatically. After a timeout or interruption, inspect the AIIDE account log before creating another request. A result already received can be archived/downloaded again without generating again. A restart recovers local result files or already archived assets. Incomplete private staging files expire after 72 hours; saved master references follow the existing project-master retention policy.

The implementation requests `b64_json`, validates image signatures/dimensions, then saves a local image. If a provider returns a URL instead, downloads use exact approved HTTPS hosts, no redirects, no forwarded API credential and bounded bytes. Unknown result hosts appear as download pending. Review a real result host before adding it to `ARAGI_IMAGE_MEDIA_HOSTS` and use **Ambil hasil yang sama**; do not generate again merely because a download is pending.

## Studio Gerak

The existing menu now owns its prompt, inputs, settings, generation, history, video preview and download. It no longer serves only as a link to Buat Video.

- **Gerak Kamera:** one character/start image plus a Workflow camera technique and action/continuity direction. Uses the existing AIIDE image-to-video contract. Camera names remain prompt instructions, not guaranteed physical controls.
- **Referensi Gerak:** one character image and a driving video, with environment preference and camera direction. Uses the existing AIIDE multimodal reference contract. This guides motion/tempo/staging; it does not claim exact pose/performance replication.
- **Kontrol Karakter:** prepares the character image, motion video, scene preference and draft. Generation is disabled in the UI **and rejected by the server** because no dedicated motion-transfer provider contract is verified in this integration. This follows the user's selected fallback. It is not silently routed to generic image-to-video.

For the first two modes, select a model available to the AIIDE Video key. Duration, resolution, ratio, reference dimensions and video limits come from the current model contract. Current Seedance profiles permit reference videos of 2–15 seconds, at most 5 MiB per file. These may be narrower than future models. Do not silently stretch/trim video or invent entitlement.

Local Motion media must be paired with public HTTPS URLs or provider asset IDs for the same files before AIIDE submission. The API must be able to read those references. Public URL binding does not upload the local bytes. Image generation has a separate multipart upload contract described above.

Generate confirms one paid video, uses the established durable video engine, and marks jobs as `motion_camera` or `motion_reference`. Results appear in the corresponding Motion mode. Existing video-provider limits and duplicate/uncertain-submission protections remain active. Motion drafts preserve their input media and remap IDs when shared through team packages.

## Header

The sidebar retains only the original Aragi logo. The header wordmark now displays **ARAGI STUDIO on one line**, retaining its white/sky colors and typography.

## Validation and boundaries

- Local suite: 283 tests, 281 pass, zero failures, two PostgreSQL cases require the CI database environment.
- New tests cover JSON/multipart image dispatch, actual reference bytes, receiving/decoding/archiving/downloading image fixtures, request/account/project guards, duplicate prevention, restart recovery, private staging expiry, image-only key catalogs, and unsupported result host rejection.
- HTTP tests cover direct Motion camera and image+video reference dispatch, local preview with zero POSTs, generated-video ingestion, and server rejection of dedicated character transfer. Portable Motion drafts retain the correct reference IDs and project-master retention.
- Isolated browser QA used injected provider functions: two image requests (text then reference) and one Motion camera request. All were mocks; no production vault/key or real provider generation was used. Browser QA verified result links, reattachment, draft restoration, Motion mode controls and dedicated-mode disabling. Browser access became unavailable before the remaining responsive and final playback checks; do not claim those browser checks as completed. The fixture's original MPEG-4 codec was unsupported by that browser; HTTP/media tests passed, and a separate H.264 fixture was prepared for a later browser playback check.
- Mock media proves application plumbing only, not real AI quality, model availability/balance, actual-motion fidelity, or online deployment readiness. The owner must explicitly generate a real request to verify that account's live result.
- Launcher `STUDIO_OFFLINE=1` blocks image submission as well as automatic video activation. Starting the app, importing media, saving drafts and local contract checks never generate media. The default bootstrap permits image capability activation for a valid supported key, but still requires cost consent on every generation.

Primary contract sources:

- [AIIDE image generation](https://aiide.apifox.cn/english/464722004e0)
- [AIIDE image edits with multiple multipart files](https://aiide.apifox.cn/english/464722005e0)
- [AIIDE multimodal video references](https://aiide.apifox.cn/chinese/464722026e0)
- [Higgsfield Motion Control UI reference](https://higgsfield.ai/ai/video/motion) and [its explanation of dedicated performance transfer](https://higgsfield.ai/blog/kling-motion-control-3). These informed the menu roles; no Higgsfield service or SDK was connected.
