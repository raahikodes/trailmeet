"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { Ms, ProviderLogo } from "./ProviderLogo";
import { bridge, hasBridge } from "@/lib/bridge";
import { shortPath } from "@/lib/format";
import type { TerminalTab } from "@/lib/store";
import type { QuickRunContext } from "@/shared/types";
import "@xterm/xterm/css/xterm.css";

const EMPTY_QUICK_CONTEXT: QuickRunContext = {
  scripts: [],
  hasRequirements: false,
  hasPyproject: false,
  venv: null,
  pythonFiles: false,
};

const LIGHT_TERMINAL_THEME = {
  // Transparent background so the terminal card surface (bg-terminal) shows through.
  background: "rgba(0, 0, 0, 0)",
  foreground: "#18181b",
  cursor: "#2563eb",
  cursorAccent: "#ffffff",
  selectionBackground: "rgba(37, 99, 235, 0.22)",
  black: "#18181b",
  red: "#ba1a1a",
  green: "#15803d",
  yellow: "#a16207",
  blue: "#2563eb",
  magenta: "#a21caf",
  cyan: "#0e7490",
  white: "#52525b",
  brightBlack: "#71717a",
  brightRed: "#dc2626",
  brightGreen: "#16a34a",
  brightYellow: "#ca8a04",
  brightBlue: "#1d4ed8",
  brightMagenta: "#c026d3",
  brightCyan: "#0891b2",
  brightWhite: "#18181b",
};

const DARK_TERMINAL_THEME = {
  background: "rgba(0, 0, 0, 0)",
  foreground: "#f4f4f5",
  cursor: "#60a5fa",
  cursorAccent: "#27272a",
  selectionBackground: "rgba(59, 130, 246, 0.30)",
  black: "#18181b",
  red: "#f87171",
  green: "#4ade80",
  yellow: "#facc15",
  blue: "#60a5fa",
  magenta: "#c084fc",
  cyan: "#22d3ee",
  white: "#e4e4e7",
  brightBlack: "#71717a",
  brightRed: "#fca5a5",
  brightGreen: "#86efac",
  brightYellow: "#fde047",
  brightBlue: "#93c5fd",
  brightMagenta: "#d8b4fe",
  brightCyan: "#67e8f9",
  brightWhite: "#fafafa",
};

function TerminalInstance({ tab, visible }: { tab: TerminalTab; visible: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const termRef = useRef<import("@xterm/xterm").Terminal | null>(null);
  const fitRef = useRef<any>(null);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const theme = useApp((s) => s.theme);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // Live-switch the xterm palette when the app toggles between light and dark mode.
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.theme = theme === "dark" ? DARK_TERMINAL_THEME : LIGHT_TERMINAL_THEME;
    try {
      term.refresh(0, term.rows - 1);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    if (!containerRef.current || !hasBridge() || startedRef.current) return;
    startedRef.current = true;
    let disposed = false;
    let term: import("@xterm/xterm").Terminal | null = null;
    let fit: any = null;
    const cleanups: (() => void)[] = [];

    (async () => {
      const [{ Terminal }, { FitAddon }, { WebLinksAddon }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit"),
        import("@xterm/addon-web-links"),
      ]);
      if (disposed || !containerRef.current) return;
      term = new Terminal({
        allowTransparency: true,
        cursorBlink: true,
        cursorStyle: "bar",
        fontFamily: '"JetBrains Mono", "Geist Mono Variable", ui-monospace, Menlo, monospace',
        fontSize: 12,
        lineHeight: 1.5,
        letterSpacing: 0.1,
        scrollback: 6000,
        theme: themeRef.current === "dark" ? DARK_TERMINAL_THEME : LIGHT_TERMINAL_THEME,
        allowProposedApi: true,
      });
      fit = new FitAddon();
      term.loadAddon(fit);
      try {
        term.loadAddon(new WebLinksAddon());
      } catch {
        /* optional */
      }
      term.open(containerRef.current);
      termRef.current = term;
      fitRef.current = fit;
      if (visibleRef.current) {
        try {
          fit.fit();
        } catch {
          /* ignore */
        }
      }

      const res = await bridge().terminal.create({
        id: tab.id,
        title: tab.title,
        kind: tab.kind,
        providerId: tab.providerId,
        cwd: tab.cwd,
        cols: term.cols,
        rows: term.rows,
        command: tab.command,
        args: tab.args,
      });
      if (!res) {
        term.writeln("\x1b[31mFailed to start terminal process.\x1b[0m");
        return;
      }
      const st = useApp.getState();
      st.markTerminalStarted(tab.id, { pid: res.pid ?? undefined, shell: st.shellInfo.shell });

      const offData = bridge().terminal.onData(({ id, data }) => {
        if (id === tab.id && term) term.write(data);
      });
      const offExit = bridge().terminal.onExit(({ id, code }) => {
        if (id !== tab.id || !term) return;
        term.writeln(`\r\n\x1b[38;5;245m[process exited with code ${code}]\x1b[0m`);
        useApp.getState().markTerminalExited(tab.id, code);
      });
      cleanups.push(offData, offExit);

      const inputDisp = term.onData((data) => bridge().terminal.write(tab.id, data));
      cleanups.push(() => inputDisp.dispose());

      const resize = () => {
        try {
          if (!fit || !term || !containerRef.current || containerRef.current.offsetParent === null) return;
          fit.fit();
          bridge().terminal.resize(tab.id, term.cols, term.rows);
        } catch {
          /* ignore */
        }
      };
      const ro = new ResizeObserver(() => {
        if (visibleRef.current) resize();
      });
      ro.observe(containerRef.current);
      cleanups.push(() => ro.disconnect());
      const onWinResize = () => visibleRef.current && resize();
      window.addEventListener("resize", onWinResize);
      cleanups.push(() => window.removeEventListener("resize", onWinResize));
      cleanups.push(() => {
        try {
          fitRef.current = null;
          termRef.current = null;
        } catch {
          /* ignore */
        }
      });
      (cleanups as any).__resize = resize;
    })().catch((err) => {
      useApp.getState().pushToast(`Terminal error: ${err?.message ?? err}`, "error");
    });

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
      try {
        term?.dispose();
      } catch {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.id]);

  useEffect(() => {
    if (!visible) return;
    const t1 = setTimeout(() => {
      try {
        if (fitRef.current && containerRef.current?.offsetParent !== null) {
          fitRef.current.fit();
          const term = termRef.current;
          if (term) bridge().terminal.resize(tab.id, term.cols, term.rows);
          term?.focus();
        }
      } catch {
        /* ignore */
      }
    }, 80);
    return () => clearTimeout(t1);
  }, [visible, tab.id]);

  return <div className="w-full flex-1 min-h-0" ref={containerRef} />;
}

interface QuickRunItem {
  key: string;
  label: string;
  cmd: string;
  id?: string;
}

export function ShellView({ active: viewActive }: { active: boolean }) {
  const tabs = useApp((s) => s.terminalTabs);
  const activeTerminalId = useApp((s) => s.activeTerminalId);
  const providers = useApp((s) => s.providers);
  const projects = useApp((s) => s.projects);
  const activeProjectId = useApp((s) => s.activeProjectId);
  const home = useApp((s) => s.home);
  const shellInfo = useApp((s) => s.shellInfo);
  const customQuickRuns = useApp((s) => s.prefs.quickRuns ?? []);
  const launchTerminal = useApp((s) => s.launchTerminal);
  const setActiveTerminal = useApp((s) => s.setActiveTerminal);
  const closeTerminalTab = useApp((s) => s.closeTerminalTab);
  const renameTerminalTab = useApp((s) => s.renameTerminalTab);
  const addQuickRun = useApp((s) => s.addQuickRun);
  const removeQuickRun = useApp((s) => s.removeQuickRun);
  const pushToast = useApp((s) => s.pushToast);
  const [split, setSplit] = useState(false);
  const [quickContext, setQuickContext] = useState<QuickRunContext>(EMPTY_QUICK_CONTEXT);
  const [promptText, setPromptText] = useState("");
  const [addQuickOpen, setAddQuickOpen] = useState(false);
  const [quickLabel, setQuickLabel] = useState("");
  const [quickCommand, setQuickCommand] = useState("");
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameTabDraft, setRenameTabDraft] = useState("");
  const cancelTabRenameRef = useRef(false);
  const autoLaunched = useRef(false);

  const project = projects.find((p) => p.id === activeProjectId);
  const directory = project?.directory || "";

  // Open one real login shell at the global home directory the first time the Shell view is shown.
  useEffect(() => {
    if (viewActive && tabs.length === 0 && !autoLaunched.current) {
      autoLaunched.current = true;
      launchTerminal({ kind: "shell", cwd: home || undefined });
    }
  }, [viewActive, tabs.length, home, launchTerminal]);

  useEffect(() => {
    if (!viewActive || !directory || !hasBridge()) {
      setQuickContext(EMPTY_QUICK_CONTEXT);
      return;
    }
    bridge()
      .projects.quickContext(directory)
      .then((res) => setQuickContext(res ?? EMPTY_QUICK_CONTEXT))
      .catch(() => setQuickContext(EMPTY_QUICK_CONTEXT));
  }, [viewActive, directory]);

  const activeTab = tabs.find((t) => t.id === activeTerminalId) ?? tabs[tabs.length - 1] ?? null;
  const secondTab = tabs.find((t) => t.id !== activeTab?.id) ?? null;
  const installedAgents = providers.filter((p) => p.installed);

  const quickRuns = useMemo(() => {
    const items: QuickRunItem[] = [];
    const shQuote = (value: string) => `"${value.replace(/(["\\$`])/g, "\\$1")}"`;
    // Project-aware quick commands run in a subshell so the global terminal stays at its current directory.
    const inProject = (cmd: string) => (directory ? `(cd ${shQuote(directory)} && ${cmd})` : cmd);

    for (const p of installedAgents) {
      const bin = p.id === "antigravity" ? "agy" : p.executable?.split("/").pop() || p.id;
      items.push({ key: `agent-${p.id}`, label: bin, cmd: `${bin} --version` });
    }

    if (directory) {
      const py = quickContext;
      const venvDir = py.venv ? `${directory.replace(/\/+$/, "")}/${py.venv}` : "";
      const pipCmd = py.venv ? `${shQuote(`${py.venv}/bin/pip`)}` : "python3 -m pip";
      if (py.venv) {
        items.push({ key: "py-activate", label: "activate venv", cmd: `source ${shQuote(`${venvDir}/bin/activate`)}` });
      }
      if (py.hasRequirements) {
        items.push({ key: "py-pip-requirements", label: "pip install -r", cmd: inProject(`${pipCmd} install -r requirements.txt`) });
      }
      if (py.hasPyproject) {
        items.push({ key: "py-pip-editable", label: "pip install -e .", cmd: inProject(`${pipCmd} install -e .`) });
      }
      if (!py.venv && py.pythonFiles) {
        items.push({ key: "py-create-venv", label: "create venv", cmd: inProject("python3 -m venv .venv") });
      }

      const priority = ["dev", "test", "build", "lint", "typecheck", "start"];
      const scriptNames = quickContext.scripts
        .map((s) => s.name)
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => {
          const ia = priority.indexOf(a);
          const ib = priority.indexOf(b);
          return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
        })
        .slice(0, 6);
      for (const name of scriptNames) {
        items.push({ key: `npm-${name}`, label: `npm run ${name}`, cmd: inProject(`npm run ${name}`) });
      }
    }

    items.push({ key: "git-status", label: "git status", cmd: inProject("git status -s") });

    for (const q of customQuickRuns) {
      items.push({ key: `custom-${q.id}`, label: q.label, cmd: q.command, id: q.id });
    }
    return items;
  }, [installedAgents, quickContext, directory, customQuickRuns]);

  const writeToActive = (data: string) => {
    if (!activeTab) return;
    const send = () => bridge().terminal.write(activeTab.id, data);
    if (activeTab.started) send();
    else setTimeout(send, 450);
  };

  const runCommand = (cmd: string) => {
    if (!activeTab) {
      pushToast("Open a terminal first", "info");
      return;
    }
    writeToActive(cmd + "\r");
  };

  const submitPrompt = () => {
    const cmd = promptText.trim();
    if (!cmd) return;
    runCommand(cmd);
    setPromptText("");
  };

  const beginTabRename = (tab: TerminalTab) => {
    cancelTabRenameRef.current = false;
    setRenamingTabId(tab.id);
    setRenameTabDraft(tab.title);
  };

  const commitTabRename = () => {
    const id = renamingTabId;
    setRenamingTabId(null);
    if (!id) return;
    if (cancelTabRenameRef.current) {
      cancelTabRenameRef.current = false;
      return;
    }
    const clean = renameTabDraft.replace(/\s+/g, " ").trim();
    if (clean) renameTerminalTab(id, clean);
  };

  const submitQuickRun = async () => {
    const label = quickLabel.trim();
    const command = quickCommand.trim();
    if (!label || !command) {
      pushToast("Quick run needs both a label and a command", "error");
      return;
    }
    const ok = await addQuickRun(label, command);
    if (!ok) {
      pushToast("Could not save quick run", "error");
      return;
    }
    pushToast(`Quick run "${label}" added`, "success");
    setQuickLabel("");
    setQuickCommand("");
    setAddQuickOpen(false);
  };

  const removeCustomQuickRun = async (id: string, label: string) => {
    const ok = await removeQuickRun(id);
    if (ok) pushToast(`Quick run "${label}" removed`, "info");
  };

  return (
    <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-light-surface-container-lowest">
      {/* Shell tab-based header */}
      <div className="h-12 px-gutter-md border-b border-light-outline-variant/40 bg-light-surface-container-lowest flex items-center justify-between gap-gutter-md shrink-0 titlebar-drag">
        <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto">
          <div id="shell-tabs-bar" role="tablist" aria-label="Open terminal tabs" className="flex items-center gap-1">
            {tabs.map((t) => {
              const isSelected = t.id === activeTab?.id;
              const live = t.started && !t.exited;
              if (renamingTabId === t.id) {
                return (
                  <div
                    key={t.id}
                    className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-lg bg-light-surface-container border border-light-outline-variant/40 shrink-0"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${live ? "bg-success" : "bg-light-outline"}`} aria-hidden="true" />
                    <input
                      autoFocus
                      type="text"
                      value={renameTabDraft}
                      maxLength={60}
                      aria-label="Terminal name"
                      onChange={(e) => setRenameTabDraft(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={commitTabRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitTabRename();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          cancelTabRenameRef.current = true;
                          setRenamingTabId(null);
                        }
                      }}
                      className="w-[160px] max-w-[220px] rounded border border-light-primary bg-light-surface-container-lowest px-1.5 py-0.5 font-mono text-mono-sm text-light-on-surface focus:outline-none"
                    />
                  </div>
                );
              }
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  title={`${t.title} — ${t.cwd} · double-click to rename`}
                  onClick={() => setActiveTerminal(t.id)}
                  onDoubleClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    beginTabRename(t);
                  }}
                  className={`group inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-lg transition-colors duration-state-change ease-state-change font-body text-body-sm shrink-0 ${
                    isSelected
                      ? "bg-light-surface-container text-light-on-surface"
                      : "text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${live ? "bg-success" : "bg-light-outline"}`} aria-hidden="true" />
                  {t.kind === "agent" && t.providerId && <ProviderLogo id={t.providerId} className="w-3.5 h-3.5" />}
                  <span className="max-w-[180px] truncate">{t.title}</span>
                  <span
                    role="button"
                    tabIndex={-1}
                    className="inline-flex items-center justify-center w-4 h-4 rounded opacity-0 group-hover:opacity-100 hover:bg-light-surface-container transition-opacity"
                    title="Close terminal"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTerminalTab(t.id);
                    }}
                  >
                    <Ms name="close" className="text-[13px]" />
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            title="New terminal tab"
            aria-label="New terminal tab"
            onClick={() => launchTerminal({ kind: "shell" })}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors shrink-0"
          >
            <Ms name="add" className="text-[15px]" />
          </button>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            title="Clear terminal"
            aria-label="Clear terminal"
            onClick={() => runCommand("clear")}
            disabled={!activeTab}
            className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors disabled:opacity-40"
          >
            <Ms name="delete_sweep" className="text-[15px]" />
          </button>
          <button
            type="button"
            title={split ? "Unsplit terminal" : "Split terminal"}
            aria-label="Split terminal"
            aria-pressed={split}
            disabled={tabs.length < 2}
            onClick={() => setSplit((v) => !v)}
            className={`inline-flex items-center justify-center w-6 h-6 rounded transition-colors disabled:opacity-40 ${
              split ? "bg-light-surface-container text-light-on-surface" : "text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
            }`}
          >
            <Ms name="splitscreen_right" className="text-[15px]" />
          </button>
        </div>
      </div>

      {/* Terminal viewport */}
      <div className="flex-1 px-gutter-xl py-gutter-md flex flex-col gap-gutter-md min-h-0">
        {/* Quick CLI launcher strip */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Quick run:</span>
            {quickRuns.map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => runCommand(q.cmd)}
                onContextMenu={
                  q.id
                    ? (e) => {
                        e.preventDefault();
                        void removeCustomQuickRun(q.id!, q.label);
                      }
                    : undefined
                }
                title={q.id ? `${q.cmd} — click to run · right-click to remove` : q.cmd}
                className={`px-2.5 py-0.5 rounded-full border font-label text-label-sm transition-colors duration-state-change ${
                  q.id
                    ? "bg-light-primary/10 border-light-primary/40 text-light-on-surface"
                    : "bg-light-surface-container-low border-light-outline-variant/40 hover:bg-light-surface-container text-light-on-surface"
                }`}
              >
                {q.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setQuickLabel("");
                setQuickCommand("");
                setAddQuickOpen(true);
              }}
              title="Add a custom quick run"
              className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-dashed border-light-outline-variant hover:border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors"
            >
              <Ms name="add" className="text-[13px]" />
              Add
            </button>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            pid {activeTab?.pid ?? "—"} · {shellInfo.shellName} {shellInfo.shellVersion.match(/\d+\.\d+(?:\.\d+)?/)?.[0] ?? ""}
          </span>
        </div>

        {tabs.length === 0 ? (
          <div className="flex-1 rounded-lg bg-light-surface-container-lowest border border-dashed border-light-outline-variant flex flex-col items-center justify-center gap-2 text-light-on-surface-variant min-h-[320px]">
            <Ms name="terminal" className="text-[26px] text-light-outline" />
            <p className="font-body text-body-sm">No terminals open.</p>
            <button
              type="button"
              onClick={() => launchTerminal({ kind: "shell" })}
              className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              <Ms name="add" className="text-[15px]" /> New terminal
            </button>
          </div>
        ) : (
          <div
            className={`flex-1 min-h-0 ${
              split && secondTab && activeTab ? "grid grid-cols-2 gap-gutter-md" : "flex flex-col"
            }`}
            style={{ minHeight: 420 }}
          >
            {tabs.map((t) => {
              const show = t.id === activeTab?.id || (split && Boolean(secondTab) && t.id === secondTab?.id);
              return (
                <div
                  key={t.id}
                  style={{ display: show ? "flex" : "none" }}
                  className="min-h-0 min-w-0 h-full rounded-2xl bg-terminal text-terminal-foreground border border-light-outline-variant/40 p-gutter-md flex-col overflow-hidden"
                >
                  <TerminalInstance tab={t} visible={show} />
                  {t.id === activeTab?.id && (
                    <div className="pt-gutter-sm mt-gutter-sm border-t border-terminal-foreground/10 flex items-center gap-gutter-sm font-mono text-mono-sm shrink-0">
                      <span className="text-light-primary shrink-0">$</span>
                      <input
                        id="shell-cmd-input"
                        type="text"
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            submitPrompt();
                          }
                        }}
                        placeholder="Type a command (e.g. git diff --stat) and press Enter..."
                        aria-label="Shell command input"
                        className="flex-1 bg-transparent border-0 p-0 font-mono text-mono-sm text-terminal-foreground placeholder:text-terminal-foreground/40 focus:outline-none focus:ring-0"
                      />
                      <button
                        type="button"
                        onClick={submitPrompt}
                        className="px-gutter-sm py-0.5 rounded-md bg-brand text-brand-foreground font-label text-label-sm hover:opacity-90 transition-opacity"
                      >
                        Run
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / manage custom quick runs */}
      {addQuickOpen && (
        <div className="fixed inset-0 z-[140] bg-black/30 flex items-start justify-center pt-[16vh] px-4" onClick={() => setAddQuickOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuickRun();
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Add quick run"
            className="w-full max-w-md rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-overlay p-4 flex flex-col gap-3"
          >
            <div className="flex items-center gap-1.5">
              <Ms name="bolt" className="text-[16px] text-brand shrink-0" />
              <span className="font-title text-title-md text-light-on-surface flex-1">Add quick run</span>
              <button type="button" aria-label="Close" onClick={() => setAddQuickOpen(false)} className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container">
                <Ms name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant">
              Custom quick runs are saved on this Mac and appear in the Quick run strip for every project.
            </p>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Label</span>
              <input
                autoFocus
                type="text"
                value={quickLabel}
                maxLength={48}
                onChange={(e) => setQuickLabel(e.target.value)}
                placeholder="e.g. activate venv"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/30"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Command</span>
              <input
                type="text"
                value={quickCommand}
                maxLength={600}
                onChange={(e) => setQuickCommand(e.target.value)}
                placeholder="e.g. npm run dev or source .venv/bin/activate"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-mono text-[12.5px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/30"
              />
            </label>
            {customQuickRuns.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">Your quick runs</span>
                <div className="max-h-36 overflow-y-auto rounded border border-light-outline-variant divide-y divide-light-outline-variant">
                  {customQuickRuns.map((q) => (
                    <div key={q.id} className="flex items-center gap-2 px-2 py-1.5">
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-label text-label-sm text-light-on-surface truncate">{q.label}</span>
                        <span className="font-mono text-[11px] text-light-on-surface-variant truncate">{q.command}</span>
                      </div>
                      <button
                        type="button"
                        title={`Remove ${q.label}`}
                        aria-label={`Remove ${q.label}`}
                        onClick={() => void removeCustomQuickRun(q.id, q.label)}
                        className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40"
                      >
                        <Ms name="delete" className="text-[14px]" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button type="button" onClick={() => setAddQuickOpen(false)} className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-[12px] text-light-on-surface hover:bg-light-surface-container-low">
                Cancel
              </button>
              <button
                type="submit"
                disabled={!quickLabel.trim() || !quickCommand.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand text-white font-label text-[12px] hover:opacity-90 disabled:opacity-40"
              >
                <Ms name="add" className="text-[14px]" /> Add quick run
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
