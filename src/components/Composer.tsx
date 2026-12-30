"use client";

import { useEffect, useRef, useState } from "react";
import { useApp, useActiveConversationRunning } from "@/lib/store";
import { Ms } from "./ProviderLogo";
import { basename, formatTokens } from "@/lib/format";
import { bridge, hasBridge } from "@/lib/bridge";
import type { ProviderStatus } from "@/shared/types";

const SKILL_TEMPLATES = [
  { label: "Review diff", hint: "Code review of current changes", text: "Review the current uncommitted changes. Focus on correctness, edge cases, and maintainability, then list concrete fixes." },
  { label: "Fix failing tests", hint: "Diagnose and repair tests", text: "Run the test suite, diagnose any failures, and fix them with minimal targeted changes." },
  { label: "Explain codebase", hint: "Architecture overview", text: "Explore this project and give me a concise architecture overview: entry points, key modules, and how data flows." },
  { label: "Add tests", hint: "Cover untested logic", text: "Identify the most important untested logic in this project and write focused tests for it, then run them." },
];

export function Composer({
  provider,
  disabledReason,
  onSend,
}: {
  provider: ProviderStatus | null;
  disabledReason?: string | null;
  onSend: (text: string, files: string[]) => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [plusOpen, setPlusOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const historyRef = useRef<string[]>([]);
  const histIndexRef = useRef<number>(-1);
  const focusNonce = useApp((s) => s.composerFocusNonce);
  const activeProvider = useApp((s) => s.activeProvider);
  const messages = useApp((s) => s.messages);
  const contextUsage = useApp((s) => s.contextUsage);
  const composerModel = useApp((s) => s.composerModel);
  const composerMode = useApp((s) => s.composerMode);
  const composerApproval = useApp((s) => s.composerApproval);
  const setComposer = useApp((s) => s.setComposer);
  const isRunning = useActiveConversationRunning();

  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = "auto";
      ref.current.style.height = Math.min(200, Math.max(48, ref.current.scrollHeight)) + "px";
    }
  }, [text]);

  useEffect(() => {
    ref.current?.focus();
  }, [focusNonce, activeProvider]);

  const canSend = text.trim().length > 0 && !isRunning && !disabledReason;
  const models = provider?.models ?? [];
  const knownModel = models.some((m) => m.id === composerModel);

  const latest = [...messages].reverse().find((m) => m.tokens && (m.tokens.input || m.tokens.output))?.tokens;
  const total = contextUsage ? contextUsage.input + contextUsage.output : latest ? (latest.input ?? 0) + (latest.output ?? 0) : 0;

  const handleSend = () => {
    if (!canSend) return;
    const value = text.trim();
    onSend(value, files);
    const hist = historyRef.current;
    if (hist[hist.length - 1] !== value) hist.push(value);
    if (hist.length > 60) hist.shift();
    histIndexRef.current = -1;
    setText("");
    setFiles([]);
    setPlusOpen(false);
  };

  const prevPrompt = () => {
    const hist = historyRef.current;
    if (!hist.length) return;
    const idx = histIndexRef.current < 0 ? hist.length - 1 : Math.max(0, histIndexRef.current - 1);
    histIndexRef.current = idx;
    setText(hist[idx] ?? "");
  };

  const nextPrompt = () => {
    const hist = historyRef.current;
    if (histIndexRef.current < 0) return;
    const idx = histIndexRef.current + 1;
    if (idx >= hist.length) {
      histIndexRef.current = -1;
      setText("");
    } else {
      histIndexRef.current = idx;
      setText(hist[idx] ?? "");
    }
  };

  const attach = async () => {
    if (!hasBridge()) return;
    const picked = await bridge().dialog.pickFiles();
    if (picked?.length) setFiles((f) => [...new Set([...f, ...picked])]);
  };

  const selectCls =
    "rounded-lg bg-transparent border border-transparent hover:bg-light-surface-container px-2 py-1 font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary max-w-[190px]";
  return (
    <footer className="px-gutter-xl pb-gutter-xl pt-gutter-sm shrink-0 bg-light-surface-container-lowest">
      <div className="max-w-3xl w-full mx-auto">
        <div className="glass-bar rounded-2xl border border-light-outline-variant/60 shadow-md p-gutter-md flex flex-col gap-gutter-sm focus-within:border-light-outline-variant transition-colors">
          {disabledReason && (
            <div className="rounded-lg bg-warning-container/70 text-on-warning-container px-2.5 py-1.5 font-body text-label-sm leading-snug">{disabledReason}</div>
          )}
          {files.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {files.map((f) => (
                <span key={f} title={f} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container border border-light-outline-variant/40 font-label text-label-sm text-light-on-surface max-w-[220px]">
                  <Ms name="attach_file" className="text-[14px] text-light-on-surface-variant" />
                  <span className="truncate">{basename(f)}</span>
                  <button type="button" onClick={() => setFiles((prev) => prev.filter((x) => x !== f))} className="text-light-on-surface-variant hover:text-light-on-surface" aria-label="Remove attachment">
                    <Ms name="close" className="text-[13px]" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <textarea
            ref={ref}
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              } else if (e.key === "ArrowUp" && !text.trim()) {
                e.preventDefault();
                prevPrompt();
              } else if (e.key === "ArrowDown" && histIndexRef.current >= 0) {
                e.preventDefault();
                nextPrompt();
              }
            }}
            placeholder={
              disabledReason
                ? "This conversation is read-only"
                : isRunning
                  ? `${provider?.name ?? "Agent"} is running… press Stop or Esc to cancel`
                  : `Ask ${provider?.name ?? "agent"} anything or describe a change…`
            }
            aria-label="Prompt input"
            spellCheck={false}
            className="w-full resize-none border-0 bg-transparent px-1 py-1 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:outline-none focus:ring-0"
          />

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-1">
            <div className="flex flex-wrap items-center gap-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPlusOpen((v) => !v)}
                  disabled={!provider?.installed}
                  aria-haspopup="menu"
                  aria-expanded={plusOpen}
                  title="Add files or a prompt template"
                  aria-label="Add files or a prompt template"
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-lg transition-colors duration-state-change disabled:opacity-40 ${
                    plusOpen ? "bg-light-surface-container text-light-on-surface" : "text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
                  }`}
                >
                  <Ms name="add" className={`text-[16px] transition-transform duration-200 ${plusOpen ? "rotate-45" : ""}`} />
                </button>
                {plusOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setPlusOpen(false)} aria-hidden="true" />
                    <div role="menu" className="absolute bottom-9 left-0 z-40 w-64 rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-overlay p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPlusOpen(false);
                          void attach();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-light-surface-container transition-colors"
                      >
                        <span className="w-7 h-7 rounded-lg bg-light-surface-container text-light-on-surface flex items-center justify-center shrink-0">
                          <Ms name="attach_file" className="text-[15px]" />
                        </span>
                        <span className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-light-on-surface">Add files or images</span>
                          <span className="font-body text-[11px] text-light-on-surface-variant">Attach from your Mac</span>
                        </span>
                      </button>
                      <div className="my-1 h-px bg-light-outline-variant/40" aria-hidden="true" />
                      <div className="px-2.5 py-1 font-label text-[10.5px] uppercase tracking-wider text-light-on-surface-variant">Prompt templates</div>
                      {SKILL_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setText((prev) => (prev.trim() ? `${prev.trim()}\n\n${tpl.text}` : tpl.text));
                            setPlusOpen(false);
                            setTimeout(() => ref.current?.focus(), 20);
                          }}
                          className="w-full flex flex-col gap-0.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-light-surface-container transition-colors"
                        >
                          <span className="font-label text-label-sm text-light-on-surface">{tpl.label}</span>
                          <span className="font-body text-[11px] text-light-on-surface-variant truncate">{tpl.hint}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {provider?.capabilities.modelSelection ? (
                models.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 pl-2 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface">
                    <span className="w-1.5 h-1.5 rounded-full bg-light-primary shrink-0" aria-hidden="true" />
                    <select
                      aria-label="Model"
                      title="Model"
                      value={composerModel}
                      onChange={(e) => {
                        if (e.target.value === "__custom") {
                          const v = window.prompt("Model identifier", composerModel || "") || "";
                          if (v) setComposer({ model: v });
                        } else setComposer({ model: e.target.value });
                      }}
                      className="relay-select bg-transparent border-0 py-1 pl-1 pr-6 font-headline text-label-md font-semibold text-light-on-surface focus:outline-none max-w-[190px]"
                    >
                      {!knownModel && <option value={composerModel}>{composerModel || "Provider default"}</option>}
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                      <option value="__custom">Custom model…</option>
                    </select>
                  </span>
                ) : (
                  <input
                    aria-label="Model"
                    title="Model"
                    value={composerModel}
                    onChange={(e) => setComposer({ model: e.target.value })}
                    placeholder="model (provider default)"
                    className="rounded-full bg-light-surface-container-low px-2.5 py-1 font-headline text-label-md font-semibold text-light-on-surface focus:outline-none focus:ring-1 focus:ring-light-primary w-[150px]"
                  />
                )
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">Default model</span>
              )}

              {provider?.id === "antigravity" ? (
                <select aria-label="Mode" title="Execution mode" value={composerMode} onChange={(e) => setComposer({ mode: e.target.value })} className={selectCls} style={{ maxWidth: 150 }}>
                  <option value="">Mode: default</option>
                  <option value="plan">Mode: plan</option>
                  <option value="accept-edits">Mode: accept edits</option>
                  <option value="auto">Mode: auto</option>
                </select>
              ) : (
                <select aria-label="Approvals" title="Approval mode" value={composerApproval} onChange={(e) => setComposer({ approval: e.target.value })} className={selectCls} style={{ maxWidth: 160 }}>
                  <option value="default">{provider?.capabilities.approvals ? "Approvals: native" : "Approvals: provider default"}</option>
                  {provider?.capabilities.approvals && <option value="auto">Approvals: auto-approve</option>}
                </select>
              )}

            </div>

            <div className="flex items-center gap-2 ml-auto">
              <span className="hidden sm:inline font-mono text-mono-sm text-light-on-surface-variant tabular-nums" title="Context usage">{formatTokens(total)} / 200k</span>
              {isRunning ? (
                <button
                  type="button"
                  onClick={() => useApp.getState().stopActiveRun()}
                  title="Stop (Esc)"
                  aria-label="Stop running agent"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-light-error text-light-on-error hover:opacity-90 transition-opacity"
                >
                  <Ms name="stop" className="text-[14px]" />
                  <span className="font-headline text-label-md font-semibold">Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-run-prompt"
                  onClick={handleSend}
                  disabled={!canSend}
                  title="Send prompt"
                  aria-label="Send prompt"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-light-on-surface text-light-on-primary hover:opacity-90 disabled:opacity-40 shadow-sm transition-opacity duration-state-change"
                >
                  <span className="font-headline text-label-md font-semibold">Send</span>
                  <Ms name="arrow_upward" className="text-[13px]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
