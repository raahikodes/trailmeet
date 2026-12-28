# Contributing to Trailmeet

Thanks for wanting to make Trailmeet better! Trailmeet is an open-source, local-first desktop workspace for AI coding agent CLIs. Contributions of all sizes are welcome — bug reports, docs fixes, new agent integrations, UI polish and accessibility improvements.

## Ground rules

- Be respectful. Read the [Code of Conduct](CODE_OF_CONDUCT.md).
- **Never** open a public issue for security problems — use [private vulnerability reporting](SECURITY.md).
- Do not include credentials, tokens, personal conversation history, private source code or machine-specific paths in issues, screenshots, commits or pull requests.
- Trailmeet drives the real CLIs already installed on a user's machine. Do not bundle, reimplement, or fake model/agent runtimes.

## Branch protection on `main`

`main` is protected for everyone, including maintainers:

- **No direct pushes to `main`** — every change lands through a pull request from a fork or feature branch.
- **At least 1 approving review** is required; stale approvals are dismissed when new commits are pushed.
- **`verify` CI must pass** (typecheck, Git service tests, agent installer tests, Next.js + Electron build).
- **All review conversations must be resolved** before merging.
- **Force pushes and branch deletion are blocked** on `main`.

## Development setup

Requirements: macOS 13+, Node.js 20+ (22 recommended), npm, Git.

```bash
npm ci
npm run dev          # Next.js dev server + Electron
npm run typecheck    # TypeScript only
npm run test:git     # Git service integration tests (temporary real repos)
npm run test:setup   # Agent installer recipe/streaming/cancel tests
npm test             # Git, installer and provider command test suites
npm run build        # Static Next export + Electron bundles
npm run dist         # Build unsigned macOS DMG into release/
```

## Pull request workflow

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
2. Make focused commits. Keep unrelated refactors out of feature PRs.
3. Run `npm run typecheck && npm test` locally, then test the UI with `npm run dev`.
4. Push your branch, open a pull request against `main`, and fill in the PR template (screenshots for UI changes).
5. Wait for the `verify` check to pass and for a maintainer review. Address feedback with new commits, then a maintainer merges the PR.

## Coding conventions

- **TypeScript strict** everywhere (`src/`, `electron/`); no `any` unless unavoidable and documented.
- Next.js App Router with static export (`out/`) rendered inside Electron; React 19 + Zustand in `src/lib/store.ts`.
- Only `electron/preload.ts` talks to Electron APIs; renderer code uses the typed bridge (`src/lib/bridge.ts`).
- Keep Git operations in `electron/lib/git.ts` and installer recipes in `electron/lib/installer.ts`; all commands are argv arrays or hard-coded recipes — never execute renderer-supplied commands.
- Match the existing Multica-derived design tokens in `tailwind.config.js` and `src/app/globals.css`; use Lucide icons via `<Ms />` and the Inter / Geist Mono fonts. Do not introduce another UI library.
- Persist new user-visible preferences in `workspace-store.json` through `preferences` (with defaults on both main and renderer sides).

## Adding a coding agent provider

A new built-in provider generally touches:

1. `electron/lib/providers.ts` — definition (binaries, auth/history paths, models, capabilities, docs).
2. `electron/lib/history.ts` — read-only history adapter (if the CLI stores readable history).
3. `electron/lib/runner.ts` — native non-interactive execution adapter (keep native auth/config).
4. `electron/lib/installer.ts` — official install methods + native sign-in command hint.
5. `src/components/ProviderLogo.tsx`, `tests/`, and `README.md` — logo/icon fallback, tests, and docs.

History import must remain **read-only**; never modify a provider's own database or session files.

## Commit messages

Use short, imperative subjects with an optional scope, e.g.:

```
feat(sidebar): add model icon rail
fix(git): handle unborn repositories
docs: update installation steps
```

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
