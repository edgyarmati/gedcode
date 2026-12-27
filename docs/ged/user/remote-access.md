# Remote access

Connect from a browser, another desktop app, or the T3 Code app on your iPhone. The machine running
GedCode must stay running and reachable while you work.

Remote access in GedCode is direct over your local network or Tailscale.

## Use the T3 Code iPhone app

In the T3 Code app, choose **Add environment** and scan a direct pairing QR code from GedCode. Use
[your local network](#pair-over-a-lan-or-private-network) or [Tailscale HTTPS](#tailscale-https) to
reach the host. Make [GedCode updates](./install.md#updating) on the host.

A dedicated GedCode mobile app is planned. Compatibility with the T3 Code app may change as either
project releases updates.

## Link a machine for agent access

For a linked machine on a private LAN, you can explicitly use an HTTP address. Anyone who can
observe that traffic can read the credentials. Use HTTPS or Tailscale HTTPS on shared networks.
Selecting a machine lets you renew its link at a new address. If the original address is offline,
revoke the old session on the remote machine.

## Pair over a LAN or private network

On a desktop host, open **Settings → Connections**, enable **Network access**, then create a pairing
link using an address the other device can reach. Changing network access restarts the desktop app.
You can turn it off in the same place.

For a command-line host, replace `<private-ip>` with the host's LAN or tailnet address:

```bash
gedcode serve --host <private-ip>
```

If a server is already running, generate a fresh link without restarting it:

```bash
gedcode pair
```

Paste the pairing URL into **Add environment** in the receiving client (**Settings → Connections**),
or into **Add a computer** on the first-run setup page.
A loopback address such as `127.0.0.1` reaches only the device that opens the link.

Pairing authorizes that device for future connections. Use a fresh one-time link for each new device.
Links created in Settings can only be copied while the Connections page that created them stays open.

### Several routes to one machine

A machine can have several routes over LAN, Tailscale, another VPN, or a public URL. Pairing the same
machine again over another address adds a route. GedCode connects over the first route that answers
and moves back to an earlier one when it works again. Select the route
count under the machine's name in **Settings → Connections** to reorder or remove routes.

## Tailscale HTTPS

Join both devices to the same tailnet. In the desktop app, enable **Tailscale HTTPS** in
**Settings → Connections**. For a command-line server:

```bash
gedcode serve --tailscale-serve
```

For an already-running server:

```bash
gedcode pair --tailscale
```

The pairing link uses an address such as `https://machine.tailnet.ts.net/`. The mapping persists across
restarts. Remove its default-port mapping with `tailscale serve --https=443 off`. If that port is in
use, choose another with `--tailscale-serve-port`. See `gedcode pair --help` for more options.

## Desktop-managed SSH

For a Linux host managed over SSH, [install the GedCode server](./install.md#install-a-linux-server)
on the host, then pair over [Tailscale HTTPS](#tailscale-https) or [a private network](#pair-over-a-lan-or-private-network).
The desktop-managed SSH setup is unavailable in GedCode.

## Update a Linux server

### Update refused old service launcher

Remote upgrades require a running GedCode launcher at version 0.9.0 or newer. An older
launcher can overwrite an in-use database if an upgrade fails. For a Linux server running
0.8.x or earlier, upgrade on the host before connecting from the new desktop app.

1. Open a terminal on the server outside GedCode. [Verify and extract the signed Linux archive](./install.md#install-a-linux-server) for your CPU.
2. Run `systemctl --user stop gedcode.service` as the user who installed the service. Stop any other processes using the database. Back up the entire GedCode data directory (normally `~/.gedcode`) before starting the new version.
3. From the extracted directory, run `./gedcode service install` as the original user. If you used a custom data directory, pass the same `--base-dir`.
4. Confirm the service starts and your projects and threads are present before reconnecting other devices.

If GedCode specifically asks for a restart, the installed launcher is already new enough.
Run `gedcode service restart` on the host with the same base directory and try again.
Restarting a 0.8.x installation alone does not upgrade it.

### Routine updates

For a host running the GedCode background service, select **Update** for that machine when offered in
**Settings → Connections** or run `gedcode update` on the host. Pass the original `--base-dir` if
it differs from `~/.gedcode`. When the server restarts, your app reconnects once it's ready.

If you started the server from source or with a custom systemd unit, switch to the background
service once to enable app updates.

1. Download and verify the [Linux archive](./install.md#install-a-linux-server). Record the Unix user,
   data directory, bind address, port and any service environment or drop-ins in the old setup.
2. Stop the old service and keep it from starting at boot. Back up the full data directory and keep
   the old service definition and its overrides. The data directory includes the database, pairing
   identity, settings and MCP sign-ins. Keep the backup private. If the old user unit is also called
   `gedcode.service`, move its unit file and drop-ins out of systemd's unit directories after saving
   them, then run `systemctl --user daemon-reload`.
3. Keep the same data directory and Unix user. Set `T3CODE_HOST` and `T3CODE_PORT` to the previous
   bind address and port in `service.env` inside that directory. Carry over any provider settings.
   For an existing Tailscale Serve mapping, preserve its HTTPS address and the address and port it forwards to.
   If GedCode previously configured the mapping with `--tailscale-serve`, set
   `T3CODE_TAILSCALE_SERVE=true` and carry over `T3CODE_TAILSCALE_SERVE_PORT` if you set a custom port.
   Use literal `KEY=VALUE` entries in `service.env`. Use a systemd user-unit drop-in for an explicit
   provider `PATH`, and keep provider login files under the same user.
4. From the extracted archive, run `./gedcode service install --base-dir "$base_dir"`, using your
   absolute data directory for `$base_dir`. Run `./gedcode service status --base-dir "$base_dir"`.
   Confirm that your paired app and MCP clients reconnect to the same address, provider tools work,
   and the service comes up after a reboot.
5. To update from the host, [add the installed command to your PATH](./install.md#install-a-linux-server)
   using the same data directory. If the old source launcher occupies that location, move it aside
   before installing the new one and keep it for rollback.

If the switch fails, stop and uninstall the new user service, restore the stopped data backup and
the old PATH launcher if you moved it, then restore and restart the old service. The backup reflects
the point when you stopped the old service.
Keep the two services from writing to the same data directory at the same time.

## Open a project on another machine

Pair the VM in **Settings → Connections** first. Start a new thread in the local project,
open **Run on**, and choose **Add project to another machine**. Choose the VM, its destination
folder, and any ignored files you want to copy, such as local configuration. Review that list before
starting: selected files are sent to the VM.

GedCode clones the project's Git remote there. Push the commits you need first. The source stays
intact; existing conversations, uncommitted changes, and ordinary untracked files are not migrated.
The selected ignored-file transfer supports text files up to 1 MiB each, with up to 200 candidates.
Provider credentials and installed tools belong to the destination machine.

After the clone completes, new work runs on the VM and continues when this client disconnects.
Dependencies and project services still need to be installed or started there as the project requires.

## Open a remote development server

Open a thread on the remote environment and start its development server. In the desktop app,
open the port from the thread’s **Servers** list to load it in the **Browser** panel. To open it
in another browser, forward the port from **Servers** or from **Forwarded ports** in the command
palette and open the resulting local address. The host can turn off **Preview tunnel** in
**Settings → Sharing & access**.

## Connect an outside agent

Claude Code, Codex and other agents GedCode did not start can drive threads through the environment's
MCP endpoint. See [outside agents](./outside-agents.md).

## Manage or revoke access

On the host, **Settings → Connections** lets administrators create pairing links and revoke client
sessions. Revoke an unused link to prevent new pairings, or a device's session to remove its access.
From the command line, see `gedcode auth --help`.

To choose a token's permissions, pass `--scope` once per scope:

```sh
gedcode pair --scope orchestration:read
```

The selected scopes replace the default permissions; each command's `--help` lists the available
scopes. To change an existing client's permissions, create a fresh pairing link with the scopes it needs
and pair again; reconnecting alone does not change permissions.

Treat pairing URLs and authorization codes as passwords. Do not include them in screenshots, logs, or
bug reports.

## Use the desktop app as a remote client only

If a computer should only drive work running elsewhere, switch off **Local environment** in
**Settings → Connections**. GedCode restarts without a local server; your projects, history and saved
connections are kept. Switch it back on in the same place to restart with your previous local settings.
