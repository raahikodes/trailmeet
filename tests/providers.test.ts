import test from "node:test";
import assert from "node:assert/strict";
import { buildRunArgs, getDef } from "../electron/lib/providers";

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
    resumeSessionId: "712c7157-e61f-4cad-a42a-8824c2579d1a",
    files: ["/tmp/example file.ts"],
  });

  assert.deepEqual(args.slice(0, 2), ["--output-format", "stream-json"]);
  assert.equal(args.filter((a) => a === "-p").length, 0, "never pass valueless -p before another flag");
  assert.equal(args[args.length - 1], `-p=${prompt}\n\nAttached files:\n- /tmp/example file.ts`);
  assert.ok(args.includes("--conversation"));
  assert.equal(args[args.indexOf("--conversation") + 1], "712c7157-e61f-4cad-a42a-8824c2579d1a");
  assert.ok(args.includes("--dangerously-skip-permissions"));
  assert.ok(args.indexOf("--output-format") < args.findIndex((a) => a.startsWith("-p=")));
  assert.ok(!args.includes(prompt), "the prompt must not be left as a bare trailing argument");
});

test("antigravity drops stale resume ids that are not in the CLI conversation store", () => {
  const def = getDef("antigravity");
  const { args } = buildRunArgs(def, "hello", { resumeSessionId: "00000000-0000-4000-8000-000000000000" });
  assert.ok(!args.includes("--conversation"));
  assert.equal(args[args.length - 1], "-p=hello");
});
