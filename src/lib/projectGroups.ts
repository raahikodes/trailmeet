import type { Conversation } from "@/shared/types";

export interface ProjectGroup {
  key: string;
  name: string;
  items: Conversation[];
}

/**
 * Resolve the real project a conversation belongs to — mirrors how each provider groups its own
 * chats: registered workspace name if it is one of our projects, otherwise the provider project
 * folder (OpenCode project worktree, Codex cwd, Antigravity workspace folder, Claude cwd, …).
 * Multica agent workspaces are collapsed into a single group named "Multica".
 */
export function projectGroupFor(
  projectPath: string | null | undefined,
  projects: { name: string; directory: string }[],
  home: string,
  aliases: Record<string, string> = {},
): { key: string; name: string } {
  const named = (key: string, fallback: string) => ({ key, name: (aliases[key] ?? "").trim() || fallback });
  if (!projectPath) return named("__none__", "No project");
  const clean = projectPath.replace(/\/+$/, "");
  const proj = projects.find((p) => p.directory === clean);
  if (proj) return { key: clean, name: proj.name };
  // Multica agent workspaces (task chats and issue runs) all live under a workspace folder; group them together.
  if (/\/multica_workspaces[^/]*\/[^/]+\/(?:task-|rks-)[^/]+/.test(clean)) return named("__multica__", "Multica");
  if (clean === home.replace(/\/+$/, "")) return named(clean, "Home");
  const parts = clean.split("/").filter(Boolean);
  const base = parts[parts.length - 1] || clean;
  // Generic task workdirs (outside Multica) share the folder name "workdir"; identify them by their task folder.
  if (base === "workdir" && parts.length >= 2) return named(clean, parts[parts.length - 2]);
  if (base === "workdir") return named(clean, "workdir");
  return named(clean, base || clean);
}

/** Group conversations by project, preserving order of first appearance. */
export function groupConversationsByProject(
  conversations: Conversation[],
  projects: { name: string; directory: string }[],
  home: string,
  aliases: Record<string, string> = {},
): ProjectGroup[] {
  const map = new Map<string, ProjectGroup>();
  for (const c of conversations) {
    const g = projectGroupFor(c.projectPath, projects, home, aliases);
    const entry = map.get(g.key) ?? { key: g.key, name: g.name, items: [] };
    entry.items.push(c);
    map.set(g.key, entry);
  }
  return [...map.values()];
}
