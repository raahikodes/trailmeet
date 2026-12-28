import test from "node:test";
import assert from "node:assert/strict";
import { cancelInstall, getProviderSetupInfo, hasSetupRecipe, runInstallCommand, startInstall, type InstallEmitter } from "../electron/lib/installer";
import type { ProviderId, ProviderInstallEvent } from "../src/shared/types";

function collect() {
  const events: ProviderInstallEvent[] = [];
  let resolveDone: (ev: ProviderInstallEvent) => void = () => {};
  const done = new Promise<ProviderInstallEvent>((res) => (resolveDone = res));
  const emit: InstallEmitter = (ev) => {
    events.push(ev);
    if (ev.type === "done") resolveDone(ev);
  };
  return { events, emit, done };
}

test("setup recipes are defined for every built-in coding agent", () => {
  const ids: ProviderId[] = ["opencode", "codex", "antigravity", "claude", "gemini", "aider", "cursor"];
  for (const id of ids) {
    assert.equal(hasSetupRecipe(id), true, `${id} should have a setup recipe`);
    const info = getProviderSetupInfo(id, "https://example.com/docs");
    assert.ok(info);
    assert.equal(info!.providerId, id);
    assert.ok(info!.methods.length >= 1);
    for (const m of info!.methods) {
      assert.ok(m.id && m.label && m.command, `${id} method should have id/label/command`);
      assert.ok(!m.command.includes("\n"), "commands must be single-line");
    }
    assert.ok(info!.login, `${id} should have a native sign-in action`);
    assert.equal(info!.docsUrl, "https://example.com/docs");
  }
  assert.equal(getProviderSetupInfo("custom"), null);
  assert.equal(hasSetupRecipe("custom"), false);
});

test("startInstall rejects unknown agents and never accepts commands from the caller", () => {
  const { emit } = collect();
  const res = startInstall("custom", "anything", emit);
  assert.equal(res.ok, false);
  assert.match(res.error ?? "", /custom CLI|installer/i);
});

test("install runner streams stdout/stderr and resolves done on success", async () => {
  const { events, emit, done } = collect();
  const started = runInstallCommand("opencode", "echo installing-tool && echo warning-line >&2 && echo done-ok", emit);
  assert.equal(started.ok, true);
  assert.ok(started.runId);
  const final = await done;
  assert.equal(final.type, "done");
  assert.equal(final.ok, true);
  assert.equal(final.code, 0);
  const text = events.filter((e) => e.type === "chunk").map((e) => e.text ?? "").join("");
  assert.match(text, /installing-tool/);
  assert.match(text, /warning-line/);
  assert.match(text, /done-ok/);
  assert.equal(events.some((e) => e.type === "chunk" && e.stream === "stderr" && (e.text ?? "").includes("warning-line")), true);
});

test("install runner reports non-zero exit codes without throwing", async () => {
  const { emit, done } = collect();
  const started = runInstallCommand("codex", "echo failing >&2 && exit 7", emit);
  assert.equal(started.ok, true);
  const final = await done;
  assert.equal(final.ok, false);
  assert.equal(final.code, 7);
  assert.match(final.error ?? "", /exited with code 7/i);
});

test("running installation can be cancelled", async () => {
  const { emit, done } = collect();
  const started = runInstallCommand("gemini", "sleep 20", emit);
  assert.equal(started.ok, true);
  assert.ok(started.runId);
  const cancelled = cancelInstall(started.runId!);
  assert.equal(cancelled, true);
  const final = await done;
  assert.equal(final.ok, false);
  assert.match(final.error ?? "", /cancelled/i);
  assert.equal(cancelInstall("inst_does_not_exist"), false);
});
