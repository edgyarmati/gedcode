import { assert, describe, it } from "@effect/vitest";
import { SshHttpBridgeError, SshLaunchError } from "@t3tools/ssh/errors";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";

import {
  DesktopSshEnvironmentRequestError,
  fetchSshEnvironmentDescriptor,
} from "./sshEnvironment.ts";
import { resolveDesktopSshCliRunner } from "../../ssh/DesktopSshEnvironment.ts";

function jsonResponse(request: HttpClientRequest.HttpClientRequest, body: unknown, status = 200) {
  return HttpClientResponse.fromWeb(
    request,
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
}

function layerHttpClient(
  handler: (
    request: HttpClientRequest.HttpClientRequest,
  ) => Effect.Effect<HttpClientResponse.HttpClientResponse, never>,
) {
  return Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) => handler(request)),
  );
}

describe("SSH environment IPC", () => {
  it.effect("only supplies a runner for a configured development checkout", () =>
    Effect.gen(function* () {
      const entryPoint = "/remote/workspace/apps/server/src/bin.ts";
      const devRemoteT3ServerEntryPath = Option.some(entryPoint);
      const packaged = yield* Effect.flip(
        resolveDesktopSshCliRunner({ isDevelopment: false, devRemoteT3ServerEntryPath }),
      );
      assert.instanceOf(packaged, SshLaunchError);
      assert.include(packaged.message, "Tailscale");

      const development = yield* resolveDesktopSshCliRunner({
        isDevelopment: true,
        devRemoteT3ServerEntryPath,
      });
      assert.equal(development.nodeScriptPath, entryPoint);
      assert.isUndefined(development.archiveVersion);
    }),
  );

  it.effect("rejects non-loopback HTTP endpoints before issuing a request", () => {
    let requestCount = 0;
    const layer = layerHttpClient((request) =>
      Effect.sync(() => {
        requestCount += 1;
        return jsonResponse(request, {});
      }),
    );

    return Effect.gen(function* () {
      const exit = yield* Effect.exit(
        fetchSshEnvironmentDescriptor.handler({
          httpBaseUrl: "http://remote.example.com:41773/",
        }),
      );
      assert(Exit.isFailure(exit));
      const failure = Cause.findErrorOption(exit.cause);
      assert(Option.isSome(failure));
      const error = failure.value;

      assert.instanceOf(error, DesktopSshEnvironmentRequestError);
      assert.instanceOf(error.cause, SshHttpBridgeError);
      assert.equal(requestCount, 0);
    }).pipe(Effect.provide(layer));
  });
});
