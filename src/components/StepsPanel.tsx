"use client";

import { useState } from "react";
import type { Message, ToolCall } from "@/shared/types";
import { Ms } from "./ProviderLogo";

export interface StepItem {
  id: string;
  kind: "reasoning" | "tool";
  text?: string;
  tool?: ToolCall;
}

export function activityItemsForMessage(message: Message): StepItem[] {
  const items: StepItem[] = [];
  if (message.reasoning?.trim()) {
    items.push({ id: `${message.id}-reasoning`, kind: "reasoning", text: message.reasoning });
  }
  for (const tool of message.toolCalls ?? []) {
    items.push({ id: `${message.id}-tool-${tool.id}`, kind: "tool", tool });
  }
  return items;
}

function summarizeTool(tool: ToolCall): string {
  let detail = "";
  if (tool.input) {
    try {
      const parsed = JSON.parse(tool.input);
      const candidate =
        parsed.command || parsed.cmd || parsed.file_path || parsed.path || parsed.filePath || parsed.query || parsed.pattern || parsed.description || parsed.prompt;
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
  return `${tool.name}${detail ? ` — ${detail.slice(0, 140)}${detail.length > 140 ? "…" : ""}` : ""}`;
}

/**
 * Compact, collapsible activity block (reasoning + tool steps) in the style of Multica's step list,
 * adapted to Trailmeet's Minimal Clean surface styling. No provider avatars per step.
 */
export function StepsPanel({ items, busy, trailing }: { items: StepItem[]; busy?: boolean; trailing?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  if (!items.length) return <>{trailing}</>;
  const last = items[items.length - 1];
  const lastSummary = last.kind === "reasoning" ? "Reasoning" : summarizeTool(last.tool!);
  const anyRunning = busy || items.some((i) => i.kind === "tool" && (i.tool?.status === "running" || i.tool?.status === "pending"));

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-light-outline-variant/40 bg-light-surface-container-lowest hover:bg-light-surface-container-low text-left transition-colors duration-state-change"
      >
        <Ms name={open ? "expand_more" : "chevron_right"} className="text-[15px] text-light-on-surface-variant shrink-0" />
        <span className="font-label text-label-md text-light-on-surface shrink-0">
          {items.length} step{items.length === 1 ? "" : "s"}
        </span>
        {anyRunning && <Ms name="progress_activity" className="text-[13px] text-light-primary animate-spin shrink-0" />}
        <span className="font-body text-[12px] text-light-on-surface-variant truncate flex-1 text-right">{lastSummary}</span>
      </button>

      {open && (
        <div className="rounded-xl border border-light-outline-variant/40 bg-light-surface-container-lowest overflow-hidden divide-y divide-light-outline-variant/30">
          {items.map((item) => {
            if (item.kind === "reasoning") {
              const isOpen = openItemId === item.id;
              const text = item.text ?? "";
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenItemId(isOpen ? null : item.id)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-light-surface-container-low transition-colors"
                  >
                    <Ms name={isOpen ? "expand_more" : "chevron_right"} className="text-[13px] text-light-on-surface-variant shrink-0" />
                    <span className="font-label text-label-sm italic text-light-on-surface-variant shrink-0">Reasoning</span>
                    <span className="font-body text-[12px] text-light-on-surface-variant truncate flex-1">{text.replace(/\s+/g, " ").slice(0, 120)}</span>
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-2.5 pl-7 font-body text-[12.5px] leading-relaxed text-light-on-surface-variant whitespace-pre-wrap max-h-64 overflow-y-auto">
                      {text}
                    </div>
                  )}
                </div>
              );
            }

            const tool = item.tool!;
            const isOpen = openItemId === item.id;
            const hasPayload = Boolean(tool.input || tool.output);
            const status = tool.status ?? "pending";
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={hasPayload ? isOpen : undefined}
                  disabled={!hasPayload}
                  onClick={() => hasPayload && setOpenItemId(isOpen ? null : item.id)}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-left transition-colors ${hasPayload ? "hover:bg-light-surface-container-low" : "cursor-default"}`}
                >
                  {hasPayload ? (
                    <Ms name={isOpen ? "expand_more" : "chevron_right"} className="text-[13px] text-light-on-surface-variant shrink-0" />
                  ) : (
                    <span className="w-[13px] shrink-0" aria-hidden="true" />
                  )}
                  {status === "running" && <Ms name="progress_activity" className="text-[12px] text-light-primary animate-spin shrink-0" />}
                  <span className="font-mono text-[11.5px] text-light-on-surface truncate flex-1">{summarizeTool(tool)}</span>
                </button>
                {isOpen && hasPayload && (
                  <div className="px-3 pb-3 pl-7 flex flex-col gap-2">
                    {tool.input && (
                      <div>
                        <div className="font-label text-[10px] uppercase tracking-wider text-light-outline mb-1">Input</div>
                        <pre className="font-mono text-mono-sm bg-light-surface-container-low border border-light-outline-variant/40 rounded-lg p-2 overflow-x-auto max-h-56 whitespace-pre-wrap break-words text-light-on-surface">{tool.input}</pre>
                      </div>
                    )}
                    {tool.output && (
                      <div>
                        <div className="font-label text-[10px] uppercase tracking-wider text-light-outline mb-1">Output</div>
                        <pre className="font-mono text-mono-sm bg-light-surface-container-low border border-light-outline-variant/40 rounded-lg p-2 overflow-x-auto max-h-64 whitespace-pre-wrap break-words text-light-on-surface-variant">{tool.output}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {trailing}
    </div>
  );
}
