"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp, useActiveProvider, type TerminalTab } from "@/lib/store";
import { Ms, ProviderLogo } from "./ProviderLogo";
import { basename, dateGroup, relativeTime, relativeTimeCompact, shortPath } from "@/lib/format";
import { bridge, hasBridge } from "@/lib/bridge";
import type { Conversation, ProviderId } from "@/shared/types";
import { projectGroupFor, type ProjectGroup } from "@/lib/projectGroups";

type SidebarContextMenu =
  | { x: number; y: number; kind: "project"; key: string; name: string; items: Conversation[] }
  | { x: number; y: number; kind: "chat"; conv: Conversation };

interface RenameDialogState {
  kind: "project" | "chat";
  key?: string;
  conv?: Conversation;
  current: string;
  value: string;
  error?: string;
}

export function LeftRail() {
  const activeView = useApp((s) => s.view);
  const view = useApp((s) => s.rail);
  const providers = useApp((s) => s.providers);
  const projects = useApp((s) => s.projects);
  const home = useApp((s) => s.home);
  const activeProvider = useApp((s) => s.activeProvider);
  const conversations = useApp((s) => s.conversations);
  const loadingHistory = useApp((s) => s.loadingHistory);
  const running = useApp((s) => s.running);
  const activeConversationId = useApp((s) => s.activeConversationId);
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const sidebarWidth = useApp((s) => s.sidebarWidth);
  const setSidebarWidth = useApp((s) => s.setSidebarWidth);
  const terminalTabs = useApp((s) => s.terminalTabs);
  const activeTerminalId = useApp((s) => s.activeTerminalId);
  const shellInfo = useApp((s) => s.shellInfo);
  const setView = useApp((s) => s.setView);
  const setActiveProvider = useApp((s) => s.setActiveProvider);
  const setPaletteOpen = useApp((s) => s.setPaletteOpen);
  const theme = useApp((s) => s.theme);
  const toggleTheme = useApp((s) => s.toggleTheme);
  const refreshProviders = useApp((s) => s.refreshProviders);
  const renameTerminalTab = useApp((s) => s.renameTerminalTab);
  const newConversation = useApp((s) => s.newConversation);
  const openConversation = useApp((s) => s.openConversation);
  const toggleTerminal = useApp((s) => s.toggleTerminal);
  const toggleSidebar = useApp((s) => s.toggleSidebar);
  const loadHistory = useApp((s) => s.loadHistory);
  const launchTerminal = useApp((s) => s.launchTerminal);
  const setActiveTerminal = useApp((s) => s.setActiveTerminal);
  const projectAliases = useApp((s) => s.prefs.projectAliases ?? {});
  const renameConversation = useApp((s) => s.renameConversation);
  const deleteConversations = useApp((s) => s.deleteConversations);
  const moveConversations = useApp((s) => s.moveConversations);
  const setProjectAlias = useApp((s) => s.setProjectAlias);
  const saveProject = useApp((s) => s.saveProject);
  const removeProject = useApp((s) => s.removeProject);
  const pushToast = useApp((s) => s.pushToast);
  const provider = useActiveProvider();
  const [filter, setFilter] = useState("");
  const [allChats, setAllChats] = useState<Conversation[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [groupsHydrated, setGroupsHydrated] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<SidebarContextMenu | null>(null);
  const [renameDialog, setRenameDialog] = useState<RenameDialogState | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [renamingTerminalId, setRenamingTerminalId] = useState<string | null>(null);
  const [terminalTitleDraft, setTerminalTitleDraft] = useState("");
  const cancelTerminalRenameRef = useRef(false);
  const widthRef = useRef(sidebarWidth);
  widthRef.current = sidebarWidth;

  useEffect(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setMoveDialogOpen(false);
    setFilter("");
  }, [activeProvider, view]);

  // Restore collapsed project groups (local UI preference, not synced to workspace store).
  useEffect(() => {
    try {
      const raw = localStorage.getItem("ma-collapsed-project-groups");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCollapsedGroups(new Set(parsed.filter((k) => typeof k === "string")));
      }
    } catch {
      /* ignore corrupt prefs */
    }
    setGroupsHydrated(true);
  }, []);

  useEffect(() => {
    if (!groupsHydrated) return;
    try {
      localStorage.setItem("ma-collapsed-project-groups", JSON.stringify([...collapsedGroups]));
    } catch {
      /* ignore storage errors */
    }
  }, [collapsedGroups, groupsHydrated]);

  const startResize = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = widthRef.current;
    let latest = startWidth;
    setResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const onMove = (ev: MouseEvent) => {
      latest = startWidth + (ev.clientX - startX);
      setSidebarWidth(latest, false);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setResizing(false);
      setSidebarWidth(latest, true);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const chatCount = Object.values(conversations).reduce((n, l) => n + (l?.length ?? 0), 0);

  const loadAllChats = useCallback(async () => {
    if (!hasBridge()) return;
    try {
      const all: Conversation[] = await bridge().history.all();
      setAllChats(all ?? []);
    } catch {
      /* keep the previous list on transient errors */
    }
  }, []);

  // Load every provider's conversations for the "All chats", project-grouped and History rails.
  useEffect(() => {
    if (!hasBridge() || view === "shell") return;
    let alive = true;
    bridge()
      .history.all()
      .then((all: Conversation[]) => {
        if (alive) setAllChats(all ?? []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeConversationId, running.length, chatCount]);

  // Close the context menu on outside click / scroll / Escape.
  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCtxMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctxMenu]);

  const providerName = provider?.name ?? activeProvider;
  const sessions = conversations[activeProvider] ?? [];
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((c) => `${c.title} ${c.projectPath ?? ""} ${c.preview ?? ""} ${c.model ?? ""} ${providerName}`.toLowerCase().includes(q));
  }, [sessions, filter, providerName]);

  const sortedChats = useMemo(() => [...allChats].sort((a, b) => b.updatedAt - a.updatedAt), [allChats]);

  // Chats and projects are scoped to the active agent: switching agents changes both lists.
  const providerChats = useMemo(() => sortedChats.filter((c) => c.providerId === activeProvider), [sortedChats, activeProvider]);

  const chatFilterHay = useCallback(
    (c: Conversation) => {
      const g = projectGroupFor(c.projectPath, projects, home, projectAliases);
      return `${c.title} ${c.preview ?? ""} ${c.projectPath ?? ""} ${g.name} ${c.model ?? ""} ${providerName}`.toLowerCase();
    },
    [projects, home, projectAliases, providerName],
  );

  const chatChats = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return providerChats;
    return providerChats.filter((c) => chatFilterHay(c).includes(q));
  }, [providerChats, filter, chatFilterHay]);

  const projectChats = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return providerChats;
    return providerChats.filter((c) => chatFilterHay(c).includes(q));
  }, [providerChats, filter, chatFilterHay]);

  const chatsByProject = useMemo(() => {
    const map = new Map<string, ProjectGroup>();
    for (const c of projectChats) {
      const g = projectGroupFor(c.projectPath, projects, home, projectAliases);
      const entry = map.get(g.key) ?? { key: g.key, name: g.name, items: [] };
      entry.items.push(c);
      map.set(g.key, entry);
    }
    return [...map.values()];
  }, [projectChats, projects, home, projectAliases]);

  const toggleProjectGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const anyGroupExpanded = chatsByProject.some((g) => Boolean(filter.trim()) || !collapsedGroups.has(g.key));
  const toggleAllGroups = () => {
    if (anyGroupExpanded) setCollapsedGroups(new Set(chatsByProject.map((g) => g.key)));
    else setCollapsedGroups(new Set());
  };

  const loading = Boolean(loadingHistory[activeProvider]);

  const selectableChats = view === "projects" ? projectChats : providerChats;
  const selectedConvs = useMemo(() => providerChats.filter((c) => selectedIds.has(c.id)), [providerChats, selectedIds]);
  const allVisibleSelected = selectableChats.length > 0 && selectableChats.every((c) => selectedIds.has(c.id));
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSelectAll = () =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) for (const c of selectableChats) next.delete(c.id);
      else for (const c of selectableChats) next.add(c.id);
      return next;
    });
  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setMoveDialogOpen(false);
  };

  const moveTargets = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.directory.replace(/\/+$/, ""), p.name);
    for (const c of providerChats) {
      if (!c.projectPath) continue;
      const key = c.projectPath.replace(/\/+$/, "");
      if (!map.has(key)) map.set(key, projectGroupFor(c.projectPath, projects, home, projectAliases).name);
    }
    return [...map.entries()].map(([key, name]) => ({ key, name }));
  }, [projects, providerChats, home, projectAliases]);

  const handleDeleteSelected = async () => {
    const items = selectedConvs;
    if (!items.length) return;
    const count = items.length;
    const hasLocal = items.some((c) => c.source === "local" || c.id.startsWith("local:"));
    const ok = window.confirm(
      `Delete ${count} selected chat${count === 1 ? "" : "s"}?\n\n${
        hasLocal ? "Local live sessions will be permanently deleted. " : ""
      }Imported CLI history is only hidden in Trailmeet; your original provider history is not modified.`,
    );
    if (!ok) return;
    const removed = await deleteConversations(items);
    if (removed > 0) {
      pushToast(`${removed} chat${removed === 1 ? "" : "s"} deleted`, "info");
      exitSelection();
      await loadAllChats();
    } else {
      pushToast("Could not delete selected chats", "error");
    }
  };

  const handleMoveSelected = async (targetKey: string | null) => {
    const items = selectedConvs;
    if (!items.length) return;
    setMoveDialogOpen(false);
    const target = targetKey === "__none__" ? null : targetKey;
    const ok = await moveConversations(items, target);
    if (!ok) {
      pushToast("Could not move selected chats", "error");
      return;
    }
    const destName = target ? (moveTargets.find((t) => t.key === target)?.name ?? projectGroupFor(target, projects, home, projectAliases).name) : "No project";
    pushToast(`Moved ${items.length} chat${items.length === 1 ? "" : "s"} to ${destName}`, "success");
    exitSelection();
    await loadAllChats();
  };

  const selectToggleButton = (
    <button
      type="button"
      onClick={() => {
        if (selectionMode) exitSelection();
        else {
          setSelectionMode(true);
          setSelectedIds(new Set());
        }
      }}
      title={selectionMode ? "Finish selecting" : "Select multiple chats"}
      aria-pressed={selectionMode}
      className={`px-1.5 py-0.5 rounded border font-label text-label-sm transition-colors ${
        selectionMode
          ? "border-light-primary bg-light-primary/10 text-light-primary"
          : "border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
      }`}
    >
      {selectionMode ? "Done" : "Select"}
    </button>
  );

  const renderSelectionBar = () => (
    <div className="mx-gutter-sm mb-1 px-gutter-sm py-1.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex items-center gap-1.5 shrink-0">
      <label className="inline-flex items-center gap-1 cursor-pointer font-label text-label-sm text-light-on-surface">
        <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} style={{ accentColor: "oklch(var(--c-brand))" }} />
        All
      </label>
      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{selectedConvs.length}</span>
      <div className="flex-1 min-w-0" />
      <button
        type="button"
        disabled={!selectedConvs.length}
        onClick={() => setMoveDialogOpen(true)}
        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
        title="Move selected chats to another project"
      >
        <Ms name="folder_open" className="text-[13px]" /> Move
      </button>
      <button
        type="button"
        disabled={!selectedConvs.length}
        onClick={() => void handleDeleteSelected()}
        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-light-outline-variant font-label text-label-sm text-light-error hover:bg-light-error-container/40 disabled:opacity-40"
        title="Delete selected chats"
      >
        <Ms name="delete" className="text-[13px]" /> Delete
      </button>
      <button
        type="button"
        onClick={exitSelection}
        className="px-1.5 py-0.5 rounded font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
      >
        Done
      </button>
    </div>
  );

  const selectProvider = (id: ProviderId) => {
    const target = providers.find((p) => p.id === id);
    if (target && (!target.installed || target.authStatus === "not-authenticated")) {
      useApp.getState().openAgentSetup(id);
      return;
    }
    if (view === "shell") setView("workspace");
    setActiveProvider(id);
  };

  const lastChecked = useMemo(() => {
    const times = providers.map((p) => (p.lastChecked ? Date.parse(p.lastChecked) : 0)).filter(Boolean);
    return times.length ? Math.max(...times) : 0;
  }, [providers]);

  const historyPath = provider?.historyLocation ? shortPath(provider.historyLocation).replace(/^~?\//, "~/") : provider ? shortPath(provider.configPath ?? "") : "";
  const runningShells = terminalTabs.filter((t) => t.kind === "shell" && !t.exited).length;
  /* ------------------------- rename / delete actions ------------------------ */
  const openProjectMenu = (e: React.MouseEvent, group: ProjectGroup) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({ x: e.clientX, y: e.clientY, kind: "project", key: group.key, name: group.name, items: group.items });
  };

  const openChatMenu = (e: React.MouseEvent, conv: Conversation) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({ x: e.clientX, y: e.clientY, kind: "chat", conv });
  };

  const beginRename = (target: RenameDialogState) => {
    setCtxMenu(null);
    setRenameDialog({ ...target, value: target.current });
  };

  const submitRename = async () => {
    if (!renameDialog) return;
    const value = renameDialog.value.replace(/\s+/g, " ").trim();
    if (!value) {
      setRenameDialog({ ...renameDialog, error: renameDialog.kind === "project" ? "Project name cannot be empty." : "Chat title cannot be empty." });
      return;
    }
    if (value === renameDialog.current) {
      setRenameDialog(null);
      return;
    }
    if (renameDialog.kind === "project" && renameDialog.key) {
      const proj = projects.find((p) => p.directory === renameDialog.key);
      if (proj) {
        const saved = await saveProject({ id: proj.id, name: value, directory: proj.directory, preferredProvider: proj.preferredProvider, instructions: proj.instructions });
        if (!saved) {
          setRenameDialog({ ...renameDialog, error: "Could not rename this project." });
          return;
        }
      } else {
        const ok = await setProjectAlias(renameDialog.key, value);
        if (!ok) {
          setRenameDialog({ ...renameDialog, error: "Could not rename this project." });
          return;
        }
        pushToast(`Project renamed to "${value}"`, "success");
      }
      setRenameDialog(null);
      return;
    }
    if (renameDialog.kind === "chat" && renameDialog.conv) {
      const ok = await renameConversation(renameDialog.conv, value);
      if (!ok) {
        setRenameDialog({ ...renameDialog, error: "Could not rename this chat." });
        return;
      }
      pushToast("Chat renamed", "success");
      await loadAllChats();
      setRenameDialog(null);
    }
  };

  const handleDeleteChat = async (conv: Conversation) => {
    setCtxMenu(null);
    const title = conv.title || "Untitled conversation";
    const isLocal = conv.source === "local" || conv.id.startsWith("local:");
    const ok = window.confirm(
      `Delete chat "${title}"?\n\n${
        isLocal ? "This permanently deletes the local conversation." : "It will be hidden in Trailmeet. Your original history in the provider CLI is not modified."
      }`,
    );
    if (!ok) return;
    const removed = await deleteConversations([conv]);
    if (removed > 0) {
      pushToast("Chat deleted", "info");
      await loadAllChats();
    } else {
      pushToast("Could not delete chat", "error");
    }
  };

  const handleDeleteProject = async (group: ProjectGroup) => {
    setCtxMenu(null);
    // Delete the whole project group, even when a search filter is active.
    const allItems = sortedChats.filter((c) => c.providerId === activeProvider && projectGroupFor(c.projectPath, projects, home, projectAliases).key === group.key);
    const items = allItems.length ? allItems : group.items;
    const proj = projects.find((p) => p.directory === group.key);
    const count = items.length;
    const ok = window.confirm(
      `Delete project "${group.name}"?\n\nThis removes ${count} chat${count === 1 ? "" : "s"} from Trailmeet${
        proj ? ` and unregisters the workspace "${proj.name}"` : ""
      }.${proj ? " Files on disk are not touched." : ""} Original CLI history is not modified.`,
    );
    if (!ok) return;
    await deleteConversations(items);
    if (proj) await removeProject(proj.id);
    pushToast(`Project "${group.name}" deleted`, "info");
    await loadAllChats();
  };

  const countForProvider = (id: ProviderId) => allChats.filter((c) => c.providerId === id).length;

  const chatDateGroups = useMemo(() => {
    const map = new Map<string, Conversation[]>();
    for (const c of chatChats) {
      const key = dateGroup(c.updatedAt);
      const bucket = map.get(key) ?? [];
      bucket.push(c);
      map.set(key, bucket);
    }
    return [...map.entries()];
  }, [chatChats]);

  const beginTerminalRename = (t: TerminalTab) => {
    cancelTerminalRenameRef.current = false;
    setRenamingTerminalId(t.id);
    setTerminalTitleDraft(t.title);
  };
  const commitTerminalRename = () => {
    const id = renamingTerminalId;
    setRenamingTerminalId(null);
    if (!id) return;
    if (cancelTerminalRenameRef.current) {
      cancelTerminalRenameRef.current = false;
      return;
    }
    const clean = terminalTitleDraft.replace(/\s+/g, " ").trim();
    if (clean) renameTerminalTab(id, clean);
  };

  // Five working sections live in the left sidebar switcher: Chats, History, Projects, Agents and Terminal.
  const navItems = [
    { key: "workspace", icon: "chat_bubble", label: "Chats", active: view === "workspace", onClick: () => setView("workspace") },
    { key: "history", icon: "history", label: "History", active: view === "history", onClick: () => setView("history") },
    { key: "projects", icon: "folder", label: "Projects", active: view === "projects", onClick: () => setView("projects") },
    { key: "providers", icon: "hub", label: "Agents", active: view === "providers", onClick: () => setView("providers") },
    { key: "shell", icon: "terminal", label: "Terminal", active: view === "shell", onClick: () => setView("shell") },
  ];

  const renderChatRow = (c: Conversation, opts: { showTime?: boolean; projectChild?: boolean } = {}) => {
    const { showTime = true, projectChild = false } = opts;
    const isActive = activeView === "workspace" && activeConversationId === c.id;
    const isRunningHere = running.some((r) => r.conversationId === c.id);
    const isSelected = selectedIds.has(c.id);
    const showBrandDot = isActive || isRunningHere;
    return (
      <div
        key={c.id}
        role="button"
        tabIndex={0}
        title={selectionMode ? (isSelected ? "Click to deselect" : "Click to select") : c.title}
        aria-pressed={selectionMode ? isSelected : undefined}
        onClick={() => (selectionMode ? toggleSelect(c.id) : openConversation(c))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (selectionMode) toggleSelect(c.id);
            else void openConversation(c);
          }
        }}
        onContextMenu={(e) => openChatMenu(e, c)}
        className={`group/chat w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors duration-state-change ease-state-change border cursor-pointer ${
          selectionMode && isSelected
            ? "bg-light-primary/10 border-light-primary/40"
            : isActive
              ? "bg-light-surface-container-lowest border-light-outline-variant/40 shadow-sm text-light-on-surface"
              : "hover:bg-light-surface-container border-transparent text-light-on-surface-variant hover:text-light-on-surface"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selectionMode ? (
            <Ms
              name={isSelected ? "check_box" : "check_box_outline_blank"}
              className={`text-[16px] shrink-0 ${isSelected ? "text-light-primary" : "text-light-on-surface-variant"}`}
            />
          ) : (
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${showBrandDot ? "bg-light-primary" : "bg-light-outline-variant"}`}
              aria-hidden="true"
            />
          )}
          <span
            className={`font-body text-body-sm truncate ${
              isActive || isSelected ? "font-medium text-light-on-surface" : projectChild ? "text-light-on-surface-variant group-hover/chat:text-light-on-surface" : ""
            }`}
          >
            {c.title || "Untitled conversation"}
          </span>
        </span>
        {!selectionMode && (
          <span className="relative flex items-center justify-end shrink-0 w-10 h-5">
            {showTime && (
              <span
                className="font-label text-[10px] leading-none text-light-on-surface-variant tabular-nums whitespace-nowrap transition-opacity duration-150 group-hover/chat:opacity-0"
                title={relativeTime(c.updatedAt)}
              >
                {relativeTimeCompact(c.updatedAt)}
              </span>
            )}
            <button
              type="button"
              title="Rename chat"
              aria-label="Rename chat"
              onClick={(e) => {
                e.stopPropagation();
                beginRename({ kind: "chat", conv: c, current: c.title || "Untitled conversation", value: c.title || "Untitled conversation" });
              }}
              className="absolute inset-y-0 right-0 inline-flex items-center justify-center w-5 h-5 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container opacity-0 group-hover/chat:opacity-100 focus-visible:opacity-100 transition-opacity"
            >
              <Ms name="edit" className="text-[13px]" />
            </button>
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Zone 0 — translucent provider rail (56px) with authentic provider marks */}
      <aside
        aria-label="AI CLI providers"
        className="glass-rail relative w-14 shrink-0 flex flex-col items-center justify-between min-h-0 select-none"
      >
        <div className="flex flex-col items-center gap-2 w-full min-h-0">
          {/* Draggable spacer that leaves the native macOS traffic lights clear */}
          <div className="h-12 w-full shrink-0 titlebar-drag" aria-label="Window controls area" />
          <div id="provider-tablist" role="tablist" aria-label="CLI Providers" aria-orientation="vertical" className="flex flex-col items-center gap-2 overflow-y-auto pt-1">
            {providers.map((p) => {
              const active = p.id === activeProvider;
              const isRunning = running.some((r) => r.providerId === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-current={active ? "page" : undefined}
                  aria-label={p.name}
                  title={`${p.name} — ${
                    !p.installed || p.authStatus === "not-authenticated"
                      ? "click to install & set up"
                      : p.version
                        ? `v${p.version}`
                        : "installed"
                  }${isRunning ? " · running" : ""}${active && p.installed ? " · active" : ""}`}
                  onClick={() => selectProvider(p.id)}
                  className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors duration-state-change ease-state-change shrink-0 ${
                    active
                      ? "bg-light-surface-container-lowest border-light-outline-variant/50 shadow-sm text-light-on-surface"
                      : "border-transparent text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
                  }`}
                >
                  <ProviderLogo id={p.id} name={p.name} className={`w-[18px] h-[18px] shrink-0 ${active || p.installed ? "" : "opacity-50"}`} />
                  {isRunning && <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-light-primary ring-2 ring-light-surface-container-lowest" aria-hidden="true" />}
                  {!p.installed && !isRunning && <span className="absolute bottom-1.5 right-1.5 w-1 h-1 rounded-full bg-light-outline" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="shrink-0 py-2 w-full flex justify-center border-t border-light-outline-variant/30">
          <button
            type="button"
            title="Set up a new agent"
            aria-label="Set up a new agent"
            onClick={() => useApp.getState().openAgentSetup()}
            className="w-9 h-9 rounded-lg hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            <Ms name="add" className="text-[18px]" />
          </button>
        </div>
        <span className="pointer-events-none absolute right-0 top-12 bottom-0 w-px bg-light-outline-variant/40" aria-hidden="true" />
      </aside>

      {!collapsed && (
        <aside
          aria-label="Projects and sessions"
          className="glass-rail relative shrink-0 flex flex-col justify-between min-h-0"
          style={{ width: sidebarWidth }}
        >
          <span className="pointer-events-none absolute right-0 top-12 bottom-0 w-px bg-light-outline-variant/40 z-10" aria-hidden="true" />
          <div className="flex flex-col min-h-0 flex-1">
            {/* Sidebar top actions — the left padding keeps clear of the macOS traffic lights beside the 56px rail */}
            <div className="h-12 pl-[20px] pr-gutter-md flex items-center justify-end gap-gutter-sm shrink-0 titlebar-drag">
              <button
                type="button"
                aria-label="New chat session"
                title="New chat (⌘N)"
                onClick={() => {
                  setView("workspace");
                  newConversation();
                }}
                className="titlebar-no-drag w-8 h-8 rounded-lg hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change shrink-0"
              >
                <Ms name="edit_square" className="text-[18px]" />
              </button>
            </div>

            {/* Compact 5-icon mode switcher (Chats / History / Projects / Agents / Terminal) */}
            <div className="px-gutter-md pb-gutter-md pt-gutter-xs shrink-0">
              <div role="tablist" aria-label="Sidebar views" className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-light-surface-container/80 border border-light-outline-variant/30">
                {navItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={item.active}
                    aria-label={item.label}
                    title={item.label}
                    onClick={item.onClick}
                    className={`h-7 rounded-md flex items-center justify-center transition-colors duration-state-change ease-state-change ${
                      item.active
                        ? "bg-light-surface-container-lowest text-light-on-surface shadow-sm"
                        : "text-light-on-surface-variant hover:text-light-on-surface"
                    }`}
                  >
                    <Ms name={item.icon} className="text-[16px]" />
                  </button>
                ))}
              </div>
            </div>

            {view === "shell" ? (
              <>
                <div className="px-gutter-md pb-gutter-xs flex items-center justify-between gap-2 shrink-0">
                  <span className="px-2 font-label text-label-sm text-light-on-surface-variant">Opened terminals</span>
                  <button
                    type="button"
                    title="New terminal"
                    aria-label="New terminal"
                    onClick={() => launchTerminal({ kind: "shell" })}
                    className="w-7 h-7 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors"
                  >
                    <Ms name="add" className="text-[16px]" />
                  </button>
                </div>
                <div id="opened-terminals-list" className="flex-1 overflow-y-auto px-gutter-md pb-gutter-sm flex flex-col gap-1 min-h-0">
                  {terminalTabs.length === 0 && <p className="font-body text-body-sm text-light-on-surface-variant px-2 py-3">No terminals open yet.</p>}
                  {terminalTabs.map((t) => {
                    const isSelected = t.id === activeTerminalId;
                    const live = t.started && !t.exited;
                    if (renamingTerminalId === t.id) {
                      return (
                        <div key={t.id} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest border border-light-primary/50 shadow-sm">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${live ? "bg-light-primary" : "bg-light-outline-variant"}`} aria-hidden="true" />
                          <input
                            autoFocus
                            type="text"
                            value={terminalTitleDraft}
                            maxLength={60}
                            aria-label="Terminal name"
                            onChange={(e) => setTerminalTitleDraft(e.target.value)}
                            onFocus={(e) => e.currentTarget.select()}
                            onBlur={commitTerminalRename}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitTerminalRename();
                              } else if (e.key === "Escape") {
                                e.preventDefault();
                                cancelTerminalRenameRef.current = true;
                                setRenamingTerminalId(null);
                              }
                            }}
                            className="flex-1 min-w-0 rounded border border-light-primary bg-light-surface-container-lowest px-1.5 py-0.5 font-body text-body-sm text-light-on-surface focus:outline-none"
                          />
                        </div>
                      );
                    }
                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveTerminal(t.id)}
                        onDoubleClick={(e) => {
                          e.preventDefault();
                          beginTerminalRename(t);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveTerminal(t.id);
                          }
                        }}
                        title={`${t.title} — ${t.cwd} · double-click to rename`}
                        className={`group/term w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors duration-state-change ease-state-change border cursor-pointer ${
                          isSelected
                            ? "bg-light-surface-container-lowest border-light-outline-variant/40 shadow-sm text-light-on-surface"
                            : "border-transparent text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${live ? "bg-light-primary" : "bg-light-outline-variant"}`} aria-hidden="true" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-body text-body-sm truncate">{t.title}</span>
                            <span className="font-mono text-[10.5px] text-light-on-surface-variant truncate">{shortPath(t.cwd)}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          title="Rename terminal"
                          aria-label="Rename terminal"
                          onClick={(e) => {
                            e.stopPropagation();
                            beginTerminalRename(t);
                          }}
                          className="inline-flex items-center justify-center w-5 h-5 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container opacity-0 group-hover/term:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0"
                        >
                          <Ms name="edit" className="text-[13px]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="px-gutter-md py-gutter-xs border-t border-light-outline-variant/30 flex items-center justify-between gap-gutter-sm shrink-0">
                  <div className="flex items-center gap-gutter-xs min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                    <span className="font-label text-label-sm text-light-on-surface-variant">{runningShells} shell{runningShells === 1 ? "" : "s"} active</span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">{shellInfo.shell}</span>
                </div>
              </>
            ) : view === "workspace" ? (
              <>
                <div className="px-gutter-md pt-gutter-xs pb-gutter-xs flex items-center justify-between gap-2 shrink-0">
                  <span className="px-2 font-label text-label-sm text-light-on-surface-variant truncate" title={`Chats for ${providerName}`}>
                    {providerName} chats
                  </span>
                  {selectToggleButton}
                </div>
                {selectionMode && renderSelectionBar()}
                <div id="session-history-list" className="flex-1 flex flex-col gap-gutter-lg overflow-y-auto min-h-0 px-gutter-md pb-gutter-sm">
                  {chatDateGroups.map(([group, items]) => (
                    <section key={group} className="flex flex-col gap-1">
                      <h2 className="px-2 font-label text-label-sm text-light-on-surface-variant">{group}</h2>
                      {items.map((c) => renderChatRow(c))}
                    </section>
                  ))}
                  {providerChats.length === 0 && <p className="font-body text-body-sm text-light-on-surface-variant px-2 py-3">No {providerName} chats imported yet.</p>}
                  {providerChats.length > 0 && chatChats.length === 0 && <p className="font-body text-body-sm text-light-on-surface-variant px-2 py-3">No chats match this filter.</p>}
                </div>
              </>
            ) : view === "projects" ? (
              <>
                <div className="px-gutter-md pt-gutter-xs pb-gutter-xs flex items-center justify-between gap-2 shrink-0">
                  <span className="px-2 font-label text-label-sm text-light-on-surface-variant truncate" title={`Chats grouped by project for ${provider?.name ?? "the active agent"}`}>
                    Chats by project
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {selectToggleButton}
                    <button
                      type="button"
                      onClick={toggleAllGroups}
                      disabled={chatsByProject.length === 0}
                      aria-label={anyGroupExpanded ? "Collapse all projects" : "Expand all projects"}
                      title={anyGroupExpanded ? "Collapse all projects" : "Expand all projects"}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container disabled:opacity-35"
                    >
                      <Ms name={anyGroupExpanded ? "unfold_less" : "unfold_more"} className="text-[14px]" />
                    </button>
                  </div>
                </div>
                <div className="px-gutter-md pb-gutter-xs shrink-0">
                  <label className="block relative">
                    <span className="sr-only">Filter projects and chats</span>
                    <Ms name="search" className="text-[14px] text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      placeholder={`Filter ${providerName} projects & chats…`}
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest/70 border border-light-outline-variant/40 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary/30"
                    />
                  </label>
                </div>
                {selectionMode && renderSelectionBar()}
                <div id="session-history-list" className="flex-1 flex flex-col gap-2 overflow-y-auto min-h-0 px-gutter-md pb-gutter-sm">
                  {chatsByProject.map((group) => {
                    const isCollapsed = !filter.trim() && collapsedGroups.has(group.key);
                    const groupTitle =
                      group.key === "__none__"
                        ? "No project"
                        : group.key === "__multica__"
                          ? "Multica agent workspaces (task chats and issue runs)"
                          : group.key;
                    return (
                      <section key={group.key} className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => toggleProjectGroup(group.key)}
                          onContextMenu={(e) => openProjectMenu(e, group)}
                          aria-expanded={!isCollapsed}
                          title={`${groupTitle} — right-click to rename or delete`}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-light-surface-container text-left transition-colors"
                        >
                          <span className="flex items-center gap-1.5 min-w-0 text-light-on-surface-variant">
                            <Ms name={isCollapsed ? "chevron_right" : "expand_more"} className="text-[14px] shrink-0" />
                            <Ms name={group.key === "__multica__" ? "layers" : "folder"} className="text-[14px] shrink-0" />
                            <span className="font-label text-label-sm truncate">{group.name}</span>
                          </span>
                          <span className="font-mono text-[10.5px] text-light-on-surface-variant tabular-nums shrink-0">{group.items.length}</span>
                        </button>
                        {!isCollapsed && (
                          <div className="ml-3 pl-2 flex flex-col gap-1 border-l border-light-outline-variant/40">
                            {group.items.map((c) => renderChatRow(c, { showTime: false, projectChild: true }))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                  {chatsByProject.length === 0 && (
                    <p className="font-body text-body-sm text-light-on-surface-variant px-2 py-3">
                      {providerChats.length ? "No chats match this filter." : `No ${provider?.name ?? "agent"} chats imported yet.`}
                    </p>
                  )}
                </div>
              </>
            ) : view === "history" ? (
              <>
                <div className="px-gutter-md pt-gutter-xs pb-gutter-xs flex items-center justify-between shrink-0">
                  <span className="px-2 font-label text-label-sm text-light-on-surface-variant">History sources</span>
                  <span className="font-mono text-[10.5px] text-light-on-surface-variant tabular-nums pr-1">{sortedChats.length}</span>
                </div>
                <div className="flex-1 overflow-y-auto px-gutter-md pb-gutter-sm flex flex-col gap-1.5 min-h-0">
                  {providers.map((p) => {
                    const count = countForProvider(p.id) || p.historyCount || 0;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (!p.installed || p.authStatus === "not-authenticated") {
                            useApp.getState().openAgentSetup(p.id);
                            return;
                          }
                          setActiveProvider(p.id);
                          setView("providers");
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-light-surface-container-lowest/70 border border-light-outline-variant/40 hover:border-light-outline-variant text-left transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <ProviderLogo id={p.id} name={p.name} className="w-4 h-4 shrink-0" />
                          <span className="flex flex-col min-w-0">
                            <span className="font-body text-body-sm font-medium text-light-on-surface truncate">{p.name}</span>
                            <span className="font-label text-label-sm text-light-on-surface-variant">
                              {p.installed ? `${count} chat${count === 1 ? "" : "s"}` : "Not installed"}
                            </span>
                          </span>
                        </span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${p.installed ? "bg-success" : "bg-light-outline-variant"}`} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="px-gutter-md pt-gutter-xs pb-gutter-xs flex items-center justify-between gap-2 shrink-0">
                  <span className="px-2 font-label text-label-sm text-light-on-surface-variant truncate">{provider?.name ?? "Provider"} history</span>
                  <div className="flex items-center gap-1 shrink-0">{selectToggleButton}</div>
                </div>
                <div className="px-gutter-md pb-gutter-xs shrink-0">
                  <label className="block relative">
                    <span className="sr-only">Filter session history</span>
                    <Ms name="search" className="text-[14px] text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      placeholder="Filter sessions…"
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest/70 border border-light-outline-variant/40 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary/30"
                    />
                  </label>
                </div>
                {selectionMode && renderSelectionBar()}
                <div id="session-history-list" className="flex-1 flex flex-col gap-1 overflow-y-auto min-h-0 px-gutter-md pb-gutter-sm">
                  {loading && sessions.length === 0 && (
                    <div className="flex items-center gap-2 px-2 py-3 text-light-on-surface-variant font-body text-body-sm">
                      <Ms name="progress_activity" className="text-[14px] animate-spin" />
                      Loading history…
                    </div>
                  )}
                  {!loading && filtered.length === 0 && (
                    <p className="font-body text-body-sm text-light-on-surface-variant px-2 py-3">
                      {sessions.length === 0 ? (provider?.capabilities.history ? "No sessions discovered yet." : `${provider?.name ?? "This provider"} does not expose a history interface.`) : "No matching sessions."}
                    </p>
                  )}
                  {filtered.map((s) => renderChatRow(s))}
                </div>
              </>
            )}
          </div>

          {/* Quiet bottom search / sync / theme footer */}
          <div className="px-gutter-md py-gutter-md flex flex-col gap-gutter-sm border-t border-light-outline-variant/30 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="w-full px-2.5 py-1.5 rounded-lg hover:bg-light-surface-container flex items-center justify-between text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
            >
              <span className="flex items-center gap-2">
                <Ms name="search" className="text-[16px]" />
                <span className="font-body text-body-sm">Search</span>
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">⌘K</span>
            </button>
            <div className="px-2.5 py-1 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  void refreshProviders();
                  void loadHistory(activeProvider, true);
                }}
                title={`${historyPath || "history"} — click to sync CLIs and history`}
                className="flex items-center gap-2 min-w-0 text-left rounded-md hover:text-light-on-surface transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                  {lastChecked ? `Synced ${relativeTime(lastChecked)}` : "Not synced yet"}
                </span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={theme === "dark"}
                aria-label="Toggle dark mode"
                title={theme === "dark" ? "Dark mode — switch to light" : "Light mode — switch to dark"}
                onClick={() => toggleTheme()}
                className="relative inline-flex items-center w-10 h-5 rounded-full border border-light-outline-variant/50 bg-light-surface-container transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span
                  className={`absolute top-0.5 left-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-light-surface-container-lowest text-light-on-surface shadow-sm transition-transform duration-200 ease-out ${
                    theme === "dark" ? "translate-x-[18px]" : "translate-x-0"
                  }`}
                >
                  <Ms name={theme === "dark" ? "dark_mode" : "light_mode"} className="text-[10px]" />
                </span>
              </button>
            </div>
          </div>

      {/* Right-click context menu for project groups and chats */}
      {ctxMenu && (
        <div
          role="menu"
          className="fixed z-[130] w-48 rounded-md border border-light-outline-variant bg-light-surface-container-lowest shadow-overlay py-1"
          style={{ left: Math.min(ctxMenu.x, window.innerWidth - 200), top: Math.min(ctxMenu.y, window.innerHeight - 120) }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 pt-1 pb-1 font-mono text-[10px] text-light-on-surface-variant truncate">
            {ctxMenu.kind === "project" ? `${ctxMenu.name} · ${ctxMenu.items.length} chat${ctxMenu.items.length === 1 ? "" : "s"}` : ctxMenu.conv.title || "Untitled chat"}
          </div>
          {ctxMenu.kind === "project" ? (
            <>
              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left font-body text-[13px] text-light-on-surface hover:bg-light-surface-container-low"
                onClick={() => beginRename({ kind: "project", key: ctxMenu.key, current: ctxMenu.name, value: ctxMenu.name })}
              >
                <Ms name="edit" className="text-[14px] text-light-on-surface-variant" /> Rename project…
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left font-body text-[13px] text-light-error hover:bg-light-error-container/50"
                onClick={() => handleDeleteProject({ key: ctxMenu.key, name: ctxMenu.name, items: ctxMenu.items })}
              >
                <Ms name="delete" className="text-[14px]" /> Delete project…
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left font-body text-[13px] text-light-on-surface hover:bg-light-surface-container-low"
                onClick={() => beginRename({ kind: "chat", conv: ctxMenu.conv, current: ctxMenu.conv.title || "Untitled conversation", value: ctxMenu.conv.title || "Untitled conversation" })}
              >
                <Ms name="edit" className="text-[14px] text-light-on-surface-variant" /> Rename chat…
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left font-body text-[13px] text-light-error hover:bg-light-error-container/50"
                onClick={() => handleDeleteChat(ctxMenu.conv)}
              >
                <Ms name="delete" className="text-[14px]" /> Delete chat…
              </button>
            </>
          )}
        </div>
      )}

      {/* Inline rename modal (Electron has no window.prompt) */}
      {renameDialog && (
        <div className="fixed inset-0 z-[140] bg-black/30 flex items-start justify-center pt-[18vh] px-4" onClick={() => setRenameDialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitRename();
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-overlay p-3 flex flex-col gap-2.5"
            role="dialog"
            aria-modal="true"
            aria-label={renameDialog.kind === "project" ? "Rename project" : "Rename chat"}
          >
            <div className="flex items-center gap-1.5">
              <Ms name={renameDialog.kind === "project" ? "folder" : "chat_bubble"} className="text-[15px] text-brand shrink-0" />
              <span className="font-label text-[13px] text-light-on-surface flex-1">{renameDialog.kind === "project" ? "Rename project" : "Rename chat"}</span>
              <button type="button" aria-label="Close" onClick={() => setRenameDialog(null)} className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container">
                <Ms name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant">
              {renameDialog.kind === "project"
                ? "Changes the display name in Trailmeet. Folders and provider history are not modified."
                : "Changes the display title in Trailmeet. The original provider history is not modified."}
            </p>
            <input
              autoFocus
              type="text"
              value={renameDialog.value}
              maxLength={renameDialog.kind === "project" ? 120 : 200}
              onChange={(e) => setRenameDialog({ ...renameDialog, value: e.target.value, error: undefined })}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenameDialog(null);
              }}
              aria-label={renameDialog.kind === "project" ? "Project name" : "Chat title"}
              placeholder={renameDialog.kind === "project" ? "Project name" : "Chat title"}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-[13px] text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/30"
            />
            {renameDialog.error && <span className="font-body text-[11.5px] text-light-error">{renameDialog.error}</span>}
            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button type="button" onClick={() => setRenameDialog(null)} className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-[12px] text-light-on-surface hover:bg-light-surface-container-low">
                Cancel
              </button>
              <button
                type="submit"
                disabled={!renameDialog.value.trim() || renameDialog.value.replace(/\s+/g, " ").trim() === renameDialog.current}
                className="px-2.5 py-1 rounded bg-brand text-white font-label text-[12px] hover:opacity-90 disabled:opacity-40"
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move selected chats to another project */}
      {moveDialogOpen && (
        <div className="fixed inset-0 z-[140] bg-black/30 flex items-start justify-center pt-[18vh] px-4" onClick={() => setMoveDialogOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Move chats to project"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-overlay p-3 flex flex-col gap-2.5"
          >
            <div className="flex items-center gap-1.5">
              <Ms name="folder_open" className="text-[15px] text-brand shrink-0" />
              <span className="font-label text-[13px] text-light-on-surface flex-1">
                Move {selectedConvs.length} chat{selectedConvs.length === 1 ? "" : "s"} to project
              </span>
              <button type="button" aria-label="Close" onClick={() => setMoveDialogOpen(false)} className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container">
                <Ms name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant">
              Changes the project group in Trailmeet only. Files and original provider history are not modified.
            </p>
            <div className="max-h-64 overflow-y-auto rounded border border-light-outline-variant divide-y divide-light-outline-variant">
              <button
                type="button"
                onClick={() => void handleMoveSelected("__none__")}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-light-surface-container-low transition-colors"
              >
                <Ms name="layers" className="text-[15px] text-light-on-surface-variant shrink-0" />
                <span className="font-label text-[12.5px] text-light-on-surface">No project</span>
              </button>
              {moveTargets.map((target) => (
                <button
                  key={target.key}
                  type="button"
                  onClick={() => void handleMoveSelected(target.key)}
                  title={target.key}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-light-surface-container-low transition-colors"
                >
                  <Ms name="folder" className="text-[15px] text-light-on-surface-variant shrink-0" />
                  <span className="flex flex-col min-w-0">
                    <span className="font-label text-[12.5px] text-light-on-surface truncate">{target.name}</span>
                    <span className="font-mono text-[10.5px] text-light-on-surface-variant truncate">{shortPath(target.key)}</span>
                  </span>
                </button>
              ))}
              {moveTargets.length === 0 && (
                <p className="px-2.5 py-2 font-body text-[11.5px] text-light-on-surface-variant">No projects available yet. Add a project first.</p>
              )}
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setMoveDialogOpen(false)} className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-[12px] text-light-on-surface hover:bg-light-surface-container-low">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drag-to-resize edge (double-click resets to default width) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuemin={208}
        aria-valuemax={420}
        aria-valuenow={Math.round(sidebarWidth)}
        title="Drag to resize sidebar · double-click to reset"
        onMouseDown={startResize}
        onDoubleClick={() => setSidebarWidth(256, true)}
        className={`absolute -right-[3px] top-0 bottom-0 w-[6px] cursor-col-resize z-40 transition-colors ${
          resizing ? "bg-brand/50" : "hover:bg-brand/35"
        }`}
      />
        </aside>
      )}
    </>
  );
}
