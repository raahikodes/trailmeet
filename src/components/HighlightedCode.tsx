"use client";

import { memo, useMemo } from "react";
import { highlightLine } from "@/lib/highlight";

/** A single syntax-highlighted code line for diff rows and chat previews. */
export const HighlightedLine = memo(function HighlightedLine({
  text,
  language,
}: {
  text: string;
  language: string | null;
}) {
  const html = useMemo(() => (language ? highlightLine(text, language) : ""), [text, language]);
  if (!language || !text) return <>{text}</>;
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
});
