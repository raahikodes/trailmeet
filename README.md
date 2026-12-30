<p align="center">
  <img src="docs/logo.svg" width="104" height="104" alt="Trailmeet logo — two orbital relay rings overlapping in a mint glow" />
</p>

<h1 align="center">Trailmeet</h1>

<p align="center">
  <strong>Every local AI coding agent. One native desktop workspace.</strong><br />
  Run <a href="#supported-agents">OpenCode, Codex, Claude Code, Antigravity, Gemini CLI, Aider and Cursor CLI</a> together — with their real auth, real history, real terminals, projects and Git.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2563eb.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/platform-macOS%20Apple%20Silicon-111827.svg" alt="Platform: macOS Apple Silicon" />
  <img src="https://img.shields.io/badge/Electron-45-47848F.svg" alt="Electron 45" />
  <img src="https://img.shields.io/badge/Next.js-16-black.svg" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-149eca.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6.svg" alt="TypeScript 5" />
  <a href="https://github.com/raahikodes/trailmeet/pulls"><img src="https://img.shields.io/badge/PRs-welcome-22c55e.svg" alt="PRs welcome" /></a>
</p>

<p align="center">
  <a href="https://github.com/raahikodes/trailmeet/releases/latest"><strong>Download for macOS</strong></a>
  ·
  <a href="#in-app-agent-setup">Set up an agent</a>
  ·
  <a href="CONTRIBUTING.md">Contributing</a>
  ·
  <a href="https://github.com/raahikodes/trailmeet/issues">Issues</a>
</p>

---

**Trailmeet** is a free, open-source, local-first desktop workspace for developers who use multiple AI coding agent CLIs. Instead of juggling terminal tabs, separate chat apps and scattered provider histories, Trailmeet brings **local AI coding agents** into one native **macOS multi-agent workspace** — while keeping each CLI's own login, configuration, models and conversation history untouched.

It is **not** another agent or model wrapper: Trailmeet drives the real `opencode`, `codex`, `agy`, `claude`, `gemini`, `aider` and `cursor-agent` binaries already installed on your machine. Your prompts run through the same CLIs and accounts you already pay for, and history import is **read-only**.

## Table of contents

- [Download & install](#download--install)
- [Screenshots](#screenshots)
- [Why Trailmeet](#why-trailmeet)
- [Features](#features)
- [Supported agents](#supported-agents)
- [In-app agent setup](#in-app-agent-setup)
- [Quick start (from source)](#quick-start-from-source)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Architecture](#architecture)
- [Testing](#testing)
- [Contributing & branch protection](#contributing--branch-protection)
- [Known limitations](#known-limitations)
- [FAQ](#faq)
- [License](#license)

## Download & install

**Latest release:** [Trailmeet v0.2.1 for macOS (Apple Silicon)](https://github.com/raahikodes/trailmeet/releases/latest/download/Trailmeet-0.2.1-arm64.dmg) · [All releases](https://github.com/raahikodes/trailmeet/releases)

### Install from Terminal (no Gatekeeper prompt)

```bash
curl -fsSL https://github.com/raahikodes/trailmeet/releases/latest/download/install.sh | bash
```

This downloads the latest DMG, verifies the app's code signature, installs **Trailmeet** to `/Applications`, removes the browser quarantine flag and opens it. Supported on Apple Silicon macOS 13+.

### Install from the DMG

1. Download `Trailmeet-0.2.1-arm64.dmg`.
2. Open the DMG and drag **Trailmeet** to **Applications**.
3. A Developer ID signed and notarized release opens with no extra steps. Until those Apple credentials are configured (see [Release signing](#release-signing-open-on-any-mac-without-gatekeeper-warnings)), the DMG is ad-hoc signed and macOS blocks the first browser-downloaded launch — either:
   - open **System Settings → Privacy & Security**, scroll down to Security and click **Open Anyway** for Trailmeet, then confirm; or
   - clear the download quarantine from Terminal and open the app:
     ```bash
     xattr -dr com.apple.quarantine /Applications/Trailmeet.app
     open /Applications/Trailmeet.app
     ```

**Requirements**

- macOS 13+ on Apple Silicon (M1 or newer) for the prebuilt DMG
- At least one coding agent CLI installed — or install one from **Set up a new agent** inside Trailmeet
- Git for the Source Control and diff features (optional for plain project folders)
- Building from source: Node.js 20+ (22 recommended), npm and Git

> Prefer another OS? Trailmeet is an Electron + Next.js app. Build from source with `npm run build && npm run dist` — Windows/Linux packaging is community-supported and not part of the v0.2.1 DMG.

## Screenshots

![Trailmeet workspace — Projects view with model icon rail, horizontal section tabs and Source Control inspector](docs/screenshots/trailmeet-workspace.png)

<p align="center"><em>Projects grouped by real provider project, slim model icon rail, horizontal section tabs, right-hand inspector with Source Control.</em></p>

![Trailmeet Set up a new agent modal — install CLI and sign in](docs/screenshots/trailmeet-agent-setup.png)

<p align="center"><em>Set up a new agent without leaving the app: official install commands, live output, then native sign-in from a real terminal tab.</em></p>

![Trailmeet Shell — normal login zsh at home with the new trail-A logo](docs/screenshots/trailmeet-terminal.png)

<p align="center"><em>Shell opens a normal login terminal at your global home directory (<code>~</code>) with your own prompt — no forced project folder and no auto-typed commands.</em></p>

![Antigravity imported chat history with read-only banner](docs/screenshots/trailmeet-antigravity-history.png)

<p align="center"><em>Antigravity history imported from CLI or IDE stores: readable messages and accurate counts. IDE-only sessions can be forked into a new Antigravity CLI session with their transcript as context.</em></p>

## Why Trailmeet

- **Use your own agents and accounts.** Trailmeet never resells tokens, proxies prompts or stores API keys. Each CLI keeps its native auth and configuration.
- **One workspace for every CLI.** Switch between agents in one click; chat, terminal, projects and Git stay in the same window.
- **Real history, not a mock.** Import historical conversations read-only from OpenCode (SQLite), Codex (JSONL/zstd rollouts), Antigravity, Claude Code, Gemini CLI and Aider.
- **Native real terminals.** Multi-PTY xterm.js panes with tabs and split view that launch a normal login shell in your home directory (`~`) with your own `~/.zshrc` prompt — plus optional "open terminal here" for any project, quick-run chips and a bottom command bar.
- **A complete Git workflow.** VS Code-style Source Control with staging (including hunk-level), commits, branches, remote sync, stashes, history and side-by-side diff review.
- **Local-first and open source.** No telemetry, no account, MIT licensed. Your conversations and code stay on your machine.

## Features

### Workspace & navigation

- **Slim provider rail** (56px) with authentic OpenCode, Codex (OpenAI), Claude, Antigravity, Gemini, Aider and Cursor marks, raised active tile, running/not-installed indicators, tooltips, and a `+` button to set up a new agent.
- **Chat organisation:** rename any chat from its hover pencil, right-click menu or History card; use **Select** in Chat, Projects or History to multi-select chats, move them to another project (or No project) and delete them in bulk.
- **In-app update alerts:** when a newer GitHub release is published, a banner shows the new version with **Download update** and **What's new** actions (dismissed per version).
- **Compact 4-icon mode switcher** in the sidebar: **Chats**, **History**, **Projects**, **Agents** (Shell lives in the workspace header and `⌘``; terminal tabs are not part of the left switcher).
- **Agent-scoped chats and projects:** switching the model icon updates the Chat and Projects lists for that agent. Projects are grouped by each provider's real project (e.g. OpenCode `project.worktree`), with counts, collapse/expand, collapse-all and a filter that expands collapsed groups while searching.
- **Contextual History sources** across all agents and provider-scoped Agents history.
- **Global search (`⌘K`):** actions, agents, registered and derived project groups, conversations across every provider, message contents and open terminals.
- **Resizable, collapsible sidebar** (208–420px, persisted) and **light / dark theme** following the Minimal Clean style guide: warm-stone glass in light mode, obsidian/charcoal glass in dark mode, Inter + JetBrains Mono, cobalt accents and authentic provider marks in the left rail.

### Chat workspace

- Provider tabs with model and approval/effort controls, attachments, `/skill`, prompt history and context usage.
- Streaming Markdown responses with tool timeline, reasoning blocks and per-message diff cards.
- Seamless **cross-agent handoff** (continue a conversation with another agent using explicit context) and side-by-side **agent compare** mode.
- Import history conversations from supported CLIs; resume natively where the CLI exposes session resume.

### Projects & workspaces

- Projects can be any local folder or Git repository — code is not required and Git is optional.
- Git repos show branch/working tree status and diff actions; plain folders show folder-aware UI and can optionally be initialized as Git repos from Source Control.
- Multiple registered projects, per-project preferred agent, instructions, search and filters (All / Git repos / Folders).

### Terminal / Shell

- Real PTY sessions (`@lydell/node-pty`) rendered with xterm.js 6 on one uniform terminal surface colour (no separate inner terminal background).
- Global Shell tabs open a normal login shell at your home directory (`~`) using your real shell configuration and prompt (no injected `ZDOTDIR`) — no project folder is forced and no startup commands are auto-typed. Tab titles follow the live working directory as you `cd` (last two folder names) and can be renamed by double-clicking the tab or the hover pencil in the left panel.
- Multiple terminal tabs, split view, close/restart, a bottom quick command bar, and **Quick run** chips for installed agents, `git status`, project `npm run …` scripts (dev/test/build/…), Python virtualenv activation (`source .venv/bin/activate`), `pip install -r requirements.txt`, `pip install -e .` and `python3 -m venv .venv` when detected. A **+ Add** button lets you save your own quick runs, stored per Mac.
- Projects can still open a shell pinned to that project folder explicitly via "Open terminal here".

### Source Control & diff viewer

- Dedicated **Source Control** tab in the right inspector (Context / Source Control), alongside Project & Workspace, Context Usage, Agent Activity and Execution Logs.
- Repository header with branch dropdown, repository switcher, refresh, fetch, pull, push, sync and more-actions menu.
- Commit message box with `⌘/Ctrl+Enter`, validation hints, generated commit message from the actual staged diff, and commit options (Commit, Stage All & Commit, Commit & Push, Amend).
- Directory-grouped Staged Changes, Changes and Merge Conflicts with hover actions, context menu, stage-all/unstage-all/discard-all and conflict resolution (ours/theirs/mark).
- Collapsible Commits (paginated), Incoming/Outgoing changes, Stashes (push/apply/pop/drop), Branches (create/switch/rename/delete + remote tracking), Tags and Remotes.
- **DiffViewer** in the main editor area: split and inline modes, line numbers, file navigation, progressive rendering for large files, commit details and per-hunk **Stage Hunk / Unstage Hunk**.
- File-watching refresh (debounced, no polling loops) that detects external Git operations and branch changes.

### Agent setup

- Install and sign in to new agent CLIs from inside Trailmeet — see [In-app agent setup](#in-app-agent-setup).
- Providers dashboard with detection, executable path configuration, auth status, docs and logs; plus **Custom CLI** registration for any other ACP/stdio-style coding CLI.

## Supported agents

| Agent | Binary | History import | Resume | In-app install | History format |
| --- | --- | --- | --- | --- | --- |
| **OpenCode** | `opencode` | ✅ | ✅ | ✅ curl / npm / brew | SQLite (`opencode.db`, sessions, parts, projects) |
| **Codex** | `codex` | ✅ | ✅ | ✅ npm / brew | JSONL + zstd rollouts (`~/.codex/sessions`) |
| **Google Antigravity** | `agy` | ✅ CLI + IDE | ✅ CLI sessions only | ✅ curl / brew cask | conversation summaries + CLI/IDE transcripts |
| **Claude Code** | `claude` | ✅ | ✅ | ✅ curl / npm | project JSONL transcripts |
| **Gemini CLI** | `gemini` | ✅ | ✅ | ✅ npm | session JSON files |
| **Aider** | `aider` | ✅ | — (read-only) | ✅ pip / uv | chat history markdown |
| **Cursor CLI** | `cursor-agent` | — | ✅ | ✅ curl | no public history interface |
| **Custom CLI** | your executable | — | — | register manually | prompt sent on stdin |

All history import is **read-only**. Trailmeet never writes to a provider's own database/session files.

## In-app agent setup

Open **Set up a new agent** from the `+` at the bottom of the model rail, the title-bar add button, `⌘K → Set up new agent`, or the **Install & set up / Sign in / setup** buttons in **Agents**.

1. Choose an agent — see detected version, executable path, auth status and imported chat count.
2. **Install CLI** — choose one of the hard-coded official install methods (install script, npm, Homebrew, pip/uv), preview or copy the command, and run it with live streamed output, Cancel support and a 10-minute timeout.
3. **Sign in & verify** — launches the CLI's native sign-in command in a real Shell terminal tab (or interactive first-run for agents that sign in on launch) and explains environment-key setups such as Aider. Re-detection runs when the modal or window regains focus; you can Verify or start using the agent.

**Safety:** the renderer can only send a provider id and method id; every install command lives in `electron/lib/installer.ts`. Trailmeet never handles your credentials — sign-in happens inside the native CLI. Installer processes run in their own process group and are cancelled cleanly on Cancel or quit.

## Quick start (from source)

```bash
git clone https://github.com/raahikodes/trailmeet.git
cd trailmeet
npm ci
npm run dev            # Next.js dev server + Electron
```

Production build and local DMG:

```bash
npm run build          # static Next export + Electron main/preload bundles
npm run start          # build + launch Electron
npm run dist           # ad-hoc signed macOS DMG in release/
```

Useful checks:

```bash
npm run typecheck      # tsc --noEmit
npm test               # Git + installer + provider command tests
npm run test:git       # 17 tests against temporary real Git repositories
npm run test:setup     # 5 installer recipe/streaming/cancel tests
npm run test:providers # 6 provider CLI + continuation-context tests
npm run test:updates   # update version comparison + quick-run context tests
```

Local workspace data (`workspace-store.json`) lives in Electron's `userData` directory: `~/Library/Application Support/Trailmeet` on macOS. Upgrading from the pre-rename MultiAgent build automatically copies the existing store to the new location on first launch.

### Release signing (open on any Mac without Gatekeeper warnings)

A DMG that any Mac can open without unblocking it needs a **Developer ID Application** certificate and Apple **notarization** (requires a paid Apple Developer Program membership). `electron-builder.cjs` selects signing automatically:

- No `CSC_LINK` / `CSC_NAME` in the environment → **ad-hoc signed** local build (valid signature, but macOS still asks users to unblock it).
- `CSC_LINK` or `CSC_NAME` set → **Developer ID signed** with hardened runtime, and notarized when `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` are also present.

The **Release** workflow (`.github/workflows/release.yml`) builds, signs, notarizes and verifies the DMG on every `v*` tag (or manually from **Actions → Release → Run workflow**) and uploads it to the GitHub release. Add these secrets in **Settings → Secrets and variables → Actions**:

| Secret | Value |
| --- | --- |
| `CSC_LINK` | Base64-encoded `.p12` (or path/URL) holding the **Developer ID Application** certificate and its private key |
| `CSC_KEY_PASSWORD` | Password used when exporting that `.p12` |
| `APPLE_ID` | Apple ID email of the developer account |
| `APPLE_APP_SPECIFIC_PASSWORD` | App-specific password from [account.apple.com](https://account.apple.com) |
| `APPLE_TEAM_ID` | 10-character Team ID from [developer.apple.com/account](https://developer.apple.com/account) |

To export the certificate: open **Keychain Access → login → My Certificates**, find **Developer ID Application: …**, export it with its private key to a password-protected `.p12` (create it in [Apple Developer → Certificates](https://developer.apple.com/account/resources/certificates) if needed), then run `base64 -i Certificates.p12 | tr -d '\n' | pbcopy` and paste into the `CSC_LINK` secret.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` | Global search / command palette |
| `⌘N` | New session |
| `⌘1`–`⌘8` | Switch agent model |
| `⌘B` | Collapse / expand sidebar |
| `⌘⇧B` | Toggle right inspector |
| `⌘`` ` | Toggle Shell workspace |
| `⌘⇧H` / `⌘⇧P` / `⌘⇧A` | History / Projects / Agents |
| `⌘⇧L` | Toggle light / dark mode |
| `⌘S` in editor | Save file |
| `⌘⏎` in commit message | Commit staged changes |
| `Esc` | Close modal / menu / cancel running agent |

## Architecture

```text
electron/
  main.ts              Window, menus, IPC, legacy data migration, custom providers, installer IPC
  preload.ts           contextBridge API (window.multiagent)
  lib/
    providers.ts       Provider registry, detection, capabilities, native CLI argv builders
    history.ts         Read-only history adapters (OpenCode SQLite, Codex zstd, Antigravity, Claude, Gemini, Aider)
    runner.ts          Streaming CLI execution manager: spawn, NDJSON parsing, tool events, cancel
    installer.ts       Hard-coded official install recipes + streamed spawn runner with cancel/timeout
    terminal.ts        Real PTY sessions (node-pty) + styled zsh prompt integration
    git.ts             Async Git service: status, diffs, hunk staging, discard, commit, branches, sync, history,
                       commit details, stashes, tags, remotes, conflict resolution, repo init
    gitWatch.ts        Debounced work-tree + git-dir watcher (linked worktrees included)
    files.ts           File tree, project search, safe project file read/write
    store.ts           JSON workspace store (projects, preferences, custom providers, local chats, logs)
src/
  app/                 Next.js App Router, Minimal Clean tokens, inlined Inter/JetBrains Mono fonts, SEO metadata
  components/          TitleBar, LeftRail, Workspace, Composer, InspectorPanel, SourceControlPanel,
                       DiffViewer, AgentSetupModal, HistoryView, ProjectsView, ProvidersView, ShellView,
                       CommandPalette, CompareModal, HandoffModal, AddCliModal, TrailmeetLogo, …
  lib/                 Zustand store, bridge, formatting, project grouping, Git UI helpers
  shared/types.ts      Shared TypeScript contracts
build/                 App icon source (SVG/PNG/ICNS)
docs/                  Logo and screenshots for documentation
tests/                 Node test suites for Git and installer behavior
```

### Design system

Trailmeet follows the **Minimal Clean** style guide: **Inter Variable** for UI text, **JetBrains Mono** for code/mono labels, **Lucide** line icons at 14–16px, warm-stone `#F7F7F5` surfaces and translucent `glass-rail` / `glass-bar` panels in light mode, obsidian `#141416` surfaces and charcoal glass in dark mode, cobalt `#2563EB` / `#3B82F6` accents, 8–14px radii and a 4-zone layout (56px provider rail, 256px session sidebar, centred `max-w-2xl` thread with floating composer, 328px inspector). Every surface, border, status and diff colour resolves through CSS variables so both themes share one token set.

### Security model

- No Trailmeet account, backend, telemetry or API-key storage.
- Agent CLIs run as your local user with their own permissions and native approval modes.
- Git IPC handlers verify that the directory is a registered project; paths are validated against traversal and commands are executed with argv arrays (never shell interpolation).
- Installer commands are hard-coded per provider; renderer input cannot inject shell commands.

## Testing

```bash
npm run test:git       # 17/17 passing
npm run test:setup     # 5/5 passing
npm run test:providers # 6/6 passing
npm run typecheck      # clean
```

- **Git suite:** repository detection, modified/added/deleted/untracked/renamed files, staging/unstaging, partial hunk staging, commit/amend, history pagination, commit details, branches + remote tracking + detached HEAD, fetch/pull/push/sync with a bare remote, auth/network errors, merge conflicts + resolution, discard, stashes, tags/remotes, repository switching, repository init, filesystem watcher.
- **Installer suite:** recipe coverage for all seven built-in agents, unknown-provider rejection, stdout/stderr streaming, non-zero exit handling, cancellation.
- **Provider suite:** Antigravity binary preference, CLI argument shape (`--output-format stream-json` before an attached `-p=<prompt>`, with `--conversation` resume support), CLI-store resumability checks and continuation-context building/trimming for imported IDE sessions.

## Contributing & branch protection

Trailmeet is open for contributions under the [MIT License](LICENSE). Bug reports, docs fixes, new provider integrations and UI improvements are welcome.

**`main` is protected for everyone, including maintainers:**

- ❌ Direct pushes to `main` are blocked
- ✅ Pull request required before merging
- ✅ At least **1 approving review** required; stale reviews dismissed on new pushes
- ✅ Required status check: **`verify`** (CI: typecheck + Git tests + installer tests + build)
- ✅ All review conversations must be resolved
- ❌ Force pushes and branch deletion are disabled on `main`

**Workflow:** fork → branch (`feat/...` or `fix/...`) → make changes → run `npm run typecheck && npm test` → open a PR using the template → wait for `verify` CI and review → a maintainer merges.

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) (report vulnerabilities privately via GitHub Security Advisories).

## Known limitations

- **Cursor CLI:** no public conversation history interface — live sessions/resume only.
- **Aider:** non-interactive sessions cannot be resumed — history is read-only.
- **Antigravity:** protobuf conversation DBs are never modified; import reads summaries + CLI and IDE transcript logs. Only conversations in the Antigravity CLI conversation store can be resumed natively with `agy --conversation <id>`. Imported Antigravity IDE sessions can't be resumed in place, so sending a message forks them into a **new Antigravity CLI session seeded with the conversation transcript as context** (trimmed to a safe budget); the original IDE history stays read-only. If the first forked run fails, the next attempt re-seeds the same context.
- **Custom CLIs:** prompts are sent on stdin; history import is not available for custom commands.
- **Token/context usage:** shown only when the connected CLI reports it.
- **macOS DMG:** v0.2.1 is ad-hoc signed (not Developer ID signed or notarized) and built for Apple Silicon; on first launch use **System Settings → Privacy & Security → Open Anyway** or clear the quarantine attribute as shown in [Download & install](#download--install).
- **Auth detection:** inferred from provider credential files; secrets are never displayed or logged.
- **Generated commit messages** are deterministic summaries of the staged diff — Trailmeet never starts an agent or network call on its own for them.
- **Remote operations** use your system Git credentials (`GIT_TERMINAL_PROMPT=0`); interactive credential prompts are intentionally disabled.

## FAQ

**Is Trailmeet a fork of OpenCode, Codex, Claude Code or Antigravity?**  
No. Trailmeet is an independent Electron desktop workspace that runs those CLIs as external programs. It does not bundle or replace them.

**Does Trailmeet send my code or conversations anywhere?**  
No. Trailmeet has no telemetry or cloud service. Prompts, history and code stay local; the agent CLIs you run contact their own model providers according to their configuration.

**Which local AI coding agents does Trailmeet support?**  
OpenCode, OpenAI Codex CLI, Google Antigravity CLI (`agy`), Anthropic Claude Code, Google Gemini CLI, Aider, Cursor CLI and any custom CLI executable.

**Can I use Trailmeet without Git?**  
Yes. Projects can be regular folders; Git source control and diffs are optional and folder-aware UI adapts automatically.

**Can I push multiple coding agents in parallel?**  
Trailmeet opens real terminal panes and runs each CLI as its own process; use the Compare mode to ask several agents the same prompt and the Shell tabs/split view for parallel runs. Worktree orchestration is left to the CLIs themselves so native behavior is preserved.

**Why does macOS warn when opening the DMG?**  
The v0.2.1 DMG is ad-hoc signed, not Developer ID signed or notarized, because Apple Developer notarization requires a paid Apple Developer account. macOS therefore asks for confirmation on first launch: use **System Settings → Privacy & Security → Open Anyway**, or clear the quarantine attribute as shown in [Download & install](#download--install). The app bundle itself has a valid ad-hoc signature, so it should no longer be reported as “damaged”.

**How do I contribute or report a bug?**  
Open an issue using the templates, or fork the repo and send a pull request. `main` requires a PR, passing `verify` CI and at least one approval — see [Contributing](#contributing--branch-protection).

## License

Trailmeet is released under the [MIT License](LICENSE). © Rahul Kumawat and Trailmeet contributors.
