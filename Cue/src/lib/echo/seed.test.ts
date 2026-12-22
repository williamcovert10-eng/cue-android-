import assert from "node:assert/strict";
import test from "node:test";
import { seedData } from "./seed.ts";

test("Cue starts with automatic replies disabled", () => {
  const data = seedData();
  assert.equal(data.autoOn, false);
  assert.equal(data.fallbackOn, false);
});
