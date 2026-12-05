// Penyesuaian 2 provider (2 Des 2026): Hubmodel aktif perdana, 888API
// disiapkan nonaktif, TTS dieliminasi total, live pilot Volcengine
// dieliminasi. Spec §6 butir 1–9 — satu file, satu sumber kebenaran.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import vm from "node:vm";
import { createLocalConsole } from "../server.mjs";
import {
  HUBMODEL_IMAGE_MODELS,
  compileHubmodelImage,
  hubmodelImageRequestBody,
} from "../../../packages/providers/src/hubmodel-image-plan.mjs";
import { routeNames } from "../../../packages/providers/src/video-routes.mjs";
import {
  normalizeControl,
  initialControl,
  clipLimit,
  CONTROL_SCHEMA_VERSION,
} from "../video-control.mjs";
import { pickDefaultLlmModel } from "../workflow-llm.mjs";
import { createStudioCapabilities } from "../studio-capabilities.mjs";
import { createEncryptedKeyPools } from "../../../packages/security/src/key-pools.mjs";
import { createAiideVideoEngine } from "../aiide-video.mjs";
import { validateVaultKey } from "../../../packages/security/src/vault.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, "..");
const pngBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAE/wIVQRMJtwAAAABJRU5ErkJggg==",
  "base64",
);
const imageFile = (id) => ({
  id,
  kind: "image",
  mime: "image/png",
  bytes: pngBytes.length,
  sha256: "a".repeat(64),
});
const refId = (n) => n.toString(16).padStart(24, "a");
const jsonResponse = (data) => Response.json({ data });

async function listProductFiles(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "test") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await listProductFiles(full, out);
    else if (/\.(mjs|js|html)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("§6.1 Hubmodel image plan: generations tanpa referensi, edits maks 16 referensi, tag kanonik @Image1", async () => {
  assert.equal(HUBMODEL_IMAGE_MODELS.length, 1);
  const model = HUBMODEL_IMAGE_MODELS[0];
  assert.equal(model.id, "gpt-image-2");
  assert.equal(model.maxReferences, 16);
  assert.deepEqual(model.sizes, ["1024x1024"]);
  // Generations (tanpa referensi): JSON body, endpoint generations.
  const gen = compileHubmodelImage({
    model: "gpt-image-2",
    prompt: "Kucing oranye di dapur",
    size: "1024x1024",
    references: [],
  });
  assert.equal(gen.mode, "text_to_image");
  assert.equal(gen.endpoint, "https://huatianli.cc/v1/images/generations");
  const genBody = await hubmodelImageRequestBody(gen);
  assert.equal(genBody.headers["content-type"], "application/json");
  const genJson = JSON.parse(genBody.body);
  assert.equal(genJson.model, "gpt-image-2");
  assert.equal(genJson.n, 1);
  assert.equal(genJson.response_format, "b64_json");
  // Edits (dengan referensi): multipart field `image[]`, endpoint edits.
  const edit = compileHubmodelImage(
    {
      model: "gpt-image-2",
      prompt: "Ubah @Image1 jadi suasana malam",
      size: "1024x1024",
      references: [refId(1)],
    },
    imageFile,
  );
  assert.equal(edit.mode, "reference");
  assert.equal(edit.endpoint, "https://huatianli.cc/v1/images/edits");
  const editBody = await hubmodelImageRequestBody(edit, async (id) => ({
    bytes: pngBytes,
    asset: { sha256: "a".repeat(64) },
  }));
  assert.ok(editBody.body instanceof FormData);
  assert.equal(editBody.body.getAll("image[]").length, 1);
  // Tag kanonik tanpa spasi diterima; tag dengan spasi / nomor tak terikat ditolak.
  assert.doesNotThrow(() =>
    compileHubmodelImage(
      {
        model: "gpt-image-2",
        prompt: "Pakai @Image1",
        size: "1024x1024",
        references: [refId(1)],
      },
      imageFile,
    ),
  );
  // Varian "@Image 1" (dengan spasi) ditoleransi plan (regex \s*) — bentuk
  // kanonik tetap @Image1 tanpa spasi.
  assert.doesNotThrow(() =>
    compileHubmodelImage(
      {
        model: "gpt-image-2",
        prompt: "Pakai @Image 1",
        size: "1024x1024",
        references: [refId(1)],
      },
      imageFile,
    ),
  );
  assert.throws(
    () =>
      compileHubmodelImage(
        {
          model: "gpt-image-2",
          prompt: "Pakai @Image2",
          size: "1024x1024",
          references: [refId(1)],
        },
        imageFile,
      ),
    (e) => e.code === "IMAGE_REFERENCE_TAG_UNBOUND",
  );
  // Batas 16 referensi: 16 lolos, 17 ditolak.
  const sixteen = Array.from({ length: 16 }, (_, i) => refId(i + 1));
  assert.doesNotThrow(() =>
    compileHubmodelImage(
      {
        model: "gpt-image-2",
        prompt: "Referensi",
        size: "1024x1024",
        references: sixteen,
      },
      imageFile,
    ),
  );
  assert.throws(
    () =>
      compileHubmodelImage(
        {
          model: "gpt-image-2",
          prompt: "Referensi",
          size: "1024x1024",
          references: [...sixteen, refId(17)],
        },
        imageFile,
      ),
    (e) => e.code === "IMAGE_REFERENCE_LIMIT",
  );
});

test("§6.2 TTS dieliminasi: /api/tts/* 404 dan UI tidak lagi mengandung TTS", async () => {
  const root = await mkdtemp(join(tmpdir(), "two-provider-tts-"));
  const app = createLocalConsole({
    port: 37500 + Math.floor(Math.random() * 10000),
    adminToken: "two-provider-tts-token",
    vaultKey: randomBytes(32).toString("base64"),
    vaultFile: join(root, "vault"),
  });
  await app.listen();
  const origin = "http://127.0.0.1:" + app.server.address().port;
  let cookie = "",
    csrf = "";
  async function call(path, body) {
    const r = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-dramasaku-csrf": csrf,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const data = await r.json().catch(() => ({}));
    if (data.csrf) csrf = data.csrf;
    return { status: r.status, data };
  }
  try {
    await call("/api/login", { token: "two-provider-tts-token" });
    for (const path of [
      "/api/tts/status",
      "/api/tts/preview",
      "/api/tts/draft",
      "/api/tts/generate",
      "/api/tts/jobs/" + "0".repeat(24) + "/draft",
    ]) {
      const r = await call(path, path === "/api/tts/generate" ? {} : undefined);
      assert.equal(r.status, 404, path + " harus 404 setelah TTS dieliminasi");
    }
  } finally {
    await new Promise((r) => app.server.close(r));
    await rm(root, { recursive: true, force: true });
  }
  const ui = await readFile(join(appRoot, "ui.html"), "utf8");
  assert.equal(/tts/i.test(ui), false, "ui.html tidak boleh mengandung TTS");
  for (const needle of ["tts-generate", "tts-provider", "tts-message", "tts-history", "api.openai.com"])
    assert.equal(ui.includes(needle), false, "ui.html mengandung " + needle);
  assert.ok(ui.includes("Audio lokal"), "Studio Suara tinggal audio lokal");
});

test("§6.3 Key pools hanya 2 provider; kunci lama tetap bisa dibaca/dihapus", async () => {
  const root = await mkdtemp(join(tmpdir(), "two-provider-pools-"));
  const app = createLocalConsole({
    port: 37500 + Math.floor(Math.random() * 10000),
    adminToken: "two-provider-pools-token",
    vaultKey: randomBytes(32).toString("base64"),
    vaultFile: join(root, "vault"),
  });
  await app.listen();
  const origin = "http://127.0.0.1:" + app.server.address().port;
  let cookie = "",
    csrf = "";
  async function call(path, body) {
    const r = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-dramasaku-csrf": csrf,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const data = await r.json().catch(() => ({}));
    if (data.csrf) csrf = data.csrf;
    return { status: r.status, data };
  }
  try {
    await call("/api/login", { token: "two-provider-pools-token" });
    for (const provider of ["aiide", "volcengine", "google", "openai", "other"]) {
      const r = await call("/api/key-pools", {
        group: "video",
        provider,
        secret: "sk-test-" + provider + "-1234567890",
      });
      assert.equal(r.status, 422, "provider " + provider + " harus ditolak");
      assert.ok(
        JSON.stringify(r.data).includes("INVALID_KEY_PROVIDER"),
        "provider " + provider + " harus INVALID_KEY_PROVIDER",
      );
    }
    for (const provider of ["hubmodel", "888api"]) {
      const r = await call("/api/key-pools", {
        group: "video",
        provider,
        label: "Kunci tes " + provider,
        secret: "sk-test-" + provider + "-1234567890",
      });
      assert.equal(r.status, 201, "provider " + provider + " harus diterima");
    }
  } finally {
    await new Promise((r) => app.server.close(r));
    await rm(root, { recursive: true, force: true });
  }
  // Toleransi baca kunci lama: pool yang berisi provider lama (aiide) tidak
  // boleh merusak seluruh pool — kunci tetap terdaftar & bisa dihapus,
  // tapi tidak pernah terpilih (preview menolak).
  const file = join(root, "legacy-pools.enc.json");
  const vaultKey = randomBytes(32).toString("base64");
  const pools = createEncryptedKeyPools({ file, key: vaultKey });
  const added = await pools.add({
    group: "video",
    provider: "hubmodel",
    label: "Kunci lama",
    secret: "sk-legacy-test-1234567890",
  });
  const raw = JSON.parse(await readFile(file, "utf8"));
  raw.items[0].provider = "aiide";
  await writeFile(file, JSON.stringify(raw));
  const reopened = createEncryptedKeyPools({ file, key: vaultKey });
  const listed = await reopened.list();
  const videoPool = listed.pools.find((p) => p.id === "video");
  assert.equal(videoPool.keys.length, 1, "kunci lama tetap terdaftar");
  assert.equal(videoPool.keys[0].provider, "aiide");
  await assert.rejects(reopened.preview("video", "aiide"), (e) => e.code === "INVALID_KEY_PROVIDER");
  assert.equal((await reopened.remove(added.id)).removed, true);
});

test("§6.4 Prioritas Hubmodel=1, 888API=2 + migrasi control tersimpan", () => {
  assert.deepEqual(Object.keys(routeNames), ["hubmodel", "888api"]);
  assert.equal(CONTROL_SCHEMA_VERSION, 2);
  assert.equal(initialControl().manual, "hubmodel");
  assert.equal(initialControl().routes.hubmodel.priority, 1);
  assert.equal(initialControl().routes["888api"].priority, 2);
  // Control lama (tanpa versi, 888api=1) dihitung ulang otomatis.
  const migrated = normalizeControl({
    mode: "manual",
    manual: "888api",
    routes: {
      "888api": { priority: 1, enabled: true },
      hubmodel: { priority: 2, enabled: true },
    },
  });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.routes.hubmodel.priority, 1);
  assert.equal(migrated.routes["888api"].priority, 2);
  assert.equal(migrated.manual, "888api", "pilihan manual operator dipertahankan");
  // Reorder eksplisit operator (versi 2) dihormati, tidak dihitung ulang.
  const explicit = normalizeControl({
    version: 2,
    mode: "manual",
    manual: "888api",
    routes: {
      "888api": { priority: 1, enabled: true },
      hubmodel: { priority: 2, enabled: true },
    },
  });
  assert.equal(explicit.routes["888api"].priority, 1);
  assert.equal(explicit.routes.hubmodel.priority, 2);
});

test("§6.5 LLM hanya Hubmodel, mode aiide tidak memanggil LLM, helptext tersamar untuk non-admin", async () => {
  // Default model: kandidat termurah yang ada di katalog.
  assert.equal(pickDefaultLlmModel(["glm-5.3-flash", "deepseek-v4-flash"]), "glm-5.3-flash");
  assert.equal(pickDefaultLlmModel(["deepseek-v4-flash", "gpt-image-2"]), "deepseek-v4-flash");
  assert.equal(pickDefaultLlmModel(["gpt-image-2"]), null);
  assert.equal(pickDefaultLlmModel([]), null);
  // select() llm: kunci 888api dilewati meski katalognya berisi model LLM.
  const root = await mkdtemp(join(tmpdir(), "two-provider-llm-"));
  try {
    const vaultKey = randomBytes(32).toString("base64");
    const keyPools = createEncryptedKeyPools({
      file: join(root, "key-pools.enc.json"),
      key: vaultKey,
    });
    await keyPools.add({
      group: "creative",
      provider: "888api",
      label: "Kunci 888API tes",
      secret: "sk-888api-llm-test-1234567890",
    });
    const fetchImpl = async (url) => {
      if (String(url).includes("888api.xin")) return jsonResponse([{ id: "gpt-6-sol" }]);
      if (String(url).includes("huatianli.cc")) return jsonResponse([{ id: "glm-5.3-flash" }]);
      throw Error("unexpected url " + url);
    };
    const caps = createStudioCapabilities({ keyPools, fetchImpl });
    assert.equal(await caps.select({ service: "llm" }), null, "888api saja tidak boleh melayani LLM");
    await keyPools.add({
      group: "creative",
      provider: "hubmodel",
      label: "Kunci Hubmodel tes",
      secret: "sk-hubmodel-llm-test-1234567890",
    });
    const caps2 = createStudioCapabilities({ keyPools, fetchImpl });
    const selected = await caps2.select({ service: "llm" });
    assert.equal(selected.provider, "hubmodel");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  // Mode 'aiide' di /api/workflow/analyse: rencana lokal, LLM tidak dipanggil.
  const root2 = await mkdtemp(join(tmpdir(), "two-provider-llm-http-"));
  let calls = 0;
  const app = createLocalConsole({
    port: 37500 + Math.floor(Math.random() * 10000),
    adminToken: "two-provider-llm-token",
    vaultKey: randomBytes(32).toString("base64"),
    vaultFile: join(root2, "vault"),
    workflowLlmFetchImpl: async () => {
      calls++;
      throw Error("No remote calls allowed");
    },
  });
  await app.listen();
  const origin = "http://127.0.0.1:" + app.server.address().port;
  let cookie = "",
    csrf = "";
  async function call(path, body) {
    const r = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-dramasaku-csrf": csrf,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const data = await r.json().catch(() => ({}));
    if (data.csrf) csrf = data.csrf;
    return { status: r.status, data };
  }
  try {
    await call("/api/login", { token: "two-provider-llm-token" });
    const state = (await call("/api/workflow")).data;
    const saved = (
      await call("/api/workflow/save", {
        projectId: state.projectId,
        expectedRevision: state.revision,
        data: {
          ...state.data,
          brief: "INT. APARTMENT - DAY\nNaya and Dimas wait by the door.",
        },
      })
    ).data;
    const r = await call("/api/workflow/analyse", {
      projectId: saved.projectId,
      expectedRevision: saved.revision,
      mode: "aiide",
      model: "deepseek-v4-pro",
      consent: "I_ACCEPT_PROVIDER_CHARGES",
    });
    assert.equal(r.status, 200);
    assert.equal(
      r.data.data.shots.reduce((n, s) => n + s.duration, 0),
      180,
      "mode aiide jatuh ke rencana lokal (tanpa LLM)",
    );
    assert.equal(calls, 0, "mode aiide tidak boleh memanggil LLM");
  } finally {
    await new Promise((r) => app.server.close(r));
    await rm(root2, { recursive: true, force: true });
  }
  // Helptext llmPicker: non-admin tidak melihat nama provider / ID model.
  const workflowJs = await readFile(join(appRoot, "workflow.js"), "utf8");
  const picker = workflowJs.slice(
    workflowJs.indexOf("  function llmPicker()"),
    workflowJs.indexOf("  function render("),
  );
  assert.ok(picker.length > 100, "llmPicker ditemukan");
  const context = {
    data: { model: "glm-5.3-flash" },
    llmModels: ["glm-5.3-flash", "deepseek-v4-flash"],
    llmProvider: "hubmodel",
    adminView: () => false,
    opt: (list) => list.map((x) => x.label).join(","),
    h: (s) => s,
  };
  vm.createContext(context);
  vm.runInContext(picker, context);
  const nonAdmin = vm.runInContext("llmPicker()", context);
  assert.ok(nonAdmin.includes("Analisis terpilih"));
  assert.equal(nonAdmin.includes("hubmodel"), false);
  assert.equal(nonAdmin.includes("glm-5.3-flash"), false);
  context.adminView = () => true;
  const admin = vm.runInContext("llmPicker()", context);
  assert.ok(admin.includes("hubmodel"));
  assert.ok(admin.includes("glm-5.3-flash"));
});

test("§6.6 Live pilot Volcengine dieliminasi: /api/live/* 404 dan tidak ada jejak volces di kode produk", async () => {
  const root = await mkdtemp(join(tmpdir(), "two-provider-live-"));
  const app = createLocalConsole({
    port: 37500 + Math.floor(Math.random() * 10000),
    adminToken: "two-provider-live-token",
    vaultKey: randomBytes(32).toString("base64"),
    vaultFile: join(root, "vault"),
  });
  await app.listen();
  const origin = "http://127.0.0.1:" + app.server.address().port;
  let cookie = "",
    csrf = "";
  async function call(path, body) {
    const r = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie,
        origin,
        "content-type": "application/json",
        "x-dramasaku-csrf": csrf,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const data = await r.json().catch(() => ({}));
    if (data.csrf) csrf = data.csrf;
    return { status: r.status, data };
  }
  try {
    await call("/api/login", { token: "two-provider-live-token" });
    assert.equal((await call("/api/live/status")).status, 404);
    assert.equal((await call("/api/live/submit", {})).status, 404);
    assert.equal((await call("/api/seedance/catalog")).status, 404);
  } finally {
    await new Promise((r) => app.server.close(r));
    await rm(root, { recursive: true, force: true });
  }
  const files = [];
  for (const dir of ["apps", "packages", "scripts"])
    await listProductFiles(join(here, "..", "..", "..", dir), files);
  for (const file of files) {
    const src = await readFile(file, "utf8");
    for (const needle of ["volces", "operator.las", "seedance-las", "compileSeedanceRequest", "seedanceCatalog", "local-live"])
      assert.equal(src.includes(needle), false, file + " mengandung " + needle);
  }
});

test("§6.7 Lite 888API tidak masuk availableModels bila tidak ada di katalog live; max masuk bila ada", async () => {
  const root = await mkdtemp(join(tmpdir(), "two-provider-lite-"));
  try {
    const vaultKey = randomBytes(32).toString("base64");
    const keyPool = createEncryptedKeyPools({
      file: join(root, "key-pools.enc.json"),
      key: vaultKey,
    });
    await keyPool.add({
      group: "video",
      provider: "888api",
      label: "Kunci 888API tes",
      secret: "sk-888api-lite-test-1234567890",
    });
    const engineFor = (catalog) =>
      createAiideVideoEngine({
        root: join(root, "engine"),
        keyPool,
        catalogFetch: async () => jsonResponse(catalog.map((id) => ({ id }))),
      });
    const withoutLite = await engineFor([
      "seedance2.5-720-max",
      "seedance2.5-flash-720p",
    ]).channelModelIds("888api");
    assert.equal(withoutLite.includes("seedance2.5-720p-lite"), false, "lite tidak ada di katalog live");
    assert.ok(withoutLite.includes("seedance2.5-720-max"), "max masuk bila ada di katalog");
    assert.ok(withoutLite.includes("seedance2.5-flash-720p"));
    const withLite = await engineFor([
      "seedance2.5-720p-lite",
      "seedance2.5-720-max",
    ]).channelModelIds("888api");
    assert.ok(withLite.includes("seedance2.5-720p-lite"), "lite masuk bila katalog live membuktikannya");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("§6.8 Plafon Rp50.000: tidak ada lagi teks Rp30.000 di video-control.js", async () => {
  const src = await readFile(join(appRoot, "video-control.js"), "utf8");
  assert.equal(src.includes("Rp30.000"), false);
  assert.ok(src.includes("Rp50.000"));
  assert.equal(clipLimit, 50000);
});

test("§6.9 Tidak ada URL eksternal OpenAI/Google/Volcengine di jalur kreatif", async () => {
  const files = [];
  for (const dir of ["apps", "packages", "scripts"])
    await listProductFiles(join(here, "..", "..", "..", dir), files);
  assert.ok(files.length > 50, "scan mencakup " + files.length + " file produk");
  for (const file of files) {
    const src = await readFile(file, "utf8");
    for (const host of ["api.openai.com", "generativelanguage.googleapis.com", "volces.com"])
      assert.equal(src.includes(host), false, file + " mengandung " + host);
  }
});

test("Vault key validation (dipindah dari vault.test.mjs yang dihapus bersama vault terenkripsi)", () => {
  assert.doesNotThrow(() => validateVaultKey(randomBytes(32).toString("base64")));
  assert.throws(() => validateVaultKey("bad"), (e) => e.message === "VAULT_KEY_INVALID");
  assert.throws(() => validateVaultKey(""), (e) => e.message === "VAULT_KEY_INVALID");
});
