import test from "node:test";
import { googleFixture } from "./support/google.mjs";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { createLocalConsole } from "../server.mjs";
import {
  compileVideo,
  channelAdapter,
} from "../../../packages/providers/src/video-routes.mjs";

const model = "wt-seedance-2.5-720",
  consent = "I_ACCEPT_PROVIDER_CHARGES";
const input = (prompt) => ({
  model,
  prompt,
  mode: "text_to_video",
  ratio: "9:16",
  resolution: "720p",
  duration: 10,
  assets: [],
});

test("central HTTP queue with two operators, duplicate tabs, durable FIFO, scoped progress and real MP4 from mock transport", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "aragi-central-"));
  const key = randomBytes(32),
    adminToken = "local-test-administrator-token",
    posts = [];
  const clip = await readFile(
    new URL("../../../fixtures/fixture-video.mp4", import.meta.url),
  );
  let render = "running",
    ambiguous = false,
    polls = 0;
  const provider = async (url, opts) => {
    if (new URL(url).hostname === "gway.dev") {
      assert(url.endsWith("/models"));
      return Response.json({ data: [{ id: "seedance-2.5-g5-v2" }] });
    }
    assert.equal(new URL(url).hostname, "ai.yunhuiart.cn");
    if (url.endsWith("/models"))
      return Response.json({ data: [{ id: model }] });
    if (opts.method === "POST") {
      posts.push(JSON.parse(opts.body));
      if (ambiguous) throw Error("mock timeout");
      return Response.json({ id: "task_" + posts.length });
    }
    if (url.endsWith("/content"))
      return new Response(clip, { headers: { "content-type": "video/mp4" } });
    polls++;
    return Response.json({ status: render, progress: 62 });
  };
  const port = 44000 + Math.floor(Math.random() * 9000),
    origin = "http://127.0.0.1:" + port;
  const google = await googleFixture();
  const start = async () => {
    const app = createLocalConsole({
      port,
      managedVideo: true,
      googleAuth: google.auth,
      adminToken,
      vaultKey: key,
      vaultFile: join(root, "vault"),
      aiideVideoEnabled: true,
      aiideVideoCapabilityVerified: true,
      aiideReadOnlyEnabled: true,
      channelFetch: provider,
      keyTestFetchImpl: provider,
    });
    await app.listen();
    return app;
  };
  let app = await start();
  const stop = async () => {
    await new Promise((r) => app.server.close(r));
    await app.aiideVideo.close();
  };
  t.after(async () => {
    await stop();
    await rm(root, { recursive: true, force: true });
  });
  async function client(token) {
    const baseHeaders = { origin, "content-type": "application/json" };
    const headers = { ...baseHeaders };
    if(token===adminToken){
      const auth=await fetch(origin+"/api/login",{method:"POST",headers:baseHeaders,body:JSON.stringify({token})});
      assert.equal(auth.status,200);
      headers.cookie=auth.headers.get("set-cookie").split(";")[0];
      headers["x-dramasaku-csrf"]=(await auth.json()).csrf;
    }else{
      const {cookie,session}=await google.login(origin,token);
      headers.cookie=cookie;headers["x-dramasaku-csrf"]=session.csrf;
    }
    return async (path, body) => {
      const res = await fetch(origin + path, {
        headers,
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
      });
      return {
        status: res.status,
        data: res.headers.get("content-type")?.includes("json")
          ? await res.json()
          : Buffer.from(await res.arrayBuffer()),
      };
    };
  }
  let admin = await client(adminToken);
  const at="creator-a", bt="creator-b";
  let a = await client(at),
    b = await client(bt);
  assert.equal((await a("/api/video-control")).status, 403);
  assert.equal((await a("/api/keys")).status, 403);
  await app.keyPools.add({
    label: "WT mock",
    provider: "yunhui",
    group: "video",
    secret: "only-a-mock-secret",
  });
  const settings = {
    provider: "yunhui",
    manual: "yunhui",
    mode: "manual",
    priority: 1,
    limit: 1,
    enabled: true,
    quote: 15000,
    credit: 90000,
  };
  const configure = async (extra) =>
    admin("/api/video-control", {
      ...settings,
      ...extra,
      revision: (await admin("/api/video-control")).data.revision,
    });
  assert.equal((await configure({})).status, 200);
  assert.equal((await configure({ provider: "hubmodel" })).data.error, "AIIDE_NO_ACTIVE_KEY");
  const autoFormat = async () => (await a("/api/video/status")).data.automaticFormat;
  assert.deepEqual((await autoFormat()).resolutions, ["720p"]);
  await app.keyPools.add({label:"Gway mock",provider:"gway",group:"video",secret:"only-a-second-mock"});
  assert.equal((await configure({provider:"gway",manual:"gway"})).status,200);
  const gway = await autoFormat();
  assert.deepEqual(gway.resolutions, ["480p","720p"]);
  assert.doesNotMatch(JSON.stringify(gway), /gway|aiide|yunhui|seedance/i);
  for(const resolution of gway.resolutions){
    const preview=await a("/api/video/preview",{...input("Check dimensions"),model:gway.id,resolution});
    assert.equal(preview.status,200);
  }
  assert.equal((await a("/api/video/preview",{...input("Invalid dimensions"),model:gway.id,resolution:"1080p"})).status,422);
  assert.equal((await configure({mode:"auto"})).status,200);
  assert.deepEqual(new Set((await autoFormat()).resolutions),new Set(["480p","720p"]));
  assert.equal((await configure({provider:"gway",enabled:false})).status,200);
  assert.deepEqual((await autoFormat()).resolutions,["720p"]);
  assert.equal(posts.length,0);
  const prices=(await a("/api/credits/prices")).data;
  const videoOffer=prices.offers.find(o=>o.studio==="video" && o.resolution==="720p");
  assert.equal(videoOffer.estimate,15152);
  assert.equal(videoOffer.cap,15000);
  assert.deepEqual([videoOffer.maxImages,videoOffer.maxVideos,videoOffer.maxAudios],[30,10,10]);
  assert.doesNotMatch(JSON.stringify(prices),/yunhui|seedance|gway|hubmodel|aiide/i);
  const options=(await a("/api/video/catalog")).data.models;
  assert(options.some(m=>m.id===videoOffer.model));
  const preflight=await a("/api/video/preview",{...input("Camera follows the actor"),model:videoOffer.model});
  assert.equal(preflight.status,200);
  assert.equal(preflight.data.quote,15000);
  assert.equal(posts.length,0);
  const submit = (client, prompt, actionId) =>
    client("/api/aiide-video/submit", {
      input: {...input(prompt),model:videoOffer.model},
      consent,
      actionId,
      expectedQuote:15000,
      ownerId: "forged",
    });
  assert.equal((await submit(a,"Unfunded","action-before-funding")).data.error,"CREDIT_INSUFFICIENT");
  const {users}=(await admin("/api/credits/admin")).data;
  for(const user of users.filter(u=>u.id!=="local-admin")){
    assert.equal((await admin("/api/credits/fund",{owner:user.id,kind:"allocation",amount:100000,reference:"QA-"+user.id})).status,200);
  }
  const keyA = "action-a000000000000";
  const [tab1, tab2] = await Promise.all([
    submit(a, "Shot A", keyA),
    submit(a, "Shot A", keyA),
  ]);
  assert.equal(tab1.status, 201);
  assert.equal(tab1.data.job.id, tab2.data.job.id);
  const jid = tab1.data.job.id;
  assert.equal((await a("/api/credits/me")).data.held,15000);
  assert.equal((await b("/api/credits/me")).data.held,0);
  const b1 = (await submit(b, "Shot B", "action-b000000000001")).data.job;
  const a2 = (await submit(a, "Shot A2", "action-a000000000002")).data.job;
  assert.equal(a2.position, 3);
  assert.equal(
    (await submit(a, "Shot A3", "action-a000000000003")).status,
    429,
  );
  assert.equal(
    (await b("/api/aiide-video/jobs/" + jid + "/media")).status,
    404,
  );
  assert.equal(posts.length, 0);
  await app.aiideVideo.pump();
  assert.deepEqual(
    posts.map((p) => p.prompt),
    ["Shot A"],
  );
  const status = await app.aiideVideo.check(jid);
  assert.equal(status.progress, 62);
  const cached = await Promise.all([
    a("/api/aiide-video/jobs/" + jid + "/check", {}),
    a("/api/aiide-video/status"),
  ]);
  assert.equal(cached[0].data.job.progress, 62);
  assert.equal(cached[1].data.occupied, 2);
  assert.equal(polls, 1);
  await stop();
  app = await start();
  admin = await client(adminToken);
  a = await client(at);
  b = await client(bt);
  await app.aiideVideo.pump();
  assert.equal(posts.length, 1);
  render = "completed";
  const ready = await app.aiideVideo.check(jid);
  assert.equal(ready.status, "ready");
  assert.ok(ready.assetId);
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const preview = await app.aiideVideo.mediaPath(jid, { preview: true });
  preview.stream.destroy();
  const { stdout } = await promisify(execFile)("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=codec_name",
    "-of",
    "csv=p=0",
    preview.path,
  ]);
  assert.equal(stdout.trim(), "h264");

  assert.deepEqual(
    (await a("/api/aiide-video/jobs/" + jid + "/media?download=1")).data,
    clip,
  );
  assert.equal(
    (await b("/api/seedance/assets/" + ready.assetId + "/media")).status,
    404,
  );
  assert.equal((await a("/api/seedance/assets")).data.assets.length, 1);
  assert.equal((await b("/api/seedance/assets")).data.assets.length, 0);
  await app.aiideVideo.pump();
  assert.deepEqual(
    posts.map((p) => p.prompt),
    ["Shot A", "Shot B"],
  );
  assert.equal(
    (await b("/api/aiide-video/jobs/" + a2.id + "/cancel", {})).status,
    404,
  );
  assert.equal(
    (await a("/api/aiide-video/jobs/" + a2.id + "/cancel", {})).data.job.status,
    "cancelled",
  );
  assert.equal(
    (await admin("/api/video-control")).data.routes.find(
      (r) => r.id === "yunhui",
    ).credit,
    60000,
  );
  await app.aiideVideo.check(b1.id);
  ambiguous = true;
  const uncertain = (await submit(a, "Uncertain shot", "action-a000000000004"))
    .data.job;
  await app.aiideVideo.pump();
  assert.equal(app.aiideVideo.job(uncertain.id).status, "submission_unknown");
  await app.aiideVideo.pump();
  assert.equal(posts.length, 3);
  assert.equal(
    (
      await a("/api/video-control/reconcile", {
        id: uncertain.id,
        outcome: "confirmed_not_created",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await admin("/api/video-control/reconcile", {
        id: uncertain.id,
        outcome: "confirmed_not_created",
      })
    ).data.status,
    "failed",
  );
  assert.equal(
    (await admin("/api/video-control")).data.routes.find(
      (r) => r.id === "yunhui",
    ).credit,
    60000,
  );
});

test("provider adapters preserve dialogue, bind named multimodal references and reject dangling tags", async () => {
  const assets = ["image", "audio", "video"].map((kind, i) => ({
    id: "asset" + i,
    kind,
    sha256: "mock" + i,
    providerReference: "https://cdn.example/item" + i,
  }));
  const original = {
    ...input("@Image 1 says “Aku pulang.” @Audio 1 @Video 1"),
    model: "seedance-2.5-g5-v2",
    mode: "reference",
    assets: assets.map((a) => ({ assetId: a.id, role: "reference_" + a.kind })),
  };
  const resolve = (id) => assets.find((a) => a.id === id),
    plan = compileVideo(original, resolve, { forDispatch: true });
  assert.equal(plan.payload.prompt, original.prompt);
  assert.deepEqual(plan.payload.videos, [
    { url: assets[2].providerReference, name: "Video 1" },
  ]);
  assert.throws(
    () => compileVideo({ ...original, prompt: "@Image 2" }, resolve),
    { code: "VIDEO_TAG_UNBOUND" },
  );
  assert.throws(() => compileVideo({ ...original, duration: 9 }, resolve), {
    code: "VIDEO_SETTINGS_UNSUPPORTED",
  });
  let posts = 0;
  const adapter = channelAdapter(
    "gway",
    "local-fixture-key",
    async (url, opts) => {
      assert.ok(url.startsWith("https://gway.dev/v1/video/generations"));
      if (opts.method === "POST") {
        posts++;
        return Response.json({ task_id: "task_123" });
      }
      return Response.json({
        data: { status: "FAILURE", error: { message: "参考视频时长超过限制" } },
      });
    },
  );
  assert.equal((await adapter.submit(plan)).providerTaskId, "task_123");
  assert.equal(
    (await adapter.getStatus("task_123")).errorCode,
    "VIDEO_REFERENCE_DURATION",
  );
  assert.equal(posts, 1);
});

test("auto routing respects duration, budget, capacity, verified content origin and the existing paid intent", async (t) => {
  const { createAiideVideoEngine } = await import("../aiide-video.mjs");
  const { createEncryptedKeyPools } = await import(
    "../../../packages/security/src/key-pools.mjs"
  );
  const root = await mkdtemp(join(tmpdir(), "aragi-routing-"));
  let completed = false,
    submitted = 0,
    atCdn = 0;
  const gmodel = "seedance-2.5-g5-v2";
  const transport = async (url, opts) => {
    const u = new URL(url);
    if (u.pathname.endsWith("/models"))
      return Response.json({
        data: [{ id: u.host === "gway.dev" ? gmodel : model }],
      });
    if (opts.method === "POST") {
      submitted++;
      return Response.json({ id: "task_item_" + submitted });
    }
    if (u.host === "assets.example.org") {
      assert.equal(opts.headers.authorization, undefined);
      atCdn++;
      return new Response(
        await readFile(
          new URL("../../../fixtures/fixture-video.mp4", import.meta.url),
        ),
        { headers: { "content-type": "video/mp4" } },
      );
    }
    if (u.pathname.endsWith("/content")) {
      assert.ok(opts.headers.authorization);
      return new Response(null, {
        status: 302,
        headers: { location: "https://assets.example.org/output.mp4" },
      });
    }
    return Response.json({ status: completed ? "completed" : "running" });
  };
  const pool = createEncryptedKeyPools({
    file: join(root, "keys"),
    key: randomBytes(32),
  });
  const config = {
    root,
    keyPool: pool,
    enabled: true,
    capabilityVerified: true,
    managed: true,
    channelFetch: transport,
    catalogFetch: transport,
    channelMediaHosts: { yunhui: ["assets.example.org"] },
  };
  const engine = createAiideVideoEngine(config);
  await engine.init();
  t.after(async () => {
    await engine.close();
    await rm(root, { recursive: true, force: true });
  });
  await assert.rejects(createAiideVideoEngine(config).init());
  const configure = (provider, priority, credit = 45000, enabled = true) =>
    engine.configure({
      provider,
      priority,
      credit,
      enabled,
      manual: "yunhui",
      mode: "auto",
      quote: 16000,
      limit: 1,
      revision: engine.control().revision,
    });
  for (const [i, p] of ["yunhui", "gway"].entries()) {
    await pool.add({
      provider: p,
      group: "video",
      label: p,
      secret: "mock-key-for-" + p,
    });
    await configure(p, i + 1);
  }
  const clip = { ...input("Approved dialogue"), model: "aragi-seedance-2.5" };
  assert.equal((await engine.prepare(clip)).provider, "yunhui");
  const one = await engine.submit(
    { input: clip, consent },
    null,
    "workflow",
    "A",
  );
  await engine.pump();
  assert.equal((await engine.prepare(clip)).provider, "gway");
  await assert.rejects(
    engine.submit({ input: clip, consent }, null, "workflow", "A"),
    { code: "VIDEO_CLIP_BUDGET" },
  );
  assert.equal(
    (await engine.prepare({ ...clip, duration: 5 })).provider,
    "yunhui",
  );
  const two = await engine.submit(
    { input: { ...clip, prompt: "Next clip" }, consent },
    null,
    "motion_camera",
    "A",
  );
  assert.equal(two.provider, "gway");
  await assert.rejects(
    engine.submit(
      { input: { ...clip, prompt: "Third clip" }, consent },
      null,
      "local_generation",
      "A",
    ),
    { code: "VIDEO_ACCOUNT_FULL" },
  );
  await configure("yunhui", 1, 29000, false);
  completed = true;
  assert.equal((await engine.check(one.id)).status, "ready");
  assert.equal(atCdn, 1);
  assert.equal(submitted, 1);
  assert.equal((await engine.cancel(two.id, "A")).status, "cancelled");
  const guard = {
    provider: "gway",
    priority: 2,
    credit: 32000,
    enabled: true,
    manual: "gway",
    mode: "manual",
    quote: 31000,
    limit: 1,
    revision: engine.control().revision,
  };
  await assert.rejects(engine.configure(guard), {
    code: "VIDEO_ROUTE_INVALID",
  });
  await assert.rejects(
    engine.configure({ ...guard, quote: 16000, revision: 0 }),
    { code: "VIDEO_CONTROL_CHANGED" },
  );
});

test("public staging admits the configured HTTPS origin only after local default-password rotation", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "aragi-origin-"));
  const { teamPassword } = await import("../team-password.mjs");
  const config = {
    port: 46000 + Math.floor(Math.random() * 6000),
    teamLogin: true,
    managedVideo: true,
    adminToken: "fixture-admin-token-long",
    vaultKey: randomBytes(32),
    vaultFile: join(root, "vault"),
    publicOrigin: "https://studio.example.org",
  };
  const app = createLocalConsole(config);
  await assert.rejects(app.listen(), /CHANGE_DEFAULT_PASSWORD/);
  await teamPassword(join(root, "team-password.json")).replace(
    "ExampleFixture9!",
  );
  await app.listen();
  t.after(async () => {
    await new Promise((r) => app.server.close(r));
    await app.aiideVideo.close();
    await rm(root, { recursive: true, force: true });
  });
  const { request } = await import("node:http");
  function login(origin) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port: config.port,
          path: "/api/login",
          method: "POST",
          headers: {
            host: "studio.example.org",
            origin,
            "content-type": "application/json",
          },
        },
        (res) => {
          res.resume();
          resolve({
            status: res.statusCode,
            cookies: res.headers["set-cookie"],
          });
        },
      );
      req.on("error", reject);
      req.end(JSON.stringify({ token: "ExampleFixture9!" }));
    });
  }
  assert.equal((await login("https://other.example.org")).status, 403);
  const ok = await login(config.publicOrigin);
  assert.equal(ok.status, 200);
  assert.match(ok.cookies[0], /; Secure/);
});

test("pre-control AIIDE jobs migrate once and retain routing to their original key", async (t) => {
  const { createAiideVideoEngine } = await import("../aiide-video.mjs");
  const { createEncryptedKeyPools } = await import(
    "../../../packages/security/src/key-pools.mjs"
  );
  const root = await mkdtemp(join(tmpdir(), "aragi-migration-"));
  const pool = createEncryptedKeyPools({
    file: join(root, "keys"),
    key: randomBytes(32),
  });
  await pool.add({
    label: "legacy account",
    secret: "mock-only-legacy-key",
    group: "video",
    provider: "aiide",
  });
  let posts = 0;
  const transport = async (url, opts) => {
    if (opts.method === "POST") {
      posts++;
      return Response.json({ id: "task_legacy_ok" });
    }
    return Response.json({ data: { status: "RUNNING", progress: "41%" } });
  };
  const config = {
    root,
    keyPool: pool,
    enabled: true,
    capabilityVerified: true,
    fetchImpl: transport,
  };
  const old = createAiideVideoEngine(config);
  await old.init();
  const j = await old.submit({
    input: {
      ...input("Original asset"),
      model: "doubao-seedance-2-0-fast-260128",
      resolution: "provider_default",
    },
    consent,
  });
  await old.close();
  const central = createAiideVideoEngine({ ...config, managed: true });
  await central.init();
  t.after(async () => {
    await central.close();
    await rm(root, { recursive: true, force: true });
  });
  assert.equal(central.job(j.id).ownerId, "local-admin");
  assert.equal(central.job(j.id).providerTaskId, "task_legacy_ok");
  await central.pump();
  assert.equal((await central.check(j.id)).progress, 41);
  assert.equal(posts, 1);
});

test("bilingual feedback classifies known errors and keeps absent progress indeterminate", async () => {
  const { feedbackCode, providerProgress, retryDelay } = await import(
    "../../../packages/providers/src/video-feedback.mjs"
  );
  for (const raw of [null, "", false, "-1", 101])
    assert.equal(providerProgress(raw), null);
  assert.equal(providerProgress("0%"), 0);
  assert.equal(providerProgress(100), 100);
  assert.equal(
    feedbackCode({ error: { message: "余额不足" } }),
    "VIDEO_BALANCE",
  );
  assert.equal(
    feedbackCode({ error: { message: "内容审核违规" } }),
    "VIDEO_CONTENT_POLICY",
  );
  assert.equal(
    feedbackCode({ error: { message: "unspecified error" } }),
    "VIDEO_PROVIDER_FAILED",
  );
  assert.equal(retryDelay(new Headers({ "retry-after": "120" })), 120000);
});
