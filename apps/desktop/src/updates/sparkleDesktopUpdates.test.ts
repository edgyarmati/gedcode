import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import { sparkleAppcastUrl } from "@t3tools/shared/sparkleUpdate";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import * as ElectronSparkleUpdater from "../electron/ElectronSparkleUpdater.ts";
import { makeSparkleTestBridge } from "../electron/sparkleTestBridge.ts";

import * as DesktopUpdates from "./DesktopUpdates.ts";
import { flushCallbacks, makeHarness } from "./updatesTestHarness.ts";

/** The end-to-end claim this file exists to prove: with the Sparkle layer in
    place of electron-updater, the unmodified DesktopUpdates state machine runs
    an update from check to install. */
describe("DesktopUpdates on Sparkle", () => {
  /** What electron-builder writes into a packaged app. DesktopUpdates only
      enables itself when an update feed is configured, and the mock update
      server is an electron-updater feed Sparkle could not read, so the packaged
      marker is what makes this exercise the real path. */
  const appUpdateYml = [
    "provider: github",
    "owner: edgyarmati",
    "repo: gedcode",
    "updaterCacheDirName: gedcode-updater",
    "",
  ].join("\n");

  const makeSparkleHarness = () => {
    const sparkle = makeSparkleTestBridge();
    const harness = makeHarness({
      env: { T3CODE_DESKTOP_MOCK_UPDATES: "false" },
      appUpdateYml,
      updaterLayer: ElectronSparkleUpdater.makeLayer({ loadBridge: sparkle.loadBridge }),
    });
    return { sparkle, harness };
  };

  it.effect("runs check, download, and install through Sparkle", () => {
    const { sparkle, harness } = makeSparkleHarness();

    return Effect.scoped(
      Effect.gen(function* () {
        const updates = yield* DesktopUpdates.DesktopUpdates;
        yield* updates.configure;
        assert.equal((yield* updates.getState).status, "idle");

        yield* updates.check("test");
        yield* flushCallbacks;
        assert.deepEqual(sparkle.feedUrls, [sparkleAppcastUrl("latest")]);
        assert.deepEqual(sparkle.calls, ["init", "setAutomaticChecks:false", "checkForUpdates"]);

        sparkle.emit({ type: "checking" });
        sparkle.emit({ type: "update-available", version: "1.2.4", releaseNotes: "- a fix" });
        yield* flushCallbacks;

        const available = yield* updates.getState;
        assert.equal(available.status, "available");
        assert.equal(available.availableVersion, "1.2.4");

        // Sparkle downloads without being asked; the user has not pressed
        // anything yet, so the state must not move.
        sparkle.emit({ type: "download-progress", percent: 40 });
        yield* flushCallbacks;
        assert.equal((yield* updates.getState).status, "available");

        const download = yield* updates.download.pipe(Effect.forkChild);
        yield* flushCallbacks;
        const downloading = yield* updates.getState;
        assert.equal(downloading.status, "downloading");
        assert.equal(downloading.downloadPercent, 40);

        sparkle.emit({ type: "update-downloaded", version: "1.2.4" });
        yield* flushCallbacks;
        const downloaded = yield* Fiber.join(download);
        assert.equal(downloaded.accepted, true);
        assert.equal(downloaded.completed, true);
        assert.equal((yield* updates.getState).status, "downloaded");

        yield* updates.install;
        yield* flushCallbacks;
        assert.equal(sparkle.bridge.installUpdateNow.mock.calls.length, 1);
      }),
    ).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
  });

  it.effect("keeps an offered and a downloaded update across background polls", () => {
    const { sparkle, harness } = makeSparkleHarness();

    return Effect.scoped(
      Effect.gen(function* () {
        const updates = yield* DesktopUpdates.DesktopUpdates;
        yield* updates.configure;

        yield* updates.check("test");
        yield* flushCallbacks;
        sparkle.emit({ type: "update-available", version: "1.2.4" });
        yield* flushCallbacks;

        // A poll while Sparkle's session is open would be deferred by the real
        // bridge and never answered.
        yield* updates.check("poll");
        yield* flushCallbacks;
        const stillAvailable = yield* updates.getState;
        assert.equal(stillAvailable.status, "available");
        assert.equal(stillAvailable.availableVersion, "1.2.4");

        const download = yield* updates.download.pipe(Effect.forkChild);
        yield* flushCallbacks;
        sparkle.emit({ type: "update-downloaded", version: "1.2.4" });
        yield* flushCallbacks;
        yield* Fiber.join(download);

        yield* updates.check("poll");
        yield* flushCallbacks;
        assert.equal((yield* updates.getState).status, "downloaded");
        assert.notInclude(sparkle.calls, "checkForUpdates:deferred");

        yield* updates.install;
        yield* flushCallbacks;
        assert.equal(sparkle.bridge.installUpdateNow.mock.calls.length, 1);
      }),
    ).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
  });

  it.effect(
    "keeps a completed background download held until requested, then installs it by version",
    () => {
      const { sparkle, harness } = makeSparkleHarness();

      return Effect.scoped(
        Effect.gen(function* () {
          const updates = yield* DesktopUpdates.DesktopUpdates;
          yield* updates.configure;
          yield* updates.check("test");
          sparkle.emit({ type: "update-available", version: "1.2.4" });
          sparkle.emit({ type: "update-downloaded", version: "1.2.4" });
          yield* flushCallbacks;

          assert.equal((yield* updates.getState).status, "available");
          assert.isFalse((yield* updates.installPrepared("1.2.4")).accepted);
          assert.equal(sparkle.bridge.installUpdateNow.mock.calls.length, 0);
          assert.equal(sparkle.bridge.installUpdateOnQuit.mock.calls.length, 0);

          yield* updates.check("poll");
          yield* flushCallbacks;
          assert.equal((yield* updates.getState).status, "available");
          assert.notInclude(sparkle.calls, "checkForUpdates:deferred");

          const download = yield* updates.download;
          yield* flushCallbacks;
          assert.isTrue(download.completed);
          assert.equal((yield* updates.getState).downloadedVersion, "1.2.4");
          assert.isFalse((yield* updates.installPrepared("1.2.5")).accepted);
          assert.equal(sparkle.bridge.installUpdateNow.mock.calls.length, 0);

          const install = yield* updates.installPrepared("1.2.4");
          assert.isTrue(install.accepted);
          assert.isFalse(install.failed);
          assert.equal(sparkle.bridge.installUpdateNow.mock.calls.length, 1);
          assert.equal(sparkle.bridge.installUpdateOnQuit.mock.calls.length, 0);
          assert.deepEqual(
            [...harness.installRecords.values()].map((record) => JSON.parse(record)),
            [{ fromVersion: "1.2.3", targetVersion: "1.2.4", startedAt: 0 }],
          );
        }),
      ).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
    },
  );

  it.effect("surfaces a missing Sparkle addon as a failed check", () => {
    const harness = makeHarness({
      env: { T3CODE_DESKTOP_MOCK_UPDATES: "false" },
      appUpdateYml,
      updaterLayer: ElectronSparkleUpdater.makeLayer({ loadBridge: () => Promise.resolve(null) }),
    });

    return Effect.scoped(
      Effect.gen(function* () {
        const updates = yield* DesktopUpdates.DesktopUpdates;
        yield* updates.configure;

        yield* updates.check("test");
        yield* flushCallbacks;

        const state = yield* updates.getState;
        assert.equal(state.status, "error");
        assert.include(state.message ?? "", "check for updates");
      }),
    ).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
  });

  it.effect("switches the appcast when the channel changes", () => {
    const { sparkle, harness } = makeSparkleHarness();

    return Effect.scoped(
      Effect.gen(function* () {
        const updates = yield* DesktopUpdates.DesktopUpdates;
        yield* updates.configure;

        yield* updates.check("test");
        yield* flushCallbacks;
        yield* updates.setChannel("nightly");
        yield* flushCallbacks;

        assert.deepEqual(sparkle.feedUrls, [
          sparkleAppcastUrl("latest"),
          sparkleAppcastUrl("nightly"),
        ]);
      }),
    ).pipe(Effect.provide(Layer.merge(TestClock.layer(), harness.layer)));
  });
});
