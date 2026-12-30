import hljs from "highlight.js/lib/common";

const EXT_LANGUAGE: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  cts: "typescript",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  json: "json",
  jsonc: "json",
  py: "python",
  pyw: "python",
  rb: "ruby",
  go: "go",
  rs: "rust",
  java: "java",
  kt: "kotlin",
  kts: "kotlin",
  swift: "swift",
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  hh: "cpp",
  hxx: "cpp",
  cs: "csharp",
  php: "php",
  lua: "lua",
  r: "r",
  pl: "perl",
  pm: "perl",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  fish: "bash",
  ksh: "bash",
  css: "css",
  scss: "scss",
  sass: "scss",
  less: "less",
  html: "xml",
  htm: "xml",
  xhtml: "xml",
  xml: "xml",
  svg: "xml",
  vue: "xml",
  svelte: "xml",
  md: "markdown",
  markdown: "markdown",
  mdx: "markdown",
  yml: "yaml",
  yaml: "yaml",
  toml: "ini",
  ini: "ini",
  cfg: "ini",
  conf: "ini",
  sql: "sql",
  graphql: "graphql",
  gql: "graphql",
  diff: "diff",
  patch: "diff",
};

const NAME_ALIASES: Record<string, string> = {
  ts: "typescript",
  js: "javascript",
  py: "python",
  rb: "ruby",
  rs: "rust",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  yml: "yaml",
  md: "markdown",
  html: "xml",
  vue: "xml",
  svelte: "xml",
  text: "plaintext",
  txt: "plaintext",
};

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Resolve a language name/hint (from a markdown fence or filename) to a registered highlight.js language. */
export function resolveLanguage(name: string | null | undefined): string | null {
  if (!name) return null;
  const raw = name.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "plaintext" || raw === "text" || raw === "txt") return null;
  if (hljs.getLanguage(raw)) return raw;
  const mapped = NAME_ALIASES[raw] ?? EXT_LANGUAGE[raw];
  return mapped && hljs.getLanguage(mapped) ? mapped : null;
}

/** Detect the highlight.js language from a file path. Returns null for unknown or plain-text files. */
export function languageForPath(filePath: string | null | undefined): string | null {
  if (!filePath) return null;
  const name = filePath.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  if (!name) return null;
  if (name === "makefile" || name === "gnumakefile") return "makefile";
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : name;
  const mapped = EXT_LANGUAGE[ext];
  return mapped && hljs.getLanguage(mapped) ? mapped : null;
}

/** Highlight an entire file/block of code. Always returns escaped HTML safe for dangerouslySetInnerHTML. */
export function highlightCode(code: string, language: string | null): string {
  if (!code) return "";
  if (!language || code.length > 400_000) return escapeHtml(code);
  try {
    return hljs.highlight(code, { language, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(code);
  }
}

/** Highlight a single line (used in diff rows and chat previews). */
export function highlightLine(line: string, language: string | null): string {
  if (!line) return "";
  if (!language || line.length > 8_000) return escapeHtml(line);
  try {
    return hljs.highlight(line, { language, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(line);
  }
}
