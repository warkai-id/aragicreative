import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { createStudioCapabilities } from "../studio-capabilities.mjs";
import { createEncryptedKeyPools } from "../../../packages/security/src/key-pools.mjs";
test("image capability uses image-only catalog on Creative key, refuses revoked/unsupported catalog and never generates", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "studio-cap-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pools = createEncryptedKeyPools({
    file: join(root, "keys"),
    key: randomBytes(32).toString("base64"),
  });
  const key = await pools.add({
    group: "creative",
    provider: "888api",
    label: "Image-only fixture",
    secret: "studio-capabilities-fixture-not-real",
    dailyLimit: 2,
  });
  let catalog = ["gpt-image-2"],
    calls = 0;
  const cap = createStudioCapabilities({
    keyPools: pools,
    fetchImpl: async (url, opts) => {
      calls++;
      assert.equal(opts.method, "GET");
      assert(url.endsWith("/v1/models"));
      return Response.json({ data: catalog.map((id) => ({ id })) });
    },
  });
  const status = await cap.status();
  assert.deepEqual(status.models, ["gpt-image-2"]);
  assert.equal(status.group, "creative");
  assert.equal((await cap.select()).id, key.id);
  assert.equal(calls, 1);
  await cap.status();
  assert.equal(calls, 1);
  await cap.authorize(key, "gpt-image-2");
  assert.equal(calls, 2);
  catalog = ["unrelated-chat-model"];
  await assert.rejects(cap.authorize(key, "gpt-image-2"), {
    code: "IMAGE_MODEL_NOT_AVAILABLE",
  });
  await pools.update({ id: key.id, enabled: false });
  assert.equal((await cap.status()).configured, false);
});

// Router A Fase 1: kelompok Creative/Video digabung; pemilihan mengikuti
// urutan route video; fallback hanya ke provider yang katalog live-nya
// punya model untuk layanan itu; tanpa provider bermodel -> no_available_key.
async function fixturePools(t) {
  const root = await mkdtemp(join(tmpdir(), "studio-cap-router-a-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return createEncryptedKeyPools({
    file: join(root, "keys"),
    key: randomBytes(32).toString("base64"),
  });
}
function catalogFetch(catalogs) {
  return async (url) => {
    for (const [provider, ids] of Object.entries(catalogs)) {
      if (url.includes(provider)) return Response.json({ data: ids.map((id) => ({ id })) });
    }
    return Response.json({ data: [] });
  };
}

test("Router A: tanpa key Creative, memakai key Video provider aktif", async (t) => {
  const pools = await fixturePools(t);
  const key = await pools.add({
    group: "video",
    provider: "888api",
    label: "Video-only fixture",
    secret: "router-a-video-only-fixture-not-real",
    dailyLimit: 5,
  });
  const cap = createStudioCapabilities({
    keyPools: pools,
    fetchImpl: catalogFetch({ "888api.xin": ["gpt-image-2"] }),
    routeProviders: () => ["888api"],
  });
  const status = await cap.status();
  assert.equal(status.provider, "888api");
  assert.equal(status.group, "video");
  assert.deepEqual(status.models, ["gpt-image-2"]);
  assert.equal((await cap.select({ service: "image" })).id, key.id);
});

test("Router A: provider aktif tanpa model gambar jatuh ke provider berikut yang punya", async (t) => {
  const pools = await fixturePools(t);
  const hubKey = await pools.add({
    group: "video",
    provider: "hubmodel",
    label: "Hubmodel video fixture",
    secret: "router-a-hubmodel-fixture-not-real",
    dailyLimit: 5,
  });
  const aiideKey = await pools.add({
    group: "creative",
    provider: "888api",
    label: "888API creative fixture",
    secret: "router-a-888api-fixture-not-real",
    dailyLimit: 5,
  });
  const cap = createStudioCapabilities({
    keyPools: pools,
    fetchImpl: catalogFetch({
      "huatianli.cc": ["deepseek-chat", "Seedance2.5 · 720P（全参考）"],
      "888api.xin": ["gpt-image-2"],
    }),
    routeProviders: () => ["hubmodel", "888api"],
  });
  // Gambar: Hubmodel tidak punya model gambar -> jatuh ke 888API.
  const image = await cap.status();
  assert.equal(image.provider, "888api");
  assert.deepEqual(image.models, ["gpt-image-2"]);
  assert.equal((await cap.select({ service: "image" })).id, aiideKey.id);
  // LLM: Hubmodel punya deepseek-chat -> tetap Hubmodel, bukan 888API.
  const llm = await cap.status({ service: "llm" });
  assert.equal(llm.provider, "hubmodel");
  assert.deepEqual(llm.models, []);
  assert.ok(llm.catalogModels.includes("deepseek-chat"));
  assert.equal((await cap.select({ service: "llm" })).id, hubKey.id);
  await cap.authorize(hubKey, "deepseek-chat", { service: "llm" });
});

test("Router A: tidak ada provider bermodel -> no_available_key, bukan fallback diam-diam", async (t) => {
  const pools = await fixturePools(t);
  await pools.add({
    group: "video",
    provider: "hubmodel",
    label: "Hubmodel video fixture",
    secret: "router-a-hubmodel-nomodel-not-real",
    dailyLimit: 5,
  });
  const cap = createStudioCapabilities({
    keyPools: pools,
    fetchImpl: catalogFetch({
      "huatianli.cc": ["Seedance2.5 · 720P（全参考）"],
    }),
    routeProviders: () => ["hubmodel", "888api"],
  });
  const image = await cap.status();
  assert.equal(image.configured, false);
  assert.equal(image.state, "no_available_key");
  assert.equal(image.provider, null);
  assert.equal(await cap.select({ service: "image" }), null);
});

test("Routing per-key: provider rute tanpa key -> no_available_key, tanpa fallback diam-diam", async (t) => {
  const pools = await fixturePools(t);
  // Konsol baru: manual default 888api, tanpa key 888api — tidak ada key
  // video sama sekali. Layanan gambar jujur Nonaktif (no_available_key),
  // bukan jatuh ke provider lain yang tidak aktif.
  const cap = createStudioCapabilities({
    keyPools: pools,
    fetchImpl: catalogFetch({}),
    routeProviders: () => ["888api"],
  });
  const image = await cap.status();
  assert.equal(image.configured, false);
  assert.equal(image.state, "no_available_key");
  assert.equal(image.provider, null);
  assert.equal(await cap.select({ service: "image" }), null);
});
