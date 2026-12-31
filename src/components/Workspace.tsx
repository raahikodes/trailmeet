"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp, useActiveProvider, useActiveConversationRunning } from "@/lib/store";
import { shouldForkImported } from "@/lib/continuation";
import { Ms, ProviderLogo } from "./ProviderLogo";
import { MessageBubble } from "./MessageBubble";
import { StepsPanel, activityItemsForMessage, type StepItem } from "./StepsPanel";
import { Composer } from "./Composer";
import { bridge, hasBridge } from "@/lib/bridge";
import { DiffViewer } from "./DiffViewer";
import { HighlightedLine } from "./HighlightedCode";
import { highlightCode, languageForPath } from "@/lib/highlight";
import { touchedDiffFiles } from "@/lib/chatChanges";
import { formatTime } from "@/lib/format";
import type { DiffFile, DiffLine, DiffResult, GitCommitDetails, GitDiffMode, Message } from "@/shared/types";

interface ViewDiffData {
  key: string;
  diff: DiffResult | null;
  commit: GitCommitDetails | null;
  error: string | null;
}

const SUGGESTIONS: { title: string; desc: string; prompt: string; icon: string }[] = [
  { title: "Explain this codebase", desc: "Map the architecture, entry points and key modules", prompt: "Explain the architecture, entry points, and key modules of this codebase.", icon: "account_tree" },
  { title: "Find and fix a bug", desc: "Trace an issue, propose a fix, and verify it", prompt: "Trace the latest failing test or error, propose a fix, and verify it.", icon: "bug_report" },
  { title: "Review recent changes", desc: "Review the current diff for correctness and risks", prompt: "Review my current git diff for correctness, edge cases, and risks.", icon: "rate_review" },
  { title: "Add a feature", desc: "Plan and implement a new capability end-to-end", prompt: "Plan and implement a new feature end-to-end with tests.", icon: "add_circle" },
];

function EmptyWorkspace({ provider, onSuggestion }: { provider: any; onSuggestion: (p: string) => void }) {
  return (
    <section id="panel-chat" role="tabpanel" className="flex-1 overflow-y-auto px-gutter-xl py-gutter-xl flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center max-w-2xl w-full mx-auto gap-gutter-lg py-gutter-xl">
        <div className="flex flex-col items-center text-center gap-gutter-sm">
          <div className="w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant/40 text-light-on-surface flex items-center justify-center">
            <ProviderLogo id={provider.id} name={provider.name} className="w-[18px] h-[18px]" />
          </div>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            {provider.installed ? `Start a session with ${provider.name}` : `${provider.name} is not installed yet`}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-md text-pretty">
            {provider.installed
              ? "Runs your local CLI directly so authentication, rules, and session history stay native."
              : `Install the ${provider.name} CLI and sign in right here — or configure its executable path in Agent Providers.`}
          </p>
        </div>

        {provider.installed ? (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.title}
                type="button"
                title={s.desc}
                onClick={() => onSuggestion(s.prompt)}
                className="text-left px-gutter-md py-gutter-md rounded-xl bg-light-surface-container-low border border-light-outline-variant/40 hover:border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change ease-state-change flex items-center gap-gutter-sm"
              >
                <Ms name={s.icon} className="text-[16px] text-light-on-surface-variant shrink-0" />
                <span className="font-body text-body-sm font-medium text-light-on-surface">{s.title}</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => useApp.getState().openAgentSetup(provider.id)}
            className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
          >
            <Ms name="download" className="text-[14px]" />
            Install &amp; set up {provider.name}
          </button>
        )}
      </div>
    </section>
  );
}

export function Workspace() {
  const provider = useActiveProvider();
  const activeProvider = useApp((s) => s.activeProvider);
  const messages = useApp((s) => s.messages);
  const messagesLoading = useApp((s) => s.messagesLoading);
  const meta = useApp((s) => s.activeConversationMeta);
  const running = useApp((s) => s.running);
  const projects = useApp((s) => s.projects);
  const activeProjectId = useApp((s) => s.activeProjectId);
  const setComposer = useApp((s) => s.setComposer);
  const composerModel = useApp((s) => s.composerModel);
  const sendMessage = useApp((s) => s.sendMessage);
  const newConversation = useApp((s) => s.newConversation);
  const openHandoff = useApp((s) => s.openHandoff);
  const openCompare = useApp((s) => s.openCompare);
  const workspaceTab = useApp((s) => s.workspaceTab);
  const setWorkspaceTab = useApp((s) => s.setWorkspaceTab);
  const goBackWorkspaceTab = useApp((s) => s.goBackWorkspaceTab);
  const activeConversationId = useApp((s) => s.activeConversationId);
  const selectedEditFile = useApp((s) => s.selectedEditFile);
  const setSelectedEditFile = useApp((s) => s.setSelectedEditFile);
  const diffTarget = useApp((s) => s.diffTarget);
  const setDiffTarget = useApp((s) => s.setDiffTarget);
  const openGitDiff = useApp((s) => s.openGitDiff);
  const openCodeFile = useApp((s) => s.openCodeFile);
  const pushToast = useApp((s) => s.pushToast);
  const setView = useApp((s) => s.setView);
  const toggleTerminal = useApp((s) => s.toggleTerminal);
  const toggleSidebar = useApp((s) => s.toggleSidebar);
  const toggleRightPanel = useApp((s) => s.toggleRightPanel);
  const sidebarCollapsed = useApp((s) => s.sidebarCollapsed);
  const rightPanelOpen = useApp((s) => s.rightPanelOpen);
  const platform = useApp((s) => s.platform);
  const isRunning = useActiveConversationRunning();

  const scrollRef = useRef<HTMLDivElement>(null);
  const chatScrollTopRef = useRef(0);
  const stickRef = useRef(true);
  const lastConversationRef = useRef<string | null>(activeConversationId);
  const [stick, setStick] = useState(true);
  const highlightRef = useRef<HTMLPreElement>(null);
  const [diff, setDiff] = useState<DiffResult | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);
  const [viewData, setViewData] = useState<ViewDiffData | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [focusedPath, setFocusedPath] = useState<string | null>(null);
  const [hunkBusy, setHunkBusy] = useState<string | null>(null);
  const lastTargetRef = useRef<string>("");
  const [editContent, setEditContent] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNonce, setSavedNonce] = useState(0);

  const project = projects.find((p) => p.id === activeProjectId);
  // A conversation belongs to its own project directory; only new chats fall back to the active project.
  const directory = meta?.projectPath || project?.directory || "";
  const providerRunning = running.some((r) => r.providerId === activeProvider);

  const lastProviderRef = useRef(activeProvider);
  useEffect(() => {
    if (lastProviderRef.current !== activeProvider) {
      lastProviderRef.current = activeProvider;
      setWorkspaceTab("chat");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProvider]);

  useEffect(() => {
    if (!provider) return;
    if (!composerModel && provider.models?.length) setComposer({ model: provider.models[0].id });
  }, [provider, composerModel, setComposer]);

  useEffect(() => {
    if (stick && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, stick, isRunning]);

  // Restore the chat scroll position when returning from the diff/editor tabs (or other views).
  const attachChatScroll = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
    if (!node) return;
    if (stickRef.current) node.scrollTop = node.scrollHeight;
    else node.scrollTop = chatScrollTopRef.current;
  }, []);

  // A different conversation starts fresh at the bottom.
  useEffect(() => {
    if (lastConversationRef.current === activeConversationId) return;
    lastConversationRef.current = activeConversationId;
    chatScrollTopRef.current = 0;
    stickRef.current = true;
    setStick(true);
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeConversationId]);

  const refreshDiff = useCallback(async () => {
    if (!directory || !hasBridge()) {
      setDiff(null);
      return;
    }
    setDiffLoading(true);
    try {
      setDiff(await bridge().git.diff(directory, { mode: "working" }));
    } catch {
      setDiff(null);
    } finally {
      setDiffLoading(false);
    }
  }, [directory]);

  const effectiveMode: GitDiffMode = diffTarget?.mode ?? "working";
  const targetKey = `${effectiveMode}|${diffTarget?.commit ?? ""}|${diffTarget?.path ?? ""}|${diffTarget?.nonce ?? ""}`;

  const loadViewDiff = useCallback(async () => {
    if (workspaceTab !== "diff" || !directory || !hasBridge()) {
      setViewData(null);
      setViewLoading(false);
      return;
    }
    const key = `${effectiveMode}|${diffTarget?.commit ?? ""}|${diffTarget?.path ?? ""}|${diffTarget?.nonce ?? ""}`;
    setViewLoading(true);
    try {
      if (effectiveMode === "commit") {
        if (!diffTarget?.commit) {
          setViewData({ key, diff: null, commit: null, error: "No commit selected." });
          return;
        }
        const details = await bridge().git.commitDetails(directory, diffTarget.commit);
        if (!details) setViewData({ key, diff: null, commit: null, error: "Could not load commit details for this commit." });
        else setViewData({ key, diff: details.diff, commit: details, error: details.diff?.error ?? null });
      } else {
        const res: DiffResult = await bridge().git.diff(directory, { mode: effectiveMode });
        setViewData({ key, diff: res, commit: null, error: res?.error ?? null });
      }
    } catch (err: any) {
      setViewData({ key, diff: null, commit: null, error: String(err?.message ?? err ?? "Could not load diff") });
    } finally {
      setViewLoading(false);
    }
  }, [workspaceTab, directory, effectiveMode, diffTarget?.commit, diffTarget?.path, diffTarget?.nonce]);

  useEffect(() => {
    loadViewDiff();
  }, [loadViewDiff, savedNonce, diffTarget?.nonce]);

  // Keep the open diff in sync with real repository changes (including external git CLI edits).
  useEffect(() => {
    if (!directory || !hasBridge()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = bridge().git.onChanged((payload) => {
      if (payload.directory !== directory) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        refreshDiff();
        if (workspaceTab === "diff") loadViewDiff();
      }, 350);
    });
    return () => {
      if (timer) clearTimeout(timer);
      off();
    };
  }, [directory, workspaceTab, refreshDiff, loadViewDiff]);

  useEffect(() => {
    if (workspaceTab !== "diff" || !viewData || viewData.key !== targetKey) return;
    const files = viewData.diff?.files ?? [];
    if (lastTargetRef.current !== viewData.key) {
      lastTargetRef.current = viewData.key;
      const hit = diffTarget?.path ? files.find((f) => f.path === diffTarget.path || f.oldPath === diffTarget.path) : undefined;
      setFocusedPath((hit ?? files[0])?.path ?? null);
      return;
    }
    if (!focusedPath || !files.some((f) => f.path === focusedPath)) setFocusedPath(files[0]?.path ?? null);
  }, [workspaceTab, viewData, targetKey, diffTarget?.path, focusedPath]);

  const handleStageHunk = async (filePath: string, hunk: number, stage: boolean) => {
    if (!directory || !hasBridge() || hunkBusy) return;
    setHunkBusy(`${filePath}:${hunk}`);
    try {
      const res = stage ? await bridge().git.stageHunk(directory, filePath, hunk) : await bridge().git.unstageHunk(directory, filePath, hunk);
      if (!res.ok) {
        pushToast(res.error ?? "Partial staging failed", "error");
        return;
      }
      pushToast(res.message ?? (stage ? "Staged hunk" : "Unstaged hunk"), "success");
      await loadViewDiff();
      await refreshDiff();
    } catch (err: any) {
      pushToast(String(err?.message ?? err), "error");
    } finally {
      setHunkBusy(null);
    }
  };

  const handleStageFile = async (filePath: string, stage: boolean) => {
    if (!directory || !hasBridge() || hunkBusy) return;
    setHunkBusy(`file:${filePath}`);
    try {
      const res = stage ? await bridge().git.stage(directory, [filePath]) : await bridge().git.unstage(directory, [filePath]);
      if (!res.ok) {
        pushToast(res.error ?? (stage ? "Stage failed" : "Unstage failed"), "error");
        return;
      }
      pushToast(res.message ?? (stage ? "Staged" : "Unstaged"), "success");
      await loadViewDiff();
      await refreshDiff();
    } catch (err: any) {
      pushToast(String(err?.message ?? err), "error");
    } finally {
      setHunkBusy(null);
    }
  };

  useEffect(() => {
    refreshDiff();
  }, [refreshDiff, workspaceTab, savedNonce]);

  const runningCount = running.length;
  useEffect(() => {
    const t = setTimeout(() => refreshDiff(), 800);
    return () => clearTimeout(t);
  }, [runningCount, refreshDiff]);


  const lastDirRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastDirRef.current !== null && lastDirRef.current !== directory) setSelectedEditFile(null);
    lastDirRef.current = directory;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directory]);

  // Files this conversation actually changed (tracked per-run for local chats, or inferred from
  // edit tool calls for imported/existing chats) — never every uncommitted file in the repo.
  const chatChangedFiles = useMemo<DiffFile[]>(() => {
    const files = diff?.files ?? [];
    if (!files.length) return [];
    const map = new Map<string, DiffFile>();
    const tracked = new Set(meta?.local?.changedFiles ?? []);
    for (const file of files) if (tracked.has(file.path)) map.set(file.path, file);
    for (const file of touchedDiffFiles(messages, files)) map.set(file.path, file);
    return files.filter((file) => map.has(file.path));
  }, [diff, meta?.local?.changedFiles, messages]);

  const editFilePath = selectedEditFile || chatChangedFiles[0]?.path || null;
  const editOptions = useMemo(() => {
    const paths = chatChangedFiles.map((f) => f.path);
    if (editFilePath && !paths.includes(editFilePath)) paths.unshift(editFilePath);
    return paths;
  }, [chatChangedFiles, editFilePath]);

  const editLanguage = useMemo(() => languageForPath(editFilePath), [editFilePath]);
  const diffPreviewLanguage = useMemo(() => languageForPath(chatChangedFiles[0]?.path), [chatChangedFiles]);
  const highlightedEditHtml = useMemo(() => {
    const html = highlightCode(editContent, editLanguage);
    return editContent.endsWith("\n") ? `${html}\n` : html;
  }, [editContent, editLanguage]);

  useEffect(() => {
    if (workspaceTab !== "edit" || !editFilePath || !directory || !hasBridge()) return;
    let alive = true;
    setEditLoading(true);
    bridge()
      .files.read({ projectDir: directory, path: editFilePath })
      .then((res) => {
        if (!alive) return;
        setEditContent(res.content ?? "");
        setOriginalContent(res.content ?? "");
      })
      .finally(() => alive && setEditLoading(false));
    return () => {
      alive = false;
    };
  }, [workspaceTab, editFilePath, directory, savedNonce]);

  const dirty = editContent !== originalContent;

  const saveFile = async () => {
    if (!editFilePath || !directory || !hasBridge() || saving) return;
    setSaving(true);
    try {
      const res = await bridge().files.write({ projectDir: directory, path: editFilePath, content: editContent });
      if (res.ok) {
        setOriginalContent(editContent);
        pushToast(`Saved ${editFilePath}`, "success");
        setSavedNonce((n) => n + 1);
      } else pushToast(res.error ?? "Failed to save file", "error");
    } finally {
      setSaving(false);
    }
  };

  const discardFile = async () => {
    if (!editFilePath || !directory || !hasBridge()) return;
    const res = await bridge().files.read({ projectDir: directory, path: editFilePath });
    setEditContent(res.content ?? "");
    setOriginalContent(res.content ?? "");
    pushToast("Changes discarded", "info");
  };

  const readonlyReason = useMemo(() => {
    if (!provider) return null;
    if (meta && meta.source === "imported" && (!meta.resumable || !provider.capabilities.resume)) {
      if (!meta.resumable && provider.capabilities.resume && shouldForkImported(provider.id, meta.resumable)) {
        return null; // sending forks into a new CLI session with this transcript as context
      }
      if (provider.capabilities.resume) {
        return `This imported ${provider.name} conversation is read-only — it isn't in ${provider.name}'s CLI resume store. Start a new chat to keep working with ${provider.name}.`;
      }
      return "This historical conversation is read-only — this provider does not expose session resume through its CLI.";
    }
    return null;
  }, [meta, provider]);

  const importedMessageCount = !messagesLoading && messages.length > 0 ? messages.length : meta?.messageCount ?? 0;
  const lastAssistantId = useMemo(() => [...messages].reverse().find((m) => m.role === "assistant")?.id, [messages]);
  const lastAssistantIndex = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "assistant") return i;
    return -1;
  }, [messages]);
  const streamingMessageId = isRunning ? lastAssistantId : null;

  // Group consecutive reasoning/tool steps into one collapsible steps block (Multica-style) while
  // keeping final assistant answers and user prompts as normal bubbles.
  type ChatSegment =
    | { kind: "message"; key: string; message: Message; index: number; hideActivity?: boolean }
    | { kind: "steps"; key: string; items: StepItem[]; sourceIds: string[]; lastActivityOnlyIndex: number }
    | { kind: "note"; key: string; message: Message };
  const chatSegments = useMemo<ChatSegment[]>(() => {
    const segments: ChatSegment[] = [];
    let items: StepItem[] = [];
    let sourceIds: string[] = [];
    let firstId: string | null = null;
    let lastActivityOnlyIndex = -1;
    const flush = () => {
      if (!items.length) return;
      segments.push({ kind: "steps", key: `steps-${firstId}`, items, sourceIds, lastActivityOnlyIndex });
      items = [];
      sourceIds = [];
      firstId = null;
      lastActivityOnlyIndex = -1;
    };
    messages.forEach((message, idx) => {
      if (message.role === "system") {
        flush();
        segments.push({ kind: "note", key: message.id, message });
        return;
      }
      if (message.role !== "assistant") {
        flush();
        segments.push({ kind: "message", key: message.id, message, index: idx });
        return;
      }
      const activity = activityItemsForMessage(message);
      const hasText = Boolean(message.content?.trim());
      if (activity.length) {
        if (!items.length) firstId = message.id;
        items.push(...activity);
        sourceIds.push(message.id);
        if (!hasText) {
          lastActivityOnlyIndex = idx;
          return;
        }
        flush();
        segments.push({ kind: "message", key: message.id, message, index: idx, hideActivity: true });
        return;
      }
      flush();
      segments.push({ kind: "message", key: message.id, message, index: idx });
    });
    flush();
    return segments;
  }, [messages]);

  if (!provider) {
    return (
      <section className="flex-1 flex items-center justify-center bg-transparent">
        <Ms name="progress_activity" className="text-[24px] text-light-primary animate-spin" />
      </section>
    );
  }

  const primaryChangedFile = chatChangedFiles[0];
  const chatChangedAdditions = chatChangedFiles.reduce((n, f) => n + f.additions, 0);
  const chatChangedDeletions = chatChangedFiles.reduce((n, f) => n + f.deletions, 0);
  const changesCard = primaryChangedFile && !isRunning ? (
    <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden mt-1">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="flex items-center gap-2 min-w-0">
          <Ms name="difference" className="text-[15px] text-light-primary" />
          <span className="font-mono text-mono-sm text-light-on-surface truncate">{primaryChangedFile.path}</span>
          {chatChangedFiles.length > 1 && <span className="font-label text-[11px] text-light-on-surface-variant">+{chatChangedFiles.length - 1} more</span>}
          <span className="px-1.5 rounded bg-diff-add-bg text-diff-add-text font-mono text-[11px] tabular-nums">+{chatChangedAdditions}</span>
          <span className="px-1.5 rounded bg-diff-del-bg text-diff-del-text font-mono text-[11px] tabular-nums">-{chatChangedDeletions}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openGitDiff({ mode: "working", path: primaryChangedFile.path })}
            className="px-2 py-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[11px]"
          >
            View full diff
          </button>
          <button
            type="button"
            onClick={() => openCodeFile(primaryChangedFile.path)}
            className="px-2 py-0.5 rounded bg-light-primary text-light-on-primary font-label text-[11px]"
          >
            Edit file
          </button>
        </div>
      </div>
      <div className="font-mono text-mono-sm overflow-x-auto max-h-36 overflow-y-auto">
        {primaryChangedFile.lines.slice(0, 10).map((l: DiffLine, i: number) => (
          <div key={i} className={`flex gap-3 px-4 py-0.5 ${l.type === "add" ? "bg-diff-add-bg text-diff-add-text" : l.type === "del" ? "bg-diff-del-bg text-diff-del-text" : l.type === "hunk" ? "bg-light-surface-container text-light-outline" : "text-light-on-surface-variant"}`}>
            <span className="w-6 text-right shrink-0 select-none tabular-nums">{l.type === "add" ? "+" : l.type === "del" ? "-" : (l.newNo ?? l.oldNo ?? "")}</span>
            <span className="whitespace-pre">
              <HighlightedLine text={l.text} language={diffPreviewLanguage} />
            </span>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  const viewTabCls = (active: boolean) =>
    `inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors duration-state-change ease-state-change ${
      active ? "bg-light-surface-container-lowest text-light-on-surface shadow-sm" : "text-light-on-surface-variant hover:text-light-on-surface"
    }`;
  const headerIconBtn =
    "titlebar-no-drag inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors duration-state-change ease-state-change text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container";

  return (
    <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-light-surface-container-lowest">
      {/* Whisper-quiet thread header */}
      <header
        className={`h-12 border-b border-light-outline-variant/40 bg-light-surface-container-lowest flex items-center justify-between gap-gutter-md shrink-0 titlebar-drag ${
          sidebarCollapsed && platform === "darwin" ? "pl-[44px] pr-gutter-xl" : "px-gutter-xl"
        }`}
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <h1 className="font-headline text-title-md font-semibold text-light-on-surface truncate max-w-[520px]" title={meta?.title ?? "New session"}>
            {meta ? meta.title : `New ${provider.name} session`}
          </h1>
          {project && (
            <button
              type="button"
              onClick={() => setView("projects")}
              title={project.directory}
              className="titlebar-no-drag hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm shrink-0 transition-colors"
            >
              <Ms name="account_tree" className="text-[13px]" />
              <span className="max-w-[140px] truncate">{project.vcs?.branch && project.vcs.isRepo ? project.vcs.branch : project.name}</span>
            </button>
          )}
          {meta?.source === "imported" && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container shrink-0 font-label text-label-sm">
              <Ms name="history" className="text-[12px]" />
              Imported
            </span>
          )}
          {providerRunning && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-primary/10 text-light-primary shrink-0 font-label text-label-sm">
              <Ms name="progress_activity" className="text-[12px] animate-spin" />
              Running
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 titlebar-no-drag">
          <div role="tablist" aria-label="Workspace view" className="inline-flex items-center p-0.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/30 gap-0.5 shrink-0">
            <button type="button" role="tab" aria-selected={workspaceTab === "chat"} aria-label="Chat" title="Chat" onClick={() => setWorkspaceTab("chat")} className={viewTabCls(workspaceTab === "chat")}>
              <Ms name="chat_bubble" className="text-[15px]" />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "diff"}
              aria-label="Code Diff"
              title={`Code Diff${diff?.files?.length ? ` (${diff.files.length} files)` : ""}`}
              onClick={() => {
                setWorkspaceTab("diff");
                setDiffTarget({ mode: "working" });
                refreshDiff();
                loadViewDiff();
              }}
              className={viewTabCls(workspaceTab === "diff")}
            >
              <Ms name="difference" className="text-[15px]" />
            </button>
            <button type="button" role="tab" aria-selected={workspaceTab === "edit"} aria-label="Code Editor" title="Code Editor" onClick={() => setWorkspaceTab("edit")} className={viewTabCls(workspaceTab === "edit")}>
              <Ms name="code" className="text-[15px]" />
            </button>
          </div>
          <button type="button" onClick={() => toggleTerminal(true)} title="Open Shell terminal (⌘`)" aria-label="Open Shell terminal" className={headerIconBtn}>
            <Ms name="terminal" className="text-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => toggleSidebar()}
            title={`${sidebarCollapsed ? "Expand" : "Collapse"} sidebar (⌘B)`}
            aria-label="Toggle sidebar"
            aria-pressed={!sidebarCollapsed}
            className={`${headerIconBtn} ${!sidebarCollapsed ? "bg-light-surface-container-low text-light-on-surface" : ""}`}
          >
            <Ms name="dock_to_left" className="text-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => toggleRightPanel()}
            title="Toggle inspector"
            aria-label="Toggle inspector"
            aria-pressed={rightPanelOpen}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-state-change ease-state-change ${
              rightPanelOpen ? "bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container" : "text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
            }`}
          >
            <Ms name="dock_to_right" className="text-[16px]" />
          </button>
        </div>
      </header>

      {/* Imported / read-only banner */}
      {meta && meta.source === "imported" && workspaceTab === "chat" && (
        <div className="px-gutter-xl pt-2 shrink-0">
          <div className="max-w-3xl mx-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant/40 text-light-on-surface-variant font-body text-label-sm leading-snug">
            <Ms name="history" className="text-[15px] shrink-0" />
            <span className="flex-1">
              Imported from <strong>{provider.name}</strong> history · {importedMessageCount} messages
              {meta.resumable && provider.capabilities.resume
                ? " — send a message to continue natively in the same CLI session."
                : provider.capabilities.resume && shouldForkImported(provider.id, meta.resumable)
                  ? ` — read-only history; send a message to continue in a new ${provider.name} CLI session with this transcript as context.`
                  : provider.capabilities.resume
                    ? ` — read-only; this session isn't in ${provider.name}'s CLI resume store.`
                    : " — read-only; this provider does not support resuming sessions."}
            </span>
          </div>
        </div>
      )}

      {/* CHAT PANEL */}
      {workspaceTab === "chat" && (
        <>
          {messages.length === 0 && !meta ? (
            <EmptyWorkspace
              provider={provider}
              onSuggestion={(prompt) => {
                useApp.getState().setComposer({ model: composerModel || provider.models?.[0]?.id || "" });
                sendMessage(prompt);
              }}
            />
          ) : (
            <div
              id="chat-messages-container"
              ref={attachChatScroll}
              onScroll={(e) => {
                const el = e.currentTarget;
                chatScrollTopRef.current = el.scrollTop;
                const nextStick = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
                stickRef.current = nextStick;
                setStick(nextStick);
              }}
              className="flex-1 overflow-y-auto px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl max-w-3xl w-full mx-auto"
            >
              {messagesLoading && (
                <div className="flex items-center justify-center gap-2 py-8 text-light-on-surface-variant font-body text-body-sm">
                  <Ms name="progress_activity" className="text-[16px] animate-spin" /> Loading conversation history…
                </div>
              )}
              {!messagesLoading && messages.length === 0 && meta && (
                <div className="rounded-lg border border-dashed border-light-outline-variant p-8 text-center font-body text-body-sm text-light-on-surface-variant">No readable messages were found in this conversation.</div>
              )}
              {chatSegments.map((seg) => {
                if (seg.kind === "note") {
                  return (
                    <div key={seg.key} className="flex justify-center">
                      <div className="inline-flex items-start gap-2 max-w-2xl px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant/40 text-light-on-surface-variant">
                        <Ms name="undo" className="text-[14px] shrink-0 mt-0.5" />
                        <div className="flex flex-col gap-0.5">
                          <span className="font-body text-[12.5px] leading-snug text-light-on-surface-variant">{seg.message.content}</span>
                          <span className="font-label text-[10.5px] text-light-outline tabular-nums">
                            {formatTime(seg.message.createdAt)} · Workspace note
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (seg.kind === "steps") {
                  const attachesCard =
                    !isRunning &&
                    seg.lastActivityOnlyIndex >= 0 &&
                    seg.lastActivityOnlyIndex === lastAssistantIndex &&
                    messages[seg.lastActivityOnlyIndex]?.id === lastAssistantId;
                  const busy =
                    isRunning &&
                    (seg.sourceIds.includes(streamingMessageId ?? "") ||
                      seg.items.some((i) => i.kind === "tool" && (i.tool?.status === "running" || i.tool?.status === "pending")));
                  return <StepsPanel key={seg.key} items={seg.items} busy={busy} trailing={attachesCard ? changesCard : undefined} />;
                }
                const m = seg.message;
                const isLastAssistant = m.id === lastAssistantId;
                return (
                  <MessageBubble
                    key={seg.key}
                    message={m}
                    provider={provider}
                    streaming={streamingMessageId === m.id && isRunning}
                    hideActivity={seg.hideActivity}
                    changesCard={isLastAssistant && !isRunning ? changesCard : undefined}
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {/* DIFF PANEL — file-level navigation, side-by-side / inline viewer, commit inspector */}
      {workspaceTab === "diff" && (
        <DiffViewer
          directory={directory}
          mode={effectiveMode}
          onBack={() => goBackWorkspaceTab()}
          diff={viewData && viewData.key === targetKey ? viewData.diff : null}
          commit={viewData && viewData.key === targetKey ? viewData.commit : null}
          loading={viewLoading || (diffLoading && effectiveMode === "working")}
          error={viewData && viewData.key === targetKey ? viewData.error : null}
          targetPath={diffTarget?.path}
          focusedPath={focusedPath}
          onFocusPath={(p) => setFocusedPath(p)}
          onRefresh={() => {
            loadViewDiff();
            refreshDiff();
          }}
          onEditFile={(p) => {
            setSelectedEditFile(p);
            setWorkspaceTab("edit");
          }}
          onStageHunk={handleStageHunk}
          onStageFile={handleStageFile}
          hunkBusy={hunkBusy}
        />
      )}

      {/* EDIT PANEL */}
      {workspaceTab === "edit" && (
        <section className="flex-1 flex flex-col min-h-0 overflow-y-auto px-gutter-xl py-gutter-xl">
          <div className="max-w-3xl w-full mx-auto flex flex-col gap-gutter-md flex-1 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <button
                  type="button"
                  onClick={() => goBackWorkspaceTab()}
                  title="Back to previous view"
                  aria-label="Back"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container shrink-0"
                >
                  <Ms name="arrow_back" className="text-[16px]" />
                </button>
                <Ms name="edit_note" className="text-[16px] text-light-primary" />
                {editOptions.length > 0 ? (
                  <select
                    value={editFilePath ?? ""}
                    onChange={(e) => setSelectedEditFile(e.target.value)}
                    aria-label="File to edit"
                    className="relay-select rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none max-w-[420px]"
                  >
                    {editOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono text-mono-md text-light-on-surface-variant">No file open</span>
                )}
                {dirty && <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">Unsaved edits</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={discardFile}
                  disabled={!dirty || saving}
                  className="px-2 py-1 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container disabled:opacity-40 font-label text-label-sm"
                >
                  Discard
                </button>
                <button
                  type="button"
                  id="btn-save-code"
                  onClick={saveFile}
                  disabled={!dirty || saving || editLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-40 font-label text-label-sm"
                >
                  <Ms name={saving ? "progress_activity" : "save"} className={`text-[14px] ${saving ? "animate-spin" : ""}`} />
                  Save
                </button>
              </div>
            </div>

            {!directory || !editFilePath ? (
              <div className="flex-1 rounded-lg border border-dashed border-light-outline-variant flex flex-col items-center justify-center gap-2 p-10 text-center min-h-[320px]">
                <Ms name="code" className="text-[26px] text-light-outline" />
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {!directory ? "Select a project to edit its files." : "Pick a file from the Explorer or Code Diff tab to start editing."}
                </p>
                <button
                  type="button"
                  onClick={() => (directory ? refreshDiff() : useApp.getState().setView("projects"))}
                  className="px-gutter-md py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  {directory ? "Refresh diff" : "Choose project"}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 flex-1 min-h-0">
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  UTF-8 · {editContent.split("\n").length} lines{editLanguage ? ` · ${editLanguage}` : ""}{editLoading ? " · loading…" : ""}
                </span>
                <div className="relative flex-1 min-h-[360px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest focus-within:border-light-primary focus-within:ring-2 focus-within:ring-light-primary/15 overflow-hidden">
                  <pre
                    aria-hidden="true"
                    ref={highlightRef}
                    className="code-editor-layer pointer-events-none absolute inset-0 m-0 p-gutter-lg overflow-hidden font-mono text-mono-md text-light-on-surface leading-[1.55]"
                  >
                    <code className="hljs bg-transparent p-0" dangerouslySetInnerHTML={{ __html: highlightedEditHtml }} />
                  </pre>
                  <textarea
                    id="code-editor-textarea"
                    spellCheck={false}
                    wrap="off"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    onScroll={(e) => {
                      const pre = highlightRef.current;
                      if (!pre) return;
                      pre.scrollTop = e.currentTarget.scrollTop;
                      pre.scrollLeft = e.currentTarget.scrollLeft;
                    }}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
                        e.preventDefault();
                        saveFile();
                      }
                    }}
                    aria-label={`Edit ${editFilePath ?? "file"}`}
                    placeholder={editLoading ? "Loading file…" : ""}
                    style={{ caretColor: "rgb(var(--c-light-primary))" }}
                    className="code-editor-layer relative w-full h-full min-h-[360px] p-gutter-lg bg-transparent text-transparent placeholder:text-light-on-surface-variant border-0 rounded-lg focus:outline-none focus:ring-0 resize-none"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Composer (model selection lives in its bottom toolbar) */}
      <Composer provider={provider} disabledReason={readonlyReason} onSend={(text, files) => sendMessage(text, files)} />
    </section>
  );
}
