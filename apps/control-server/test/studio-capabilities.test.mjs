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
    provider: "aiide",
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
