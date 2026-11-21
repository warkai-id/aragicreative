import test from "node:test";
import assert from "node:assert/strict";
import { createUserDemo } from "../preview/user/server.mjs";

test("user mock requires a quote, confirms once, queues two works per user and isolates completed media", async (t) => {
  let clock = 100000;
  const server = createUserDemo(":memory:", () => clock);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => server.close(r)));
  const origin = "http://127.0.0.1:" + server.address().port;
  const call = (path, body, cookie, headers = {}) =>
    fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin,
        cookie: cookie || "",
        "content-type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const login = async (account) =>
    (await call("/demo/login", { account })).headers
      .get("set-cookie")
      .split(";")[0];
  const a = await login("director"),
    b = await login("editor");
  const draft = {
    title: "Test karya",
    prompt: "Kamera maju perlahan.",
    ratio: "16:9",
  };
  const quote = async () =>
    (await (await call("/demo/quote", draft, a)).json()).id;
  const first = await quote(),
    next = await quote(),
    third = await quote();
  const confirm = (id, owner) =>
    call("/demo/works/" + id + "/confirm", { agree: true }, owner);
  assert.deepEqual(await (await call("/demo/works", null, a)).json(), []);
  assert.equal(
    (await call("/demo/works/" + first + "/confirm", { agree: false }, a))
      .status,
    422,
  );
  assert.equal((await confirm(first, b)).status, 404);
  const duplicate = await Promise.all([confirm(first, a), confirm(first, a)]);
  assert.deepEqual(
    duplicate.map((r) => r.status),
    [200, 200],
  );
  await confirm(next, a);
  assert.equal((await confirm(third, a)).status, 409);
  assert.equal((await (await call("/demo/works", null, a)).json()).length, 2);
  const media = "/demo/works/" + first + "/media";
  assert.equal((await call(media, null, a)).status, 409);
  clock += 10000;
  assert.equal((await confirm(third, a)).status, 200);
  const partial = await call(media, null, a, { range: "bytes=0-15" });
  assert.equal(partial.status, 206);
  assert.equal((await partial.arrayBuffer()).byteLength, 16);
  assert.equal((await call(media, null, b)).status, 404);
  assert.deepEqual(await (await call("/demo/works", null, b)).json(), []);
  await call("/demo/logout", {}, a);
  assert.equal((await call(media, null, a)).status, 401);
});
