"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import { bridge, hasBridge } from "@/lib/bridge";
import type { UpdateInfo } from "@/shared/types";
import { Ms } from "./ProviderLogo";

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

function dismissedKey(version: string) {
  return `ma-dismissed-update-${version}`;
}

/** Slim in-app banner that alerts whenever a newer GitHub release is published. */
export function UpdateAlert() {
  const ready = useApp((s) => s.ready);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    if (!ready || !hasBridge()) return;
    let cancelled = false;

    const check = async () => {
      try {
        const info: UpdateInfo = await bridge().app.checkUpdate();
        if (cancelled || !info?.available || !info.latestVersion) return;
        try {
          if (localStorage.getItem(dismissedKey(info.latestVersion))) {
            setUpdate((current) => (current?.latestVersion === info.latestVersion ? null : current));
            return;
          }
        } catch {
          /* ignore storage errors */
        }
        setUpdate(info);
      } catch {
        /* update checks are best-effort */
      }
    };

    void check();
    const timer = window.setInterval(() => void check(), CHECK_INTERVAL_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [ready]);

  if (!update?.latestVersion) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(dismissedKey(update.latestVersion!), "1");
    } catch {
      /* ignore storage errors */
    }
    setUpdate(null);
  };

  const openDownload = () => {
    const url = update.downloadUrl || update.releaseUrl;
    if (url) void bridge().shell.openExternal(url);
  };

  const openNotes = () => {
    if (update.releaseUrl) void bridge().shell.openExternal(update.releaseUrl);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-gutter-lg py-1.5 border-b border-light-primary/25 bg-light-surface-container-high flex items-center justify-between gap-gutter-sm shrink-0"
    >
      <div className="flex items-center gap-gutter-xs min-w-0">
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary text-light-on-primary shrink-0">
          <Ms name="download" className="text-[13px]" />
        </span>
        <span className="font-label text-label-lg text-light-on-surface truncate">
          Trailmeet v{update.latestVersion} is available
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant truncate hidden md:inline">
          You're on v{update.currentVersion}{update.publishedAt ? ` · released ${new Date(update.publishedAt).toLocaleDateString()}` : ""}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={openNotes}
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm transition-colors"
        >
          <Ms name="open_in_new" className="text-[13px]" />
          What's new
        </button>
        <button
          type="button"
          onClick={openDownload}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm transition-colors"
        >
          <Ms name="download" className="text-[13px]" />
          Download update
        </button>
        <button
          type="button"
          onClick={dismiss}
          title="Remind me later"
          aria-label="Dismiss update notification"
          className="inline-flex items-center justify-center w-6 h-6 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors"
        >
          <Ms name="close" className="text-[14px]" />
        </button>
      </div>
    </div>
  );
}
