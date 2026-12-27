import * as Alchemy from "alchemy";
import { describe, expect, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import { vi } from "vite-plus/test";

import { isManagedEndpointHostname } from "./deploymentConfig.ts";
import { layerLocalTracing } from "./observability.ts";

it.effect("ignores injected exporters and disables trace propagation for Worker events", () =>
  Effect.gen(function* () {
    const fetch = vi.fn(() => Promise.resolve(new Response()));
    yield* Effect.gen(function* () {
      const context = yield* Layer.build(layerLocalTracing);
      const event = yield* Alchemy.Telemetry.buildEventTelemetry(context, yield* Effect.scope);
      expect(Context.get(event, HttpClient.TracerPropagationEnabled)).toBe(false);
      yield* Effect.void.pipe(Effect.withSpan("request"), Effect.provideContext(event));
    }).pipe(
      Effect.scoped,
      Effect.provide(FetchHttpClient.layer),
      Effect.provideService(FetchHttpClient.Fetch, fetch),
      Effect.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({
            OTEL_EXPORTER_OTLP_ENDPOINT: "https://collector.example.test",
          }),
        ),
      ),
    );
    expect(fetch).not.toHaveBeenCalled();
  }),
);

describe("managed endpoint names", () => {
  it("rejects hostnames outside the relay zone", () => {
    expect(isManagedEndpointHostname("internal.example.net", "example.com")).toBe(false);
    expect(isManagedEndpointHostname("example.com.attacker.test", "example.com")).toBe(false);
    expect(isManagedEndpointHostname("dev-julius.example.com.", "example.com")).toBe(false);
  });
});
