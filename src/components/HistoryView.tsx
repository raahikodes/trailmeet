"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/store";
import { Ms, ProviderLogo, StatusBadge } from "./ProviderLogo";
import { dateGroup, formatTokens, relativeTime, shortPath, truncate } from "@/lib/format";
import { bridge, hasBridge } from "@/lib/bridge";
import { projectGroupFor } from "@/lib/projectGroups";
import type { Conversation, Message, ProviderId } from "@/shared/types";

type SortKey = "recent" | "oldest" | "updated";

function highlight(text: string, query: string) {
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-light-surface-container-highest text-light-on-surface rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function HistoryView() {
  const providers = useApp((s) => s.providers);
  const projects = useApp((s) => s.projects);
  const home = useApp((s) => s.home);
  const openConversation = useApp((s) => s.openConversation);
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const toggleArchive = useApp((s) => s.toggleArchive);
  const renameConversation = useApp((s) => s.renameConversation);
  const deleteConversations = useApp((s) => s.deleteConversations);
  const moveConversations = useApp((s) => s.moveConversations);
  const pushToast = useApp((s) => s.pushToast);

  const [all, setAll] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<ProviderId | "all">("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("updated");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [messageHits, setMessageHits] = useState<{ conversation: Conversation; message: Message }[]>([]);
  const [searching, setSearching] = useState(false);
  const [syncedAt, setSyncedAt] = useState<number>(Date.now());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [moveOpen, setMoveOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const load = async (fresh = false) => {
    if (!hasBridge()) return;
    const data = await bridge().history.all(fresh);
    const prefs = await bridge().prefs.get();
    setAll(
      data.map((c: Conversation) => ({
        ...c,
        favorite: Boolean(prefs.favorites?.[c.id]),
        archived: Boolean(prefs.archived?.[c.id]) || c.archived,
      })),
    );
    setSyncedAt(Date.now());
    setLoading(false);
  };

  useEffect(() => {
    load(false);
  }, []);

  useEffect(() => {
    if (!hasBridge()) return;
    const q = query.trim();
    if (q.length < 2) {
      setMessageHits([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await bridge().history.search({ query: q, providers: providerFilter === "all" ? undefined : [providerFilter] });
        setMessageHits(res.messages ?? []);
      } catch {
        setMessageHits([]);
      } finally {
        setSearching(false);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [query, providerFilter]);

  const providerMap = useMemo(() => new Map(providers.map((p) => [p.id, p])), [providers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = all.filter((c) => {
      if (!showArchived && c.archived) return false;
      if (favoritesOnly && !c.favorite) return false;
      if (providerFilter !== "all" && c.providerId !== providerFilter) return false;
      if (projectFilter !== "all") {
        if (projectFilter === "__none" ? Boolean(c.projectPath) : c.projectPath !== projectFilter) return false;
      }
      if (q) {
        const hay = `${c.title} ${c.preview} ${c.projectPath ?? ""} ${c.model ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "recent") return b.createdAt - a.createdAt;
      if (sort === "oldest") return a.createdAt - b.createdAt;
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [all, query, providerFilter, projectFilter, sort, favoritesOnly, showArchived]);

  const grouped = useMemo(() => {
    const map = new Map<string, Conversation[]>();
    for (const c of filtered) {
      const key = dateGroup(sort === "recent" ? c.createdAt : c.updatedAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(c);
    }
    return [...map.entries()];
  }, [filtered, sort]);

  const projectOptions = useMemo(() => {
    const dirs = new Set<string>();
    all.forEach((c) => c.projectPath && dirs.add(c.projectPath));
    projects.forEach((p) => dirs.add(p.directory));
    return [...dirs];
  }, [all, projects]);

  const providerCounts = useMemo(() => {
    const m: Record<string, number> = {};
    all.forEach((c) => {
      if (!c.archived || showArchived) m[c.providerId] = (m[c.providerId] ?? 0) + 1;
    });
    return m;
  }, [all, showArchived]);

  const refresh = async () => {
    if (!hasBridge()) return;
    setLoading(true);
    await bridge().history.invalidate();
    await load(true);
    pushToast("History re-indexed from provider storage", "success");
  };

  const selectedConvs = useMemo(() => all.filter((c) => selectedIds.has(c.id)), [all, selectedIds]);
  const allFilteredSelected = filtered.length > 0 && filtered.every((c) => selectedIds.has(c.id));
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSelectAllFiltered = () =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) for (const c of filtered) next.delete(c.id);
      else for (const c of filtered) next.add(c.id);
      return next;
    });
  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setMoveOpen(false);
  };

  const moveTargets = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.directory.replace(/\/+$/, ""), p.name);
    for (const c of all) {
      if (!c.projectPath) continue;
      const key = c.projectPath.replace(/\/+$/, "");
      if (!map.has(key)) map.set(key, projectGroupFor(c.projectPath, projects, home).name);
    }
    return [...map.entries()].map(([key, name]) => ({ key, name }));
  }, [projects, all, home]);

  const handleDeleteSelected = async () => {
    const items = selectedConvs;
    if (!items.length) return;
    const hasLocal = items.some((c) => c.source === "local" || c.id.startsWith("local:"));
    const ok = window.confirm(
      `Delete ${items.length} selected chat${items.length === 1 ? "" : "s"}?\n\n${
        hasLocal ? "Local live sessions will be permanently deleted. " : ""
      }Imported CLI history is only hidden in Trailmeet; your original provider history is not modified.`,
    );
    if (!ok) return;
    const removed = await deleteConversations(items);
    if (!removed) {
      pushToast("Could not delete selected chats", "error");
      return;
    }
    pushToast(`${removed} chat${removed === 1 ? "" : "s"} deleted`, "info");
    exitSelection();
    await load(false);
  };

  const handleMoveSelected = async (targetKey: string | null) => {
    const items = selectedConvs;
    if (!items.length) return;
    setMoveOpen(false);
    const target = targetKey === "__none__" ? null : targetKey;
    const ok = await moveConversations(items, target);
    if (!ok) {
      pushToast("Could not move selected chats", "error");
      return;
    }
    const destName = target ? (moveTargets.find((t) => t.key === target)?.name ?? projectGroupFor(target, projects, home).name) : "No project";
    pushToast(`Moved ${items.length} chat${items.length === 1 ? "" : "s"} to ${destName}`, "success");
    exitSelection();
    await load(false);
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    const clean = renameValue.replace(/\s+/g, " ").trim();
    if (!clean) return;
    const ok = await renameConversation(renameTarget, clean);
    if (!ok) {
      pushToast("Could not rename chat", "error");
      return;
    }
    pushToast("Chat renamed", "success");
    setRenameTarget(null);
    await load(false);
  };

  const totalCount = Object.values(providerCounts).reduce((x, y) => x + y, 0);
  return (
    <div className="flex-1 overflow-y-auto flex flex-col min-w-0">
      <div className="px-gutter-xl py-gutter-sm border-b border-light-outline-variant/40 bg-light-surface-container-lowest flex items-center justify-between gap-gutter-md shrink-0 titlebar-drag">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <h1 className="font-title text-title-md text-light-on-surface whitespace-nowrap">Conversation History</h1>
          <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant shrink-0">
            <span className="font-mono text-mono-sm tabular-nums">{totalCount} chats</span>
          </span>
        </div>
        <div className="flex items-center gap-gutter-xs shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm">
            <Ms name="schedule" className="text-[15px]" />
            Synced {relativeTime(syncedAt)}
          </span>
          <button
            type="button"
            onClick={() => {
              if (selectionMode) exitSelection();
              else {
                setSelectionMode(true);
                setSelectedIds(new Set());
              }
            }}
            aria-pressed={selectionMode}
            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded border font-label text-label-sm transition-colors ${
              selectionMode
                ? "border-light-primary bg-light-primary/10 text-light-primary"
                : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container"
            }`}
          >
            <Ms name={selectionMode ? "check_circle" : "check_box_outline_blank"} className="text-[15px]" />
            {selectionMode ? "Selecting" : "Select"}
          </button>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm transition-colors"
          >
            <Ms name="sync" className="text-[15px]" />
            Re-index
          </button>
        </div>
      </div>

      <div className="px-gutter-xl py-gutter-lg flex flex-col">
        <div className="flex flex-wrap items-center gap-2 mb-gutter-md">
          <div className="relative flex-1 min-w-[240px]">
            <Ms name="search" className="text-[15px] text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, message content, projects…"
              className="w-full pl-8 pr-2 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-label-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="relay-select px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface focus:border-light-primary focus:outline-none max-w-[230px]"
            title="Filter by project"
          >
            <option value="all">All projects</option>
            <option value="__none">No project</option>
            {projectOptions.map((d) => (
              <option key={d} value={d}>
                {shortPath(d)}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="relay-select px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            title="Sort"
          >
            <option value="updated">Recently updated</option>
            <option value="recent">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mb-gutter-lg">
          <button
            type="button"
            onClick={() => setProviderFilter("all")}
            className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full border font-label text-label-sm transition-colors ${
              providerFilter === "all" ? "bg-light-primary text-light-on-primary border-light-primary" : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface"
            }`}
          >
            All agents
            <span className={`tabular-nums ${providerFilter === "all" ? "text-white/80" : "text-light-outline"}`}>{Object.values(providerCounts).reduce((a, b) => a + b, 0)}</span>
          </button>
          {providers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setProviderFilter(p.id)}
              title={p.installed ? p.name : `${p.name} (not installed)`}
              className={`inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full border font-label text-label-sm transition-colors ${
                providerFilter === p.id ? "bg-light-primary text-light-on-primary border-light-primary" : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface"
              } ${!p.installed && !providerCounts[p.id] ? "opacity-50" : ""}`}
            >
              <ProviderLogo id={p.id} name={p.name} className="w-3.5 h-3.5" />
              {p.name}
              {providerCounts[p.id] ? <span className={`tabular-nums ${providerFilter === p.id ? "text-white/80" : "text-light-outline"}`}>{providerCounts[p.id]}</span> : null}
            </button>
          ))}
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full border font-label text-label-sm transition-colors ${
              favoritesOnly ? "bg-warning-container text-on-warning-container border-warning/40" : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface"
            }`}
          >
            <Ms name="keep" filled={favoritesOnly} className="text-[15px]" /> Pinned
          </button>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full border font-label text-label-sm transition-colors ${
              showArchived ? "bg-light-secondary-container text-light-on-secondary-container border-light-secondary/40" : "bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface"
            }`}
          >
            <Ms name="archive" className="text-[15px]" /> Archived
          </button>
        </div>

        {selectionMode && (
          <div className="mb-gutter-md px-3 py-2 rounded-lg border border-light-primary/40 bg-light-primary/5 flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-label text-label-sm text-light-on-surface">
              <input type="checkbox" checked={allFilteredSelected} onChange={toggleSelectAllFiltered} style={{ accentColor: "oklch(var(--c-brand))" }} />
              Select all shown ({filtered.length})
            </label>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{selectedConvs.length} selected</span>
            <div className="flex-1" />
            <button
              type="button"
              disabled={!selectedConvs.length}
              onClick={() => setMoveOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container disabled:opacity-40"
            >
              <Ms name="folder_open" className="text-[14px]" /> Move to project
            </button>
            <button
              type="button"
              disabled={!selectedConvs.length}
              onClick={() => void handleDeleteSelected()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-error hover:bg-light-error-container/40 disabled:opacity-40"
            >
              <Ms name="delete" className="text-[14px]" /> Delete
            </button>
            <button
              type="button"
              onClick={exitSelection}
              className="px-2 py-1 rounded font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
            >
              Done
            </button>
          </div>
        )}

        {messageHits.length > 0 && query.trim().length >= 2 && (
          <div className="mb-gutter-lg">
            <div className="font-label text-label-sm uppercase tracking-[0.06em] text-light-on-surface-variant mb-2">Message matches {searching ? "· searching…" : `· ${messageHits.length}`}</div>
            {messageHits.slice(0, 8).map((hit, i) => {
              const p = providerMap.get(hit.conversation.providerId);
              return (
                <button
                  key={`${hit.message.id}-${i}`}
                  type="button"
                  onClick={() => openConversation(hit.conversation)}
                  className="w-full flex items-center gap-2.5 p-2.5 mb-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary text-left transition-colors"
                >
                  {p && <ProviderLogo id={p.id} name={p.name} className="w-4 h-4 text-light-on-surface-variant shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-label text-label-lg text-light-on-surface truncate">{hit.conversation.title}</span>
                      <StatusBadge tone="neutral">{hit.message.role}</StatusBadge>
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant truncate">…{highlight(truncate(hit.message.content.replace(/\s+/g, " "), 220), query.trim())}…</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-light-on-surface-variant font-body text-body-sm">
            <Ms name="progress_activity" className="text-[18px] text-light-primary animate-spin" /> Indexing provider histories…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-light-outline-variant p-12 text-center">
            <div className="font-title text-title-md text-light-on-surface mb-1">No conversations match</div>
            <div className="font-body text-body-sm text-light-on-surface-variant">
              {all.length === 0 ? "No local provider history was discovered yet. Use your installed CLI agents, then re-index history." : "Try clearing filters or searching for a different term."}
            </div>
          </div>
        ) : (
          grouped.map(([group, items]) => (
            <div key={group}>
              <div className="font-label text-label-sm uppercase tracking-[0.06em] text-light-on-surface-variant mt-5 mb-2 px-0.5">
                {group} · {items.length}
              </div>
              {items.map((c) => {
                const p = providerMap.get(c.providerId);
                const isSelected = selectedIds.has(c.id);
                return (
                  <div
                    key={c.id}
                    onClick={() => (selectionMode ? toggleSelect(c.id) : openConversation(c))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (selectionMode ? toggleSelect(c.id) : openConversation(c));
                    }}
                    aria-pressed={selectionMode ? isSelected : undefined}
                    className={`flex items-center gap-3 p-3 mb-1.5 rounded-lg border transition-colors cursor-pointer ${
                      selectionMode && isSelected
                        ? "border-light-primary/60 bg-light-primary/10"
                        : "border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary"
                    }`}
                  >
                    {selectionMode && (
                      <Ms
                        name={isSelected ? "check_box" : "check_box_outline_blank"}
                        className={`text-[19px] shrink-0 ${isSelected ? "text-light-primary" : "text-light-on-surface-variant"}`}
                      />
                    )}
                    <span className="w-9 h-9 rounded bg-light-surface-container border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface-variant shrink-0">
                      {p ? <ProviderLogo id={p.id} name={p.name} className="w-[18px] h-[18px]" /> : <Ms name="chat_bubble" className="text-[18px]" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-title text-title-md text-light-on-surface truncate max-w-full">{c.title || "Untitled conversation"}</span>
                        {c.source === "local" && <StatusBadge tone="secondary">live</StatusBadge>}
                        {c.source === "imported" && <StatusBadge tone="neutral">imported</StatusBadge>}
                        {c.archived && <StatusBadge tone="warning">archived</StatusBadge>}
                        {c.resumable && <StatusBadge tone="success">resumable</StatusBadge>}
                      </div>
                      {c.preview && <div className="font-body text-body-sm text-light-on-surface-variant truncate mt-0.5">{c.preview}</div>}
                      <div className="flex items-center gap-3 flex-wrap mt-1 font-label text-[11px] text-light-on-surface-variant">
                        <span className="inline-flex items-center gap-1 text-light-primary">
                          {p?.name ?? c.providerId}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Ms name="schedule" className="text-[15px]" /> updated {relativeTime(c.updatedAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Ms name="chat_bubble" className="text-[15px]" /> {c.messageCount} messages
                        </span>
                        {c.projectPath && (
                          <span className="inline-flex items-center gap-1" title={c.projectPath}>
                            <Ms name="folder_open" className="text-[15px]" /> {shortPath(c.projectPath)}
                          </span>
                        )}
                        {c.model && <span>{c.model}</span>}
                        {(c.tokens?.input || c.tokens?.output) ? <span>{formatTokens((c.tokens.input ?? 0) + (c.tokens.output ?? 0))} tokens</span> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Rename chat"
                        onClick={() => {
                          setRenameTarget(c);
                          setRenameValue(c.title || "Untitled conversation");
                        }}
                        className="inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface"
                      >
                        <Ms name="edit" className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        title={c.favorite ? "Unpin" : "Pin to top"}
                        onClick={() => {
                          toggleFavorite(c);
                          setAll((prev) => prev.map((x) => (x.id === c.id ? { ...x, favorite: !x.favorite } : x)));
                        }}
                        className={`inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container ${c.favorite ? "text-warning" : "text-light-on-surface-variant"}`}
                      >
                        <Ms name="keep" filled={c.favorite} className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        title={c.archived ? "Unarchive" : "Archive locally"}
                        onClick={() => {
                          toggleArchive(c);
                          setAll((prev) => prev.map((x) => (x.id === c.id ? { ...x, archived: !x.archived } : x)));
                        }}
                        className={`inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container ${c.archived ? "text-light-secondary" : "text-light-on-surface-variant"}`}
                      >
                        <Ms name="archive" className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        title="Delete chat"
                        onClick={async () => {
                          const isLocal = c.source === "local" || c.id.startsWith("local:");
                          const ok = window.confirm(
                            `Delete chat "${c.title || "Untitled conversation"}"?\n\n${
                              isLocal ? "This permanently deletes the local conversation." : "It will be hidden in Trailmeet. Your original provider history is not modified."
                            }`,
                          );
                          if (!ok) return;
                          const removed = await deleteConversations([c]);
                          if (removed > 0) {
                            setAll((prev) => prev.filter((x) => x.id !== c.id));
                            pushToast("Chat deleted", "info");
                          } else {
                            pushToast("Could not delete chat", "error");
                          }
                        }}
                        className="inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container text-light-on-surface-variant hover:text-light-error"
                      >
                        <Ms name="delete" className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openConversation(c)}
                        className="ml-1 inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-on-surface font-label text-label-sm"
                      >
                        Open
                        <Ms name="arrow_forward" className="text-[15px]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {renameTarget && (
        <div className="fixed inset-0 z-[140] bg-black/30 flex items-start justify-center pt-[18vh] px-4" onClick={() => setRenameTarget(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitRename();
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Rename chat"
            className="w-full max-w-[340px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-overlay p-3 flex flex-col gap-2.5"
          >
            <div className="flex items-center gap-1.5">
              <Ms name="edit" className="text-[15px] text-brand shrink-0" />
              <span className="font-label text-[13px] text-light-on-surface flex-1">Rename chat</span>
              <button type="button" aria-label="Close" onClick={() => setRenameTarget(null)} className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container">
                <Ms name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant">Changes the display title in Trailmeet. Original provider history is not modified.</p>
            <input
              autoFocus
              type="text"
              value={renameValue}
              maxLength={200}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenameTarget(null);
              }}
              aria-label="Chat title"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-[13px] text-light-on-surface focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/30"
            />
            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button type="button" onClick={() => setRenameTarget(null)} className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-[12px] text-light-on-surface hover:bg-light-surface-container-low">
                Cancel
              </button>
              <button type="submit" disabled={!renameValue.trim() || renameValue.trim() === renameTarget.title} className="px-2.5 py-1 rounded bg-brand text-white font-label text-[12px] hover:opacity-90 disabled:opacity-40">
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      {moveOpen && (
        <div className="fixed inset-0 z-[140] bg-black/30 flex items-start justify-center pt-[18vh] px-4" onClick={() => setMoveOpen(false)}>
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
              <button type="button" aria-label="Close" onClick={() => setMoveOpen(false)} className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container">
                <Ms name="close" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant">Changes the project group in Trailmeet only. Files and original provider history are not modified.</p>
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
              <button type="button" onClick={() => setMoveOpen(false)} className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-[12px] text-light-on-surface hover:bg-light-surface-container-low">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
