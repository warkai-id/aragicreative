/** Reuse an eligible AIIDE key from Creative or Video. Catalog reads never generate. */
import { createProviderConnectionTester } from "./provider-connection.mjs";
import { AIIDE_IMAGE_MODELS } from "../../packages/providers/src/aiide-image-plan.mjs";
export function createStudioCapabilities({
  keyPools,
  fetchImpl = fetch,
  clock = Date.now,
  allowVideoKey = () => true,
} = {}) {
  const tester = createProviderConnectionTester({
      keyPools,
      fetchImpl,
      cooldownMs: 0,
    }),
    cache = new Map(),
    pending = new Map();
  async function select() {
    for (const group of allowVideoKey()?["creative","video"]:["creative"]) {
      const { selected } = await keyPools.preview(group, "aiide");
      if (selected) return { ...selected, group };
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
  async function status() {
    const key = await select();
    if (!key)
      return { configured: false, state: "no_available_key", models: [] };
    const result = await check(key);
    return {
      configured: true,
      state: result.state,
      keyId: key.id,
      keyLabel: key.label,
      group: key.group,
      models:
        result.state === "connected"
          ? AIIDE_IMAGE_MODELS.filter((m) =>
              result.modelIds.includes(m.id),
            ).map((m) => m.id)
          : [],
      catalogModels: result.modelIds || [],
    };
  }
  async function authorize(key, model) {
    const result = await check(key, { fresh: true });
    if (result.state !== "connected" || !result.modelIds.includes(model))
      throw Object.assign(Error("IMAGE_MODEL_NOT_AVAILABLE"), {
        code: "IMAGE_MODEL_NOT_AVAILABLE",
        status: 403,
      });
  }
  return { select, status, authorize };
}
