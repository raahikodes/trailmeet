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
      className="fixed bottom-gutter-lg right-gutter-lg z-[120] w-[360px] max-w-[calc(100vw-32px)] rounded-xl glass-bar border border-light-outline-variant/60 shadow-overlay p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex items-start gap-gutter-sm min-w-0">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-primary text-light-on-primary shrink-0">
          <Ms name="download" className="text-[14px]" />
        </span>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="font-headline text-title-sm font-semibold text-light-on-surface">Trailmeet v{update.latestVersion} is available</span>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            You're on v{update.currentVersion}{update.publishedAt ? ` · released ${new Date(update.publishedAt).toLocaleDateString()}` : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={dismiss}
          title="Remind me later"
          aria-label="Dismiss update notification"
          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0"
        >
          <Ms name="close" className="text-[14px]" />
        </button>
      </div>
      <div className="flex items-center gap-1.5 justify-end">
        <button
          type="button"
          onClick={openNotes}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm transition-colors"
        >
          <Ms name="open_in_new" className="text-[13px]" />
          What's new
        </button>
        <button
          type="button"
          onClick={openDownload}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-light-primary text-light-on-primary hover:opacity-90 font-label text-label-sm transition-colors"
        >
          <Ms name="download" className="text-[13px]" />
          Download update
        </button>
      </div>
    </div>
  );
}
