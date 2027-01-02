import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildRunArgs, getDef, gitInfo, hasOwnGitMetadata, isAntigravityCliConversation } from "../electron/lib/providers";
import { buildContinuationPrompt, shouldForkImported } from "../src/lib/continuation";
import { lastTurnChangedFiles } from "../src/lib/chatChanges";
import type { DiffFile, Message } from "../src/shared/types";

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

test("codex run args always allow non-git directories and resume keeps options before the prompt", () => {
  const def = getDef("codex");
  const fresh = buildRunArgs(def, "Fix the bug", { model: "gpt-5-codex" }).args;
  assert.deepEqual(fresh, ["exec", "--json", "--skip-git-repo-check", "--model", "gpt-5-codex", "Fix the bug"]);

  const resumed = buildRunArgs(def, "Continue", { resumeSessionId: "thread-123" }).args;
  assert.deepEqual(resumed, ["exec", "--json", "--skip-git-repo-check", "resume", "thread-123", "Continue"]);

  const auto = buildRunArgs(def, "Fix it", { approval: "auto" }).args;
  assert.ok(auto.includes("--dangerously-bypass-approvals-and-sandbox"));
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

test("imported Antigravity sessions that aren't natively resumable can fork with context", () => {
  assert.equal(shouldForkImported("antigravity", false), true);
  assert.equal(shouldForkImported("antigravity", true), false);
  assert.equal(shouldForkImported("opencode", true), false);
});

test("continuation prompt includes usable prior messages and the latest user message", () => {
  const prior: Message[] = [
    { id: "1", role: "user", content: "How does movie recommendation work?", createdAt: 1 },
    { id: "2", role: "assistant", content: "It reads the first-row data from the recommendations endpoint.", createdAt: 2 },
    { id: "3", role: "assistant", content: "⚠ Error: -p took --output-format as its prompt", createdAt: 3 },
    { id: "4", role: "user", content: "Can we cache that response?", createdAt: 4 },
  ];
  const prompt = buildContinuationPrompt(prior, "Add a 5 minute cache.");
  assert.ok(prompt);
  assert.match(prompt!, /How does movie recommendation work\?/);
  assert.match(prompt!, /reads the first-row data/);
  assert.match(prompt!, /Can we cache that response\?/);
  assert.doesNotMatch(prompt!, /took --output-format/);
  assert.match(prompt!, /User's latest message:\nAdd a 5 minute cache\.$/);
  assert.equal(buildContinuationPrompt([], "hello"), null);
});

test("continuation prompt names the source provider for fresh-session fallbacks", () => {
  const prior: Message[] = [
    { id: "1", role: "user", content: "My favorite color is cobalt.", createdAt: 1 },
    { id: "2", role: "assistant", content: "Noted — cobalt it is.", createdAt: 2 },
  ];
  const prompt = buildContinuationPrompt(prior, "What is my favorite color?", 10_000, "OpenAI Codex");
  assert.ok(prompt);
  assert.match(prompt!, /previous conversation with OpenAI Codex/);
  assert.match(prompt!, /favorite color is cobalt/);
  assert.match(prompt!, /User's latest message:\nWhat is my favorite color\?$/);
});

test("continuation prompt preserves Trailmeet workspace notes for agent context", () => {
  const prior: Message[] = [
    { id: "1", role: "user", content: "Edit a.ts", createdAt: 1 },
    { id: "2", role: "assistant", content: "Done", createdAt: 2 },
    { id: "3", role: "system", content: "The last modified changes in a.ts were reverted by the user.", createdAt: 3 },
  ];
  const prompt = buildContinuationPrompt(prior, "Continue", 10_000, "OpenAI Codex");
  assert.ok(prompt);
  assert.match(prompt!, /Trailmeet workspace note: The last modified changes in a\.ts were reverted/);
});

test("lastTurnChangedFiles prefers per-run tracked files and infers the latest turn otherwise", () => {
  const file = (p: string): DiffFile => ({ path: p, additions: 1, deletions: 0, lines: [] });
  const files = [file("a.ts"), file("b.ts")];
  const messages: Message[] = [
    { id: "u1", role: "user", content: "edit a", createdAt: 1 },
    { id: "a1", role: "assistant", content: "", createdAt: 2, toolCalls: [{ id: "t1", name: "edit", input: '{"filePath":"a.ts"}' }] },
    { id: "u2", role: "user", content: "edit b", createdAt: 3 },
    { id: "a2", role: "assistant", content: "", createdAt: 4, toolCalls: [{ id: "t2", name: "edit", input: '{"filePath":"b.ts"}' }] },
  ];
  assert.deepEqual(lastTurnChangedFiles(messages, files).map((f) => f.path), ["b.ts"]);
  assert.deepEqual(lastTurnChangedFiles(messages, files, ["a.ts"]).map((f) => f.path), ["a.ts"]);
  assert.deepEqual(lastTurnChangedFiles(messages, files, []).map((f) => f.path), []);
});

test("continuation prompt trims older turns but keeps the newest context within budget", () => {
  const prior: Message[] = [];
  for (let i = 0; i < 40; i++) {
    prior.push({ id: `u${i}`, role: "user", content: `old-user-${i} ${"x".repeat(40)}`, createdAt: i * 2 });
    prior.push({ id: `a${i}`, role: "assistant", content: `old-assistant-${i} ${"y".repeat(40)}`, createdAt: i * 2 + 1 });
  }
  const prompt = buildContinuationPrompt(prior, "latest question", 1200);
  assert.ok(prompt);
  assert.match(prompt!, /\[Earlier conversation was trimmed for length\.\]/);
  assert.match(prompt!, /old-user-39/);
  assert.match(prompt!, /old-assistant-39/);
  assert.doesNotMatch(prompt!, /old-user-0 /);
  assert.match(prompt!, /User's latest message:\nlatest question$/);
  assert.ok(prompt!.length < 2200, `prompt should stay bounded, got ${prompt!.length}`);
});

test("gitInfo only marks folders with their own .git metadata as Git repositories", () => {
  const root = mkdtempSync(path.join(tmpdir(), "trailmeet-gitinfo-"));
  try {
    execFileSync("git", ["-C", root, "init", "-b", "main"], { stdio: "ignore" });
    const nested = path.join(root, "nested-folder");
    mkdirSync(nested);
    assert.equal(hasOwnGitMetadata(root), true);
    assert.equal(hasOwnGitMetadata(nested), false);
    const rootInfo = gitInfo(root);
    assert.equal(rootInfo.isRepo, true);
    assert.equal(rootInfo.branch, "main");
    const nestedInfo = gitInfo(nested);
    assert.equal(nestedInfo.isRepo, false);
    assert.equal(nestedInfo.branch, null);
    assert.deepEqual(nestedInfo.changes, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
