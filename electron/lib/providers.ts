import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { ProviderId, ProviderStatus, Project } from "../../src/shared/types";
import { HOME, exists, expandHome, findExecutable, readJson, runCmd } from "./util";

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  tagline: string;
  color: string;
  glyph: string;
  logo?: string;
  custom?: boolean;
  binaries: string[];
  versionArgs: string[];
  configPaths: string[];
  authPaths: string[];
  historyPath: string | null;
  models: { id: string; label: string }[];
  efforts: string[];
  capabilities: ProviderStatus["capabilities"];
  limitations: string[];
  docsUrl: string;
  env?: Record<string, string>;
}

export const PROVIDER_DEFS: ProviderDefinition[] = [
  {
    id: "opencode",
    name: "OpenCode",
    tagline: "Open-source terminal coding agent",
    color: "#f97316",
    glyph: "OC",
    binaries: ["opencode"],
    versionArgs: ["--version"],
    configPaths: ["~/.config/opencode", "~/.local/share/opencode"],
    authPaths: ["~/.local/share/opencode/auth.json"],
    historyPath: "~/.local/share/opencode/opencode.db",
    models: [
      { id: "opencode/big-pickle", label: "Big Pickle (OpenCode)" },
      { id: "anthropic/claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
      { id: "openai/gpt-5", label: "GPT-5" },
      { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    ],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: false,
      approvals: true,
      sandbox: false,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: [],
    docsUrl: "https://opencode.ai/docs/cli/",
  },
  {
    id: "codex",
    name: "Codex",
    tagline: "OpenAI Codex CLI coding agent",
    color: "#10a37f",
    glyph: "CX",
    binaries: ["codex"],
    versionArgs: ["--version"],
    configPaths: ["~/.codex/config.toml"],
    authPaths: ["~/.codex/auth.json"],
    historyPath: "~/.codex/sessions",
    models: [
      { id: "gpt-5-codex", label: "GPT-5 Codex" },
      { id: "gpt-5", label: "GPT-5" },
      { id: "o3", label: "o3" },
    ],
    efforts: ["low", "medium", "high"],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: true,
      approvals: true,
      sandbox: true,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: [
      "Session history is indexed from ~/.codex/sessions (zstd-compressed rollouts are decompressed read-only).",
    ],
    docsUrl: "https://developers.openai.com/codex/cli/",
  },
  {
    id: "antigravity",
    name: "Antigravity",
    tagline: "Google Antigravity CLI (agy)",
    color: "#4285f4",
    glyph: "AG",
    // Prefer `agy` on PATH: the official installer updates ~/.local/bin/agy, while older
    // installs may still leave a stale copy under ~/.gemini/bin/agy.
    binaries: ["agy", "~/.gemini/bin/agy"],
    versionArgs: ["--version"],
    configPaths: ["~/.gemini/antigravity-cli", "~/.gemini/settings.json"],
    authPaths: ["~/.gemini/oauth_creds.json", "~/.gemini/antigravity-cli/installation_id"],
    historyPath: "~/.gemini/antigravity-cli",
    models: [
      { id: "gemini-4-hydrogen-high", label: "Gemini 4 Hydrogen (High)" },
      { id: "gemini-4-hydrogen-medium", label: "Gemini 4 Hydrogen (Medium)" },
    ],
    efforts: ["low", "medium", "high", "xhigh", "max"],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: true,
      approvals: true,
      sandbox: true,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: [
      "Only sessions in the Antigravity CLI conversation store can be resumed with `agy --conversation <id>`; imported IDE sessions are read-only.",
      "Antigravity's protobuf conversation store is never modified — only conversation summaries and transcripts (CLI and IDE) are read.",
    ],
    docsUrl: "https://antigravity.google/docs",
  },
  {
    id: "claude",
    name: "Claude Code",
    tagline: "Anthropic Claude Code CLI",
    color: "#d97757",
    glyph: "CC",
    binaries: ["claude"],
    versionArgs: ["--version"],
    configPaths: ["~/.claude", "~/.claude.json"],
    authPaths: ["~/.claude/.credentials.json", "~/.claude.json"],
    historyPath: "~/.claude/projects",
    models: [
      { id: "sonnet", label: "Claude Sonnet" },
      { id: "opus", label: "Claude Opus" },
      { id: "haiku", label: "Claude Haiku" },
    ],
    efforts: ["low", "medium", "high"],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: true,
      approvals: true,
      sandbox: true,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: ["Uses `claude -p` print mode with stream-json output; permissions are delegated to Claude's native settings."],
    docsUrl: "https://docs.claude.com/en/docs/claude-code/cli-reference",
  },
  {
    id: "gemini",
    name: "Gemini",
    tagline: "Google Gemini CLI",
    color: "#8e7cff",
    glyph: "GM",
    binaries: ["gemini"],
    versionArgs: ["--version"],
    configPaths: ["~/.gemini/settings.json"],
    authPaths: ["~/.gemini/oauth_creds.json", "~/.gemini/settings.json"],
    historyPath: "~/.gemini/tmp",
    models: [
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    ],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: false,
      approvals: true,
      sandbox: true,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: ["History is read from ~/.gemini/tmp/*/chats when the Gemini CLI has been used standalone."],
    docsUrl: "https://github.com/google-gemini/gemini-cli",
  },
  {
    id: "aider",
    name: "Aider",
    tagline: "AI pair programming in your terminal",
    color: "#20c997",
    glyph: "AI",
    binaries: ["aider"],
    versionArgs: ["--version"],
    configPaths: ["~/.aider.conf.yml", "~/.aider"],
    authPaths: ["~/.aider.conf.yml", "~/.env"],
    historyPath: "~/.aider.chat.history.md",
    models: [
      { id: "sonnet", label: "Claude Sonnet" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "deepseek/deepseek-chat", label: "DeepSeek Chat" },
    ],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: false,
      modelSelection: true,
      reasoningEffort: false,
      approvals: false,
      sandbox: false,
      attachments: true,
      history: true,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: ["Aider does not support resuming non-interactive sessions; imported chat history is read-only."],
    docsUrl: "https://aider.chat/docs/",
  },
  {
    id: "cursor",
    name: "Cursor CLI",
    tagline: "Cursor agent in the terminal",
    color: "#a78bfa",
    glyph: "CU",
    binaries: ["cursor-agent", "agent"],
    versionArgs: ["--version"],
    configPaths: ["~/.cursor"],
    authPaths: ["~/.cursor/cli-config.json", "~/.cursor-agent"],
    historyPath: "~/.cursor/chats",
    models: [
      { id: "auto", label: "Auto" },
      { id: "sonnet-4", label: "Claude Sonnet 4" },
      { id: "gpt-5", label: "GPT-5" },
    ],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: true,
      modelSelection: true,
      reasoningEffort: false,
      approvals: true,
      sandbox: true,
      attachments: true,
      history: false,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: [
      "Cursor does not expose a public conversation history interface — chat history import is unavailable.",
      "Only the public `cursor-agent` print mode is integrated.",
    ],
    docsUrl: "https://cursor.com/cli",
  },
  {
    id: "custom",
    name: "Custom CLI",
    tagline: "Any other compatible CLI agent",
    color: "#94a3b8",
    glyph: "++",
    binaries: [],
    versionArgs: ["--version"],
    configPaths: [],
    authPaths: [],
    historyPath: null,
    models: [],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: false,
      modelSelection: false,
      reasoningEffort: false,
      approvals: false,
      sandbox: false,
      attachments: true,
      history: false,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: ["Provide an executable path in Provider settings. Prompts are passed via stdin as plain text."],
    docsUrl: null as unknown as string,
  },
];

// Dynamic custom providers registered by the user (Add CLI Provider).
const dynamicDefs = new Map<ProviderId, ProviderDefinition>();

export function customProviderDef(config: { id: string; name: string; executable: string; historyPath?: string }): ProviderDefinition {
  const initials = config.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "CL";
  const palette = ["#0F766E", "#7C3AED", "#B45309", "#BE123C", "#1D4ED8", "#475569", "#0369A1"];
  const color = palette[Math.abs(hashCode(config.id)) % palette.length];
  return {
    id: config.id as ProviderId,
    name: config.name,
    tagline: "Custom CLI provider",
    color,
    glyph: initials,
    custom: true,
    binaries: [config.executable],
    versionArgs: ["--version"],
    configPaths: [],
    authPaths: [],
    historyPath: config.historyPath || null,
    models: [],
    efforts: [],
    capabilities: {
      streaming: true,
      resume: false,
      modelSelection: false,
      reasoningEffort: false,
      approvals: false,
      sandbox: false,
      attachments: true,
      history: false,
      interactiveTerminal: true,
      compare: true,
    },
    limitations: [
      "Custom CLI providers receive prompts on stdin. History import is only available for providers with a built-in adapter.",
    ],
    docsUrl: "",
  };
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

export function setCustomProviders(configs: { id: string; name: string; executable: string; historyPath?: string }[] = []) {
  const nextIds = new Set(configs.map((c) => c.id));
  for (const id of [...dynamicDefs.keys()]) {
    if (!nextIds.has(id as string)) dynamicDefs.delete(id);
  }
  for (const config of configs) {
    dynamicDefs.set(config.id as ProviderId, customProviderDef(config));
  }
}

/** Model configured in ~/.codex/config.toml, so chats default to a model the user's account supports. */
export function codexConfiguredModel(): string | null {
  try {
    const raw = readFileSync(expandHome("~/.codex/config.toml"), "utf8");
    const match = raw.match(/^\s*model\s*=\s*["']([^"']+)["']/m);
    return match?.[1]?.trim() || null;
  } catch {
    return null;
  }
}

function codexModels(base: { id: string; label: string }[]): { id: string; label: string }[] {
  const configured = codexConfiguredModel();
  if (configured) {
    return [{ id: configured, label: configured }, ...base.filter((m) => m.id !== configured)];
  }
  // Without a configured model, leave --model unset so Codex picks its own supported default.
  return [{ id: "", label: "Codex default" }, ...base];
}

export function getAllProviderDefs(): ProviderDefinition[] {
  return [...PROVIDER_DEFS.filter((d) => d.id !== "custom"), ...dynamicDefs.values()];
}

export function getDef(id: ProviderId): ProviderDefinition {
  if (dynamicDefs.has(id)) return dynamicDefs.get(id)!;
  return PROVIDER_DEFS.find((d) => d.id === id) ?? PROVIDER_DEFS[0];
}

const logBuffer = new Map<ProviderId, string[]>();

export function logFor(id: ProviderId, line: string) {
  const arr = logBuffer.get(id) ?? [];
  arr.push(`[${new Date().toISOString()}] ${line.replace(/[\r\n]+/g, " ").slice(0, 300)}`);
  while (arr.length > 80) arr.shift();
  logBuffer.set(id, arr);
}

export async function detectProvider(
  def: ProviderDefinition,
  customExecutable?: string,
): Promise<ProviderStatus> {
  const logs: string[] = [];
  const now = new Date().toISOString();
  let executable = def.custom ? (customExecutable || def.binaries[0] || "") : def.binaries[0];
  let resolvedPath: string | null = null;

  if (def.custom) {
    resolvedPath = executable ? findExecutable(executable) : null;
  } else {
    for (const bin of def.binaries) {
      resolvedPath = findExecutable(bin);
      if (resolvedPath) {
        executable = bin;
        break;
      }
    }
  }

  let version: string | null = null;
  let lastError: string | null = null;

  if (resolvedPath) {
    logs.push(`Found executable at ${resolvedPath}`);
    const res = await runCmd(resolvedPath, def.versionArgs, {
      timeout: 8000,
      env: { NO_COLOR: "1", NODE_ENV: process.env.NODE_ENV ?? "production" },
    });
    const raw = (res.stdout || res.stderr).trim();
    logs.push(`version probe exit=${res.code} output=${raw.slice(0, 160)}`);
    if (res.code === 0 && raw) {
      const match = raw.match(/\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?/);
      version = match ? match[0] : raw.split(/\r?\n/)[0].trim();
    } else {
      lastError = raw || `Version probe failed (exit ${res.code})`;
    }
  } else {
    logs.push(def.custom ? "Custom provider executable not found" : "Executable not found on PATH");
    lastError = "Not installed or not on PATH";
  }

  const configPath = def.configPaths.length ? expandHome(def.configPaths[0]) : null;
  const configExists = def.configPaths.some((p) => exists(p));

  let authStatus: ProviderStatus["authStatus"] = "unknown";
  if (def.custom) {
    authStatus = "not-required";
  } else if (def.authPaths.some((p) => exists(p))) {
    if (def.id === "opencode") {
      const auth = readJson<Record<string, unknown>>("~/.local/share/opencode/auth.json");
      authStatus = auth && Object.keys(auth).length > 0 ? "authenticated" : "unknown";
    } else if (def.id === "codex") {
      const auth = readJson<{ OPENAI_API_KEY?: string; tokens?: unknown }>("~/.codex/auth.json");
      authStatus = auth && (auth.OPENAI_API_KEY || auth.tokens) ? "authenticated" : "unknown";
    } else {
      authStatus = "authenticated";
    }
  } else if (resolvedPath) {
    authStatus = def.id === "opencode" ? "unknown" : "not-authenticated";
  } else {
    authStatus = "unknown";
  }

  let historyAvailable = false;
  let historyCount = 0;
  const historyLocation = def.historyPath ? expandHome(def.historyPath) : null;
  if (historyLocation && exists(historyLocation)) {
    historyAvailable = true;
    logs.push(`History location present: ${historyLocation}`);
  }

  const installed = Boolean(resolvedPath);
  const health: ProviderStatus["health"] = !installed
    ? "missing"
    : version
      ? "healthy"
      : "degraded";

  logBuffer.set(def.id, logs);

  return {
    id: def.id,
    name: def.name,
    tagline: def.tagline,
    color: def.color,
    glyph: def.glyph,
    custom: Boolean(def.custom),
    installed,
    version,
    executable,
    resolvedPath,
    configPath,
    configExists,
    authStatus,
    historyAvailable,
    historyLocation,
    historyCount,
    capabilities: def.capabilities,
    models: def.id === "codex" ? codexModels(def.models) : def.models,
    efforts: def.efforts,
    limitations: def.limitations,
    lastChecked: now,
    health,
    lastError,
    docsUrl: def.docsUrl ?? null,
    integrationLogs: logs,
  };
}

/** Only conversations in the CLI's own store can be resumed with `agy --conversation <id>`. */
export function isAntigravityCliConversation(
  nativeId: string | undefined | null,
  conversationsDir = path.join(HOME, ".gemini", "antigravity-cli", "conversations"),
): boolean {
  if (!nativeId) return false;
  const safe = nativeId.replace(/[^a-zA-Z0-9-]/g, "");
  if (!safe || safe !== nativeId) return false;
  return existsSync(path.join(conversationsDir, `${safe}.db`));
}

export function providerEnv(def: ProviderDefinition): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV ?? "production",
    PATH: [path.join(HOME, ".local/bin"), path.join(HOME, ".gemini/bin"), process.env.PATH || ""].join(":"),
    NO_COLOR: "1",
    ...def.env,
  };
}

export function buildRunArgs(
  def: ProviderDefinition,
  prompt: string,
  opts: {
    model?: string;
    effort?: string;
    mode?: string;
    sandbox?: boolean;
    approval?: string;
    resumeSessionId?: string;
    files?: string[];
  },
): { args: string[]; stdin?: string } {
  const files = (opts.files ?? []).filter(Boolean);
  const fileNote = files.length ? `\n\nAttached files:\n${files.map((f) => `- ${f}`).join("\n")}` : "";
  const fullPrompt = `${prompt}${fileNote}`;

  switch (def.id) {
    case "opencode": {
      const args = ["run", "--format", "json"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.resumeSessionId) args.push("--session", opts.resumeSessionId);
      for (const f of files) args.push("--file", f);
      if (opts.approval === "auto") args.push("--auto");
      args.push(fullPrompt);
      return { args };
    }
    case "codex": {
      // Codex refuses to run outside a git repo / trusted directory unless this flag is passed.
      const args = ["exec", "--json", "--skip-git-repo-check"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.approval === "auto") args.push("--dangerously-bypass-approvals-and-sandbox");
      if (opts.resumeSessionId) args.push("resume", opts.resumeSessionId);
      args.push(fullPrompt);
      return { args };
    }
    case "antigravity": {
      // agy's print flag consumes the next argument as its prompt unless the prompt is
      // attached to the flag (`-p=<prompt>`). Put every option before the attached prompt.
      const args = ["--output-format", "stream-json"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.effort) args.push("--effort", opts.effort);
      if (opts.mode) args.push("--mode", opts.mode);
      if (opts.sandbox) args.push("--sandbox");
      if (opts.resumeSessionId) args.push("--conversation", opts.resumeSessionId);
      if (opts.approval === "auto") args.push("--dangerously-skip-permissions");
      args.push(`-p=${fullPrompt}`);
      return { args };
    }
    case "claude": {
      const args = ["-p", "--output-format", "stream-json", "--verbose"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.resumeSessionId) args.push("--resume", opts.resumeSessionId);
      if (opts.approval === "auto") args.push("--permission-mode", "bypassPermissions");
      args.push(fullPrompt);
      return { args };
    }
    case "gemini": {
      const args = ["-p", "--output-format", "stream-json"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.resumeSessionId) args.push("--resume", opts.resumeSessionId);
      args.push(fullPrompt);
      return { args };
    }
    case "aider": {
      const args = ["--message", fullPrompt, "--no-auto-commits", "--yes"];
      if (opts.model) args.push("--model", opts.model);
      for (const f of files) args.push(f);
      return { args };
    }
    case "cursor": {
      const args = ["-p", "--output-format", "stream-json"];
      if (opts.model) args.push("--model", opts.model);
      if (opts.resumeSessionId) args.push("--resume", opts.resumeSessionId);
      args.push(fullPrompt);
      return { args };
    }
    default: {
      const args: string[] = [];
      if (opts.model) args.push("--model", opts.model);
      return { args, stdin: fullPrompt };
    }
  }
}

export function gitInfo(directory: string): Project["vcs"] {
  const { execFileSync } = require("node:child_process") as typeof import("node:child_process");
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" };
  const run = (args: string[]) => {
    try {
      return execFileSync("git", ["-C", directory, ...args], {
        encoding: "utf8",
        timeout: 4000,
        stdio: ["ignore", "pipe", "ignore"],
        env,
      }).trim();
    } catch {
      return null;
    }
  };
  const runRaw = (args: string[]) => {
    try {
      return execFileSync("git", ["-C", directory, ...args], {
        encoding: "utf8",
        timeout: 4000,
        stdio: ["ignore", "pipe", "ignore"],
        env,
      }).trimEnd();
    } catch {
      return null;
    }
  };
  const inside = run(["rev-parse", "--is-inside-work-tree"]);
  if (inside !== "true") return { isRepo: false, branch: null, remote: null, dirty: false, changes: [] };
  let branch = run(["rev-parse", "--abbrev-ref", "HEAD"]);
  if (!branch || branch === "HEAD") branch = run(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  // Unborn repository: symbolic-ref resolves the default branch name even before the first commit.
  if (!branch) branch = run(["branch", "--show-current"]) || "main";
  const remote = run(["remote", "get-url", "origin"]);
  // Do not trimStart: porcelain lines are "XY path" and may start with a space.
  const status = runRaw(["status", "--porcelain"]) ?? "";
  const changes = status.split("\n").filter(Boolean).slice(0, 60);
  return { isRepo: true, branch, remote, dirty: changes.length > 0, changes };
}

export function gitFileDiffSummary(directory: string): { path: string; status: string }[] {
  return gitInfo(directory).changes.map((line) => {
    // Porcelain v1: two status columns, one space, then path.
    return { status: line.slice(0, 2).trim() || "M", path: line.slice(3).trim() };
  });
}

export function hasPath(p: string): boolean {
  return existsSync(expandHome(p));
}
