# Install GedCode

GedCode runs coding agents on your computer and lets you control them from its desktop app. Set up the
machine where the agents will work first.

## Requirements

- A Mac with Apple Silicon (arm64) for the desktop app. Stable releases provide command-line
  server archives for Linux x64 and arm64 with glibc. The background service requires systemd user services.
- At least one installed, authenticated provider before you start a thread. You can open GedCode first
  and configure providers afterwards. See [Providers](./providers.md).

## Install the desktop app

1. Download the `.dmg` from [GitHub Releases](https://github.com/edgyarmati/gedcode/releases).
2. Drag GedCode to Applications.
3. The app is not notarized, so macOS blocks the first launch. Right-click GedCode and choose **Open**,
   then confirm. Alternatively, try to open it once, then go to **System Settings → Privacy & Security**
   and choose **Open Anyway**.

You only do this once. After that, updates install automatically from inside the app.

## Install a Linux server

Choose a stable [GitHub release](https://github.com/edgyarmati/gedcode/releases) and download
`gedcode-<version>-linux-x64.tar.gz` for `x86_64` or `gedcode-<version>-linux-arm64.tar.gz` for
`aarch64`. Older releases such as v0.8.4 use the `t3-` prefix. During the transition both names
contain identical bytes. Download only one archive, plus `SHA256SUMS` and `SHA256SUMS.sig` from
the same release. Keep the original filename for verification.
Save the PEM public key from the [GedCode source](../../../apps/server/src/ged/linuxReleaseSignature.ts)
as `gedcode-linux-release.pem` in the same directory. With OpenSSL installed, set the archive name
to the file you downloaded. Run the verification and extraction together.

```bash
archive='gedcode-<version>-linux-x64.tar.gz'
openssl pkeyutl -verify -pubin -inkey gedcode-linux-release.pem -rawin \
  -in SHA256SUMS -sigfile SHA256SUMS.sig &&
  awk -v archive="$archive" '$2 == archive' SHA256SUMS | sha256sum --check &&
  tar -xzf "$archive"
```

From the extracted directory (still named `t3-<version>-linux-<arch>`), run
`./gedcode service install` as your normal user. If you already
run a GedCode server, follow the [migration steps](./remote-access.md#update-a-linux-server).
The service needs a working systemd user session with lingering to run after logout and start at
boot. If the install reports that lingering is disabled, an administrator can enable it with
`sudo loginctl enable-linger "$(id -un)"` from your login session. Run GedCode itself as your normal user.

To add the installed command to `~/.local/bin`, run
`~/.gedcode/runtime/versions/<version>/gedcode install`. Replace `~/.gedcode` with your data directory
if you passed a custom `--base-dir`. Add `~/.local/bin` to your shell's `PATH` if needed.

## The `gedcode` command

On the desktop app, open **Settings → General → About** and choose **Install** next to the `gedcode`
command setting. It adds a link to a folder on your `PATH`. Open a new terminal afterwards.
**Remove** takes it off again.

| Task                                               | Command                   |
| -------------------------------------------------- | ------------------------- |
| Open the current directory as a project in the app | `gedcode app` (or a path) |
| Start the server without a browser                 | `gedcode serve`           |
| Create a pairing link for another device           | `gedcode pair`            |
| Add, rename or remove projects                     | `gedcode project --help`  |
| Manage paired devices and sessions                 | `gedcode auth --help`     |

`gedcode --help` lists everything. `gedcode app` needs the desktop app to be running.

If a server is already running, connect to it instead of starting another. To run an independent
server, give it a different `--base-dir`.

## Where your data lives

Projects, threads and settings are stored on the machine that runs the server, in `~/.gedcode`.
Keybindings are in `~/.gedcode/userdata/keybindings.json`.

## Project configuration

A `gedcode.json` file in a repository root configures that project, for example its setup scripts for
new worktrees. New worktrees get branch names like `gedcode/1a2b3c4d`; change the prefix in settings
(the default is `gedcode`).

## Providers

GedCode drives agents you already have. Open **Settings → Providers**, select the environment, and
enable the provider you want. Installation and login belong to the machine that runs the agents. See
[Providers](./providers.md).

## Updating

The desktop app checks for updates and installs them after you confirm. Releases and
release notes are on [GitHub Releases](https://github.com/edgyarmati/gedcode/releases). For background
on how updates work, see [Sparkle updates](../sparkle-updates.md).

For Linux background services, see [Update a Linux server](./remote-access.md#update-a-linux-server).

If you use the T3 Code mobile app with GedCode, update from GedCode on the host. The mobile app's
update list comes from T3 Code's releases.

## Next steps

- [Permission modes](./permission-modes.md): choose when agents ask before acting.
- [Keyboard shortcuts](./keybindings.md)
- [Remote access](./remote-access.md): connect from another device.
- [Source control](./source-control.md)
- [Outside agents](./outside-agents.md): drive GedCode from Claude Code, Codex and others.
