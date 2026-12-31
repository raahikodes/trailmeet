"use client";

import { useState } from "react";
import type { Message, ProviderStatus } from "@/shared/types";
import { Ms, ProviderLogo } from "./ProviderLogo";
import { Markdown } from "./Markdown";
import { formatTime } from "@/lib/format";
import { bridge, hasBridge } from "@/lib/bridge";

function summarizeTool(tool: NonNullable<Message["toolCalls"]>[number]): string {
  let detail = "";
  if (tool.input) {
    try {
      const parsed = JSON.parse(tool.input);
      const candidate = parsed.command || parsed.cmd || parsed.file_path || parsed.path || parsed.filePath || parsed.query || parsed.pattern || parsed.description || parsed.prompt;
      if (typeof candidate === "string") detail = candidate;
      else {
        const firstKey = Object.keys(parsed)[0];
        if (firstKey) detail = `${firstKey}: ${typeof parsed[firstKey] === "string" ? parsed[firstKey] : JSON.stringify(parsed[firstKey])}`;
      }
    } catch {
      detail = tool.input.split("\n")[0];
    }
  }
  detail = detail.replace(/\s+/g, " ").trim();
  return `${tool.name}${detail ? ` — ${detail.slice(0, 110)}${detail.length > 110 ? "…" : ""}` : ""}`;
}

export function ToolTimeline({ message }: { message: Message }) {
  const [open, setOpen] = useState(false);
  const [openToolId, setOpenToolId] = useState<string | null>(null);
  const tools = message.toolCalls ?? [];
  if (!tools.length) return null;
  const anyRunning = tools.some((t) => (t.status ?? "pending") === "running");
  const firstSummary = summarizeTool(tools[0]);
  const summary = tools.length === 1 ? firstSummary : `${tools.length} exec calls · ${firstSummary.split(" — ")[0]}`;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        id="toggle-exec"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-fit max-w-full inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant/40 text-light-on-surface-variant transition-colors duration-state-change"
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${anyRunning ? "bg-light-primary animate-pulse" : "bg-light-primary"}`} aria-hidden="true" />
        <span className="font-label text-label-sm truncate">{summary}</span>
        <Ms name={open ? "expand_less" : "chevron_right"} className="text-[14px] shrink-0" />
      </button>
      {open && (
        <div className="mt-0.5 pl-3 border-l-2 border-light-outline-variant/50 flex flex-col gap-1.5">
          {tools.map((t) => {
            const status = t.status ?? "pending";
            const isShell = /shell|bash|command|exec|run|terminal/i.test(t.name);
            const completed = status === "completed";
            const icon = completed ? "check_circle" : status === "running" ? "progress_activity" : status === "error" ? "error" : "radio_button_unchecked";
            const iconColor = status === "error" ? "text-light-error" : completed ? "text-light-secondary" : status === "running" ? "text-light-primary" : "text-light-outline";
            const payloadOpen = openToolId === t.id;
            return (
              <div key={t.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => setOpenToolId(payloadOpen ? null : t.id)}
                  className="flex items-center gap-gutter-sm py-0.5 text-left rounded-md hover:bg-light-surface-container-low px-1 -mx-1 transition-colors"
                  title="Click to inspect tool payload"
                >
                  <Ms name={icon} className={`text-[14px] ${iconColor} ${status === "running" ? "animate-spin" : ""}`} />
                  <span className={`font-mono text-mono-sm ${isShell && completed ? "text-light-on-surface" : "text-light-on-surface-variant"} truncate`}>{summarizeTool(t)}</span>
                  {t.output && <Ms name={payloadOpen ? "expand_less" : "expand_more"} className="text-[14px] text-light-outline ml-auto shrink-0" />}
                </button>
                {payloadOpen && (
                  <div className="ml-1 mb-2 mt-1 flex flex-col gap-2">
                    {t.input && (
                      <div>
                        <div className="font-label text-[10px] uppercase tracking-wider text-light-outline mb-1">Input</div>
                        <pre className="font-mono text-mono-sm bg-light-surface-container-low border border-light-outline-variant/40 rounded-lg p-2 overflow-x-auto max-h-56 whitespace-pre-wrap break-words text-light-on-surface">{t.input}</pre>
                      </div>
                    )}
                    {t.output && (
                      <div>
                        <div className="font-label text-[10px] uppercase tracking-wider text-light-outline mb-1">Output</div>
                        <pre className="font-mono text-mono-sm bg-light-surface-container-low border border-light-outline-variant/40 rounded-lg p-2 overflow-x-auto max-h-64 whitespace-pre-wrap break-words text-light-on-surface-variant">{t.output}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MessageBubble({
  message,
  provider,
  streaming,
  changesCard,
  hideActivity,
}: {
  message: Message;
  provider?: ProviderStatus | { id: string; name: string; executable?: string; version?: string | null };
  streaming?: boolean;
  changesCard?: React.ReactNode;
  hideActivity?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex flex-col gap-2 items-end">
        <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">You · {formatTime(message.createdAt)}</span>
        <div className="max-w-lg px-gutter-lg py-gutter-md rounded-2xl bg-light-surface-container-low border border-light-outline-variant/30 text-light-on-surface">
          <p className="font-body text-body-md text-light-on-surface whitespace-pre-wrap break-words text-pretty">{message.content}</p>
        </div>
      </div>
    );
  }

  return (
    <article className="flex items-start gap-gutter-md group">
      <span className="w-7 h-7 rounded-full bg-light-on-surface text-light-surface-container-lowest flex items-center justify-center shrink-0 mt-0.5">
        {provider ? <ProviderLogo id={provider.id} name={provider.name} className="w-4 h-4" /> : <Ms name="smart_toy" className="text-[14px]" />}
      </span>

      <div className="flex-1 min-w-0 flex flex-col gap-gutter-md">
        <div className="flex items-center gap-gutter-sm min-h-5">
          <span className="font-label text-label-sm text-light-on-surface-variant">{provider?.name ?? "Assistant"}</span>
          <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">{formatTime(message.createdAt)}</span>
        </div>

        {!hideActivity && message.reasoning && (
          <details className="pl-gutter-md border-l-2 border-light-outline-variant/50">
            <summary className="cursor-pointer font-label text-label-sm text-light-on-surface-variant select-none">Reasoning</summary>
            <div className="mt-1 font-body text-body-sm text-light-on-surface-variant whitespace-pre-wrap max-h-64 overflow-y-auto">{message.reasoning}</div>
          </details>
        )}

        {!hideActivity && message.toolCalls && message.toolCalls.length > 0 && <ToolTimeline message={message} />}

        {message.content ? (
          <div>
            <Markdown content={message.content} />
            {streaming && <span className="typing-cursor" />}
          </div>
        ) : message.toolCalls && message.toolCalls.length > 0 ? null : streaming ? (
          <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant">
            <Ms name="progress_activity" className="text-[14px] text-light-primary animate-spin" />
            Working on it…
          </div>
        ) : (
          <p className="font-body text-body-sm text-light-on-surface-variant italic">No text content in this response.</p>
        )}

        {streaming && message.content && (
          <div className="flex items-center gap-2 font-label text-label-sm text-light-primary">
            <Ms name="progress_activity" className="text-[14px] animate-spin" />
            Streaming live output from the CLI…
          </div>
        )}

        {changesCard}

        {message.content && (
          <div className="flex items-center gap-1 pt-0.5 text-light-on-surface-variant">
            <button
              type="button"
              className="w-7 h-7 rounded-md hover:bg-light-surface-container flex items-center justify-center transition-colors duration-state-change"
              title="Copy response"
              aria-label="Copy response"
              onClick={async () => {
                if (hasBridge()) await bridge().clipboard.write(message.content);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
              }}
            >
              <Ms name={copied ? "check" : "content_copy"} className="text-[14px]" />
            </button>
            <span className="font-label text-label-sm text-light-on-surface-variant px-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {copied ? "Copied" : ""}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
