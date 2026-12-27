# Standards

Working standards for this repository. Supersedes the standards imported from the v0.4 GedCode
harness files — those described a Bun/Vitest workspace and modules that no longer exist on this
base. See [DECISIONS.md](./DECISIONS.md) for why the base changed.

Upstream ships its own `AGENTS.md` and `CLAUDE.md`. Where this file and upstream's overlap,
**upstream wins on toolchain and process**; this file adds only what is Ged-specific. The one
rule worth stating twice is upstream's, below.

## Toolchain

| Concern         | Tool                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Package manager | `pnpm@12.26.0` (`vp i`). **Never `bun install`.**                                              |
| Runner / tests  | Vite+ (`vp`), a **global** binary — not a devDependency                                        |
| Test framework  | `vp test run`. Vitest is dropped via override; `@effect/vitest` is patched to `vite-plus/test` |
| TypeScript      | `effect-tsgo vp check` (Effect diagnostics and Rust TypeScript checker)                        |
| Node            | `26.15.1`                                                                                      |

`vp` installs via `curl -fsSL https://vite.plus | bash` (docs: <https://viteplus.dev/guide/>).
CI uses `voidzero-dev/setup-vp@v1`.

The `prepare` script runs `vp config --no-agent`. Use the scoped check task for Effect diagnostics and TypeScript checks.

### Commands

```sh
vp fmt [--check]                      # format
vp run check <paths>                  # format, lint and typecheck the affected paths
vp test run <files>                   # focused tests
vp run knip:check                     # dead-code check
```

`patches/` and `pnpm-workspace.yaml` (~30 `patchedDependencies`, plus `overrides`,
`packageExtensions`, `allowBuilds`) are load-bearing. Do not regenerate them casually.

## Checks

The commands that prove a change works, narrowed to what the change touched. The served `verify`
playbook and the implementer and verifier briefs point here.

| Check     | Command                                                                         |
| --------- | ------------------------------------------------------------------------------- |
| Format    | `vp fmt <files>` (the pre-commit hook also runs it)                             |
| Lint      | `vp run check <paths>`                                                          |
| Typecheck | Included in `vp run check <paths>`                                              |
| Test      | `vp test run <files>`; ignore failures under `.claude/worktrees/`, a stale copy |

## Scope discipline (upstream rule — restated because it reverses v0.4 habits)

> **Do not run repo-wide checks.** No `vp check`, no `vp run -r test`, no `vp run -r typecheck`
> unless the maintainer asks. CI owns the full suite.

This is the same _policy_ v0.4 had — focused tests, scoped type checking — with different
commands. The v0.4 instinct to reach for a full gate before declaring done is now explicitly wrong.

If an unrelated pre-existing failure blocks the narrow check, document it and stop; do not expand
scope without approval.

## Additive-only constraint

> Never modify an upstream file where a new file would do.

Unmergeability is what killed v0.4: 450 of 451 files it had modified were also touched upstream,
leaving no clean-merge surface against roughly 800 upstream commits a month. Ged functionality
lands as new files, new packages, and new MCP toolkits. When an upstream file genuinely must
change, keep the diff minimal and record it in [DECISIONS.md](./DECISIONS.md).

The whole modified surface, which a PR must justify adding to:

| File                                                                            | Lines   | Why                                                               |
| ------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------- |
| `apps/server/src/mcp/McpHttpServer.ts`                                          | 25      | The only assembly point for MCP toolkits                          |
| `.github/pull_request_template.md`                                              | +16/−24 | Upstream's is written for outside contributors                    |
| `vite.config.ts`                                                                | +2/−7   | Excludes uninstalled mobile apps from lint and tests              |
| `scripts/i18n-check.ts`                                                         | +1/−1   | Checks catalogs for apps installed in the GedCode workspace       |
| `pnpm-workspace.yaml`                                                           | 10      | Excludes both native mobile apps and configures the Sparkle build |
| `knip.jsonc`                                                                    | 56      | Scopes the export audit off mobile-only upstream exports          |
| `pnpm-lock.yaml`                                                                | gen     | Generated; regenerate on conflict, never merge by hand            |
| `README.md`                                                                     | all     | Upstream's is T3 Code branding and T3 Code installers             |
| `CONTRIBUTING.md`                                                               | +14/−2  | Fork preamble; upstream repo links; triage is manual here         |
| `LICENSE`                                                                       | 1       | Adds our copyright line; upstream's is retained                   |
| `AGENTS.md`                                                                     | 13      | Appended overlay pointing at `.ged/`; overrides nothing           |
| `apps/desktop/src/main.ts`                                                      | 4       | Sparkle updater layer on macOS; the 0.4 upgrade notice            |
| `apps/server/src/persistence/initializeV2Database.ts`                           | +6/−3   | Upgrade 0.4 snapshots; recover legacy-only failed imports safely  |
| `apps/desktop/src/updates/updatesTestHarness.ts`                                | +17/−9  | Lets tests inject the Sparkle updater layer                       |
| `apps/desktop/package.json`                                                     | 1       | `electron-sparkle-updater` dependency                             |
| `apps/server/package.json`                                                      | 1       | Pin patched `node-pty` for lockfile-free desktop staging          |
| `scripts/package.json`                                                          | 1       | Same dependency, for the after-pack hook                          |
| `scripts/lib/desktop-external-packages.ts`                                      | 1       | Ships the Sparkle package in the staged app                       |
| `scripts/build-desktop-artifact.ts`                                             | 17      | Applies Sparkle config, stages the framework (additions)          |
| `packages/shared/package.json`                                                  | 4       | `./sparkleUpdate` subpath export                                  |
| `packages/contracts/src/{rpc,index,clientRpcPermissions}.ts`                    | +7      | Registers the Ged setup RPCs, defined in `ged.ts`; guards apply   |
| `apps/server/src/auth/RpcAuthorization.ts`                                      | +2      | Every RPC must declare its scope; setup reads and writes files    |
| `apps/server/src/observability/RpcInstrumentation.ts`                           | +2      | Every RPC must declare its instrumentation category               |
| `packages/client-runtime/src/state/commandPermissions.test.ts`                  | +35     | Destination-scoped Ged setup authorization regression             |
| `apps/server/src/provider/{AgentContextBudget.test.ts,agentContextBudget.json}` | small   | Measures the real Ged tool and instruction payload                |
| `apps/server/src/ws.ts`                                                         | +3      | Spreads `ged/GedRpcHandlers.ts` into the WebSocket handlers       |
| `apps/server/src/cloud/selfUpdate.ts`                                           | +6      | Requires the GedCode release source for remote update requests    |
| `packages/contracts/src/server.ts`                                              | +2      | Optional release repository in a remote update request            |
| `packages/client-runtime/src/rpc/protocol.ts`                                   | small   | Adds the GedCode release source to normal and recovery updates    |
| `apps/web/src/routes/__root.tsx`                                                | +3      | Mounts the Ged setup dialog host                                  |
| `apps/web/src/components/settings/ProjectSettingsPanel.tsx`                     | +6      | Project settings entry point for Ged setup                        |
| `apps/web/src/components/CommandPalette.tsx`                                    | +11     | Command palette entry point for Ged setup                         |
| `apps/web/src/components/chat/ChatHeader.tsx`                                   | +6      | Ged status beside the project name; opens setup                   |
| `packages/provider-core/src/server/orchestrationInstructions.ts`                | +6/−2   | Per-turn agent instructions carry Ged's (`gedInstructions.ts`)    |
| `packages/provider-core/src/server/runtimeInstructions.ts`                      | +1      | Nudges agents toward the repo’s commit and PR naming conventions  |

The Claude metering backport is retired at upstream `30084f0018c5751a07291222e8d04e16d513700a`: upstream now owns the shared process-environment merge in `ClaudeHome.ts`, including settings entrypoint precedence and inherited-session cleanup. Do not restore the duplicate Ged helper.

The rebrand (see [DECISIONS.md](./DECISIONS.md), "GedCode's identity is set in source") adds
one-to-few-line edits wherever upstream hard-codes its product identity. Each is a string or
constant swap; none changes behavior beyond the name, origin, or path it carries:

| Area             | Files                                                                                                                                                                                                                                                                                                                                                                                                                 | Why                                                                                                                                                                                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Desktop identity | `apps/desktop/src/app/{DesktopEnvironment,DesktopAppIdentity,DesktopEarlyElectronStartup,DesktopUserData,DesktopLegacyLocalStorage,DesktopStatePaths,DesktopStartupRecovery}.ts`, `apps/desktop/src/{compileCache.ts,electron/ElectronProtocol.ts,wsl/DesktopWslEnvironment.ts,wsl/wslCliCommand.ts}`                                                                                                                 | App name, bundle id, URL scheme, userData and home directories                                                                                                                                                                 |
| Server identity  | `apps/server/src/{os-jank.ts,httpCors.ts,serviceLauncher.ts,cli/browser.ts,triage/{triagePrompt,TriageService}.ts,cloud/bootService.ts,project/AgentSessionScanner.ts,project/ManagedProjectFolders.ts,provider/ModelManifest.ts,policy/policyTemplates.ts,cli/policy.ts,cli/install.ts,cloud/servicePreflight.ts,terminal/Manager.ts,cliCompileCache.ts}`, `apps/server/scripts/{migrate-dev-db,t3-sqlite-state}.ts` | Home dir, OS service names, origins, repo links, policy template names, compile cache folder, terminal program name and installer guidance                                                                                     |
| Shared identity  | `packages/shared/src/{cliRelease,codexAuthHandoff,providerAuthReturnUrl,remote,promptLinks,threadLinks,managedPolicyFile}.ts`, `packages/contracts/src/t3ProjectFile.ts`, `packages/source-control-github/src/server/githubStackRebase.ts`, `packages/ssh/src/tunnel.ts`                                                                                                                                              | Release repo, app scheme (copied thread and prompt links open `gedcode://`, not T3's hosted app), schema text, rebase committer, managed policy locations, SSH download-failure guidance                                       |
| Web identity     | `apps/web/{index.html,vite.config.ts}`, `apps/web/src/{branding.ts,legalLinks.ts,lib/bootError.ts,components/T3Wordmark.tsx,components/GitHubStarPrompt.tsx,components/desktopUpdate.logic.ts,components/settings/pairingUrls.ts,components/sidebar/SidebarChrome.tsx,components/onboarding/WelcomePage.tsx,components/settings/{SettingsPanels.tsx,settingsSearch.ts}}`; `MobileAppSettingsRow.tsx` is deleted       | Name, mark, links, privacy claims; no T3 hosted app or mobile app. The Welcome page requires a branded mobile download URL, which GedCode leaves unset in every build. The sidebar name is also centered (layout classes only) |
| Build            | `scripts/build-desktop-artifact.ts` (+15), `scripts/dev-runner.ts`, `.env.example`                                                                                                                                                                                                                                                                                                                                    | Product name rewritten at stage time; no T3 cloud identifiers                                                                                                                                                                  |
| Art              | `assets/{prod,nightly,dev}/**`, `apps/web/public/*` icons, `apps/desktop/resources/dmg/*.svg`                                                                                                                                                                                                                                                                                                                         | GedCode icons and DMG text, replaced wholesale                                                                                                                                                                                 |
| CLI and names    | `apps/server/src/{binCli.ts,cli/{install,invocation,serverCommand,uninstall,up,update}.ts,git/GitManager.ts}`, `apps/desktop/src/app/{DesktopCliShim,DesktopCliCommand}.ts`, `packages/shared/src/git.ts`, `packages/contracts/src/settings.ts`, `packages/source-control-bitbucket/src/server/BitbucketApi.ts`                                                                                                       | `gedcode` command and launcher, `gedcode.json`, `gedcode/` branch prefix                                                                                                                                                       |
| Tests and triage | Tests that assert the identity, wherever they live (`git diff --name-only upstream/main...HEAD -- '*.test.ts' '*.test.tsx'`), `.github/triage/PLAYBOOK.md`                                                                                                                                                                                                                                                            | Restate upstream's assertions for the new identity and for Ged's instruction sections                                                                                                                                          |

`apps/web/src/components/clerk/MobileClientsUserProfilePage.tsx` uses the branding download URL
for the install prompt in the empty device list.

The root CLI help and lazy-loaded command descriptions must agree on `gedcode` before packaging.
The thread-search eval in `evals/thread-search/search.ts` covers the desktop and web palette and
thread list. Importing either mobile palette requires the excluded Expo workspace.

**Privacy across packages.** Upstream's analytics, feedback reports, crash reporting and remote
tracing and metrics are removed from the server, clients, providers, relay and launch scripts.
This includes commands, RPCs, settings, build configuration, translations and tests. An additive
override would leave paths to turn collection back on. Check new entry points on every sync,
including HTTP trace propagation, provider SDK defaults and contributor build reporting in
`infra/task-cache` and `scripts/mobile-native-client.ts`. Keep local troubleshooting, resource
and usage history.
For Copilot, disable session telemetry on creation and resume, including helper sessions,
and prevent inherited OpenTelemetry configuration from reaching the spawned runtime.
Upstream's analytics documentation describes T3 Code. The GedCode policy is in the README.

The same rule shapes CI. Upstream's workflows are **not** edited: the ones that cannot run here —
Blacksmith runners, T3's Cloudflare and hosting credentials, the dropped mobile app, T3's
contribution process — are disabled in repository settings, and our gate is a new file,
`.github/workflows/ged-ci.yml`. Keep it that way; a `runs-on:` edit is 37 conflicts a sync. Upstream's
release workflows (`Release`, `Release desktop build`, `Publish AUR package`) are disabled for the
same reason: they publish the npm `t3` and `@t3code/*` packages, which are not ours to publish. Our
release path is `.github/workflows/ged-release.yml`, which publishes the macOS arm64 build and signed
Sparkle feed, plus signed Linux CLI archives for stable releases. See
[Sparkle updates](../docs/ged/sparkle-updates.md) and [Linux installation](../docs/ged/user/install.md#install-a-linux-server).

Remote device helper scripts in `apps/server/src/device` use `~/.gedcode/device` so they cannot
replace T3 Code's SSH tools. The server contract and client error parser link blocked upgrades
to the GedCode launcher instructions. The legacy database importer must inspect databases
read-only before the nightly's WAL compatibility check.

Linux updates touch the archive builder and smoke test, the server CLI, and the boot service's
runtime and launcher paths. They verify the release manifest and track the installed `gedcode` shim.
The desktop SSH entry point prevents the upstream runtime bootstrap. The web version-skew helper,
update actions, and fleet updater use GedCode's release target and instructions. The connection
catalog preserves host-side update guidance when an older server cannot negotiate the wire protocol.
`AddEnvironmentDialog.tsx` and `PairingRouteSurface.tsx` also surface this guidance when first-time
pairing fails before a saved environment exists. `ConnectionsSettings.tsx` retains the typed failure
for the dialog. The root route uses the host parameter to keep the hosted pairing page open after
the token is stripped.
See the [Linux signing decision](./DECISIONS.md#2026-12-10--stable-linux-archives-have-their-own-signing-key).

## Code conventions

- **Effect** is used pervasively — follow its patterns for errors, Layers, and runtimes.
- **TypeScript strict**, with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- **Immutability preferred** — return new objects rather than mutating.
- **No duplicate logic.** Extract shared code rather than adding a local copy. Duplication across
  files is a code smell, not a shortcut.
- Contracts packages stay **schema-only** — no runtime logic.

## Priorities

1. Performance.
2. Reliability.
3. Predictable behavior under load and during failure — session restarts, reconnects, partial
   streams.

Where these trade against convenience, choose correctness and robustness.

## Standing rules

- **No unapproved fallbacks.** If a requested approach is blocked, ask. Do not implement a
  degraded or alternate path on your own initiative. Model selection is the one decided
  exception: the lead falls back within its family and says so; see
  [ORCHESTRATION.md](./ORCHESTRATION.md#6-model-policy).
- **Changelog.** This repository has no root `CHANGELOG.md` — that file belongs to upstream, and
  adding one is a merge conflict waiting to happen. Record Ged-visible changes in
  [PROGRESS.md](./PROGRESS.md) instead, as part of the task.
- **Secrets.** `T3CODE_DEV_AUTH_TOKEN` is a secret: generate with `openssl rand -hex 32`, keep it
  in a gitignored `.env`, never commit it. `.env.example` holds public identifiers only. Never set
  `VITE_HTTP_URL` / `VITE_WS_URL` in dev.
- **`.repos/`** is a large vendored read-only reference tree. Do not lint, test, or import from it.
