import test from "node:test";
import assert from "node:assert/strict";
import { normalizeImageSpec, compileImagePrompt } from "../src/image.mjs";
const id = "a".repeat(24);
test("image prompts reuse workflow camera vocabulary and bind ordered real references", () => {
  const prompt = compileImagePrompt(
    "A person listens.",
    {
      size: "Close-up",
      framing: "Over-the-shoulder",
      angle: "Low angle",
      references: [id],
    },
    () => ({ kind: "image", name: "face.png" }),
  );
  assert.match(prompt, /Close-up; framing Over-the-shoulder; angle Low angle/);
  assert.match(prompt, /@Image 1 = face.png/);
  assert.match(prompt, /single still frame/);
  assert.throws(() => normalizeImageSpec({ size: "invented" }));
  assert.throws(() => normalizeImageSpec({ references: [id, id] }));
  assert.throws(
    () =>
      compileImagePrompt("A person listens.", { references: [id] }, () => ({
        kind: "video",
      })),
    { code: "IMAGE_REFERENCE_MISSING" },
  );
  assert.throws(() => compileImagePrompt("x".repeat(4000), {}), {
    code: "IMAGE_PROMPT_TOO_LONG",
  });
});
