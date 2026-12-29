import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getProjectQuickContext } from "../electron/lib/files";
import { isNewerVersion, parseVersion } from "../src/shared/version";

test("version comparison detects newer GitHub release tags", () => {
  assert.equal(isNewerVersion("0.2.0", "0.1.0"), true);
  assert.equal(isNewerVersion("v0.2.0", "0.1.0"), true);
  assert.equal(isNewerVersion("0.10.0", "0.9.9"), true);
  assert.equal(isNewerVersion("0.1.0", "0.1.0"), false);
  assert.equal(isNewerVersion("0.1.0", "0.2.0"), false);
  assert.deepEqual(parseVersion("v1.2.3-beta.1"), [1, 2, 3]);
});

test("quick-run context detects python virtualenv, pip files and package scripts", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "trailmeet-quick-context-"));
  try {
    mkdirSync(path.join(dir, ".venv", "bin"), { recursive: true });
    writeFileSync(path.join(dir, ".venv", "bin", "activate"), "# activate\n");
    writeFileSync(path.join(dir, "requirements.txt"), "requests\n");
    writeFileSync(path.join(dir, "pyproject.toml"), "[project]\nname = 'demo'\n");
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ scripts: { dev: "vite", build: "vite build" } }));

    const ctx = getProjectQuickContext(dir);
    assert.equal(ctx.venv, ".venv");
    assert.equal(ctx.hasRequirements, true);
    assert.equal(ctx.hasPyproject, true);
    assert.equal(ctx.pythonFiles, true);
    assert.deepEqual(
      ctx.scripts.map((s) => s.name).sort(),
      ["build", "dev"],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("quick-run context reports no python tooling for a plain folder", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "trailmeet-quick-plain-"));
  try {
    writeFileSync(path.join(dir, "README.md"), "# Plain project\n");
    const ctx = getProjectQuickContext(dir);
    assert.equal(ctx.venv, null);
    assert.equal(ctx.hasRequirements, false);
    assert.equal(ctx.hasPyproject, false);
    assert.equal(ctx.pythonFiles, false);
    assert.deepEqual(ctx.scripts, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
