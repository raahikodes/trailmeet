"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { Ms, ProviderLogo } from "./ProviderLogo";
import { bridge, hasBridge } from "@/lib/bridge";
import type { ProviderId, ProviderInstallEvent, ProviderSetupInfo } from "@/shared/types";

const ANSI_RE = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07/g;

function stripAnsi(text: string): string {
  return text.replace(ANSI_RE, "").replace(/\r/g, "");
}

function authLabel(status?: string): string {
  switch (status) {
    case "authenticated":
      return "Signed in";
    case "not-authenticated":
      return "Sign-in needed";
    case "not-required":
      return "No sign-in needed";
    default:
      return "Sign-in checked by CLI";
  }
}

export function AgentSetupModal() {
  const open = useApp((s) => s.setupAgentOpen);
  const initial = useApp((s) => s.setupAgentInitial);
  const close = useApp((s) => s.closeAgentSetup);
  const providers = useApp((s) => s.providers);
  const home = useApp((s) => s.home);
  const detectProvider = useApp((s) => s.detectProvider);
  const refreshProviders = useApp((s) => s.refreshProviders);
  const pushToast = useApp((s) => s.pushToast);
  const setAddCliOpen = useApp((s) => s.setAddCliOpen);
  const launchTerminal = useApp((s) => s.launchTerminal);
  const setActiveProvider = useApp((s) => s.setActiveProvider);
  const setView = useApp((s) => s.setView);

  const [infos, setInfos] = useState<ProviderSetupInfo[] | null>(null);
  const [selectedId, setSelectedId] = useState<ProviderId | null>(null);
  const [methodId, setMethodId] = useState<string>("");
  const [installing, setInstalling] = useState<{ runId: string; providerId: ProviderId } | null>(null);
  const [log, setLog] = useState("");
  const [installError, setInstallError] = useState<string | null>(null);
  const [installDone, setInstallDone] = useState<{ ok: boolean; providerId: ProviderId } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const installingRef = useRef(installing);
  installingRef.current = installing;
  const selectedIdRef = useRef<ProviderId | null>(selectedId);
  selectedIdRef.current = selectedId;

  // Load setup recipes + refresh detected statuses whenever the modal opens.
  useEffect(() => {
    if (!open || !hasBridge()) return;
    let alive = true;
    bridge()
      .providers.setupInfo()
      .then((list: ProviderSetupInfo[]) => {
        if (!alive) return;
        const safe = Array.isArray(list) ? list : [];
        setInfos(safe);
        const ids = new Set(safe.map((i) => i.providerId));
        const currentProviders = useApp.getState().providers;
        const candidates = safe.map((i) => currentProviders.find((p) => p.id === i.providerId)).filter(Boolean);
        setSelectedId((prev) => {
          if (initial && ids.has(initial)) return initial;
          if (prev && ids.has(prev)) return prev;
          return candidates.find((p) => p && !p.installed)?.id ?? candidates[0]?.id ?? safe[0]?.providerId ?? null;
        });
      })
      .catch(() => alive && setInfos([]));
    refreshProviders().catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selected = useMemo(() => providers.find((p) => p.id === selectedId) ?? null, [providers, selectedId]);
  const info = useMemo(() => infos?.find((i) => i.providerId === selectedId) ?? null, [infos, selectedId]);
  const method = useMemo(() => info?.methods.find((m) => m.id === methodId) ?? info?.methods[0] ?? null, [info, methodId]);

  // Reset install UI + choose default method when switching agents.
  useEffect(() => {
    setMethodId(info?.methods[0]?.id ?? "");
    setLog("");
    setInstallError(null);
    setInstallDone(null);
  }, [selectedId, info?.methods]);

  // Subscribe to streamed install output.
  useEffect(() => {
    if (!hasBridge()) return;
    const off = bridge().providers.onInstallEvent((ev: ProviderInstallEvent) => {
      if (ev.type === "chunk") {
        const clean = stripAnsi(ev.text ?? "");
        if (clean) setLog((prev) => (prev + clean).slice(-100_000));
        return;
      }
      if (ev.type === "done") {
        setInstalling((prev) => (prev && prev.runId === ev.runId ? null : prev));
        if (ev.ok) {
          setInstallDone({ ok: true, providerId: ev.providerId });
          setInstallError(null);
          detectProvider(ev.providerId).then((st) => {
            if (st?.installed) pushToast(`${st.name} installed${st.version ? ` · v${st.version}` : ""}`, "success");
          });
        } else {
          setInstallDone({ ok: false, providerId: ev.providerId });
          setInstallError(ev.error ?? `Installation failed${ev.code !== undefined && ev.code !== null ? ` (exit ${ev.code})` : ""}.`);
        }
      }
    });
    return off;
  }, [detectProvider, pushToast]);

  // Re-check when the user comes back from the browser or terminal.
  useEffect(() => {
    if (!open) return;
    const onFocus = () => {
      const id = selectedIdRef.current;
      if (id) detectProvider(id).catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [open, detectProvider]);

  // Cancel a running installation if the modal is closed/unmounted mid-flight.
  useEffect(() => {
    return () => {
      const cur = installingRef.current;
      if (cur && hasBridge()) bridge().providers.cancelInstall(cur.runId).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  if (!open) return null;

  const requestClose = () => {
    if (installing) {
      const ok = window.confirm("An installation is still running. Cancel it and close setup?");
      if (!ok) return;
      bridge().providers.cancelInstall(installing.runId).catch(() => {});
    }
    close();
  };

  const startInstall = async () => {
    if (!selected || !info || !method || installing || !hasBridge()) return;
    setLog("");
    setInstallError(null);
    setInstallDone(null);
    try {
      const res = await bridge().providers.install(selected.id, method.id);
      if (!res?.ok || !res.runId) {
        setInstallError(res?.error ?? "Could not start installation.");
        return;
      }
      setInstalling({ runId: res.runId, providerId: selected.id });
    } catch (err: any) {
      setInstallError(String(err?.message ?? err));
    }
  };

  const cancelInstall = async () => {
    if (!installing) return;
    const id = installing.runId;
    setInstalling(null);
    setInstallError("Installation cancelled.");
    try {
      await bridge().providers.cancelInstall(id);
    } catch {
      /* ignore */
    }
  };

  const verify = async () => {
    if (!selected || verifying) return;
    setVerifying(true);
    try {
      const st = await detectProvider(selected.id);
      if (st?.installed) pushToast(`${st.name} detected${st.version ? ` · v${st.version}` : ""}`, "success");
      else pushToast(`${selected.name} is not installed yet`, "info");
    } finally {
      setVerifying(false);
    }
  };

  const launchLogin = async () => {
    if (!selected || !info) return;
    setVerifying(true);
    let latest = selected;
    try {
      const st = await detectProvider(selected.id);
      if (st) latest = st;
    } finally {
      setVerifying(false);
    }
    if (!latest.installed) {
      setInstallError(`Install ${selected.name} first, then open the sign-in terminal.`);
      return;
    }
    const login = info.login;
    close();
    pushToast(`Opened ${latest.name} in Shell — finish sign-in there, then verify in Setup.`, "info");
    launchTerminal({
      kind: "agent",
      providerId: selected.id,
      title: `${latest.name} · setup`,
      command: latest.resolvedPath ?? undefined,
      args: login?.args ?? [],
      cwd: home || undefined,
    });
  };

  const useAgent = () => {
    if (!selected || !selected.installed) return;
    setActiveProvider(selected.id, { force: true });
    setView("workspace");
    close();
    pushToast(`${selected.name} is ready — starting a workspace with it.`, "success");
  };

  const openCustom = () => {
    close();
    setAddCliOpen(true);
  };

  const openDocs = () => {
    if (hasBridge()) bridge().providers.openDocs(selected!.id);
  };

  const rows = (infos ?? []).map((i) => ({ info: i, status: providers.find((p) => p.id === i.providerId) })).filter((r) => r.status);
  const installedCount = rows.filter((r) => r.status?.installed).length;
  const canInstall = Boolean(selected && info && method && !installing);
  const showSuccess = installDone?.ok && installDone.providerId === selectedId && selected?.installed;

  return (
    <div
      id="agent-setup-modal"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-light-inverse-surface/50 p-gutter-lg animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-setup-title"
      onClick={requestClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest shadow-overlay flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-start justify-between gap-gutter-md">
          <div className="min-w-0">
            <h2 id="agent-setup-title" className="font-headline text-headline-md text-light-on-surface">
              Set up a new agent
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Install a coding agent CLI and sign in with its native flow — right from Trailmeet. {installedCount} of {rows.length} agents ready.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close setup"
            onClick={requestClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface shrink-0"
          >
            <Ms name="close" className="text-[16px]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* Agent picker */}
          <aside className="w-full sm:w-[230px] shrink-0 border-b sm:border-b-0 sm:border-r border-light-outline-variant bg-light-surface-container-low p-2 overflow-y-auto max-h-[190px] sm:max-h-none">
            <div className="px-2 pt-1 pb-1.5 font-label text-[10.5px] uppercase tracking-[0.08em] text-light-on-surface-variant">Agents</div>
            {!infos ? (
              <div className="px-2 py-4 flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant">
                <Ms name="progress_activity" className="text-[15px] animate-spin" /> Loading…
              </div>
            ) : (
              <div className="flex flex-col gap-0.5" role="tablist" aria-label="Agents to set up" aria-orientation="vertical">
                {rows.map(({ info: item, status }) => {
                  const p = status!;
                  const active = p.id === selectedId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      disabled={Boolean(installing) && p.id !== selectedId}
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors disabled:opacity-40 ${
                        active
                          ? "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface"
                          : "border-transparent text-light-on-surface-variant hover:bg-light-surface-container/70 hover:text-light-on-surface"
                      }`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant inline-flex items-center justify-center shrink-0">
                        <ProviderLogo id={p.id} name={p.name} className="w-4 h-4" />
                      </span>
                      <span className="flex flex-col min-w-0 flex-1">
                        <span className="font-label text-label-sm text-light-on-surface truncate">{p.name}</span>
                        <span className={`font-mono text-[10px] truncate ${p.installed ? "text-light-on-surface-variant" : "text-light-outline"}`}>
                          {p.installed ? (p.version ? `v${p.version}` : "installed") : "not installed"}
                        </span>
                      </span>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${p.installed ? "bg-success" : "bg-light-outline-variant"}`} title={p.installed ? "Installed" : "Not installed"} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mt-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={openCustom}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left font-body text-[12px] text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container/70"
              >
                <Ms name="add" className="text-[14px]" /> Register a custom CLI…
              </button>
            </div>
          </aside>

          {/* Selected agent details */}
          <section className="flex-1 min-w-0 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
            {!selected || !info ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 py-10 text-center">
                <Ms name="progress_activity" className={`text-[22px] text-light-on-surface-variant ${infos ? "" : "animate-spin"}`} />
                <p className="font-body text-body-sm text-light-on-surface-variant">{infos ? "Select an agent to set it up." : "Checking available installation recipes…"}</p>
              </div>
            ) : (
              <>
                {/* Agent header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-xl bg-light-surface-container border border-light-outline-variant inline-flex items-center justify-center shrink-0">
                      <ProviderLogo id={selected.id} name={selected.name} className="w-6 h-6 text-light-on-surface" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-title text-title-md text-light-on-surface truncate">{selected.name}</h3>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[11px] shrink-0 ${selected.installed ? "bg-success-container text-on-success-container" : "bg-warning-container text-on-warning-container"}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${selected.installed ? "bg-success" : "bg-warning"}`} aria-hidden="true" />
                          {selected.installed ? `Installed${selected.version ? ` · v${selected.version}` : ""}` : "Not installed"}
                        </span>
                      </div>
                      <p className="font-body text-[12.5px] text-light-on-surface-variant truncate">{selected.tagline}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={verify}
                    disabled={verifying}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-50 font-label text-[12px]"
                  >
                    <Ms name={verifying ? "progress_activity" : "refresh"} className={`text-[14px] ${verifying ? "animate-spin" : ""}`} /> Verify
                  </button>
                </div>

                {info.hint && (
                  <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-[12px] leading-snug text-light-on-surface-variant">
                    {info.hint}
                  </div>
                )}

                {selected.installed && (
                  <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 font-body text-[12px]">
                      <span className="text-light-on-surface-variant">Executable</span>
                      <span className="font-mono text-[11px] text-light-on-surface truncate max-w-[280px]" title={selected.resolvedPath ?? selected.executable}>
                        {selected.resolvedPath ?? selected.executable}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-body text-[12px]">
                      <span className="text-light-on-surface-variant">Authentication</span>
                      <span className={`inline-flex items-center gap-1 font-label text-[11px] ${selected.authStatus === "authenticated" ? "text-success" : selected.authStatus === "not-authenticated" ? "text-warning" : "text-light-on-surface-variant"}`}>
                        <Ms name="key" className="text-[12px]" /> {authLabel(selected.authStatus)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-body text-[12px]">
                      <span className="text-light-on-surface-variant">History</span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant">{selected.historyCount || 0} chats imported</span>
                    </div>
                  </div>
                )}

                {/* Step 1 — install CLI */}
                <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
                  <div className="px-3 py-2 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] uppercase tracking-[0.08em] text-light-on-surface">1 · Install CLI</span>
                    {selected.installed && (
                      <span className="inline-flex items-center gap-1 font-label text-[11px] text-success">
                        <Ms name="check" className="text-[13px]" /> CLI installed
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex flex-col gap-2.5">
                    {selected.installed && (
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        {selected.name} is already installed on this machine. You can still reinstall or switch install methods below.
                      </p>
                    )}
                    <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Install method">
                      {info.methods.map((m) => {
                        const active = m.id === (method?.id ?? "");
                        return (
                          <label
                            key={m.id}
                            className={`flex items-start gap-2.5 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                              active ? "border-brand bg-brand/[0.06]" : "border-light-outline-variant hover:bg-light-surface-container-low"
                            } ${installing ? "opacity-60 cursor-default" : ""}`}
                          >
                            <input
                              type="radio"
                              name="agent-install-method"
                              value={m.id}
                              checked={active}
                              disabled={Boolean(installing)}
                              onChange={() => setMethodId(m.id)}
                              className="mt-0.5 accent-[oklch(var(--c-brand))]"
                            />
                            <span className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-label text-label-sm text-light-on-surface">{m.label}</span>
                                <button
                                  type="button"
                                  title="Copy install command"
                                  aria-label="Copy install command"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (hasBridge()) {
                                      bridge().clipboard.write(m.command);
                                      pushToast("Copied install command", "info");
                                    }
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
                                >
                                  <Ms name="content_copy" className="text-[12px]" />
                                </button>
                              </span>
                              <code className="font-mono text-[11px] leading-snug text-light-on-surface-variant break-all">{m.command}</code>
                              {m.description && <span className="font-body text-[11px] text-light-on-surface-variant">{m.description}</span>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {installing ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-label text-[12px] text-light-on-surface">
                            <Ms name="progress_activity" className="text-[14px] animate-spin" /> Installing {selected.name}…
                          </span>
                          <button type="button" onClick={cancelInstall} className="ml-auto px-2.5 py-1 rounded-md border border-light-outline-variant text-light-error hover:bg-light-error-container/50 font-label text-[12px]">
                            Cancel install
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            id="agent-setup-install-btn"
                            onClick={startInstall}
                            disabled={!canInstall}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-40 font-label text-label-sm"
                          >
                            <Ms name="download" className="text-[14px]" />
                            {selected.installed ? "Reinstall CLI" : "Install with Trailmeet"}
                          </button>
                          <button type="button" onClick={openDocs} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px]">
                            <Ms name="open_in_new" className="text-[13px]" /> Install docs
                          </button>
                        </>
                      )}
                    </div>
                    {installError && (
                      <div className="rounded-md border border-light-error/30 bg-light-error-container/50 px-2.5 py-1.5 font-body text-[12px] text-light-on-error-container flex items-start gap-1.5">
                        <Ms name="error" className="text-[14px] shrink-0 mt-px" />
                        <span className="whitespace-pre-wrap break-words">{installError}</span>
                      </div>
                    )}
                    {showSuccess && (
                      <div className="rounded-md border border-success/30 bg-success-container px-2.5 py-1.5 font-body text-[12px] text-on-success-container flex items-center gap-1.5">
                        <Ms name="check_circle" className="text-[14px] shrink-0" /> Installation finished — {selected.name} is ready. Continue to sign in below.
                      </div>
                    )}
                    {(installing || log) && (
                      <div className="flex flex-col gap-1">
                        <span className="font-label text-[10.5px] uppercase tracking-[0.08em] text-light-on-surface-variant">Installer output</span>
                        <pre
                          ref={logRef}
                          className="max-h-40 overflow-y-auto rounded-md bg-light-inverse-surface text-light-inverse-on-surface px-3 py-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words"
                        >
                          {log || "Waiting for installer output…"}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>

                {/* Step 2 — sign in */}
                <div className={`rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden ${!selected.installed ? "opacity-70" : ""}`}>
                  <div className="px-3 py-2 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] uppercase tracking-[0.08em] text-light-on-surface">2 · Sign in &amp; verify</span>
                    {selected.installed && selected.authStatus === "authenticated" && (
                      <span className="inline-flex items-center gap-1 font-label text-[11px] text-success">
                        <Ms name="check" className="text-[13px]" /> Signed in
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex flex-col gap-2.5">
                    <p className="font-body text-[12px] leading-relaxed text-light-on-surface-variant">
                      {info.login?.hint ?? `Launch ${selected.name} in the Shell terminal to finish setup. Your credentials stay with the native CLI — Trailmeet never sees them.`}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        id="agent-setup-login-btn"
                        onClick={launchLogin}
                        disabled={!selected.installed || verifying || Boolean(installing)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand text-white hover:opacity-90 disabled:opacity-40 font-label text-label-sm"
                      >
                        <Ms name={verifying ? "progress_activity" : "terminal"} className={`text-[14px] ${verifying ? "animate-spin" : ""}`} />
                        {info.login?.label ?? `Launch ${selected.name} setup terminal`}
                      </button>
                      {selected.installed && (
                        <button
                          type="button"
                          onClick={useAgent}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm"
                        >
                          <Ms name="chat_bubble" className="text-[14px]" /> Use {selected.name}
                        </button>
                      )}
                    </div>
                    {!selected.installed && (
                      <p className="font-body text-[11.5px] text-light-on-surface-variant">Install the CLI in step 1 to unlock sign-in.</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-gutter-lg py-2.5 border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-3 flex-wrap">
          <span className="font-body text-[11.5px] text-light-on-surface-variant">
            Installers are the official per-agent commands and run locally. Need another CLI?{" "}
            <button type="button" onClick={openCustom} className="text-light-primary hover:underline font-label">
              Register a custom CLI
            </button>
            .
          </span>
          <button type="button" onClick={requestClose} className="px-3 py-1 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
