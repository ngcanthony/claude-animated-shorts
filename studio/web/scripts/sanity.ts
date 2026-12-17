// Offline sanity check of the pure validation logic used by the route handlers. Run: npm run check
import assert from "node:assert/strict";
import {
  capUsdFromEnv, isAllowedEmail, newReelId, newRunId, parseAfter, reviseBlocker, titleFromPrompt, validatePrompt,
} from "../lib/validate.ts";

assert.equal(validatePrompt(null).ok, false);
assert.equal(validatePrompt({}).ok, false);
assert.equal(validatePrompt({ prompt: 5 }).ok, false);
assert.equal(validatePrompt({ prompt: "   " }).ok, false);
assert.equal(validatePrompt({ prompt: "x".repeat(4001) }).ok, false);
assert.deepEqual(validatePrompt({ prompt: " squats " }), { ok: true, prompt: "squats" });
assert.equal(validatePrompt({ prompt: "x".repeat(4000) }).ok, true);

assert.equal(isAllowedEmail("A@Example.com", " a@example.com , b@example.com"), true);
assert.equal(isAllowedEmail("c@example.com", "a@example.com"), false);
assert.equal(isAllowedEmail("a@example.com", ""), false);
assert.equal(isAllowedEmail(null, "a@example.com"), false);

for (let i = 0; i < 1000; i++) {
  assert.match(newReelId(), /^[a-z0-9]{12}$/);
  assert.match(newRunId(), /^[a-z0-9]{10}$/);
}

assert.equal(parseAfter(null), 0);
assert.equal(parseAfter("abc"), 0);
assert.equal(parseAfter("1700000000000"), 1700000000000);
assert.equal(capUsdFromEnv(undefined), 25);
assert.equal(capUsdFromEnv("40"), 40);
assert.equal(titleFromPrompt("a\n b ".padEnd(200, "z")).length, 80);

const base = { activeRunId: null, sessionId: "s", spentUsd: 3, capUsd: 25 };
assert.equal(reviseBlocker(base), null);
assert.equal(reviseBlocker({ ...base, activeRunId: "r" })?.code, 409);
assert.equal(reviseBlocker({ ...base, sessionId: null })?.code, 409);
assert.equal(reviseBlocker({ ...base, spentUsd: 25 })?.code, 402);

console.log("sanity: all checks passed");
