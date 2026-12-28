import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildRunArgs, getDef, isAntigravityCliConversation } from "../electron/lib/providers";

test("antigravity prefers the current agy binary on PATH over the legacy install path", () => {
  const def = getDef("antigravity");
  assert.equal(def.binaries[0], "agy");
  assert.ok(def.binaries.includes("~/.gemini/bin/agy"));
});

test("antigravity run args attach the prompt to -p and put --output-format first", () => {
  const def = getDef("antigravity");
  const prompt = "Fix the failing test -- carefully";
  const { args } = buildRunArgs(def, prompt, {
    model: "gemini-4-hydrogen-high",
    effort: "high",
    mode: "plan",
    sandbox: true,
    approval: "auto",
    resumeSessionId: "conv-cli-123",
    files: ["/tmp/example file.ts"],
  });

  assert.deepEqual(args.slice(0, 2), ["--output-format", "stream-json"]);
  assert.equal(args.filter((a) => a === "-p").length, 0, "never pass valueless -p before another flag");
  assert.equal(args[args.length - 1], `-p=${prompt}\n\nAttached files:\n- /tmp/example file.ts`);
  assert.ok(args.includes("--conversation"));
  assert.equal(args[args.indexOf("--conversation") + 1], "conv-cli-123");
  assert.ok(args.includes("--dangerously-skip-permissions"));
  assert.ok(args.indexOf("--output-format") < args.findIndex((a) => a.startsWith("-p=")));
  assert.ok(!args.includes(prompt), "the prompt must not be left as a bare trailing argument");
});

test("only conversations in the Antigravity CLI conversation store are considered resumable", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "trailmeet-agy-store-"));
  try {
    writeFileSync(path.join(dir, "11111111-2222-4333-8444-555555555555.db"), "");
    assert.equal(isAntigravityCliConversation("11111111-2222-4333-8444-555555555555", dir), true);
    assert.equal(isAntigravityCliConversation("00000000-0000-4000-8000-000000000000", dir), false);
    assert.equal(isAntigravityCliConversation("../11111111-2222-4333-8444-555555555555", dir), false);
    assert.equal(isAntigravityCliConversation(null, dir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
