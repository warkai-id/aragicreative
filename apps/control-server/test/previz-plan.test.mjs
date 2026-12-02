import test from "node:test";
import assert from "node:assert/strict";
import { planPreviz, previzTargets } from "../previz-plan.mjs";
const input = {
  model: "Seedance2.5 · 720P（全参考）",
  ratio: "9:16",
  seconds: 180,
  story: "Pintu kereta terbuka. Dara melangkah ke peron.\nLonceng berbunyi.",
};
test("preserves story order and covers the whole timeline in provider-sized clips", () => {
  const p = planPreviz(input);
  assert.deepEqual(
    p.shots.map((s) => s.text),
    ["Pintu kereta terbuka.", "Dara melangkah ke peron.", "Lonceng berbunyi."],
  );
  assert.equal(p.clips.length, 6);
  assert.deepEqual(
    [...new Set(p.clips.flatMap((c) => c.shotIds))],
    p.shots.map((s) => s.id),
  );
  let frame = 0;
  for (const c of p.clips) {
    assert.equal(c.durationSeconds, 30);
    assert.equal(c.startFrame, frame);
    frame = c.endFrameExclusive;
  }
  assert.equal(frame, 180 * p.fps);
  assert.ok(p.clips.some((c) => c.continuesPrevious));
  assert.deepEqual(p, planPreviz(input));
});
test("balances the tail and enforces each reference model contract", () => {
  const plan = (opts) => planPreviz({ ...input, ...opts });
  assert.deepEqual(
    plan({ seconds: 31 }).clips.map((c) => c.durationSeconds),
    [16, 15],
  );
  // Semua profil kini max 30 dtk (family "external", tanpa batas 15 dtk) —
  // 180 dtk = 6 klip untuk model S maupun Route 3.
  assert.equal(plan({ model: "seedance2.5-S（全参考）" }).clips.length, 6);
  assert.equal(plan({ model: "Seedance2.5 · 720P（全参考）" }).clips.length, 6);
  for (const seconds of [1, 4])
    assert.throws(() => plan({ seconds, model: "seedance2.5-S（全参考）" }), {
      code: "PREVIZ_DURATION_UNREPRESENTABLE",
    });
  // 3 dtk tidak bisa dibagi klip min 4 dtk (Route 3: min = 4).
  assert.throws(() => plan({ model: "Seedance2.5 · 720P（全参考）", seconds: 3 }), {
    code: "PREVIZ_DURATION_UNREPRESENTABLE",
  });
  assert.throws(() => plan({ model: "Seedance2.5 · 720P（全参考）", ratio: "21:9" }), {
    code: "PREVIZ_TARGET",
  });
  const targets = previzTargets();
  assert.ok(targets.every((t) => t.maxVideoReferences >= 1));
  const hubmodel = targets.find((t) => t.id === "Seedance2.5 · 720P稳定（301按秒）");
  assert.equal(hubmodel.maxVideoReferences, 10);
  assert.equal(hubmodel.maxSeconds, 30);
  assert.equal("referenceSeconds" in hubmodel, false);
  for (const seconds of [0, 3601, 5.1])
    assert.throws(() => plan({ seconds }), { code: "PREVIZ_DURATION" });
  for (const story of ["", null, "x".repeat(24001)])
    assert.throws(() => plan({ story }), { code: "PREVIZ_STORY" });
  assert.throws(() => planPreviz(null), { code: "PREVIZ_STORY" });
});

test("assisted manual keeps ordered cuts and direction, rejects mismatches", () => {
  const opts = {
    ...input,
    mode: "manual",
    seconds: 35,
    requirements: "Jaga arah pandang",
    manualClips: [
      { seconds: 5, direction: "Reaksi" },
      { seconds: 30, direction: "ikuti aktor" },
    ],
  };
  const p = planPreviz(opts);
  assert.deepEqual(
    p.clips.map((c) => [c.startFrame, c.endFrameExclusive, c.direction]),
    [
      [0, 120, "Reaksi"],
      [120, 840, "ikuti aktor"],
    ],
  );
  assert.equal(p.requirements, opts.requirements);
  for (const manualClips of [
    [{ seconds: 5 }],
    [],
    [{ seconds: 1 }, { seconds: 34 }],
    [null],
    [{ seconds: 5, direction: 5 }, { seconds: 30 }],
  ]) {
    assert.throws(() => planPreviz({ ...opts, manualClips }), {
      code: "PREVIZ_MANUAL",
    });
  }
  assert.throws(() => planPreviz({ ...opts, ratio: "3:4" }), {
    code: "PREVIZ_TARGET",
  });
});
