/** Reuse an eligible key from the merged Creative/Video pool, following the
 * active video route order (Router A Fase 1). Catalog reads never generate.
 * Image/LLM models are only ever taken from a provider's live /v1/models
 * catalog (Periksa Koneksi); a provider with no known model for a service
 * is skipped for that service, never silently replaced by another provider. */
import { createProviderConnectionTester } from "./provider-connection.mjs";
import { EIGHT_API_IMAGE_MODELS } from "../../packages/providers/src/888api-image-plan.mjs";
import { HUBMODEL_IMAGE_MODELS } from "../../packages/providers/src/hubmodel-image-plan.mjs";
// Model gambar yang diketahui per provider — HANYA dari katalog live yang
// sudah diverifikasi. Provider tanpa entri di sini dianggap tidak punya
// model gambar sampai Fase 0 mencatat katalognya (lihat spec Router A).
// Gambar: gpt-image-2 di Hubmodel (¥0,2 ≈ Rp548) dan 888API (¥0,05 ≈
// Rp137) — dokumen resmi masing-masing provider, 2 Des 2026.
const IMAGE_MODELS_BY_PROVIDER = Object.freeze({
  hubmodel: HUBMODEL_IMAGE_MODELS,
  "888api": EIGHT_API_IMAGE_MODELS,
});
const CREATIVE_GROUPS = ["creative", "video"];
export function isLlmModel(model) {
  return (
    typeof model === "string" &&
    /(deepseek|claude|gpt-|gemini|kimi|glm)/i.test(model) &&
    !/(image|audio|video|veo|sora)/i.test(model)
  );
}
export function createStudioCapabilities({
  keyPools,
  fetchImpl = fetch,
  clock = Date.now,
  // Urutan provider aktif, mengikuti route video (prioritas tertinggi dulu).
  // Default mengikuti prioritas rute (hubmodel, 888api) — Hubmodel aktif
  // perdana, 888API disiapkan nonaktif (2 Des 2026). allowVideoKey
  // dihapus (Router A): kelompok Creative/Video tidak lagi menggerbang
  // routing — parameter lama diabaikan bila masih dikirim.
  routeProviders = () => ["hubmodel", "888api"],
} = {}) {
  const tester = createProviderConnectionTester({
      keyPools,
      fetchImpl,
      cooldownMs: 0,
    }),
    cache = new Map(),
    pending = new Map();
  async function candidates() {
    let providers = routeProviders() || [];
    providers = [...new Set(providers.filter((p) => typeof p === "string"))];
    if (!providers.length) return [];
    const collect = async (list) => {
      const out = [];
      for (const provider of list)
        for (const group of CREATIVE_GROUPS) {
          const { selected } = await keyPools.preview(group, provider);
          if (selected) out.push({ ...selected, group, provider });
        }
      return out;
    };
    return collect(providers);
  }
  // service: "image" | "llm" | undefined. Dengan service, hanya key yang
  // katalog live-nya berisi model untuk layanan itu yang dikembalikan
  // (fallback antar provider per A3); tanpa service, key pertama yang ada.
  // LLM HANYA Hubmodel (2 Des 2026): 888API tidak punya /v1/chat/completions
  // (hanya Responses/Messages API) — key 888API tidak pernah dipilih untuk
  // layanan llm, meski katalognya berisi model yang lolos filter isLlmModel.
  async function select({ service } = {}) {
    const list = await candidates();
    if (!service) return list[0] ?? null;
    for (const key of list) {
      if (service === "llm" && key.provider !== "hubmodel") continue;
      const result = await check(key);
      if (result.state !== "connected") continue;
      const ids = result.modelIds || [];
      if (
        service === "image" &&
        (IMAGE_MODELS_BY_PROVIDER[key.provider] || []).some((m) =>
          ids.includes(m.id),
        )
      )
        return key;
      if (service === "llm" && ids.some(isLlmModel)) return key;
    }
    return null;
  }
  async function check(key, { fresh = false } = {}) {
    if (!fresh && cache.has(key.id) && clock() - cache.get(key.id).at < 30000)
      return cache.get(key.id).value;
    if (pending.has(key.id)) return pending.get(key.id);
    const promise = (async () => {
      let value;
      try {
        value = await tester.test({ keyId: key.id });
      } catch (e) {
        value = {
          state: "unavailable",
          errorCode: e.code || "KEY_CHECK_UNAVAILABLE",
          modelIds: [],
        };
      }
      cache.set(key.id, { at: clock(), value });
      return value;
    })();
    pending.set(key.id, promise);
    try {
      return await promise;
    } finally {
      pending.delete(key.id);
    }
  }
  async function status({ service = "image" } = {}) {
    const key = await select({ service });
    if (!key)
      return {
        configured: false,
        state: "no_available_key",
        provider: null,
        models: [],
        catalogModels: [],
      };
    const result = await check(key);
    const known = IMAGE_MODELS_BY_PROVIDER[key.provider] || [];
    return {
      configured: true,
      state: result.state,
      provider: key.provider,
      keyId: key.id,
      keyLabel: key.label,
      group: key.group,
      models:
        result.state === "connected"
          ? known
              .filter((m) => (result.modelIds || []).includes(m.id))
              .map((m) => m.id)
          : [],
      catalogModels: result.modelIds || [],
    };
  }
  async function authorize(key, model, { service = "image" } = {}) {
    const result = await check(key, { fresh: true });
    const code =
      service === "llm"
        ? "WORKFLOW_LLM_MODEL_NOT_AVAILABLE"
        : "IMAGE_MODEL_NOT_AVAILABLE";
    if (
      result.state !== "connected" ||
      !(result.modelIds || []).includes(model)
    )
      throw Object.assign(Error(code), { code, status: 403 });
    if (
      service === "image" &&
      (IMAGE_MODELS_BY_PROVIDER[key.provider] || []).length &&
      !(IMAGE_MODELS_BY_PROVIDER[key.provider] || []).some(
        (m) => m.id === model,
      )
    )
      throw Object.assign(Error("IMAGE_MODEL_NOT_AVAILABLE"), {
        code: "IMAGE_MODEL_NOT_AVAILABLE",
        status: 403,
      });
    if (service === "llm" && !isLlmModel(model))
      throw Object.assign(Error("WORKFLOW_LLM_MODEL"), {
        code: "WORKFLOW_LLM_MODEL",
        status: 422,
      });
  }
  return { select, status, authorize };
}
