# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x (latest) | ✅ |
| Older pre-release builds | ❌ |

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/raahikodes/trailmeet/security/advisories/new). Include:

- A description of the issue and its impact
- Steps to reproduce, or a proof of concept
- Affected version (`Trailmeet → About` or `package.json`) and macOS version

You can expect an acknowledgement within a few days. Please give us reasonable time to investigate and ship a fix before public disclosure.

## Security model & scope

Trailmeet is a local-first desktop app — it has no backend service, telemetry, or account system of its own.

- **Local CLIs:** Trailmeet runs the agent binaries already installed on your machine. Each CLI keeps its own login, config and history, and network access is governed by that CLI.
- **Read-only history import:** provider session stores are only read. Trailmeet never edits provider databases or transcripts.
- **Git & filesystem scope:** Git and file IPC handlers verify that the target is a registered project directory; paths are validated against traversal and Git is executed with argv arrays, never shell interpolation.
- **In-app installer:** the renderer may only choose a known provider and method id. Install commands are hard-coded official recipes in `electron/lib/installer.ts`; arbitrary commands from UI input are never executed. Sign-in happens in the native CLI inside a real terminal.
- **Local store:** workspace data lives under Electron's `userData` directory (`~/Library/Application Support/Trailmeet` on macOS). Uninstalling does not remove it automatically; delete it manually if you want a clean reset.
- **No secrets in the repo:** helper scripts and installer recipes do not contain API keys or tokens.

Out of scope: vulnerabilities in third-party agent CLIs themselves (report those to their maintainers), model provider APIs, or issues that require an attacker to already control your local user account.
