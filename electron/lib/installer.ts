import { spawn, type ChildProcess } from "node:child_process";
import { homedir } from "node:os";
import type { ProviderId, ProviderInstallEvent, ProviderSetupInfo } from "../../src/shared/types";
import { augmentedPath } from "./util";

/**
 * Built-in agent installation & sign-in recipes.
 * SECURITY: every command is a hard-coded official installer for a known provider.
 * The renderer only selects a provider id + method id; it can never submit a command.
 */

interface SetupRecipe {
  methods: { id: string; label: string; command: string; description: string }[];
  login?: { args: string[]; label: string; hint?: string };
  hint?: string;
}

const RECIPES: Partial<Record<ProviderId, SetupRecipe>> = {
  opencode: {
    methods: [
      { id: "script", label: "Official install script", command: "curl -fsSL https://opencode.ai/v2/install | bash", description: "Recommended. Downloads the native binary and adds it to PATH." },
      { id: "npm", label: "npm", command: "npm install -g @opencode/cli", description: "Requires Node.js / npm on PATH." },
      { id: "brew", label: "Homebrew", command: "brew install anomalyco/tap/opencode-v2", description: "Requires Homebrew (macOS / Linux)." },
    ],
    login: { args: ["auth", "login"], label: "Sign in to OpenCode", hint: "Choose a model provider and paste its API key. Credentials stay in OpenCode's own auth store." },
    hint: "OpenCode works with many model providers — add at least one provider key after installing.",
  },
  codex: {
    methods: [
      { id: "npm", label: "npm (recommended)", command: "npm install -g @openai/codex", description: "Installs the Codex CLI globally with Node.js / npm." },
      { id: "brew", label: "Homebrew", command: "brew install codex", description: "Requires Homebrew (macOS / Linux)." },
    ],
    login: { args: ["login"], label: "Sign in to Codex", hint: "Opens your browser to sign in with ChatGPT or an OpenAI API key." },
  },
  antigravity: {
    methods: [
      { id: "script", label: "Official install script", command: "curl -fsSL https://antigravity.google/cli/install.sh | bash", description: "Official Google installer — installs agy to ~/.local/bin." },
      { id: "brew", label: "Homebrew cask", command: "brew install --cask antigravity-cli", description: "Requires Homebrew (macOS / Linux). Installs the CLI, not the desktop app." },
    ],
    login: { args: [], label: "Launch Antigravity & sign in", hint: "First launch lets you pick a theme, display mode and trusted folder, then signs in with your Google account (or a Gemini API key)." },
  },
  claude: {
    methods: [
      { id: "script", label: "Official native installer", command: "curl -fsSL https://claude.ai/install.sh | bash", description: "Recommended. Installs Claude Code without requiring Node.js." },
      { id: "npm", label: "npm", command: "npm install -g @anthropic-ai/claude-code", description: "Requires Node.js / npm on PATH." },
    ],
    login: { args: [], label: "Launch Claude Code & sign in", hint: "On first launch Claude Code opens your browser to authenticate. Inside the CLI you can also type /login." },
  },
  gemini: {
    methods: [
      { id: "npm", label: "npm", command: "npm install -g @google/gemini-cli", description: "Requires Node.js / npm on PATH." },
    ],
    login: { args: [], label: "Launch Gemini & sign in", hint: "On first run choose Login with Google or enter a Gemini API key." },
    hint: "Google now also offers Antigravity (agy) for individuals — you can use either agent in MultiAgent.",
  },
  aider: {
    methods: [
      { id: "pip", label: "Python pip", command: "python3 -m pip install --user -U aider-chat", description: "Requires Python 3 and pip on PATH." },
      { id: "uv", label: "uv tool", command: "uv tool install aider-chat", description: "Requires uv on PATH." },
    ],
    login: { args: [], label: "Open Aider & check setup", hint: "Aider uses API keys from your shell environment (e.g. ANTHROPIC_API_KEY, OPENAI_API_KEY). Add one to ~/.zshrc, reopen the terminal, then launch Aider." },
  },
  cursor: {
    methods: [
      { id: "script", label: "Official install script", command: "curl https://cursor.com/install -fsS | bash", description: "Installs the cursor-agent CLI and adds it to PATH." },
    ],
    login: { args: ["login"], label: "Sign in to Cursor CLI", hint: "Opens your browser to authenticate your Cursor account." },
  },
};

export function hasSetupRecipe(providerId: ProviderId): boolean {
  return Boolean(RECIPES[providerId]?.methods?.length);
}

export function getProviderSetupInfo(providerId: ProviderId, docsUrl?: string | null): ProviderSetupInfo | null {
  const r = RECIPES[providerId];
  if (!r) return null;
  return {
    providerId,
    methods: r.methods.map((m) => ({ ...m })),
    login: r.login ? { ...r.login, args: [...r.login.args] } : undefined,
    hint: r.hint,
    docsUrl: docsUrl || undefined,
  };
}

/* -------------------------------------------------------------------------- */
/* Install runner                                                             */
/* -------------------------------------------------------------------------- */

interface ActiveInstall {
  child: ChildProcess;
  providerId: ProviderId;
  runId: string;
  cancelled: boolean;
  timer?: NodeJS.Timeout;
}

const active = new Map<string, ActiveInstall>();

function newRunId(): string {
  return `inst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export type InstallEmitter = (event: ProviderInstallEvent) => void;

/**
 * Run a hard-coded install recipe for a provider. Streams stdout/stderr and a final `done` event.
 * The command never comes from the renderer.
 */
export function startInstall(providerId: ProviderId, methodId: string | undefined, emit: InstallEmitter): { ok: boolean; runId?: string; error?: string } {
  const recipe = RECIPES[providerId];
  if (!recipe || !recipe.methods.length) return { ok: false, error: "This agent has no automated installer — register it as a custom CLI or follow its docs." };
  const method = recipe.methods.find((m) => m.id === methodId) ?? recipe.methods[0];
  if (!method) return { ok: false, error: "Unknown install method." };
  for (const a of active.values()) {
    if (a.providerId === providerId) return { ok: false, error: "An installation is already running for this agent." };
  }
  return runInstallCommand(providerId, method.command, emit);
}

/** Internal runner (exported for tests): executes a fixed command string, never renderer input. */
export function runInstallCommand(providerId: ProviderId, command: string, emit: InstallEmitter): { ok: boolean; runId?: string; error?: string } {
  const runId = newRunId();
  const isWin = process.platform === "win32";
  const shell = isWin ? process.env.ComSpec || "cmd.exe" : process.env.SHELL || "/bin/zsh";
  const args = isWin ? ["/d", "/s", "/c", command] : ["-lc", command];
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: augmentedPath(),
    NO_COLOR: "1",
    FORCE_COLOR: "0",
  };

  let child: ChildProcess;
  try {
    child = spawn(shell, args, {
      cwd: homedir(),
      env,
      detached: !isWin,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
  } catch (err: any) {
    return { ok: false, error: String(err?.message ?? err) };
  }

  const entry: ActiveInstall = { child, providerId, runId, cancelled: false };
  active.set(runId, entry);

  const sendChunk = (stream: "stdout" | "stderr", data: Buffer | string) => {
    const text = data.toString();
    if (!text) return;
    emit({ runId, providerId, type: "chunk", stream, text: text.slice(0, 16000) });
  };
  child.stdout?.on("data", (d) => sendChunk("stdout", d));
  child.stderr?.on("data", (d) => sendChunk("stderr", d));

  let finished = false;
  const finish = (result: { ok: boolean; code?: number | null; error?: string }) => {
    if (finished) return;
    finished = true;
    if (entry.timer) clearTimeout(entry.timer);
    active.delete(runId);
    emit({ runId, providerId, type: "done", ...result });
  };

  // Guard against a shell that hangs forever with no output.
  entry.timer = setTimeout(() => {
    if (active.has(runId)) {
      entry.cancelled = true;
      try {
        if (!isWin && child.pid) process.kill(-child.pid, "SIGTERM");
        else child.kill("SIGTERM");
      } catch {
        /* ignore */
      }
      finish({ ok: false, code: null, error: "Installation timed out after 10 minutes." });
    }
  }, 10 * 60 * 1000);

  child.on("error", (err) => finish({ ok: false, code: null, error: err.message }));
  child.on("close", (code, signal) => {
    if (entry.cancelled) {
      finish({ ok: false, code, error: "Installation cancelled." });
      return;
    }
    if (code === 0) finish({ ok: true, code: 0 });
    else finish({ ok: false, code, error: signal ? `Installer terminated (${signal}).` : `Installer exited with code ${code ?? "unknown"}.` });
  });

  return { ok: true, runId };
}

export function cancelInstall(runId: string): boolean {
  const entry = active.get(runId);
  if (!entry) return false;
  entry.cancelled = true;
  try {
    if (process.platform !== "win32" && entry.child.pid) process.kill(-entry.child.pid, "SIGTERM");
    else entry.child.kill("SIGTERM");
  } catch {
    try {
      entry.child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
  }
  return true;
}

export function cancelAllInstalls(): void {
  for (const runId of [...active.keys()]) cancelInstall(runId);
}
