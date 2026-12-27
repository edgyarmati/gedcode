# Decisions

> Durable decisions and rationale (ADR-style).

## Ged workflow role configuration parity

- Date: 2026-05-27
- Decision: Gedcode should present Ged workflow orchestration configuration as first-class UI, matching GedPi concepts: subagents enabled, intercom bridge, critique mode, and per-role provider/model/thinking settings.
- Scope note: Runtime invocation is currently implemented for `ged-explorer`; the configuration model should be extensible to planner, plan-reviewer, verifier, and worker without forcing all role runtimes to be implemented in one slice.

## Ged subagent ownership mode

- Date: 2026-05-27
- Decision: Ged workflow settings should support a mode that uses harness-native subagents instead of Gedcode-managed role child threads. In harness-native mode, per-role custom model settings are disabled/ignored and the workflow prompt instructs the selected harness/provider to create/use its native subagent mechanism.
- Rationale: Some users want provider-native subagent behavior rather than Gedcode-owned child threads and per-role model routing. The two models are mutually exclusive to avoid confusing model ownership semantics.

## GedCode app data directory

- Date: 2026-07-09
- Decision: Fresh GedCode installs use `~/.gedcode` as the default app data base directory. Desktop startup copies existing default `~/.t3` data into `~/.gedcode` when `~/.gedcode` is absent, preserving the old directory as a backup. If `~/.gedcode` already exists but the active state directory (`userdata` for stable, `dev` for dev builds) is absent, startup copies the matching legacy state directory from `~/.t3`. Explicit `T3CODE_HOME` / `--base-dir` values remain respected and are not migrated automatically.
- Rationale: The persisted data path should match the product name while keeping upgrade behavior safe and non-destructive.

## Orchestration always enabled

- Date: 2026-07-09
- Decision: Orchestration is available for every project; the project-level `enabled` setting is removed from runtime decisions and UI.
- Rationale: A per-project enable flag caused confusing PM startup failures and no longer expresses a useful product choice.

## Remove stage handoff limit

- Date: 2026-07-09
- Decision: The `maxStageHandoffs` Orchestrator resource limit is removed from contracts, settings logic, and decider enforcement.
- Rationale: The limit was confusing operational surface area and overlapped with clearer stage/task concurrency and retry controls.

## Rebase onto T3 Code V2 orchestrator

- Date: 2026-10-11
- Decision: Abandon the v0.4 fork lineage and re-fork from T3 Code `main` (`9afde1c6d`, #17848).
  Adopt the upstream V2 orchestrator as-is rather than porting GedCode's own orchestration
  domain. GedCode's contribution becomes the Ged workflow layer — durable project memory,
  role briefs, the lead playbook, and the land gate — built additively on top.
- Rationale: The v0.4 fork diverged 741/3775 commits across 4.5 months, and 450 of the 451
  upstream files it modified were also changed upstream, leaving no clean-merge surface.
  Upstream independently built a more capable delegation engine (durable child tasks,
  checkpoints, context handoffs, ten provider adapters). Maintaining a parallel orchestrator
  is not a good use of a solo maintainer.
- Constraint: Never modify an upstream file where a new file would do. Unmergeability is what
  killed v0.

## Stage discipline as policy, verification as a land gate

- Date: 2026-10-11
- Decision: Remove the durable `plan → work → verify` stage machine. The stages become
  delegation choices made by a task lead, not server-enforced states. The guarantee moves to
  the land boundary: review is required by default, with a structured verdict record from an
  independent verifier. Explicit local user opt-outs are the exception (2026-10-21).
- Rationale: The stage machine enforced sequence; the thing we care about is outcome. It taxed
  trivial work with mandatory stages while adding no guarantee at the point that mattered. A
  pipeline can be satisfied by passing through a stage; a gate can only be satisfied by
  producing evidence.
- See: `.ged/ORCHESTRATION.md`

## Verifier independence

- Date: 2026-10-11
- Decision: Verification runs as a lead-spawned delegated task that receives the original
  acceptance criteria and the diff — never the implementer's summary — with the lead's runtime
  mode (see 2026-10-18), preferably on a usable different `driverKind` than the implementer
  (same-provider fallback updated 2026-10-21), and returns a structured per-criterion verdict.
- Rationale: V2 children receive no parent conversation history, so a verifier is structurally
  blind to the implementer's reasoning; passing the implementer's summary would reintroduce
  exactly the bias the topology removes. Cross-vendor routing removes shared training priors
  and self-consistency pressure. The verifier brief separates find from fix.
- See: `.ged/ORCHESTRATION.md`

## 2026-10-11 — Verdict records are branch-keyed with SHA provenance

**Decision:** A verdict record is one JSON file per branch at `.ged/verdicts/<branch>.json`,
carrying the `headSha` the verifier actually reviewed. The land gate compares that field against
the live head.

**Rationale:** Keying the filename by SHA is cleaner in principle but churns on every amend and
leaves orphaned records behind. The property that actually matters is staleness detection, and a
branch-keyed record with an inner SHA gives that while staying stable across rounds. Resolves the
open question recorded in ORCHESTRATION.md §9.

## 2026-10-11 — The land gate fails closed

**Decision:** In required mode, `.ged/bin/land-gate.sh` exits non-zero for a missing, malformed,
stale, failing, evidence-free, or unverifiable verdict. Same-provider review is accepted with a
warning (2026-10-21); cross-vendor review is preferred. The former no-override policy
is superseded only for explicit user requests by the 2026-10-21 decision below.

**Rationale:** Default review protections remain fail-closed. A user choosing to skip independent
review is a separate policy decision, never evidence that review passed.

## 2026-10-11 — Carried v0.4 memory and skills rewritten, not imported

**Decision:** `.ged/STANDARDS.md` and `.ged/PROJECT.md` were rewritten from scratch for the new
base, and the `verify`, `ged-planning`, `ged-execution`, `ged-verification`, `grill-me`, and
`grill-with-docs` skills were realigned. `.ged/STANDARDS.md` is no longer a verbatim dump of the
harness instruction files.

**Rationale:** The carried copies described a Bun/Vitest workspace, modules upstream has deleted,
and a `.ged/work/root/STATE.md` phase machine that no longer exists. Stale memory is worse than
absent memory because it is followed confidently. Notably, the old `verify` skill mandated a
repo-wide typecheck and test run, which directly violates upstream's standing rule that CI owns the
full suite.

## 2026-10-11 — The memory MCP toolkit gets a bounded upstream exception

**Decision:** The memory toolkit lives in new files under
`apps/server/src/mcp/toolkits/memory/` (`tools.ts` + `handlers.ts`, matching the existing `project`
toolkit), builds its layer with the **exported** `McpHttpServer.toolkitRegistration` helper, and is
wired in by adding two imports and one entry to the `Layer.mergeAll` at
`apps/server/src/mcp/McpHttpServer.ts:869`. That three-line edit is the only upstream change
permitted for this component.

**Rationale:** Toolkit registration has no plugin seam — the final `layer` merge is the sole
assembly point, and nothing outside the module composes it (only tests import the individual
layers). So some upstream edit is unavoidable. Three lines in a merge list is close to the minimum
conflict surface available: it is additive within the file, so a rebase conflicts only if upstream
reorders that exact list.

Recorded explicitly because the standing rule is "never modify an upstream file where a new file
would do" — here no new file would do, and the exception needs to be visible rather than discovered
later in a rebase.

## Verdict records are untracked, and the gate is a local control

- Date: 2026-10-11
- Status: accepted

A tracked verdict record and HEAD chase each other. Committing a record changes HEAD, which makes
the `headSha` inside the record it just committed stale. There is no fixed point, so a tracked
record can never satisfy the gate's own freshness rule.

Records are therefore untracked — `.ged/verdicts/.gitignore` — and the gate skips that directory
when it checks for a dirty tree. The nested ignore keeps the root `.gitignore`, an upstream file,
untouched.

The consequence is stated rather than hidden: **the land gate is a local, pre-push control.** CI
cannot see these records. Giving CI the same guarantee needs a separate transport — a check-run
annotation, a PR comment, or an artifact — and that is not built. A reviewer who assumes CI
enforces this would be wrong.

## The land gate guards omission, not forgery

- Date: 2026-10-11
- Status: accepted

The verdict record is self-asserted and unsigned. Any agent that can write to `.ged/verdicts/` can
write a passing record, including the implementer's own agent naming a verifier that never ran.

This is accepted deliberately, because the failure the gate exists to stop is a _lazy_ lead, not a
_dishonest_ one: a lead that skipped verification, verified an older tree, or ignored a failing
review. Against all three the gate works, and it works without the server-side
machinery an attestation would need.

Raising it to resist forgery means an attestation the agent cannot mint — a signature from the
orchestrator process, or the verdict recorded in the task record server-side rather than on disk.
Worth doing before this is relied on beyond a solo workflow. Recorded here so that it is a known
limit rather than an assumed guarantee.

## Project memory is served through MCP, not through prompts

- Date: 2026-10-11
- Status: accepted

The role briefs are useless if only one harness can read them. A Codex worker and a Claude worker
must be briefed identically or the cross-vendor verification in ORCHESTRATION.md §5 means nothing —
the two would be answering different questions.

So `.ged/` is served as an MCP toolkit (`ged_memory_list`, `ged_memory_read`, `ged_role_brief`,
`ged_verdict_write`, `ged_land_check`) backed by `apps/server/src/ged/ProjectMemory.ts`. Every
provider the orchestrator can drive reaches the same documents, from the branch it is working on
rather than from the project root, so a lead revising the briefs on its own branch gets its own
revision.

`ged_land_check` **runs** `.ged/bin/land-gate.sh` rather than reimplementing its rules in
TypeScript. Two implementations of a fail-closed rule is two chances to fail open, and the one that
drifts is the one nobody runs. The cost is spawning a repo-local script, which is executing code
from the checkout — so the tool is declared `McpToolAccess.writes`, not `reads`, and a client
approved read-only cannot call it. Memory reads and verdict writes refuse any symlink on the way
to their file, because the checkout is untrusted input and one link in `.ged/` would otherwise
reach anything the server can read or write. A write/link race remains; Effect's FileSystem has no
`O_NOFOLLOW` open.

The service lives in `apps/server/src/ged/` rather than in a new workspace package. A package would
have to be added to `apps/server/package.json` — a second upstream file — to buy a reuse nobody
needs yet. `McpHttpServer.ts` (10 lines) stays the only upstream _code_ file we touch.

## 2026-10-11 — One version line: the 0.4.x fork continues as 0.5.x

- Status: accepted. Supersedes an earlier decision that called this tree v1.

The fork that ran from `e3accd6e95` to `c3a9813f39`, tagged up to v0.4.8, is **v0.4**. This tree is
**v0.5**. It was briefly called v1, on the reasoning that a re-fork abandoning the old lineage is a
generation boundary rather than a minor version. That reasoning was about the code. The version
number is not about the code.

There are real v0.4.8 installs updating from a live Sparkle appcast. Sparkle offers an update only
when the advertised version is higher, so the number has exactly one job: be greater than 0.4.8.
Continuing the line at 0.5.x does that and keeps every existing install on the update path. Starting
over at 1.0.0 would also have worked numerically but claims a stability this tree has not earned;
staying on upstream's 0.0.45 would have stranded every existing user silently, which is the same
class of failure Sparkle exists to prevent.

Package manifests are **not** renumbered. `apps/{web,desktop,server}` and `packages/contracts` stay
on upstream's 0.0.45 train, because they are wired into upstream's release automation and editing
them would add four hot upstream files to the modified list for nothing. The shipped version is a
build input — `--build-version`, or `T3CODE_DESKTOP_VERSION` — resolved in
`scripts/build-desktop-artifact.ts:1750`. The release train is a release-time fact, not a manifest
field.

This also retires the lowercase/uppercase convention. With no bare `v1` of our own, upstream's `V1`
and `V2` are unambiguous on their own.

## 2026-10-11 — Our own pull request template

- Status: accepted

Upstream's template is written for outside contributors to a repository with limited review
capacity: read CONTRIBUTING.md, link a triaged issue, show explicit maintainer approval of scope.
Every one of those is noise in a fork whose only contributor is its maintainer, and the prefill
made the first real PR read like a submission to someone else's project.

Ours asks the questions this repo actually has to answer: what broke, what fixed it, **what it
cost upstream** (which upstream files this PR edits, since each one conflicts on the next merge),
what was verified, and who verified it independently of whom.

This is the second upstream file we modify. It is a governance document rather than code, its
content does not apply to us, and a conflict in a 31-line template is cheap to resolve.

## 2026-10-11 — Upstream's AGENTS.md and CLAUDE.md are deferred to, not copied

- Status: accepted

v0.4 imported its own `AGENTS.md` and `CLAUDE.md` verbatim into `STANDARDS.md`. The copy went stale
within weeks and had to be rewritten, which is the predictable outcome: a duplicated document has
no mechanism that keeps it true.

So `STANDARDS.md` points at upstream's files in place and states only what is Ged-specific on top
of them. The cost is one indirection when reading. The benefit is that upstream's house rules
cannot silently diverge from what our agents are told, because there is only one copy.

Revisit only if a genuinely Ged-specific overlay is wanted — and then as an overlay that names what
it overrides, never as a second full copy.

**2026-10-11 addendum.** That overlay is now wanted and exists. An agent entering this repository
read upstream's `AGENTS.md` (via the one-line `CLAUDE.md`) and was never told `.ged/` existed — not
the standards, not the memory, not the land gate. Thirteen lines appended to the end of `AGENTS.md`
point at those three things and override nothing. Appended at the end deliberately: it is the
position least likely to conflict, and the overlay stays a pointer, so the no-second-copy rule above
still holds.

## 2026-10-11 — Memory holds what is written, not slots for what might be

- Status: accepted

`.ged/` carried eleven files and four directories from v0.4 that contained nothing but a heading or a
README: `ARCHITECTURE.md`, `PATTERNS.md`, `GLOSSARY.md`, `IDEAS.md`, three JSON state files for
tooling that no longer exists, and `specs/`, `tasks/`, `research/`, `project-skills/`. They were
removed.

An empty slot is not neutral. Every agent that reads project memory pays for it, it reads as
something that exists, and a heading with nothing under it invites filling with restatement rather
than with anything learned. The directories cost nothing to recreate the day something needs
storing.

The same reasoning cut six of ten skills. `ged-planning`, `ged-execution` and `ged-verification`
each restated the role brief it pointed at, which is two copies of the same rules with nothing
keeping them equal — and the brief is the better copy, because `ged_role_brief` serves it to Codex
and OpenCode while a skill only exists inside Claude Code. `grill-me` duplicated `grilling`;
`grill-with-docs` composed it with `domain-modeling`, which drove a root `CONTEXT.md` and a
`docs/adr/` tree this repo does not have and explicitly instructed against the `CONTEXT-MAP.md`
this repo does use. Both were broken on arrival.

What survives is `ged-lead`, `verify`, `grilling`, `sync-upstream`. The rule going forward: role
behaviour goes in a brief, and a skill has to justify why a brief would not do.

## 2026-10-11 — Sparkle stays; it is the one capability worth an expensive upstream edit

- Status: accepted (the capability). Implementation planned, not started.

Upstream ships `electron-updater`, which on macOS cannot install an update onto an ad-hoc-signed
app. Without an Apple Developer Program membership that means no auto-update on macOS, ever, and
users silently stranded on old builds. v0.4 solved this with Sparkle 2, which verifies updates with
its own EdDSA signature instead of the system code signature. That capability is kept.

It is the most expensive thing the additive-only constraint will be asked to absorb: it takes the
modified-upstream-file count from three to five, and two of the new entries
(`scripts/build-desktop-artifact.ts` at 4172 lines, `.github/workflows/release.yml` at 1398) are
among the most actively developed files upstream. Paying that is a deliberate choice, recorded
here so a future merge conflict is a known cost rather than a surprise.

What makes it affordable at all: `ElectronUpdater` is an Effect `Context.Service` selected by a
single line at `apps/desktop/src/main.ts:140`. Sparkle goes in as a second layer satisfying the
same interface on darwin, so upstream's 1042-line `DesktopUpdates.ts` and everything above it stay
untouched. If the interface turns out not to fit, that is a finding to report — widening it is a
different and much worse trade.

v0.4's diffs are a reference, not a patch set. Upstream's updater, build script, and release workflow
have all changed substantially since v0.4 forked.

Not deferred, not dropped: `.ged/plans/sparkle-updates/`.

## 2026-10-11 — The Expo app is dropped from the workspace, not deleted

- Status: accepted.

`apps/mobile` is out of scope: GedCode is a desktop and web workspace, and nothing in the Ged layer
reaches the phone. It is removed from the pnpm workspace rather than deleted from the tree.

Deleting it would cost six upstream files — `knip.jsonc`, root `package.json`, `.github/workflows/ci.yml`
(seventeen mentions across two jobs and the gate list), `third-party-licenses.config.json`, root
`vite.config.ts` (about fifteen globs), plus five mobile workflows — and 1,197 file deletions, every
one of them a permanent conflict against an app upstream develops actively. Two lines in
`pnpm-workspace.yaml` buy the same result: mobile is not installed, not built, and not released, and
upstream's changes to it keep merging without a word from us.

Three upstream files move as a result, and that is the real price:

- `pnpm-workspace.yaml` (8 lines) — the exclusion, plus `allowUnusedPatches: true`. Excluding the app
  orphans twelve React Native and Expo patches; they stay in `patches/` so reviving mobile needs no
  further upstream edit, and pnpm refuses to install with unreferenced patches unless told.
- `pnpm-lock.yaml` — regenerated without the mobile importers (482 insertions, 1,754 deletions). This
  conflict is self-healing: take upstream's lockfile wholesale and re-run install.
- `knip.jsonc` (36 lines) — the one that was not obvious. Thirty-two exports in `client-runtime`,
  `contracts`, and `shared` had the Expo app as their only consumer, so dropping it from the graph
  made them read as unused and failed `knip:check`. Deleting the app would have caused exactly the
  same failure, so this cost is not avoidable by choosing differently; it is scoped per file so a new
  mobile-only export upstream fails loudly and gets a line, rather than being swallowed by a
  package-wide rule.

Measured saving: `node_modules` 5.8G → 5.2G, 2014 → 1905 pnpm entries. Less than the full React
Native toolchain because `apps/web` legitimately depends on part of it (`@legendapp/list`,
`react-native-svg`).

**Reviving it** needs no upstream edit beyond reverting those two workspace lines — plus an Expo
account of our own, because `apps/mobile/app.config.ts` hardcodes `owner: "pingdotgg"` and an EAS
project id.

## 2026-10-11 — Keeping the mobile app "just for personal use" was assessed and declined

- Status: accepted.

The question was whether mobile could be kept cheaply against our own server. Architecturally, yes:
Clerk is confined to settings and auth screens rather than gating boot, and LAN pairing is
first-class — `apps/mobile/src/features/connection/` carries `LocalEnvironmentList.tsx`, a `pairing.ts`
that builds a host-plus-token QR URL, and an `environmentSections.ts` that already splits local
environments from relay-managed ones. Pointing the app at our own server over LAN needs no code.

Shipping it is the problem. Eight custom native modules (43 Swift and Kotlin files) rule out Expo Go,
so every install is a full native build; `ios/` and `android/` are not committed, so it is
`expo prebuild` plus Xcode or EAS every time; and `app.config.ts` hardcodes upstream's Expo owner and
EAS project id, so personal builds mean editing upstream files. On iOS a personal install needs
either an Apple Developer Program membership or seven-day free-provisioning re-signs — the same cost
Sparkle exists to avoid. Android sideload is the only version that is actually cheap, and an
Android-only app is not a product.

## 2026-10-11 — CI runs on GitHub-hosted runners in an additive workflow; upstream's are disabled

- Status: accepted.

Upstream runs 37 of its 48 jobs on `blacksmith-*` runners — a third-party hosted-runner service T3
subscribes to and this repository does not. Those jobs do not fail; they queue forever, which is
worse, because a never-starting check looks the same as a slow one. Watching run `38143401633` for
several minutes with every job still `queued` is what surfaced it. v0.4 never hit this: its
`ci.yml` was on `ubuntu-latest`.

Rewriting `runs-on:` would mean editing `.github/workflows/ci.yml` in 37 places plus eight other
workflow files, all of them hot upstream files, for a conflict on every sync. Instead:

- `.github/workflows/ged-ci.yml` is ours and new — format, lint, `knip:check`, repo-wide typecheck,
  and upstream's own test suites (sharded like upstream's), on `ubuntu-latest`. The repository is public, so GitHub-hosted minutes
  are free. Nothing upstream is modified, so nothing here can conflict.
- Upstream's workflows are disabled through **repository settings**, not file edits
  (`gh workflow disable`). Disabled: CI, Windows Tests, Deploy T3 Connect relay, both Desktop macOS
  Preview workflows, Web Preview, all four Mobile workflows, PR Size, PR Vouch, Thread Transfer
  Report, and Forward to Cursor hygiene. Still active: Issue Labels, Publish AUR package, Release
  desktop build, Release.

The ones beyond Blacksmith were disabled for a reason of their own: the relay deploy wants T3's
Cloudflare credentials, the previews want T3's hosting, the mobile workflows target an app that is
no longer in the workspace, and PR Vouch and the Cursor hygiene forwarder are T3's contribution
process, not ours.

A disabled workflow stays disabled across syncs and shows up plainly in `gh workflow list`, so
re-enabling one is a deliberate act. The cost of this choice is that an upstream change to CI
coverage is invisible to us — `ged-ci.yml` has to be kept honest by hand.

## 2026-10-11 — The Ged tools are absent from T3's MCP tool catalog, and stay absent

- Status: accepted.

`packages/shared/src/t3McpToolPresentation.ts` holds `T3_MCP_TOOLS`, the catalog that gives a tool
its display title and T3 branding in the client. The five `ged_*` tools are not in it, and upstream's
own test in `apps/server/src/mcp/toolkits/core.test.ts` enumerates a fixed toolkit list that does not
include `MemoryToolkit`, so they are not checked against it either.

The consequence was read out of `packages/provider-core/src/server/mcpToolPresentation.ts` rather
than assumed: the fallback is graceful. An unknown tool gets a title derived from its name — `ged
memory read` — and a generic `kind: "integration"` source instead of T3 branding. It renders; it is
just not branded.

Registering them means editing a large, hot upstream catalog for cosmetics. Under the additive-only
rule that is a bad trade, so the limit stands. `registration.test.ts` asserts the fallback rather
than the catalog, so if upstream ever changes the unknown-tool path from graceful to broken, we find
out from a failing test instead of from a user.

## 2026-10-11 — The fork's identity lives in four files, and upstream's docs tree is left alone

- Status: accepted.

A fork that reads as its upstream is a bug: upstream's `README.md` offers T3 Code's installers
(`t3.codes`, winget, scoop, brew, AUR) and T3's release page, none of which install this. So four
root files are ours — `README.md` (rewritten), `LICENSE` (our copyright added beside T3 Tools'),
`CONTRIBUTING.md` (fork preamble plus repo links; upstream's standards kept, because staying
mergeable is the point), and a new `THIRD_PARTY_NOTICES.md` for the `grilling` skill, which is
adapted from `mattpocock/skills` under MIT and is not covered by the generated in-app license
manifests.

Everything under `docs/` stays upstream's and unedited. It documents the same harness, it is a hot
tree, and rebranding it would buy nothing and cost a conflict per sync. GedCode's own user
documentation is additive, at `docs/ged/`, and is linked from our `README.md` rather than from
upstream's `docs/README.md` index.

`docs/ged/workflow.md` is written against the v0.5 model — PM thread, task lead, role children,
verdict records, land gate — and is not a port of v0.4's `docs/ged-workflow.md`, whose phases and
checkpoints describe a state machine that no longer exists. It states the two known limits
(unsigned records, no CI transport) rather than implying a guarantee the gate does not provide.

Upstream's release workflows are disabled alongside the rest; see STANDARDS.md.

## 2026-10-11 — GedCode's identity is set in source; its product name at build time

- Status: accepted.

v0.5 must update v0.4 installs in place through Sparkle, so it has to be the same app: bundle
identifier `com.gedcode.app` (0.4 shipped `com.t3tools.gedcode`), product name `GedCode`, Electron userData `gedcode` /
`gedcode-dev`, home `~/.gedcode`, URL schemes `gedcode` / `gedcode-dev`. Those are constants in
about twenty upstream files (desktop identity and paths, server home and origins, the auth return
schemes) and are edited there: a one-line constant edit per file is a cheap conflict, and an
identity that differs between source and build is how data ends up in the wrong profile.

The user-visible name is not edited in source. About 180 upstream files say "T3 Code", and
rewriting them would make every sync a conflict storm. `scripts/ged/identity.ts` rewrites
"T3 Code", "T3 Connect" and plain "T3" before a word ("a T3 thread") in the staged bundles and the electron-builder config instead, so a
packaged build says GedCode everywhere. The cost: `vp run dev` still shows upstream's strings,
because dev serves unstaged sources.

JavaScript staging applies these rules only to parsed string and template literal text. Minifiers
can name a binding `T3`; rewriting code such as `export {T3 as si}` breaks module loading, as in
0.6.0. Literal ranges are replaced in the original source so code, escapes and template expressions
retain their syntax; module specifiers (including parenthesized, comma-sequenced and computed `require`) and quoted
import/export bindings are excluded, as is the first argument of any call that loads or resolves
modules: `import()`, anything named `require` (including `module.require`), a `createRequire(...)`
result, and any member of those or of `import.meta` (computed keys are not evaluated), whether
called or constructed with `new`. A loader
stored under another name (`const load = require`, esbuild's `__require`) is not followed, since
that needs data-flow analysis; no real bundle specifier contains the product name. Only files with
a product-name match are touched. Such a file must be valid UTF-8 and is rewritten only from a
TypeScript parse with no errors other than sloppy-mode octals (grammar-only diagnostics), and the
result is written only if Node's own parser accepts it in one of those goals (`node --check
--input-type=module|commonjs` on stdin; a plain `node --check` skips any `.js` file it detects as a
module), so staging can never write a file
Node would refuse to load or bytes it could not decode. Valid output is not enough: TypeScript's
literal ranges must also be the loader's. A file is parsed in the goal it loads with, not the one
TypeScript would guess from import/export syntax: `.mjs` as a module, `.cjs` as a script, and `.js`
as both, because browsers load it either way (chunks as modules, workers as classic scripts), so a
`.js` file whose two readings rebrand differently (`await /T3 Code/`) is refused. The one Annex B
syntax that moves token boundaries is the HTML-like comment, so a script where TypeScript reads
`<!--` as code is refused (`-->` already fails its parse). Other strings stay text even when code uses them as names, such as
`new URL("./T3 Code.png", import.meta.url)` or `obj["T3 Code"]`; the builds contain none. Files without a match are not judged:
they ship as the build produced them. Template
rules can inspect following interpolations without rewriting them, preserving version hints such
as `t3@${version}`. Non-JavaScript text and build configuration use the prose rules directly.

T3's services are cut rather than rebranded. Telemetry has no key and is off; the model manifest,
CLI release index and release notes point at this repository; pairing links are direct server links
because there is no hosted web app; the T3 mobile beta prompt is hidden; the desktop never imports
a T3 Code profile, so a machine with both apps keeps them apart. The remote tunnel (Clerk +
Cloudflare relay), the `t3.json` schema URL and the `t3` CLI command name are left as upstream has
them and dormant — each needs a service of ours before it can be renamed meaningfully.

## 2026-10-12 — The CLI, project file and branches are named gedcode; the rest of "t3" stays internal

- Status: accepted.

Users type and read these, so they are renamed in source: the CLI command and the desktop launcher
(`~/.gedcode/bin/gedcode`), the project file (`gedcode.json`, schema generated by
`scripts/ged/project-file-schema.ts` into `docs/ged/gedcode.schema.json` and served from raw
GitHub), and branch prefixes (`gedcode/<hash>`, `gedcode/pr-N/...`; the worktree-branch pattern
still recognises the old `t3/` and `t3code/` shapes so existing worktrees are not orphaned).

Remaining prose ("T3" before a word, `t3 <command>` in help text, `npx t3`, `t3.json` in labels) is
rewritten at stage time by ordered rules in `scripts/ged/identity.ts`, checked against a packaged
bundle so that no rule touches code. Identifiers nobody reads stay upstream's: the `@t3tools`
scope, `T3CODE_*` variables, MCP tool names, `refs/t3` checkpoints, storage keys and CSS. So do
the npm `t3` package names and their hints: the `gedcode` npm name is not ours, so nothing
advertises it.

A repository's existing `t3.json` is no longer read. Reading it as a fallback was not added
without the owner's say-so.

## 2026-10-12 — Upgrading from 0.4 keeps threads, drops PM history, and says so

- Status: accepted.

0.4 numbered its own migrations 31–80 in the ledger upstream also numbers from 31. The
upgrade accepts only contiguous canonical Ged prefixes and the explicitly observed paired
`OmniPromptProjectionTables` / `OmniPromptProjectionIndexes` names at 23/24, not arbitrary ledger
aliases. It validates/repairs shell-summary column types and reuses upstream's backfill before naming
those migrations canonical. Historical Omni summaries include a nullable INTEGER plan flag without
a default: accept the required capabilities, not incidental NOT NULL/default constraints, because
the backfill derives every existing row before import. PM tables and Ged-only columns are retired,
then the actual upstream migrations run. Ordinary projects, threads, transcripts and attachment
metadata remain available to the V2 lazy importer; `state.sqlite` is never written. PM workflow
history remains archived there.

The original snapshot-only fix missed a long-lived Omni23/24 lineage and stranded already-copied
`statev2.sqlite` files. Startup now also recognizes legacy-only failed imports, even without the
original. Recovery checks the ledger and V2 schema/import/projection evidence, including the shared
log's `application_event_version`; mixed or unrecognized Ged histories fail closed. The initial
probe uses a writable connection only on the owned destination/candidate so SQLite can recover a
hot rollback journal after an interrupted upgrade. Healthy V2 needs no application writes, backup
or write transaction and is never recopied from older V1 work; the original V1 snapshot remains
strictly read-only.

Recovery uses a guarded SQLite transaction, not staged inode/sidecar replacement: `BEGIN IMMEDIATE`
rechecks identity and excludes other writers while a separate read-only connection takes a
WAL-aware SQLite backup into a retained `ged-v04-recovery-*/statev2.sqlite` archive, before any
transformation. Normalization and all upstream migrations commit together or roll back together.
This avoids orphaning committed WAL data or replacing a database another process has open. Fresh
snapshots are similarly upgraded before no-clobber publication. The only production upstream seam
remains `initializeV2Database.ts` (the existing snapshot hook plus an existing-destination probe);
regression coverage is Ged-owned and upstream migrations are unchanged.
The user is told twice, because 0.4's updater installs in the background without showing notes:
`docs/ged/releases/<version>.md`, when present, goes into the GitHub release and is embedded in
the Sparkle appcast (Markdown, which 0.4.8's Sparkle 2.9.6 renders on a manual check), and
`apps/desktop/src/ged/GedUpgradeNotice.ts` shows a one-time dialog on the first launch over a
0.4 database (`state.sqlite` present, `statev2.sqlite` not yet created).

The bundle id is `com.gedcode.app`, not 0.4's `com.t3tools.gedcode`, so nothing user-visible names
T3. Sparkle still updates 0.4 in place: it finds the new app by file name (`GedCode.app`) and trusts
it by the EdDSA key, never by bundle id (Sparkle 2.9.6 `SUInstaller.m`, `SUUpdateValidator.m`).
What does not carry over is keyed to the bundle id: macOS notification permission and Sparkle's
own defaults, which the app does not use. Data lives under `~/.gedcode` and the userData directory,
both keyed by name. A 0.4 install renamed away from `GedCode.app` cannot be matched and needs a
manual download.

## 2026-10-17 — Ged setup has a client RPC, so the UI entry points touch upstream

- Status: accepted.

The user chose Project settings and the command palette as entry points for setting up Ged, next
to the `ged_init` agent tool. A client can only reach the server's `GedSetup` through the
WebSocket RPC group, and upstream requires every RPC to declare a scope and an instrumentation
category, so the RPCs cost a few lines each in `rpc.ts`, `RpcAuthorization.ts`,
`RpcInstrumentation.ts` and `ws.ts`. Everything else is Ged-owned: the contract in
`packages/contracts/src/ged.ts`, the handlers in `apps/server/src/ged/GedRpcHandlers.ts`, the
dialog in `apps/web/src/components/ged/`. Preview needs `filesystem:read`, apply needs
`filesystem:write`, matching `projects.writeFile`. The client commands live in `apps/web` rather
than `client-runtime` because this fork does not build mobile, which spares an export in
`client-runtime/package.json`.

## 2026-10-17 — The Ged process is served, models are chosen in-family, verification scales

- Status: accepted.

The playbooks live in `apps/server/src/ged/playbooks/` and reach agents through `ged_playbook`, so
every project and provider gets the same process and it updates with GedCode. Files in a project's
`.ged/` hold only that project's memory. This replaces `.ged/roles/` and the `ged-lead` and
`grilling` skills.

There is no fixed role → model table. The lead picks from its own family, reads `model-notes.md`
for the user's preferences, and announces any fallback; the user chose autonomy over the earlier
block-and-ask rule. Verification prefers a capable usable foreign reviewer, with automatic fresh
same-provider fallback and two independent contexts for important changes or weak foreign options
(2026-10-21). The server records installed child-task availability as information, not proof of
usable authentication, subscription or quota. A small change the lead may implement itself, but it still
needs a verdict by default; explicit user opt-outs are covered by the 2026-10-21 decision below.

## 2026-10-17 — Ged setup is visible in the thread header and offered once per project

- Status: accepted.

Users did not find setup in Project settings or the command palette, so a project without Ged
looked no different from one with it. The thread header now shows the project's Ged status beside
its name and opens setup from there; that is one upstream file, `ChatHeader.tsx`, and the pill
itself lives in `apps/web/src/components/ged/`. The status reuses the setup preview RPC, so no new
RPC or scope was needed.

The agent also offers setup, but only in the first thread in a project that finds no `.ged/`.
MCP instructions are the same for every project and agents keep nothing between threads, so the
server remembers: `ged_memory_list` reports `setUp` and `offerSetup`, and `offerSetup` is true once
per project, claimed by creating a marker under `<stateDir>/ged-setup-offers/` exclusively. The
record lives in GedCode's state rather than the checkout, so declining leaves nothing in the
user's repository. The offer is keyed by project id, so removing and re-adding a project offers
again. If the marker cannot be written, the server answers false and logs it: an offer it cannot
remember would repeat in every thread.

The guidance travels in upstream's per-turn orchestration instructions, not only in the MCP
server's instructions. With only the latter, Codex skipped `ged_memory_list` in a fresh project and
never asked. The Ged text lives in `provider-core/src/server/gedInstructions.ts`, is appended to
`T3_CODE_ORCHESTRATION_INSTRUCTIONS`, and the MCP server instructions reuse the same string. That
reaches Codex (turn context), Claude (system prompt), OpenCode (system prompt), Pi (extension),
Cursor (first prompt) and ACP agents (first prompt). It follows upstream's coverage rather than
widening it: Muse gets no orchestration instructions from upstream, only runtime info, and an ACP
thread that opens with a slash command gets them with its next ordinary prompt. Those agents still
see the MCP server's instructions, and the header button is always there. Grok attaches no T3 MCP,
so it cannot call the tool at all.

## 2026-10-18 — Children inherit the lead's runtime mode; verifiers are no longer pinned read-only

Verifiers were pinned to `approval-required` so they could not edit. In that mode every shell
command, even `cd ..` or running the tests, waits for the user to approve it in the child thread.
Delegated children run unattended, so verifiers stalled, and they could not run the checks their
brief asks for. No runtime mode allows commands while denying edits. Children now inherit the
lead's mode, planners and implementers included. Find stays separate from fix through the
verifier brief alone. That is weaker than the server-enforced pin: a verifier with inherited
access could patch, commit and then pass its own fix, and the land gate, which checks the verdict
against the head SHA and a clean tree, cannot tell. The owner chose this over verifiers that
stall on every command.

## 2026-10-18 — Implementers write less, adapted from ponytail rather than bundled as a skill

- Status: accepted.

Agents tend to write more code than a task needs. The core of the `ponytail` skill
(DietrichGebert/ponytail, MIT) answers that well: a ladder from "does it need to exist" through
"already in the codebase", "the standard library", "an installed dependency" to the minimum code,
with guardrails that keep it from cutting callers, tests, validation or security. It is adapted
into the implementer playbook's **Write less** section, which the lead also follows when it
implements; the verifier reports unneeded code as findings outside the criteria, and the lead sends
them back for another implementer round. Not bundled as a skill, per the 2026-10-11 rule that a skill must justify why a
brief would not do: a skill reaches Claude Code only, while playbooks reach every provider.
Its levels, slash commands, hooks and status line are left out. Credit is in
`THIRD_PARTY_NOTICES.md`.

## 2026-10-21 — Explicit local independent-review opt-outs

**Decision:** Review remains required by default. Only an explicit user request permits project
or current-change skip through Ged's MCP tools. Infer scope from the request or ask one targeted
question. Never infer permission from cost, task size, quota exhaustion or a failed review.

The policy is local Git-common-dir memory shared by threads and linked worktrees, outside tracked
`.ged` documents so it cannot silently travel to clones or other environments. Change exemptions
bind the full branch and final clean committed HEAD; they never transfer to another commit.
Project reset clears every local exemption; change reset clears just that branch and reports any
inherited project skip. Invalid policy cannot grant a skip. Both MCP and the standalone gate use
one bundled evaluator; stock legacy gates require explicit preview/apply upgrade and custom gates
are preserved. Normal checks remain required and skipped review is labeled SKIPPED, never passed.

**Rationale:** Users must be able to choose whether independent review spends their subscription
quota. This supersedes the old no-override decision only for explicit requests. Automatic reviewer
fallback is described below and does not skip review. This repository remains review-required.

## 2026-10-21 — Prefer cross-vendor review without a subscription gate

**Decision:** Fresh passing same-provider review satisfies the gate with a warning even when a
foreign provider is installed. The lead first prefers a capable usable foreign reviewer, checks
available catalogs and known usage, then automatically falls back on actual availability/auth/
subscription/quota failure or no usable alternative. Unknown quota is not exhaustion; do not
repeatedly retry an exhausted provider. Announce and record the reason in bounded optional review
`selectionReason`; keep server-derived `otherVendorAvailable` truthful and informational.

Important changes still require two independent fresh contexts, both on the available provider
when necessary. Provider operational failure is not review success and never clears negative
findings. If nobody can review, report pending; only explicit user opt-out can skip review. Scope
and normal verdict protections do not change. Both prior stock gates support explicit upgrade;
custom gates are preserved.

**Rationale:** Installed capability does not prove a usable subscription or remaining quota.
Review independence comes from fresh contexts with the original criteria and diff; vendor diversity
is valuable but must not lock out users with one usable provider. No runtime scheduler, quota
parser or provider-settings mutation is needed: selection stays in the lead playbook.

## 2026-11-02 — Backport Claude's app-managed process entrypoint

**Decision:** Backport [upstream PR #28410](https://github.com/pingdotgg/t3code/pull/28410),
merged as `ddfc4a92edbdc934fede54c32f19be9ff5af1bb4` on 2026-11-02, without syncing unrelated
upstream changes. App-managed Claude processes default to `CLAUDE_CODE_ENTRYPOINT=t3-code`,
replacing inherited SDK/desktop labels. Provider-instance env overrides that default; user and
then managed settings supply the final nonempty override, matching the upstream patch (an empty
final settings value leaves the instance/default value). We do not impersonate `cli`.

**Rationale:** This addresses the entrypoint implicated in upstream issue
[#24649](https://github.com/pingdotgg/t3code/issues/24649). It does not guarantee Claude Code usage
parity: Anthropic controls metering and account limits; no live usage comparison was performed.

The additive `ClaudeProcessEnvironment.ts` owns the merge. Three upstream seams are necessary:
`ClaudeDriver.ts` and `ClaudeAdapterV2.ts` route both process paths through it; `ClaudeSkills.ts`
reads just the entrypoint using its existing config-dir resolution and settings-path discovery.
This base predates upstream's settings-env reader; no endpoint behavior is backported. Terminals,
other providers and wire contracts are unchanged. Missing/unreadable/invalid settings stay nonfatal.

## 2026-11-02 — Pin the patched node-pty version for desktop staging

**Decision:** Pin `apps/server/package.json` to the existing `node-pty` version `1.2.0-beta.15`;
change only its lockfile importer specifier. Keep the resolved version, patch and unused-patch
enforcement unchanged.

**Rationale:** Desktop packaging forwards server dependencies into a fresh production install
without the repository lockfile. The caret range can select a newer beta, leaving the beta.15
patch unused and failing the release install. The manifest is a necessary upstream seam: pinning
the already-tested version fixes the existing staging path without redesigning packaging.

## 2026-11-02 — Integrate the current upstream feature set

Integrate upstream `30084f0018c5751a07291222e8d04e16d513700a` into an isolated branch, keeping
Ged's identity, Sparkle trust anchor, memory, review policy, disabled analytics and legacy-data
upgrade. The user authorized conflict resolution and does not require upstream history preservation;
a merge keeps both existing tips without replaying the old v0.4 history. Build this integration as 0.6.0 while retaining upstream manifest versions.

Use upstream's current Node 26.12.1, pnpm 12.14.0 and `@tsc-rs/typescript` toolchain. Its Claude
environment merge supersedes the Ged backport. Codex now truncates each instruction entry at 4,000
UTF-8 bytes, so deliver Ged policy as a separate entry in upstream's section list, not only in the
combined prompt. Ged's explicit review/lead fallback policy remains an exception to upstream's
no-unrequested-provider-switch guidance.

The new desktop pairing and prompt helpers require Ged's schemes in `shared/remote.ts` and
`promptLinks.ts`. The root Vite test project list must exclude mobile as the workspace does;
otherwise focused root tests load its uninstalled native toolchain. These additional upstream seams
are necessary for supported Ged behavior. Sparkle must compose upstream's compile-cache after-pack
hook before signing rather than replace it. Never rotate its public key during a sync.

Delegated tasks can now request worktree isolation without becoming top-level threads. The isolated
checkout starts from the parent commit and excludes uncommitted edits; shared tasks still need
explicit file ownership. Follow completion wakes instead of polling. Peer-linked remote delegation
is separate from pairing a desktop client, and enforces the destination's permission ceiling.

Project-to-machine is an upstream clone plus selected ignored text files. It does not transport dirty
work, unpublished commits, or thread history. Preserve that contract in the UI and user guide rather
than describe it as a lossless project migration.

Incoming upstream workflows include new deployment, mobile and issue-automation IDs. Existing
repository disablement does not cover new IDs automatically: audit and disable inapplicable workflows
before any future push. This integration does not authorize pushing or publishing releases.

Released stock gates are exact-byte compatibility fingerprints, including the current v0.5.3 gate.
Their historical text cannot be restyled without making existing projects look custom. Narrow lint
exceptions preserve both the legacy and current literals. A frozen v0.5.3 fixture checks recognition
and the explicit upgrade path independently of the generated current gate.

## 2026-11-14 — Integrate upstream through 756545a917

Merge upstream `756545a917` (2,415 commits since `30084f0018`) on a worktree branch and release it as
0.7.0. Merge, not rebase: the Ged layer stays additive, and `.ged/STANDARDS.md` remains the complete
list of modified upstream files. The sync-upstream skill now describes this flow.

Upstream replaced the first-run wizard with `WelcomePage.tsx`. That file is a new identity seam: it
is branded GedCode, and its phone section needs T3 cloud config, which Ged builds lack, so it never
renders. Further new seams carry Ged's names: `serviceLauncher.ts` names the OS services, and the
web `vite.config.ts` sets the page title. `settingsSearch.ts` drops the mobile app item, and
`MobileAppSettingsRow.tsx` is deleted. Translations hold only settings labels, so they need no
identity edits.

Upstream's Effect language-service bump makes several diagnostics errors. Ged's error classes are
now `Schema.TaggedError`, and Ged JSON goes through `Schema.fromJsonString` codecs instead of
`JSON.stringify`. The verdict record keeps two-space indentation because people read and edit it.
MCP handlers now carry `McpRequest` requirement markers that `Layer.provide` cannot discharge, so
in-process MCP tests must build the server through `McpHttpServer.layerInProcessMcpServer`.

The ORCHESTRATION.md §2 inventory was re-verified against this upstream and still holds.
`clientRequestId`, shared/worktree isolation that leaves out uncommitted edits, remote rejection of
worktree isolation, the `next` field, wait timeouts that leave the child running and the 4,000-byte
Codex entry cap are all unchanged.

Upstream added three workflows that cannot run here: Issue Vouch, Mobile dev client (it needs
Blacksmith runners and T3 secrets) and PR Limits. Disable them right after pushing main instead of
deleting the files. T3 Connect stays unavailable.

Copied thread and prompt links used to point at `app.t3.codes`, T3's hosted app. GedCode has none,
so the shared helpers in `threadLinks.ts` and `promptLinks.ts` turn a link aimed at T3's hosted
origin, including the default, into a `gedcode://` deep link. The parser reads those back as thread
chips. Call sites are unchanged, and an explicitly configured non-T3 origin is still honored.

Managed policy now lives in GedCode's own locations: `GedCode` folders, `/etc/gedcode`, the
`com.gedcode.app` preference domain and the `GedCode\GedCode` registry key. Otherwise a T3 Code policy
on the same machine would lock GedCode, and GedCode's would lock T3 Code. The configuration profile
takes its domain from the reader's constant so the two cannot diverge. `docs/ged/user/managed-policy.md`
lists the locations. Upstream's guide is left unedited.

The land gate accepts every built-in provider's driver kind, including fx, Kiro and Antigravity, and
a test pins the list to `BUILT_IN_DRIVERS`. The gate released through 0.6 is kept as the
`CROSS_VENDOR_LAND_GATE` fingerprint, so projects that installed it are offered the upgrade instead of
being treated as custom. A frozen copy of the 0.6.1 gate in the server's Ged fixtures pins that.

GedCode publishes no install script and no standalone CLI archives, so nothing may send a user to
T3's installer (`t3.codes/install`), which installs T3 Code. `gedcode install` points at Settings in
the desktop app, the service preflight points at GedCode's releases page and Settings, and the SSH
runner's download failure only names the URL it tried. A test in `scripts/ged/identity.test.ts`
fails when any shipped source names the installer. Only the hosted-only setup steps are allowed,
because GedCode serves no hosted web app. If GedCode ever publishes archives and an installer, point
all of them at it.

Ged CI runs upstream's suites on Linux, and that run is the authority. On a Mac, some upstream tests
fail for reasons of the host rather than the code: the `/var` → `/private/var` temp-directory
symlink (AgentSessionScanner, ManagedProjectFolders, pinnedRuntime, CLI invocation ownership,
GitVcsDriver worktree listing), the case-insensitive filesystem
(ClaudeSkills `PSTACK`, DesktopLinuxUrlHandler icon spellings), bsdtar and the slower concurrent
launch in `packages/ssh`, macOS `sh`, and editors installed on the machine (externalLauncher).
Pointing `TMPDIR` at a case-sensitive APFS image with no symlink in its path clears the first two.

## 2026-12-09 — Integrate the December 9 upstream nightly

Use the published nightly `c3f945a901735bfe5ac7060e6675bab1b9cc4126` to include remote browser
previews, durable workflows, multi-repository projects, Subagents, thread groups, and desktop
pop-outs in one sync. Keep both upstream native clients out of the build workspace. The standard
Vite+ workspace excludes their tests as well, so web and desktop contributors do not need either
native toolchain. The `Mobile Nitro CD` workflow is upstream-only. The two new EAS build workflows
are reusable workflows called by upstream’s mobile release jobs.

The SQLite initializer takes upstream’s compacted snapshot, normalizes Ged v0.4 state on the
snapshot, and publishes it without replacing an existing V2 database. The source stays read-only.
Keep the existing Grok identifier in the land gate for verdicts from older linked environments.
Taking it out would change the bytes of a released stock gate.

Keep the upstream resume checks in the desktop update service and the client-side subagent layout.
Ged supplies Sparkle through the existing updater interface and keeps its current feed trust anchor.
The workflow runtime and its approvals run alongside the Ged review policy and land gate.

Use the shared runtime prompt to remind agents to follow each repository’s branch, commit-message,
and PR-title conventions. This reaches projects before Ged setup and lets each repository define
its own style.

Use the branded mobile download URL to control promotion on Welcome and in the empty mobile
device list. Desktop can supply Connect configuration independently of the product’s mobile app.

## 2026-12-09 — Remote updates identify the release repository

The upstream iPhone app can pair directly with GedCode, but its update check reads T3 Code's releases
and sends only the selected version. Repositories can publish the same version numbers, so a version
alone does not identify a GedCode release. The shared GedCode RPC client includes its repository in
both normal and recovery update requests. The server requires it before starting any update work.
Keep the field optional in the wire schema so older clients receive an instruction to update on the
host. Pairing permissions still govern who may update. Boot-service updates confirm that the configured
release feed lists the archive when downloading it. The default feed can be unavailable after a runtime
is staged, so activation reuses the staged runtime without fetching the release again. Managed mirrors
retain their publication checks.

## 2026-12-10 — Stable Linux archives have their own signing key

GedCode builds Linux CLI archives on native x64 and arm64 release runners. PR CI runs the same
arm64 archive build and smoke test without access to release signing or publication. A release must
have both archives and a signed digest manifest before its desktop feed can offer the version. The
Ed25519 key for Linux is separate from the desktop Sparkle key. Configured mirrors carry the same
signed manifest and archives. The CLI and boot service check the signature before extraction and
retain the result for staged updates that resume offline.

Keep the existing archive filenames and internal `t3` runtime path so the stable launcher can find
staged versions. The published CLI entry point and the PATH launcher are `gedcode`. GedCode's fleet
update uses the stable version advertised by the GedCode desktop feed. The upstream SSH bootstrap
still trusts an unbranded runtime and cache. Keep that path unavailable in packaged GedCode until
it can verify its runtime using GedCode's signing policy.

A host that needs a manual update fails pairing before its code is redeemed. On first-time pairing,
the Add Environment dialog and hosted pairing page show GedCode's host update guide alongside that
failure because no saved environment exists yet to show the guide in Settings.
The host query parameter keeps the hosted pairing page active after the credential is removed from
the URL, so the router leaves time to read the outcome and retry.

## 2026-12-11 — Use the upstream checkout lease for Pull

Backport [T3 Code #52950](https://github.com/pingdotgg/t3code/pull/52950) as merged at
`833567278f0855edd75ee18f4a7d626c46971fd3`. A manual and automatic pull can contend for the
same Git index lock. The backport updates both automatic callers and the shared Git workflow
service so all three use the existing lease. Take the upstream versions of these files on the
next sync that includes this commit.

## 2026-12-12 — Keep inline handoffs editable after a failed turn

Backporting [T3 Code #54052](https://github.com/pingdotgg/t3code/pull/54052) gives a failed
provider turn its own checkpoint. A session that never opened still relies on the next run's
baseline. GedCode supports editing the first prompt after either failure when the destination
received the handoff inline. Preserve that distinction when syncing the checkpoint and handoff
code. The destination rewinds its own conversation to the start and replays the handoff.
It cannot restore the source provider's files or resume its turn.

## 2026-12-27 — Keep diagnostics local in both release lines

GedCode 0.8.2 and 0.9 remove outbound telemetry, including opt-in collection. Disabling keys
alone leaves overrides, uploads and endpoint probes available. Old policy files and recorded
feedback cards must still decode without restoring any submission path. Keep historical database
migrations intact. Keep logs, process diagnostics and token and cost history available to
authorized users of the host. This decision does not change provider, pairing or update behavior.
The nightly integration leaves Ged workflow changes, update policy and mobile builds for later.

## 2026-12-27 — Peer addresses, safe rollback and build privacy

A machine ID alone cannot authorize sending a saved credential to a different address.
Follow the nightly for updated alternate addresses and explicitly selected machine moves.
Direct revocation to the previous issuer, even if a different address now answers as the same
machine. Return a losing sign-in's token only to its issuer.

Backport the SQLite rollback lock from [#58013](https://github.com/pingdotgg/t3code/pull/58013)
to 0.8.2. The upstream version threshold is unsafe on GedCode's independent version line.
The running launcher determines rollback safety, even after its child has updated.

The task cache and mobile build scripts must not send machine labels and timings as build
reports. Keep artifact downloads, authenticated publishing and local logs. Disabled upstream
deployment workflows remain upstream-owned.

## 2026-12-27 — Nightly compatibility for 0.9

Accept the nightly's wire changes, provider SDK and explicit private-LAN HTTP pairing.
HTTP exposes credentials to the local network. Preserve encrypted-route preference and
downgrade protection. Remote upgrades require a running GedCode launcher with the 0.8.2
rollback fix. Leave local installation, signed releases and desktop update policy intact.
Keep Copilot as a provider choice without changing how Ged selects reviewers.
