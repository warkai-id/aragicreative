import {
  feedbackCode,
  providerProgress,
  retryDelay,
} from "./video-feedback.mjs";
import { createHash } from "node:crypto";
import { isIP } from "node:net";

export const STUDIO_MAX_VIDEO_REF_BYTES = 10_000_000;
export const STUDIO_FALLBACK_REF_SECONDS = 30;
const base = {
  family: "external",
  modes: ["text_to_video", "reference"],
  maxImages: 30,
  maxVideos: 10,
  maxAudios: 10,
  maxVideoTotalBytes: STUDIO_MAX_VIDEO_REF_BYTES,
  maxVideoTotalSeconds: STUDIO_FALLBACK_REF_SECONDS,
  maxAudioTotalSeconds: STUDIO_FALLBACK_REF_SECONDS,
  audioDurationLimitSource: "studio",
  videoDurationMustFitOutput: true,
  maxDuration: 30,
  supportsAudio: false,
  supportsWatermark: false,
};
// Exact public model name copied from Hubmodel Model Plaza (6 Dec 2026).
// The live key catalog must independently recognize it before dispatch.
export const HUBMODEL_HT25_ID = "HT-2.5（满血·官链）";
export const HUBMODEL_HT25_CNY_720P = 0.45;
// ID model Hubmodel = nama persis dari katalog live GET /v1/models
// (terverifikasi via Periksa Koneksi, 26 Nov 2026), BUKAN ID dari docs
// (docs memakai seedance-2-5-301010线路3 / seedance_2.5_720p(稳定) —
// nama itu tidak ada di katalog live, sehingga pencocokan key selalu 0).
const hubRoute3Id = "Seedance2.5 · 720P（全参考）";
// Lanchi B: jalur flat ¥7,5/request (katalog live huatianli.cc/api/pricing,
// 30 Nov 2026). Tarif flat dicatat di hubmodelDocsPrice (server.mjs) —
// profil di sini tidak menyimpan harga.
const hubLanchiBId = "seedance-2.5 · 720P · 澜驰B(¥7.5)";
// 888API (888api.xin): ID model persis dari kartu harga resmi —
// seedance2.5-720p-lite ¥3,5/video FLAT (4–30 dtk), seedance2.5-720-max
// ¥5/video FLAT, seedance2.5-flash-720p ¥0,20/dtk. Terakhir terverifikasi
// langsung 26 Nov 2026; dikonfirmasi tidak berubah di cek mingguan
// 30 Nov 2026. Re-verifikasi live ronde ini GAGAL (situs timeout,
// 30 Nov 2026) — fakta di bawah memakai verifikasi terakhir itu.
// Dukungan 9:16 di kartu lite/max BELUM terkonfirmasi — dibuktikan tes live.
const eightLiteId = "seedance2.5-720p-lite";
const eightMaxId = "seedance2.5-720-max";
const eightFlashId = "seedance2.5-flash-720p";
export const profiles = [
  // Route 3 dan Lanchi B: 20.000 adalah batas aplikasi;
  // batas spesifik kedua rute Hubmodel ini belum dikonfirmasi provider.
  {
    ...base,
    id: hubRoute3Id,
    label: "Seedance 2.5 Route 3",
    audioDurationEvidence: "combined-limit-observed",
    provider: "hubmodel",
    promptMaxChars: 20000,
    minDuration: 4,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  // Lanchi B: 720p tetap, rasio hanya 9:16/16:9/1:1 (wajib di katalog),
  // durasi 5–30 dtk. Flat ¥7,5/request — JANGAN hitung per detik.
  {
    ...base,
    id: hubLanchiBId,
    providerStatusHint: "catalog-not-reconfirmed",
    label: "Seedance 2.5 Lanchi B 720p",
    provider: "hubmodel",
    promptMaxChars: 20000,
    minDuration: 5,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  // "S" eksplisit di label: bedakan dari Route 3 (keduanya Full Reference).
  {
    ...base,
    id: "seedance2.5-S（全参考）",
    maxReferenceAssetBytes: 10_000_000, // Official Model Plaza: 10 MB per reference asset.
    label: "Seedance 2.5 Full Reference S 720p",
    provider: "hubmodel",
    // Hubmodel Common Logs, 6 Dec 2026: HTTP 400, provider maximum 8,000.
    promptMaxChars: 8000,
    promptLimitSource: "provider",
    minDuration: 5,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1", "4:3", "3:4", "21:9"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  {
    ...base,
    id: HUBMODEL_HT25_ID,
    label: "HT 2.5 Full Reference 720p · Pilot",
    provider: "hubmodel",
    pilotOptIn: true,
    promptMaxChars: 8000, // Conservative Aragi pilot limit, not a provider claim.
    promptLimitSource: "app",
    minDuration: 4,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1", "4:3", "3:4"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  // 888API lite: 720p tetap, rasio 9:16/16:9/1:1 (9:16 belum terkonfirmasi
  // di kartu — dibuktikan tes live), durasi 4–30 dtk, refs 30/10/10,
  // prompt maks 10.000 karakter. Flat ¥3,5/request — JANGAN hitung per detik.
  {
    ...base,
    id: eightLiteId,
    providerStatusHint: "new-jobs-paused",
    label: "Seedance 2.5 Lite 720p",
    provider: "888api",
    promptMaxChars: 10000,
    minDuration: 4,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  // 888API max: sama seperti lite, flat ¥5/request. Batas prompt 20000
  // karakter — dikonfirmasi admin 888API via DM 1 Des 2026 11:24 WIB
  // (kelebihan batas -> error, bukan dipotong diam-diam). Lite/flash
  // tetap 10000 (kartu harga resmi / belum diketahui — konservatif).
  {
    ...base,
    id: eightMaxId,
    providerStatusHint: "new-jobs-paused",
    label: "Seedance 2.5 Max 720p",
    provider: "888api",
    promptMaxChars: 20000,
    promptLimitSource: "provider",
    minDuration: 4,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1"],
    referenceAudioFormats: ["audio/mpeg"],
  },
  // 888API flash: per-detik ¥0,20; refs terbatas (10 gambar, 5 audio,
  // TANPA video) — maxVideos: 0 menolak video ref dengan REF_LIMIT.
  {
    ...base,
    id: eightFlashId,
    maxAudioTotalSeconds: 30, // Official 888API docs: combined audio limit for this ID only.
    audioDurationLimitSource: "provider",
    label: "Seedance 2.5 Flash 720p",
    provider: "888api",
    promptMaxChars: 10000,
    minDuration: 4,
    maxImages: 10,
    maxVideos: 0,
    maxAudios: 5,
    maxVideoTotalBytes: 0,
    videoDurationMustFitOutput: false,
    resolutions: ["720p"],
    ratioOptions: ["9:16", "16:9", "1:1"],
    referenceAudioFormats: ["audio/mpeg"],
  },
];
// Model Plaza (katalog tampil != route siap dipakai):
// - HT 2.5: spesifikasi dan tarif dari Model Plaza Hubmodel (6 Des 2026).
//   Kartu publik tidak membuktikan aktivasi key atau kontrak payload/hasil via API.
// - Magi: hanya jalur pilihan 888API, bukan Hubmodel. Jangan aktifkan jika
//   ID atau tarif resmi 888API masih bertentangan.
export const plazaCatalog = Object.freeze([
  Object.freeze({
    id: "ht-2.5",
    label: "HT 2.5",
    providerCatalogName: HUBMODEL_HT25_ID,
    provider: "hubmodel",
    allowedProviders: Object.freeze(["hubmodel"]),
    modes: Object.freeze(["text_to_video", "reference"]),
    maxImages: 30,
    maxVideos: 10,
    maxAudios: 10,
    minDuration: 4,
    maxDuration: 30,
    resolutions: Object.freeze(["480p", "720p", "1080p", "4k"]),
    ratioOptions: Object.freeze(["9:16", "16:9", "1:1", "4:3", "3:4"]),
    routeReady: false,
    pricingVerified: true, // Official catalog only, not measured provider debit.
    catalogPricing: Object.freeze({
      currency: "CNY", unit: "second", minimumBilledSeconds: 4,
      byResolution: Object.freeze({"480p": 0.30, "720p": HUBMODEL_HT25_CNY_720P, "1080p": 1.20, "4k": 3.00}),
    }),
    activationBlockedReason: "PLAZA_HT_API_ROUTE_UNVERIFIED",
  }),
  Object.freeze({
    id: "magi-1",
    label: "Magi (888API)",
    provider: "888api",
    allowedProviders: Object.freeze(["888api"]),
    modes: Object.freeze(["text_to_video", "reference"]),
    maxImages: 1,
    maxVideos: 0,
    maxAudios: 0,
    minDuration: 4,
    maxDuration: 30,
    resolutions: Object.freeze(["720p"]),
    ratioOptions: Object.freeze(["9:16", "16:9", "1:1"]),
    routeReady: false,
    pricingVerified: false,
    activationBlockedReason: "PLAZA_888API_ID_OR_TARIFF_CONFLICT",
  }),
]);
export function canActivatePlazaModel(modelId, provider) {
  const entry = plazaCatalog.find((m) => m.id === modelId);
  if (!entry) return { ok: false, reason: "PLAZA_MODEL_UNKNOWN" };
  if (provider && !entry.allowedProviders.includes(provider))
    return { ok: false, reason: "PLAZA_PROVIDER_DISALLOWED" };
  if (!entry.routeReady || !entry.pricingVerified)
    return { ok: false, reason: entry.activationBlockedReason };
  return { ok: true, reason: null };
}
export function routedModelId(provider) {
  return profiles.find(model => model.provider === provider)?.id;
}
export const origins = {
  "888api": "https://888api.xin",
  hubmodel: "https://huatianli.cc",
};
export const routeNames = {
  // Urutan = prioritas awal rute (hubmodel=1, 888api=2) — penyesuaian
  // 2 provider 2 Des 2026: Hubmodel aktif perdana, 888API disiapkan
  // nonaktif. AIIDE dihapus 1 Des 2026 (fokus 2 provider).
  hubmodel: "Seedance 2.5 Route 3",
  "888api": "Seedance 2.5 888API",
};
export function videoError(code, status = 422) {
  return Object.assign(new Error(code), { code, status });
}
/** Store references only; never fetch a client-supplied URL. */
export function validateProviderReference(value,{allowAsset=true}={}) {
  if(typeof value!=='string'||value.length>2048)throw videoError('AIIDE_REFERENCE_INVALID');
  const v=value.trim();
  if(allowAsset&&/^(?:asset:\/\/)?mat_[A-Za-z0-9_-]{6,160}$/.test(v))return 'asset://'+v.replace(/^asset:\/\//,'');
  let u;try{u=new URL(v);}catch{throw videoError('AIIDE_REFERENCE_INVALID');}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||isIP(u.hostname)||!u.hostname.includes('.')||/(?:^|\.)(localhost|local|internal|test|invalid)$/.test(u.hostname)||u.hostname==='metadata.google.internal'||!/^\/[\w%/.,~+@!$&'()*;=:-]+$/i.test(u.pathname))throw videoError('AIIDE_REFERENCE_PUBLIC_HTTPS_REQUIRED');
  return u.href;
}
export async function responseJson(response) {
  const type=(response.headers?.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(type!=='application/json')throw videoError('AIIDE_RESPONSE_NOT_JSON',response.status);
  const reader=response.body?.getReader?.();if(!reader)throw videoError('AIIDE_EMPTY_RESPONSE',response.status);
  const buffers=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw videoError('AIIDE_RESPONSE_TOO_LARGE',response.status);buffers.push(Buffer.from(value));}}
  finally{reader.releaseLock();}
  try{return JSON.parse(Buffer.concat(buffers).toString('utf8'));}catch{throw videoError('AIIDE_BAD_JSON',response.status);}
}
export function compileVideo(input, resolveAsset, options = {}) {
  const model = profiles.find((m) => m.id === input?.model);
  if (String(input?.prompt ?? "").includes("[missing-reference:"))
    throw videoError("VIDEO_TAG_UNBOUND");
  const counts = { image: 0, audio: 0, video: 0 };
  const refs = input?.assets ?? [];
  if (!Array.isArray(refs)) throw videoError("INVALID_ASSETS");
  for (const ref of refs) {
    const a = resolveAsset(ref?.assetId);
    if (a) counts[a.kind]++;
  }
  for (const m of String(input?.prompt || "").matchAll(
    /(?<![\w@])@(image|audio|video)[ \t]*(\d+)\b/gi,
  )) {
    if (Number(m[2]) < 1 || Number(m[2]) > counts[m[1].toLowerCase()])
      throw videoError("VIDEO_TAG_UNBOUND");
  }
  if (!model) throw videoError("VIDEO_MODEL_NOT_DOCUMENTED");
  // Explicit profile contract; no global fallback or silent truncation.
  if (
    typeof input.prompt !== "string" ||
    !input.prompt.trim() ||
    !Number.isSafeInteger(model.promptMaxChars) ||
    [...input.prompt].length > model.promptMaxChars
  )
    throw videoError("INVALID_PROMPT");
  if (!["id", "en"].includes(input.promptLanguage ?? "id"))
    throw videoError("INVALID_PROMPT_LANGUAGE");
  if (
    !model.ratioOptions.includes(input.ratio) ||
    !model.resolutions.includes(input.resolution) ||
    !Number.isInteger(input.duration) ||
    input.duration < model.minDuration ||
    input.duration > 30
  )
    throw videoError("VIDEO_SETTINGS_UNSUPPORTED");
  if (
    !model.modes.includes(input.mode) ||
    (input.mode === "reference") !== Boolean(refs.length) ||
    input.generateAudio ||
    input.watermark ||
    input.draft ||
    input.seed != null
  )
    throw videoError("VIDEO_SETTINGS_UNSUPPORTED");
  if (counts.image > model.maxImages || counts.video > model.maxVideos || counts.audio > model.maxAudios)
    throw videoError("REF_LIMIT");
  const seen = new Set(),
    bindings = [],
    missingReferences = [],
    media = { images: [], videos: [], audios: [] };
  let totalVideoBytes = 0;
  let totalVideoDuration = 0;
  let totalAudioDuration = 0;
  for (const ref of refs) {
    const a = resolveAsset(ref.assetId);
    if (!a || ref.role !== "reference_" + a.kind || seen.has(a.id))
      throw videoError("ASSET_ROLE_MISMATCH");
    if (a.kind === "audio" && model.referenceAudioFormats && !model.referenceAudioFormats.includes(a.mime))
      throw videoError("REFERENCE_AUDIO_MP3_REQUIRED");
    if (model.maxReferenceAssetBytes && Number.isFinite(a.bytes) && a.bytes > model.maxReferenceAssetBytes)
      throw videoError("VIDEO_REFERENCE_FILE_SIZE_EXCEEDED");
    if (a.kind === "audio" && Number.isFinite(a.durationSeconds))
      totalAudioDuration += a.durationSeconds;
    if (a.kind === "video") {
      if (Number.isFinite(a.bytes)) totalVideoBytes += a.bytes;
      if (Number.isFinite(a.durationSeconds)) totalVideoDuration += a.durationSeconds;
    }
    seen.add(a.id);
    const key = a.kind + "s",
      // Nama token mengikuti konvensi aggregator Seedance: @image1/@audio1
      // (kecil, tanpa spasi, sesuai urutan array) — BUKAN "@Image 1".
      name = "@" + a.kind + (media[key].length + 1);
    const url = a.providerReference
      ? validateProviderReference(a.providerReference, { allowAsset: false })
      : null;
    if (!url) missingReferences.push(a.id);
    bindings.push({ id: a.id, sha: a.sha256, name });
    media[key].push(url);
  }
  // Aturan internal Studio per-model (pola Dramasaku untuk Seedance Route 3 & S):
  // total ukuran file video <= 10.000.000 byte & total durasi video <= durasi output.
  // Jangan pernah crop atau menghapus lampiran otomatis — tolak jelas sebelum submit.
  if (counts.video > 0 && model.maxVideoTotalBytes != null && totalVideoBytes > model.maxVideoTotalBytes)
    throw videoError("VIDEO_REFERENCE_SIZE_EXCEEDED");
  if (counts.video > 0 && model.maxVideoTotalSeconds && totalVideoDuration > model.maxVideoTotalSeconds + 1e-6)
    throw videoError("VIDEO_REFERENCE_VIDEO_DURATION_MAX");
  if (counts.video > 0 && model.videoDurationMustFitOutput && totalVideoDuration > input.duration + 0.05)
    throw videoError("VIDEO_REFERENCE_DURATION");
  if (model.maxAudioTotalSeconds && totalAudioDuration > model.maxAudioTotalSeconds + 1e-6)
    throw videoError("VIDEO_REFERENCE_AUDIO_DURATION");
  if (options.forDispatch && missingReferences.length)
    throw videoError("AIIDE_LOCAL_ASSETS_NEED_PUBLIC_REFERENCE");
  // Token referensi dinormalisasi ke @Image1/@Audio1 (kapital, tanpa spasi),
  // bentuk kanonis Seedance 2.5 (Runware) — BUKAN "@Image 1" atau "@image1".
  const prompt = input.prompt.replace(
    /(?<![\w@])@(image|audio|video)[ \t]*(\d+)\b/gi,
    (_, kind, n) => {
      const token = kind.toLowerCase();
      return "@" + (model.id === HUBMODEL_HT25_ID
        ? { image: "图片", audio: "音频", video: "视频" }[token]
        : token[0].toUpperCase() + token.slice(1)) + Number(n);
    },
  );
  const payload = {
    model: model.id,
    prompt,
    ...(model.id === hubRoute3Id ? {} : { resolution: input.resolution }),
    duration: input.duration,
    aspect_ratio: input.ratio,
  };
  // Bentuk payload referensi Hubmodel: content array (default) atau legacy.
  // content = kontrak yang didokumentasikan Hubmodel/Doubao ("画布 content 数组"):
  // tiap referensi bertipe + berperan, URL di dalam { url }, urutan item =
  // urutan penomoran tag (pool gambar/video/audio dihitung terpisah).
  // Teks prompt SELURUHNYA tetap di top-level `prompt` — JANGAN sertakan
  // item text di content (aturan preseden Hubmodel: bila keduanya ada,
  // `prompt` yang dipakai). Flag options.payloadShape ("content" | "legacy"):
  // "legacy" mengembalikan persis bentuk Tes 02 v2 (image_refs/audio_refs
  // array URL polos) untuk rollback tanpa deploy ulang.
  const payloadShape =
    model.provider === "hubmodel" ? (options.payloadShape ?? "content") : "legacy";
  if (model.provider === "hubmodel" && payloadShape === "content") {
    const contentKinds = {
      images: ["image_url", "reference_image"],
      videos: ["video_url", "reference_video"],
      audios: ["audio_url", "reference_audio"],
    };
    const content = [];
    for (const [kind, values] of Object.entries(media)) {
      if (!values.length) continue;
      const [type, role] = contentKinds[kind];
      for (const url of values) content.push({ type, role, [type]: { url } });
    }
    if (content.length) payload.content = content;
  } else {
    // Bentuk referensi per provider (payload legacy):
    // - Hubmodel: Route 3 memakai `images`, profil lain `image_refs`;
    //   video/audio selalu `video_refs`/`audio_refs` (bentuk Tes 02 v2).
    // - 888API: `images`/`videos`/`audios` — dokumen resmi
    //   (888api.xin/docs-next, 1 Des 2026) + arahan admin 阿俊 AIGC.
    const fields =
      model.provider === "888api"
        ? { images: "images", videos: "videos", audios: "audios" }
        : {
            images: model.id === hubRoute3Id ? "images" : "image_refs",
            videos: "video_refs",
            audios: "audio_refs",
          };
    for (const [kind, values] of Object.entries(media)) {
      if (values.length) payload[fields[kind]] = values;
    }
  }
  const requestHash = createHash("sha256")
    .update(
      JSON.stringify([
        model.provider,
        payload,
        bindings,
        input.promptLanguage ?? "id",
      ]),
    )
    .digest("hex");
  const normalized = {
    model: model.id,
    mode: input.mode,
    prompt: input.prompt,
    promptLanguage: input.promptLanguage ?? "id",
    resolution: input.resolution,
    ratio: input.ratio,
    duration: input.duration,
    generateAudio: false,
    watermark: false,
    draft: false,
    provider: model.provider,
    assets: refs.map((r) => ({ assetId: r.assetId, role: r.role })),
  };
  return {
    input: normalized,
    status: "prepared_local",
    warnings: [],
    attachmentCount: refs.length,
    model: model.id,
    mode: input.mode,
    provider: model.provider,
    requestHash,
    payload,
    missingReferences,
  };
}

// Only the structured 400 observed from Hubmodel's prompt validator is
// currently strong enough to infer that this synchronous request was not
// accepted. Do not classify generic 4xx/5xx, timeouts or any response with
// a task ID as safe to release or retry.
function hubmodelPromptRejected(status, data, payload, taskId) {
  const err=data?.error;
  if (status!==400||taskId||err?.type!=="invalid_request_error"||
      err.code!=="upstream_error"||typeof err.message!=="string"||
      typeof payload?.prompt!=="string") return false;
  const match=err.message.match(/^当前视频模型提示词最多 (\d{1,5}) 个字符，完整提示词为 (\d{1,5}) 个字符。系统不会自动截断，请精简当前输入、连线内容或技能上下文后重试$/u);
  if (!match) return false;
  const [,limit,actual]=match.map(Number);
  return limit>0&&actual>limit&&actual===[...payload.prompt].length;
}

export function channelAdapter(provider, secret, fetchImpl) {
  const origin = origins[provider];
  if (!profiles.some((model) => model.provider === provider))
    throw videoError("VIDEO_CONTRACT_PENDING");
  // 888API: POST /v1/videos (legacy /v1/videos/generations dipertahankan
  // di docs — 30 Nov 2026). Path ini dibuktikan tes live.
  const path = provider === "888api" ? "/v1/videos" : "/v1/video/generations";
  const endpoint = origin + path;
  const headers = {
    authorization: "Bearer " + secret,
    "content-type": "application/json",
    accept: "application/json",
  };
  const taskPath = (id) => {
    if (!/^[A-Za-z0-9][\w.-]{0,180}$/.test(id) || [".", ".."].includes(id))
      throw videoError("VIDEO_TASK_ID_INVALID");
    return endpoint + "/" + encodeURIComponent(id);
  };
  const call = (url, opts = {}) =>
    fetchImpl(url, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      ...opts,
    });
  return {
    async submit(plan) {
      const res = await call(endpoint, {
          method: "POST",
          body: JSON.stringify(plan.payload),
        }),
        data = await responseJson(res);
      const id = data.task_id || data.id || data.data?.task_id || data.data?.id;
      if (!res.ok || !id) {
        const e = videoError("AIIDE_SUBMISSION_UNKNOWN", res.ok ? 502 : res.status);
        if(provider==="hubmodel"&&hubmodelPromptRejected(res.status,data,plan.payload,id)){
          e.definitelyNotAccepted=true;
          e.feedback="VIDEO_PROVIDER_PROMPT_REJECTED";
        }else e.feedback = feedbackCode(data, res.status);
        throw e;
      }
      taskPath(id);
      return { providerTaskId: id };
    },
    async getStatus(id) {
      const res = await call(taskPath(id), { method: "GET" }),
        d = await responseJson(res);
      if (!res.ok)
        throw Object.assign(videoError(feedbackCode(d, res.status), 502), {
          retryMs: retryDelay(res.headers),
        });
      const body = Array.isArray(d.data) ? d : (d.data ?? d),
        state = String(body.status ?? d.status ?? "").toLowerCase();
      const progress = providerProgress(body.progress) ?? providerProgress(d.progress);
      if (["completed", "succeeded", "success"].includes(state))
        return {
          state: "succeeded",
          videoUrl:
            provider === "hubmodel"
              ? (body.url ?? d.url ?? body.data?.[0]?.url ?? d.data?.[0]?.url)
              : (body.result_url ??
                body.video_url ??
                body.data?.video_url ??
                body.output?.video_url),
        };
      if (["failed", "failure", "cancelled", "expired"].includes(state))
        return { state: "failed", errorCode: feedbackCode(body, undefined, { terminalRender: true }) };
      if (
        [
          "queued",
          "submitted",
          "pending",
          "not_start",
          "running",
          "processing",
          "in_progress",
        ].includes(state)
      )
        return {
          state: ["running", "processing", "in_progress"].includes(state)
            ? "running"
            : "queued",
          progress,
        };
      throw videoError("AIIDE_STATUS_UNRECOGNIZED", 502);
    },
    content: (id) =>
      call(taskPath(id) + "/content", {
        method: "GET",
        headers: { authorization: "Bearer " + secret, accept: "video/mp4" },
        signal: AbortSignal.timeout(120000),
      }),
  };
}
