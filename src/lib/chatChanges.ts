import type { DiffFile, Message } from "@/shared/types";

/**
 * File-editing tools across providers: OpenCode (edit/write/apply_patch), Claude Code (Edit/Write/
 * MultiEdit/NotebookEdit), Codex (apply_patch/file_change), etc. Shell/read/search tools are
 * deliberately excluded so a chat that only ran commands or read files doesn't claim working-tree edits.
 */
const EDIT_TOOL_PATTERN = /(edit|write|patch|apply|replace|create|delete|remove|rename|move|file[_-]?change|str_replace|notebook)/i;

/**
 * The files changed by the most recent agent turn only. Local conversations use the per-run
 * `lastChangedFiles` list when available; imported/older conversations infer from the edit tool
 * calls in the messages after the last user message.
 */
export function lastTurnChangedFiles(messages: Message[], files: DiffFile[], tracked?: string[]): DiffFile[] {
  if (tracked) {
    const set = new Set(tracked);
    return files.filter((f) => set.has(f.path));
  }
  if (!files.length || !messages.length) return [];
  let lastUser = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") {
      lastUser = i;
      break;
    }
  }
  const turn = lastUser >= 0 ? messages.slice(lastUser + 1) : messages;
  return touchedDiffFiles(turn, files);
}

/** Return the changed working-tree files that the given conversation's tool calls actually touched. */
export function touchedDiffFiles(messages: Message[], files: DiffFile[]): DiffFile[] {
  if (!files.length || !messages.length) return [];
  const touched = new Set<string>();
  for (const message of messages) {
    for (const tool of message.toolCalls ?? []) {
      if (!EDIT_TOOL_PATTERN.test(tool.name ?? "")) continue;
      const payload = `${tool.input ?? ""}\n${tool.output ?? ""}`;
      if (!payload.trim()) continue;
      for (const file of files) {
        if (touched.has(file.path)) continue;
        const candidates = [file.path, file.oldPath].filter((p): p is string => Boolean(p));
        if (candidates.some((p) => payload.includes(p))) touched.add(file.path);
      }
    }
  }
  return files.filter((f) => touched.has(f.path));
}
