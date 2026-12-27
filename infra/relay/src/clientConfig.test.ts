// oxlint-disable effecttsgo/any-unknown-in-error-context -- ScratchStack.deploy is typed with `any` in its error channel by Alchemy.
import { inMemoryState } from "alchemy/State";
import * as Test from "@alchemy.run/test/Vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import { describe, expect, it } from "vite-plus/test";
import * as NodeServices from "@effect/platform-node/NodeServices";

import { PublishClientConfig, reconcileEnvFile } from "./clientConfig.ts";

describe("reconcileEnvFile", () => {
  it("replaces stale values and keeps unrelated lines", () => {
    const existing = "KEEP=yes\nA=old\n# comment\n";
    expect(reconcileEnvFile(existing, { A: "new", B: "2" })).toBe(
      "KEEP=yes\nA=new\n# comment\nB=2\n",
    );
  });
});

const { test } = Test.make({
  providers: Layer.empty,
  state: inMemoryState(),
});

describe("PublishClientConfig", () => {
  test.provider("writes the env file on deploy and skips an unchanged redeploy", (stack) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "t3-relay-client-config-" });
      const target = path.join(dir, "client.env");
      yield* fs.writeFileString(target, "KEEP=yes\n");
      const configured = Effect.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({ T3CODE_RELAY_CLIENT_CONFIG_ENV: target }),
        ),
      );

      yield* stack
        .deploy(PublishClientConfig({ url: "https://relay.example.com" }))
        .pipe(configured);
      const first = yield* fs.readFileString(target);
      expect(first).toBe("KEEP=yes\nT3CODE_RELAY_URL=https://relay.example.com\n");

      yield* fs.writeFileString(target, `${first}MANUAL=1\n`);
      yield* stack
        .deploy(PublishClientConfig({ url: "https://relay.example.com" }))
        .pipe(configured);
      expect(yield* fs.readFileString(target)).toContain("MANUAL=1\n");

      yield* stack
        .deploy(PublishClientConfig({ url: "https://next.example.com" }))
        .pipe(configured);
      const third = yield* fs.readFileString(target);
      expect(third).toBe("KEEP=yes\nT3CODE_RELAY_URL=https://next.example.com\nMANUAL=1\n");
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  test.provider("fails when the worker has no url rather than publishing an empty relay", (stack) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "t3-relay-client-config-" });
      const target = path.join(dir, "client.env");
      const exit = yield* stack
        .deploy(PublishClientConfig({ url: undefined }))
        .pipe(
          Effect.provide(
            ConfigProvider.layer(
              ConfigProvider.fromUnknown({ T3CODE_RELAY_CLIENT_CONFIG_ENV: target }),
            ),
          ),
          Effect.exit,
        );
      expect(exit._tag).toBe("Failure");
      expect(String(exit)).toContain("RelayUrlUnavailableError");
      expect(yield* fs.exists(target)).toBe(false);
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  test.provider("refuses a value with a line break rather than corrupting the file", (stack) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "t3-relay-client-config-" });
      const target = path.join(dir, "client.env");
      const exit = yield* stack
        .deploy(
          PublishClientConfig({
            url: "https://relay.example.com\nINJECTED=1",
          }),
        )
        .pipe(
          Effect.provide(
            ConfigProvider.layer(
              ConfigProvider.fromUnknown({ T3CODE_RELAY_CLIENT_CONFIG_ENV: target }),
            ),
          ),
          Effect.exit,
        );
      expect(exit._tag).toBe("Failure");
      expect(yield* fs.exists(target)).toBe(false);
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
