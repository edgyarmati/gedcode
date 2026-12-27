# Progress

Ongoing log of project progress.

## 2026-11-03 — GedCode 0.6.0 release preparation

Prepared public release notes for the integration through upstream `30084f0018c5751a07291222e8d04e16d513700a`.
Extended the existing file-scoped knip export exceptions for 18 flagged exports in 14 files,
each with a current consumer in the excluded mobile app; runtime exports remain intact and
unrelated export checks remain enabled.

VM 0.6 deployment from `35aa3970b78c25b7ae21a1a899fd4afcb075d79c`, reboot, HTTPS and
provider-ready checks succeeded, as did an isolated client project-transfer pass. The unchanged
upstream GuestPage streaming-scroll test failure remains a known verification limitation.
Public GitHub publication and the signed Sparkle release are pending; this metadata-only slice
does not claim fresh check results.

## 2026-11-02 — Current upstream feature set integrated

Integrated upstream `30084f0018c5751a07291222e8d04e16d513700a` on an isolated branch for GedCode
0.6.0, preserving Ged identity, Sparkle's signing trust anchor, memory/setup/review tools, disabled
analytics, and legacy database recovery. Incoming features include project cloning to another
machine with selected ignored files, cross-environment transcript context, peer-linked delegation,
isolated task worktrees, side chats, local-commit review, project pin/archive, one-time schedules,
and service resource protection. Project cloning leaves local files intact and does not migrate
dirty work or conversation history.

Moved to upstream's Node 26.12.1 / pnpm 12.14.0 toolchain and retired the duplicate Claude entrypoint
backport. Ged instructions now reach numbered Codex context sections within the per-entry byte
limit. Sparkle prepares the upstream server compile cache before signing. Updated identity,
permission, legacy-data and platform fixtures against the current interfaces; historical gate bytes
remain unchanged where they identify a safe migration. Builds and focused checks are recorded in
the integration handoff; this entry does not claim a release has been published or a live VM upgraded.

## 2026-11-02 — Durable Proxmox environment provisioned

Deployed source `0bfaa781` as a production Linux build in dedicated Debian 13 VM 106
(`gedcode`, 4 vCPUs / 8 GiB / 64 GiB), leaving the infrastructure LXC's services intact.
GedCode runs as a non-root systemd service with persistent state and workspace storage.
Production HTTP/assets, authenticated access, native terminals/search, service restart, and
VM reboot were checked. A daily Proxmox backup retains three local copies; the initial backup
and its compression integrity check passed. Restore has not been tested.

Private HTTPS is live at `https://gedcode.tail1a8191.ts.net/`, with one-time pairing,
authenticated reads, replay rejection, and WebSocket connection checks passed. Codex and Claude
are signed in and answered CLI test prompts; Claude's SDK query passed too. A second VM reboot
preserved HTTPS and both logins. GedCode's own RPC reports both providers authenticated and ready.
Clients pair with one-time links; no automated UI pass was performed. Codex browser sign-in used
an SSH callback tunnel because the workspace
disallows device-code login. The standalone VM accepts Tailscale DNS for MagicDNS resolution.
Deployment and recovery instructions live in the homelab repository's `docs/gedcode.md`;
no product source changes or public release were needed.

## 2026-10-11 — Ged layer re-landed on the V2 orchestrator base

Rebuilt `.ged/` and the Ged skills on a fresh T3 Code checkout (`9afde1c6d`, #17848) after v0.4's
fork point proved unmergeable. **Zero upstream files modified**, which is the constraint the
re-land exists to satisfy.

Built and working (plain files, no build step):

- `roles/` — planner, implementer, verifier briefs plus model policy
- `ged-lead` skill — delegation playbook, including the depth and fan-out caps the orchestrator
  does not impose itself
- `verdicts/` — branch-keyed records with SHA provenance
- `bin/land-gate.sh` — tested against all six failure modes plus the passing case

Rewrote the carried v0.4 memory and realigned six skills that still drove the dropped
`.ged/work/root/STATE.md` phase machine.

Toolchain bootstrapped: Node 24.13.1 via nvm, Vite+ `vp` 1.1.0 installed globally. Note the repo
pins `vite-plus@1.0.0` locally while the global CLI is 1.1.0.

**Next:** the memory MCP toolkit (`apps/server/src/mcp/toolkits/`) and the `ProjectMemory` service.
Both are TypeScript and were blocked on the install until now. v0.4's `ProjectContextRunChanges.ts`
is deliberately not being ported — it is being rebuilt as a toolkit, which drops its supervised-write
review gate unless that is deliberately rebuilt too.

## 2026-10-11 — Memory toolkit, and the land gate hardened

The two TypeScript components are built and tested.

- `apps/server/src/ged/ProjectMemory.ts` — a `t3/ged/ProjectMemory` service confined to
  `<root>/.ged`. Document keys are _validated_, not sanitized: anything with `..`, an absolute
  path, a backslash, a NUL, or an extension other than `.md`/`.json` is refused rather than
  quietly rewritten. 256KB per document.
- `apps/server/src/mcp/toolkits/memory/` — `ged_memory_list`, `ged_memory_read`, `ged_role_brief`,
  `ged_verdict_write`, `ged_land_check`. The memory root is `thread.worktreePath ?? workspaceRoot`,
  so a lead editing briefs on its branch reads its own version.
- `ged_land_check` **runs** `bin/land-gate.sh` rather than reimplementing its rules. The tool and
  the pre-push hook therefore cannot drift apart. A test pins the verdict-slug rule on both sides.

The gate itself was rewritten after review. The fail-open worth naming: a non-string `driverKind`
in the record passed the independence check. It now has to be a string, normalized, and one of the
eight real `ProviderDriverKind` values. Also fixed: option injection through the ref, refs that
resolve to non-commits, symlinked records, zero-width characters standing in for evidence, and a
dirty-tree check that masked every other failure because the record itself is untracked. Thirty-three
cases run in a scratch repo, all behaving as specified.

**Correction to the entry above:** the re-land is no longer zero-modified-upstream-files.
`apps/server/src/mcp/McpHttpServer.ts` gains ten lines, because the layer merge there is the only
assembly point for MCP toolkits. The exception is bounded and recorded in `DECISIONS.md`.

**Next:** exercise the MCP tools against a running server — they are unit-tested but have not been
called over the wire.

## 2026-10-11 — Generation naming settled, and a PR template that fits

This tree is GedCode **v0.5**; the fork it replaces is **v0.4**. The docs had been naming the old
fork as if it were the current one, which left no name for this tree and invited its 0.4.x tags to
be read as this tree's history. Renamed throughout `.ged/`, leaving upstream's uppercase `V1`/`V2`
alone — those are the sqlite projections and the orchestrator.

Replaced `.github/pull_request_template.md`. Upstream's is addressed to outside contributors
asking for review capacity — link a triaged issue, show maintainer approval of scope — none of
which applies to a fork whose only contributor is its maintainer. Ours asks what broke, what fixed
it, what it cost upstream, what was verified, and who verified it independently of whom.

That made two modified upstream files; `STANDARDS.md` now carries the full list, so adding a
third has to be argued for in a PR rather than noticed later.

Package versions stay on upstream's 0.0.45 train. The generation is a project fact, not a manifest
field, and renumbering would only break upstream's release automation.

## 2026-10-11 — Cut what was empty, and committed to Sparkle

Removed eleven near-empty files and four README-only directories from `.ged/`, and six of the ten
skills. The deletions were not housekeeping: every agent that reads project memory pays for a
heading with nothing under it, and `ged-planning` / `ged-execution` / `ged-verification` were each
a second copy of a role brief with nothing keeping the two equal. The briefs are the better copy —
`ged_role_brief` serves them to Codex and OpenCode, while a skill only exists inside Claude Code.

`domain-modeling` and `grill-with-docs` were broken on arrival: they drove a root `CONTEXT.md` and
a `docs/adr/` tree that do not exist here, and `domain-modeling` instructed against the
`CONTEXT-MAP.md` this project uses. `grill-me` duplicated `grilling`. Four skills remain:
`ged-lead`, `verify`, `grilling`, `sync-upstream`.

Planned, with the Sparkle macOS updater kept as a first-class v0.4 capability rather than quietly
lost: `.ged/plans/sparkle-updates/`. Upstream's `electron-updater` cannot update an ad-hoc-signed
macOS app, so without Sparkle there is no auto-update without an Apple Developer Program
membership. The seam is cheap — `ElectronUpdater` is an Effect service chosen by one line in
`main.ts:140`, so Sparkle drops in as a second layer and upstream's 1042-line `DesktopUpdates.ts`
stays untouched — but the packaging and release-pipeline edits are not, and the plan says so
rather than discovering it mid-implementation.

**Next:** exercise the MCP tools against a running server, still. Then slice 1 of the Sparkle plan,
which is a key-custody decision and not code.

## 2026-10-11 — Mobile out of the workspace

`apps/mobile` is no longer a workspace project. Two lines in `pnpm-workspace.yaml` instead of 1,197
deletions and six upstream files; the reasoning and the revival path are in
[DECISIONS.md](./DECISIONS.md), along with why keeping the app for personal use was looked at
seriously and declined.

The unobvious part was `knip.jsonc`. Thirty-two exports in `client-runtime`, `contracts`, and
`shared` existed only for the Expo app, so taking it out of the graph failed `knip:check` — a CI
step. The audit is now scoped off those specific files, which means a new mobile-only export
upstream fails loudly rather than disappearing into a package-wide rule. Two exports in our own
`ProjectMemory.ts` were genuinely unused and are no longer exported.

Modified upstream files go from two to five; `pnpm-lock.yaml` is generated and self-heals on
conflict. The table in [STANDARDS.md](./STANDARDS.md) is the list a PR has to justify adding to.

**No GitHub Actions run had ever happened on `next`** — diagnosed, then fixed, see the next entry.
PR #92 targeted v0.4's `main`, the two branches diverged at `e3accd6e9`, and v0.4 modified 451 files
upstream also changed, so the PR was `CONFLICTING`, `refs/pull/92/merge` did not exist, and Actions
never creates a check suite for a `pull_request` it cannot merge. Only third-party apps, which work
off `refs/pull/92/head`, reported. The `push` trigger would not have covered it either; it is
filtered to `main`.

**Next:** exercise the MCP tools against a running server, still. Then slice 1 of the Sparkle plan,
which is a key-custody decision and not code.

## 2026-10-11 — v0.5, not v1

Checked the live Sparkle feed before answering "what version is this tree?" and the answer changed.
`sparkle-feed` on `edgyarmati/gedcode` is a real prerelease advertising `0.4.8` to real installs,
and `SPARKLE_ED_PRIVATE_KEY` is still on the repo. Sparkle offers an update only when the advertised
version is higher, so staying on upstream's `0.0.45` would have left every existing user silently
stranded — the exact failure Sparkle was kept for.

So this tree is **v0.5** and the old fork is **v0.4**: one product on one version line, renamed
throughout `.ged/`. The "generation boundary deserves a 1.0" reasoning was about the code; the
version number is not about the code.

No manifest moves. `apps/{web,desktop,server}` and `packages/contracts` stay on upstream's 0.0.45,
because the shipped version is a build input — `--build-version` / `T3CODE_DESKTOP_VERSION`,
resolved at `scripts/build-desktop-artifact.ts:1750` — so the 0.5.x train costs zero upstream file
edits. That also settles slice 1 of the Sparkle plan: reuse the existing key pair and `sparkle-feed`
release, because the whole point is to reach the installs already trusting that key.

## 2026-10-11 — This tree is `main` now, and v0.4's history is still under it

`main` was fast-forwarded onto this tree. No force-push, nothing rewritten: a `git merge -s ours`
of `origin/main` into `next` records v0.4's tip as the second parent while taking this tree's
content wholesale, which makes `next` a strict descendant of `main` and the push an ordinary
fast-forward. Anyone with a clone pulls cleanly. `v0.4-final` tags `c3a9813f39`, and v0.4's release
tags are untouched.

PR #92 closed as merged the moment its commits reached `main`, and runs were created on the same
push. The diagnosis in the previous entry held exactly: the conflict was the whole cause. Those runs
never actually started, for a second reason found afterwards — see the entry below.

The branch `next` still exists and is identical to `main`; it has no further purpose. Work continues
on `main`, which is what [sync-upstream](../.agents/skills/sync-upstream/SKILL.md) already assumed.

## 2026-10-11 — The MCP registration layer is covered, and CI actually runs

`apps/server/src/mcp/toolkits/memory/registration.test.ts` drives the five `ged_*` tools through
`McpServer.callTool` — the layer above the direct toolkit dispatch `handlers.test.ts` already
covers. It asserts what only the server does: that the five names publish with `$ref`-free
object-root schemas, that a real call round-trips JSON argument decoding into `structuredContent`,
and that a path refusal comes back as `isError` with readable text rather than a failed effect.
`McpHttpServer.layerMemoryToolkitRegistration` had to be exported to be testable — one word, in a
file already on the modified list, matching a style upstream uses for its other registration layers.

The fourth case pins the tool-presentation gap in place: the Ged tools are not in T3's
`T3_MCP_TOOLS` catalog, the fallback renders them as `ged memory read` with a generic source, and
the test asserts the fallback stays graceful. See [DECISIONS](./DECISIONS.md).

The previous entry's claim that CI started on the push to `main` was wrong. The runs were created
and then sat `queued` indefinitely: upstream moved CI onto `blacksmith-*` runners, which this
repository has no subscription to, so the jobs had nowhere to go. A never-starting check is
indistinguishable from a slow one, which is why this took a watch to notice. `.github/workflows/ged-ci.yml`
is now the gate that actually runs — ours, additive, on GitHub-hosted runners — and the upstream
workflows that cannot work here are disabled in repository settings rather than edited.

## 2026-10-11 — The first CI run that actually ran found three defects local checks had passed

`ged-ci.yml`'s first run came back with Format/lint/knip and Test green and Typecheck red, on our
own files:

- `handlers.test.ts` imported `node:child_process` without the `nodeBuiltinImport:off` suppression
  upstream uses for exactly this case — a synchronous fixture built before any Effect runtime
  exists. Now suppressed, with the reason on the line.
- `handlers.test.ts` put `NodeServices.layer` inside the same `Layer.mergeAll` as
  `ProjectMemory.layer`, which needs its `FileSystem`, `Path`, and process spawner. `mergeAll`
  builds members in parallel and does not satisfy them for one another; the diagnostic said so as a
  **warning**, and `tsc` exits non-zero on it. Now `Layer.provideMerge(NodeServices.layer)`.
- `registration.test.ts`'s scoped helper did not widen the error channel, so `PlatformError`
  escaped its signature.

The reason these were reported locally as passing is worth keeping: the package typecheck was being
read by grepping its output for `error TS`, and the layer defect was a `warning`. Exit codes are the
check; output is commentary. The whole repo now typechecks at exit zero, 31 packages, and that is
what `ged-ci.yml` runs.

## 2026-10-11 — Fork identity restored: README, license, notices, Ged user docs

The re-fork had carried none of this over, so the tree read as T3 Code to anyone who landed on it.
Now: `README.md` is GedCode's and leads with what the Ged layer actually guarantees rather than with
its ancestry; `LICENSE` carries both copyrights; `THIRD_PARTY_NOTICES.md` covers the `grilling`
skill's MIT attribution, which the generated in-app manifests do not reach because it is not an npm
package; `CONTRIBUTING.md` says plainly that it is a fork, that the triage automation it describes is
upstream's and disabled here, and points at our issues.

`docs/ged/workflow.md` is new, not a port. The v0.4 document described clarify/plan/implement/verify
phases with checkpoints — a state machine this version deliberately dropped. The new one explains why
a verdict can be trusted by naming the mechanism under each claim (lead-spawned verifier, no
implementer summary, cross-vendor, `approval-required` pin, fresh thread per round) and ends with the
two things it does not claim.

Also disabled upstream's `Release`, `Release desktop build` and `Publish AUR package` workflows. They
publish the npm `t3` and `@t3code/*` packages; those are not ours to publish, and leaving them armed
on a tag push was the kind of thing that is only noticed afterwards.

## 2026-10-11 — Agents entering the repo are now told the Ged layer exists

The checkouts were renamed: `~/projects/gedcode` is the live v0.5 tree, `~/projects/gedcode-v0.4`
the frozen reference. The inverted names were a standing hazard — every command needed an explicit
path, and a mistaken one would have written v0.5 work into a frozen tree.

The rename surfaced a real gap. Root `CLAUDE.md` is upstream's one-line `@AGENTS.md`, and upstream's
`AGENTS.md` says nothing about `.ged/`. So an agent opening this repository fresh got T3's house
rules and no idea that project memory, the standards overlay or the land gate existed. Thirteen
appended lines fix that; the ADR on deferring to upstream's files carries the addendum.

Verified after the rename: lint, server typecheck and the 17 Ged tests all pass from the new path.

## 2026-10-11 — macOS builds update themselves again, through Sparkle

The v0.4 auto-updater is back, without an Apple Developer ID. macOS uses a Sparkle-backed
implementation of upstream's `ElectronUpdater` service, so upstream's `DesktopUpdates` state machine
and UI drive it unchanged; Linux and Windows keep `electron-updater`. Upstream cost: eight files,
about 48 added lines, nothing restructured (see the SPEC's "As built").

Releases now have a path: pushing `vX.Y.Z` runs `.github/workflows/ged-release.yml`, which builds the
Apple Silicon DMG and zip, checks the app can update itself, signs and verifies the feed with
Sparkle's tools, and refuses to publish if anything does not check out. It reuses v0.4's key, so v0.4
installs can follow.

The real build rehearsal caught three defects tests could not, one of them serious: the packaged
library's config leaves out `SURequireSignedFeed`, and without it Sparkle signs the archive but not
the feed — a feed every v0.4 install would reject. Verified live: the packaged app reads the real
`sparkle-feed` appcast and is offered 0.4.8 when labelled older.

Still blocking a v0.5 release: the build is branded `T3 Code (Alpha)` / `com.t3tools.t3code`, not
GedCode. That is the next piece of work.

An independent review before merge caught a state-machine hang: once Sparkle had offered an update,
the next background poll left the app stuck on "checking", because Sparkle defers a check made
during an open update session and never answers it. Fixed in the adapter, with tests that model the
deferral. The release workflow now also refuses non-GedCode bundle identities and any version other
than `X.Y.Z` or `X.Y.Z-nightly.YYYYMMDD.N`, and CI runs the Sparkle suites.

## 2026-10-11 — The app is GedCode again

Packaged builds carry v0.4's identity (`com.t3tools.gedcode`, `GedCode`, userData `gedcode`), so
Sparkle can update a v0.4 install in place and keep its data. The icon is a new GC mark (white G,
grey C; nightly and dev on indigo and blue), used for the app, favicons, the in-app mark and the DMG.
Every user-visible "T3 Code", and plain "T3" in prose, is rewritten in the staged bundles. T3's
telemetry, hosted pairing links, release and manifest endpoints and mobile beta prompt are gone or
pointed at this repository. The release workflow's identity check, which refused every build until
now, passes. See DECISIONS for what stays upstream's and why.

## 2026-10-12 — No T3 left in what users type or read

The CLI is `gedcode`, the project file `gedcode.json`, and new branches `gedcode/...`. Prose that
still said "T3", `t3 <command>` or `t3.json` is rewritten in packaged builds. The user guides now
live in `docs/ged/user/` and the README links there. Desktop-managed SSH still needs CLI release
archives this repository does not publish yet; the remote-access guide says so.

## 2026-10-12 — Updating from 0.4.8 works, and tells the user what changed

A 0.4.8 install that updated crashed on start: its own migrations 31–80 hid upstream's. The
import now rewrites 0.4's snapshot first. Proven on a copy of a 0.4.8 database (2 threads, 3
messages, a PM session): the server starts, migrates to 60, keeps 2/2 threads and 3/3 messages,
and the original `state.sqlite` is byte-identical afterwards. A pre-Ged database is unaffected.
PM history is not shown in 0.5; it stays in the old database. The 0.5.0 release notes and a
one-time dialog on first launch say so.

## 2026-10-17 — GedCode is `com.gedcode.app`

The bundle id, Windows app id, Linux desktop entry and launchd label no longer name T3. A local
arm64 build carries `com.gedcode.app` with its seal intact. 0.4 installs still update in place,
because Sparkle matches the update by file name and EdDSA key (see DECISIONS); the 0.5 notes tell
users why macOS may ask for notification permission again. The README points at the release.

## 2026-10-17 — First-run setup tells the truth

Testing the 0.5.0 build showed the setup page rendering "GC Code" (the GC mark followed by
upstream's "Code" text) and claiming GedCode collects anonymous usage data, as did Settings →
Privacy. Telemetry is off with no key, so both now say GedCode collects no usage data, and the
mark stands alone. Its **Add a computer** pairing is direct (LAN, Tailscale) and works without any
T3 service; remote-access.md now mentions it.

## 2026-10-18 — The name is written out where the GC mark was too small

The sidebar header and first-run setup showed the GC mark alone at text height, where its dimmed C
read as a rendering glitch. Both now spell "GedCode", with "Code" muted as in upstream's
"T3 Code"; in the sidebar it is one size up and centered in the header space after the window
controls. The mark stays on tool-call rows and the app icon. The setup dialog's accessible title
no longer says "T3 Code".

## 2026-10-17 — Ged works in any project

GedCode now serves the Ged process instead of relying on files in this checkout. `ged_playbook`
gives every provider the lead playbook, grilling, verify, and the planner, implementer and verifier
briefs. MCP server instructions tell a connected agent to follow the lead playbook when the project
has `.ged/`, and otherwise to stay quiet about Ged. Setup adds the starter `.ged/` files a project
lacks, from Project settings, the command palette or the `ged_init` tool, and never changes an
existing file. Verdicts are now one record per branch holding every verifier's ruling on one
commit; the gate accepts a same-family-only record, with a warning, only when GedCode recorded that
no other vendor was installed. The lead chooses models within its own family and reads
`model-notes.md` for the user's preferences. This repo's `.ged/roles/` and the `ged-lead` and
`grilling` skills are retired as copies of what is served. Verified by focused tests on setup, the
memory toolkit, the gate and RPC authorization, and by an independent verifier before landing.

## 2026-10-17 — Memory toolkit no longer follows symlinks out of `.ged/`

`ged_memory_list`, `ged_memory_read` and `ged_verdict_write` refuse a symlinked `.ged/`, a
symlinked path component, and a symlinked or dangling verdict record; the listing skips links.
`ged_land_check` executes the project's gate script, so it now needs write access and a read-only
client is refused. Ported from the unmerged `fix/ged-memory-hardening` (2026-10-11) onto the
current verdict format; its bidi-evidence fix was already covered by the gate's `\p{Cf}` check,
which the ported test confirms.

## 2026-10-17 — Ged status in the thread header, and a one-time setup offer

The thread header shows "● Ged" beside the project name when the project has `.ged/`, and
"Set up Ged" when it does not; both open the setup dialog, which refreshes the status after
setup. `ged_memory_list` no longer fails without `.ged/`: it reports `setUp` and, the first time
for a project, `offerSetup`, and the MCP instructions tell the agent to ask once. Verified by a
focused toolkit test covering the first offer, the second thread, and an already set-up project.

## 2026-10-17 — The one-time setup offer actually reaches the agent

In a project without Ged, Codex never called `ged_memory_list`, so it never asked: the guidance sat
only in the MCP server's instructions. It now rides in the per-turn orchestration instructions
Codex, Claude, OpenCode, Pi, Cursor and ACP agents receive (Muse and slash-command ACP openers excepted; see DECISIONS), and tells the agent to call the tool before its first reply.
Focused tests cover each instruction channel and the Codex turn context.

## 2026-10-18 — Verifiers no longer stall waiting for approval

The lead ran verifiers at `approval-required`, so every command they ran, even `cd ..`, waited
for an approval nobody was watching. The lead playbook now leaves `runtimeMode` unset so children
inherit the lead's access, and the verifier brief says to report rather than fix (see DECISIONS).

## 2026-10-18 — Implementers are told to write less

The implementer playbook gains a **Write less** section adapted from the `ponytail` skill (MIT,
credited in `THIRD_PARTY_NOTICES.md`); the lead follows it when it implements, and verifiers
report code the task did not need. See DECISIONS.

## 2026-10-18 — Legacy upgrade and failed-import recovery corrected

The first snapshot fix was insufficient for long-lived installs: the observed Omni23/24 ledger
was rejected, leaving migration80 to hide upstream31–60, and an existing failed `statev2.sqlite`
was skipped forever. The bounded fix recognizes that pair and canonical historical prefixes,
validates/backfills shell summaries, and runs upstream migrations transactionally. Existing
legacy-only failed imports are repaired in place after a retained WAL-aware backup, including
when `state.sqlite` is absent. Mixed/V2 work is never overwritten from the old source.

Synthetic regression fixtures use the schema and ledger from the published v0.4.3 fixture, not
current migrations relabeled as history. Tests exercise real persistence plus lazy V2 shell and
transcript imports, including attachment metadata, WAL backup, rollback/retry, no-clobber
publication and rejection of unknown/mixed histories. No live profile or installed app is used
for these checks.

Parent-owned snapshot validation then exposed another real Omni schema difference: the derived
plan-summary INTEGER is nullable with no default. Validation now checks usable column types and
requires the real backfill, rather than rejecting incidental constraints. Synthetic NULL-valued
regressions cover fresh import and recovery with/without the source, preserving original bytes
and the backup's pre-upgrade NULL state.

Abrupt exit during a DELETE-journal table rewrite exposed a restart gap: the read-only identity
probe could not roll back SQLite's hot journal. The owned destination/candidate probe now permits
SQLite recovery without application writes on healthy startup; the original V1 snapshot stays
read-only. A subprocess regression interrupts the actual normalization after forced dirty-page
spill, then verifies automatic initialization preserves all 401 synthetic threads and six messages
(including attachment metadata) without a V1 source, retains both recovery archives, and is
idempotent on the next startup.

## 2026-10-21 — Manual independent-review preferences

Added local project and exact branch/commit opt-outs, effective MCP policy status and reversal,
and an explicit stock-gate upgrade path. Default review, normal checks and required-mode verdict
protections remain. Guidance distinguishes skipped review from passing review. Checked with scoped
format/lint, server and provider-core typechecks, 53 focused tests, and shell syntax/template parity.
No opt-out was created for this repository.

## 2026-10-21 — Same-provider review fallback

Cross-vendor review is preferred rather than a subscription gate. Fresh same-provider verdicts
warn even with another vendor installed, preserving all verdict and explicit opt-out protections.
Lead instructions automatically select fresh strong same-provider reviewers on operational
failure, report/record why, retain two contexts for important work and leave review pending if
none can run. Installed availability stays server-derived; both shipped stock gates can upgrade.

Checked with scoped format/lint, server and provider-core typechecks, 58 focused tests across seven
files, shell syntax, exact prior-stock snapshot comparisons and starter/script parity. Live provider
failures were not exercised; no provider settings or actual review exemptions were changed.

## 2026-10-21 — 0.5.3 release preparation

Prepared release notes for review opt-outs and same-provider fallback, including the explicit
stock-gate upgrade needed by existing projects. Package manifests remain on the upstream version;
the release workflow supplies 0.5.3 and validates the desktop artifacts and signed update feed.

## 2026-11-02 — Claude metering entrypoint backport

Implemented the focused entrypoint fix from upstream PR #28410
(`ddfc4a92edbdc934fede54c32f19be9ff5af1bb4`): Claude turn sessions and driver probes/text generation
share a `t3-code` default with instance and user/managed settings override precedence. Reuses
existing settings discovery; no endpoint changes, dependencies or operator-settings changes.
Regression coverage targets inherited SDK/desktop labels, override precedence, config-dir
resolution, input immutability and missing/bad/unreadable settings. This does not guarantee usage
parity with Claude Code; no real Claude requests or live metering comparison are part of this task.

Checks passed: `vp fmt` on all eight changed files, `vp lint` on the five changed TypeScript
files (one preexisting unused `layer` warning in `ClaudeAdapterV2.ts`), and
`npx tsc --noEmit -p apps/server` (exit 0; Effect suggestions only). Focused `vp test run` passed
216 tests across `ClaudeProcessEnvironment.test.ts`, `ClaudeHome.test.ts`, `ClaudeSkills.test.ts`
and `ClaudeAdapterV2.test.ts`.

## 2026-11-02 — 0.5.4 release preparation

Prepared release notes for the Claude metering entrypoint backport. The application code is
unchanged from independently reviewed `e27f303f0`; its scoped checks passed, including 216 focused
tests. The existing Ged Release workflow supplies version 0.5.4, verifies the Apple Silicon app
and archive, then publishes the release and signed stable Sparkle feed. No package-version or
release-pipeline changes are needed.

## 2026-11-02 — 0.5.4 staged dependency repair

Release workflow `41519435595` failed before publication: its lockfile-free production install
selected a newer `node-pty` beta outside the existing beta.15 patch. Pinned the server manifest to
the already-locked `1.2.0-beta.15` and updated only the lockfile importer specifier. Patch enforcement
and native build policy remain unchanged. Publication is still pending.

Focused temporary `pnpm@11.10.0 install --prod --ignore-scripts` installs reproduced the range
selecting beta.18 and failing with `ERR_PNPM_UNUSED_PATCH`; the exact pin installed beta.15 with
the existing patch hash and both patched files verified. Changed-file format checks and three
existing staged dependency/patch packaging tests passed. Native builds and publication were not rerun.

## 2026-11-03 — Desktop startup export repair

Confirmed the installed 0.6.0 client declares `T3` as `ArrowRight` but exports an undefined
`GedCode`: whole-bundle branding rewrote `export {T3 as si}`. Staging now parses JavaScript and
rebrands only string and template literal text, preserving bindings, expressions, regexes and
comments. Module paths and quoted bindings are excluded, while template lookaheads retain version
hint branding. Extended the staging test to load the resulting module and added it to Ged CI.

The regression fails against the prior implementation; all eight identity tests pass with the
fix, alongside scoped format, lint and scripts typecheck. A production web build passed; its 953
JavaScript assets all pass Node's module syntax check after staging (the old rules break the utils
chunk). Built-in Browser panel tools are unavailable, so desktop launch verification and a rebuilt
installer remain pending. The installed app and live user data were not modified.

## 2026-11-03 — 0.6.1 startup repair release preparation

Prepared patch-release notes with manual reinstall instructions for installs that cannot reach the
updater. The existing Ged Release workflow will build the installer and publish the signed stable
Sparkle feed after the fix lands. Publication is authorized, but remains pending: this session
cannot write Git metadata, and the connected GitHub app reports read-only repository access.
Local 0.6.1 desktop/server/web compilation succeeded. DMG packaging failed at SVG conversion in
`sips`; a ZIP packaging attempt reached the resource monitor but failed because local rustc 1.90
is below `sysinfo`'s 1.95 minimum. The release workflow installs stable Rust on its own macOS runner.

## 2026-11-14 — Independent review of the 0.6.1 repair

Codex (gpt-6.1-sol) reviewed 272246c52 and failed two criteria with constructed fixtures:
parenthesized/computed `require` specifiers were rebranded, and a file the TypeScript parser
could not read (Annex B `<!--` comments) was rewritten from its recovered tree. Module calls now
unwrap parentheses and computed `resolve`, and unparsable JavaScript fails staging. Both cases
were added to the identity tests (failing first). Staging the real local server and desktop
output rebranded 56 files with no parse failures; every changed file passes `node --check` and
the `{T3 as …}` export in the utils chunk is preserved.

A second fresh Codex review of 040e9224d..ddd237998 failed three points: `require[("resolve")]`
still escaped module-call detection, malformed JavaScript with no branding match skipped parsing,
and rewriting dropped a UTF-8 byte-order mark. The computed key is now unwrapped, every staged
JavaScript file is parsed (996 real files, 62 MB, in about 3 s, with no diagnostics), and files are
decoded with the BOM kept. Tests were extended first and failed; real staging still rebrands 56
files with every changed file passing `node --check`.

A third review of 040e9224d..aa87bee9a failed only on comma-sequenced callees: `(0, require)(…)`
and `(0, require.resolve)(…)` had their specifiers rebranded. Callee unwrapping now follows the
right operand of comma expressions; the test fixture covers both forms (failing first), and real
staging is unchanged (56 files, all passing `node --check`).

A fourth review of 040e9224d..df639808c failed two constructed cases: prose inside a module-call
callee (`(log("T3 Code"), require)(…)`) was skipped with the specifier, and an invalid regex
(`/(/`) was rewritten because the parser does not check regex bodies. Only the specifier argument
is now excluded, and every regex literal is compiled, so such a file fails staging. Both cases
failed first; real staging still rebrands 56 files, all passing `node --check`.

A fifth review of 040e9224d..a296263f1 found more constructed cases: computed keys such as
`require["res"+"olve"]`, and invalid input TypeScript's parser accepts (`const x;`, JSX, a bad regex
inside `import()`). Rather than chase each, staging now skips the first argument of every call
through `require` or `import.meta`, and every rewritten file must pass `node --check` before it
replaces the original; the hand-written regex check is gone. Files with no product-name match are
neither parsed nor judged, which also stops vendored sloppy-mode octals from failing the build
(raised by a separate Opus review). The review criterion moved from "reject any invalid
JavaScript" to "never write a file Node would refuse to load", the guarantee that matters for
0.6.0's failure. Real staging output is byte-identical to a296263f1 (56 files) in about 6 s.

A sixth review of 040e9224d..d5aa782a3 found two real gaps: deeper loader chains
(`require.main.require`, `require.resolve.paths`, `module.require`) still had specifiers rebranded,
and a matched file with invalid UTF-8 was decoded lossily and written back with U+FFFD. Module-call
detection now walks member chains to their root and also covers anything named `require` and
`createRequire(...)` results; aliased loaders are documented as out of scope. A matched file that is
not valid UTF-8 now fails staging. It also flagged that the round-5 criteria overstated two things,
"no parse errors" (sloppy octals are tolerated by design) and "exactly as before" (a BOM is now
kept), so round 7's criteria state the intended invariants. Tests failed first; real staging is
byte-identical to d5aa782a3 (56 files).

A seventh review of 040e9224d..9f66b05e6 met every criterion except one: the Node check wrote its
candidate to a fixed sibling name, so a staged file already called `.ged-rebrand-<name>` was
overwritten and then removed. The candidate now lives in a fresh `mkdtemp` directory beside the
file (same extension and nearest package.json, so the same module format), and cleanup removes
only that directory. The test fixtures plant such a bystander and failed first; real staging is
unchanged (56 files).

Round 8 passed Codex. A second fresh review (Opus, required for an important change) failed it: in
a CommonJS script, `a<!--b,` + backtick starts a comment for Node but a template for TypeScript, so
code on the following line was rebranded and `node --check` still accepted it. Files where
TypeScript reads `<!--` as code are now refused. The same review found that the rename dropped a
file's mode (latent: no executable entry point contains the product name), now carried over. It
also measured quadratic cost on huge templates (400 KB, 5,000 placeholders: about 13 s); accepted,
since real staging takes about 6 s and bounding the context would tie it to today's lookaheads.
Tests failed first; real staging is byte-identical (56 files).

Round 9 failed both fresh reviews on one criterion each. Codex: `new require("./T3 Code.cjs")` and
`new (createRequire(...))(...)` load modules but only calls were recognised; `new` is now treated
the same. Opus: TypeScript chose the parse goal from import/export syntax, so a module without them
read `await /"T3 Code"/g` as division by a string and rebranded the regex. Files now parse in the
goal they load with: `.mjs` module, `.cjs` script, and `.js` both, refused when the readings
disagree, because every staged `.js` is a browser asset (module chunks, classic workers) whose goal
no package.json decides. Tests failed first; real staging is byte-identical (56 files).

Round 10: Codex passed; Opus found the Node check hollow for `.js`. Without a package.json type,
`node --check file.js` exits 0 for any file with module syntax, so 47 of the 56 real rewrites went
unchecked and `export {missing}` staged. The rewrite is now checked on stdin with an explicit
`--input-type` for each goal the file may load with, before anything is written, which also removed
the scratch-directory, chmod and rename machinery. The AST walk is iterative, since a 1,500-term
minified `+` chain overflowed the recursive one. Tests failed first; real staging is byte-identical
(56 files).

Round 11: Codex passed; Opus found the `<!--` refusal blind inside loader arguments, because the walk
skipped specifier subtrees outright, so `require(a<!--b,`...`)` let a binding be rebranded. The walk
now descends into every subtree and only marks specifier ones as not rewritable. Test failed first;
real staging is byte-identical (56 files).

## 2026-11-14 — Upstream integration for 0.7.0

Merged upstream `756545a917` on `integrate-upstream-20261114`. Resolved seams and Effect diagnostics
are listed in DECISIONS. Server, desktop, web, contracts, client-runtime, provider-core, shared and
scripts typecheck clean. Focused suites pass: server Ged, memory and v0.4 import (82); desktop
electron (54, 1 skipped); Codex instructions and context budget (7). Translations need no edits.
Release notes are in `docs/ged/releases/0.7.0.md`.

Identity audit of the new upstream features: copied thread and prompt links, managed policy
locations and templates, the CLI compile cache and the land gate's provider kinds now use GedCode's
identity (see DECISIONS). `check:changed` passes apart from the macOS-environmental tests,
which pass on a case-sensitive volume. A local `dist:desktop:artifact` 0.7.0 build produced the dmg
and zip with `com.gedcode.app`, the GedCode Sparkle feed and key and the `gedcode` scheme; all 1,011
packaged JS bundles pass `node --check`, and the packaged CLI reports `gedcode v0.7.0` and writes
`gedcode.*` policy templates. Upstream's resource monitor needs rustc 1.95 or later; CI installs
stable. The first review round (Codex gpt-6.1-sol, Opus) failed one criterion: `gedcode install` and
the SSH download failure pointed at T3's installer. Both now give GedCode's own guidance, and a
guard test fails if any shipped source names T3's installer. A frozen 0.6.1 gate fixture and a
non-T3 new-thread link row close the two test gaps Opus found. The second Codex round found the
service preflight still named T3's installer (it is reachable through `gedcode __service-preflight`)
and two upstream provider tests carrying drift with no Ged reason; the preflight now gives GedCode's
guidance and both tests are back to upstream's. The second Opus round found upstream tests that
still expected T3's CLI name, home folder, service plist and branch prefix, and terminals reporting
`TERM_PROGRAM=t3code`; Ged CI never ran those suites. The tests are restated, terminals report
`gedcode`, and Ged CI now runs upstream's own test suites (packages, server in eight shards, web in
two). The first full Linux run then caught the palette search test still expecting the `t3/` branch
prefix, and the package job stopping at the first failing package; both are fixed. Codex's third round
found two upstream tests still canonicalizing macOS temp paths, the same drift as the provider tests;
they are back to upstream's, and DECISIONS lists them as host failures. Opus's third round and Codex's
fourth both passed on 1459bbdb4a, and the merge landed on main. The new upstream workflows that cannot
run here (Issue Vouch, Mobile Dev Client, PR Limits) are disabled. Ged CI passed every job on main, and
v0.7.0 shipped as the latest release with the arm64 dmg and zip. Follow-ups, not yet done: replace the
`npx t3@latest` hints, publish CLI archives so SSH remote install and `gedcode update` work, the McpOAuth
log text, Linux `StartupWMClass`, and the ADMX `T3Code` category ids.

## 2026-12-09 — Upstream nightly integration

Integrated upstream `c3f945a901` on `integrate/upstream-20261209`. This snapshot adds remote browser
previews and port forwarding, durable workflows, multi-repository projects, a persistent Subagents
panel, thread groups, and desktop pop-outs. GedCode retains its local review gate, project setup,
provider instructions, Sparkle updater, and legacy database upgrades. The new Codex context still
carries Ged policy in its own 3,249-byte section, below Codex’s 4,000-byte limit.

Regenerated the workspace lockfile with Node 26.14.0 and pnpm 12.26.0. Neither native mobile client
is installed in the workspace. The app builds and checks use isolated state and release output.

PR #108's first CI run found stale GedCode identity fixtures and Muse replay prompts, an outdated
project file schema, and an upstream CLI feedback allowlist that grouped GedCode commands under
`general`. The worktree and teardown tests now load `gedcode.json`, the replay recordings include
the naming reminder, and the allowlist recognizes the corresponding `gedcode` commands. All 280
focused server tests and eight Muse replays passed locally. The approved `agent-context-increase`
label cleared the context budget workflow.

Ged setup copy now uses the web translation pipeline, including the palette search label and
the setup toast. Catalog checks cover the installed web and desktop apps. Knip retains the export
audit with file-scoped exceptions for exports used only by the two excluded native apps.

## 2026-12-10 — GedCode 0.8.0 release preparation

Prepared the 0.8.0 notes for the December upstream integration and the remote update guard. The
same notes go to GitHub Releases and the signed Sparkle feed. They direct people using the T3 Code
iPhone app to install GedCode updates on the host.

Ged Release run `48440102713` could not start its first attempt due to macOS runner capacity. The
second attempt reached the desktop build and failed because the default Xcode 16.4 lacks the macOS 26
SDK required by the Apple Speech helper. The workflow now selects the installed Xcode 26.3. The
0.8.0 tag stays on the failed build. The 0.8.1 notes include the Grok Build upgrade guidance and
the on-device dictation option.

Ged CI passed on `445c1a6aa2`, and Ged Release run `48445521542` published the 0.8.1 Apple Silicon
DMG and ZIP. Sparkle verified the archive and feed signatures, and the stable appcast points at
the published ZIP. The GitHub release includes the tagged notes and the changelog since 0.7.0.

## 2026-12-11 — Serialize Git pulls in the same checkout

Backported [T3 Code #52950](https://github.com/pingdotgg/t3code/pull/52950) for GedCode 0.8.2.
Manual Pull and both automatic pull paths use the existing checkout lease. Automatic pull
rechecks eligibility after waiting so a checkout that changed in the meantime can be skipped.

## 2026-12-12 — Backport checkpoint and worktree fixes

Backport [#54052](https://github.com/pingdotgg/t3code/pull/54052),
[#53385](https://github.com/pingdotgg/t3code/pull/53385), and
[#53369](https://github.com/pingdotgg/t3code/pull/53369) from the published nightly
`64fe9a63cd58b36bf61ef950796c1a2f7fcfcbff`. Failed turns keep their checkpoint for Edit from
here, MCP worktree handoffs honor the repository hook policy, and a failed empty-worktree
launch blocks follow-up messages from running in the project checkout. The failed-turn
regression uses this base's server test harness.

## 2026-12-12 — First-time pairing on older Linux servers

Issue #110's Add Environment and hosted pairing flows show the GedCode update guide when a host
requires a manual update. A Chromium run against the dev app confirmed both links with a protocol-1
host descriptor. Each attempt fetched only the descriptor, including a retry on the hosted page
after the one-time token had been cleared from the URL.

## 2026-12-13 — Backport safer worktree cleanup

Backport [#52154](https://github.com/pingdotgg/t3code/pull/52154),
[#53508](https://github.com/pingdotgg/t3code/pull/53508),
[#54284](https://github.com/pingdotgg/t3code/pull/54284), and
[#54304](https://github.com/pingdotgg/t3code/pull/54304) from published nightly
`v0.1.17-nightly.20261213.6145` (`4686cc9ca9418fbef01d95466be43f66f2df5b8d`). Worktree
removal runs outside the server process, restores files when moving the worktree aside fails,
and keeps paused Git operations and their autostashes. Tracked-changes cleanup leaves local
files in place until the worktree can be removed. The #54304 backport uses this base's Git
status checks so it can ship independently of [#52078](https://github.com/pingdotgg/t3code/pull/52078).

## 2026-12-14 — Backport Git, checkpoint, and scheduler fixes

Backport [#55479](https://github.com/pingdotgg/t3code/pull/55479),
[#53785](https://github.com/pingdotgg/t3code/pull/53785),
[#55507](https://github.com/pingdotgg/t3code/pull/55507), and
[#54716](https://github.com/pingdotgg/t3code/pull/54716) from published nightly
`v0.1.17-nightly.20261214.6195` (`939a15fda5bc66202e942b5b9e6638cb445ea568`).
Reopening a PR worktree reads its own fetch result, and branch refresh uses the hardened Git
status arguments. Checkpoint capture handles nested submodules. After a restart, the scheduler
retries a due interval run if the dispatch was interrupted before acceptance.

## 2026-12-21 — Backport Git, scheduler, worktree, and MCP fixes

Backport [#61283](https://github.com/pingdotgg/t3code/pull/61283),
[#61154](https://github.com/pingdotgg/t3code/pull/61154),
[#58128](https://github.com/pingdotgg/t3code/pull/58128), and
[#58240](https://github.com/pingdotgg/t3code/pull/58240) from the published nightly
`v0.1.18-nightly.20261221.6559` (`b4b620e1445f8589d65af3269d372353a6230e51`).
New review branches start from the fetched ref, fresh scheduled runs keep moving after
provider or transport failures, and worktrees stay protected if the durable settle-script
dequeue fails. Thread list pages use the MCP result size budget and resume at the first
omitted thread.

## 2026-12-27 — Local 0.8.x backport checkpoint (unpublished)

Backported peer replacement and revocation, interrupted worktree recovery, scheduled task
outcome cleanup, shared checkout protections and Git and history performance fixes from published
nightlies through `v0.1.19-nightly.20261227.6885`. Removed external telemetry and feedback
submission across the product while retaining local troubleshooting and usage history.
Renewals refresh backup addresses. Explicitly selecting a machine lets its address change. The Linux service
waits for other database users before restoring a failed upgrade. Contributor builds no longer
send timing reports. Artifact downloads and authenticated cache writes remain available.

## 2026-12-27 — GedCode 0.9 nightly integration

Integrated 6,342 upstream commits through `v0.1.19-nightly.20261227.6885`. The December 9
merge and its published squash had identical trees. Reconnected that history on the integration
branch before merging the nightly. Added workspaces for GitHub Copilot, Bitbucket Data Center,
Ghostty and state keys. Neither mobile app enters the workspace. Ged CI now uses the nightly's
combined check command. Ged review policy and release channels stay in place.
The WSL-only launcher installs as `gedcode` and follows the backend's runtime in
`~/.gedcode/wsl-runtime`. The archive's internal executable remains `t3`.

## 2026-12-27 — Direct 0.9.0 stable upgrade

Integrated the release candidate on main. Published 0.8.2 through 0.8.4
predate the rollback fix. Restored the original 0.8.2 notes and documented the one-time Linux
host install. An isolated copy migrated from schema 133 to 190, passed SQLite integrity and
foreign key checks, and retained its thread and message counts after reopening. Aligned CLI
help, link fixtures and search evaluations with the shipped clients.
