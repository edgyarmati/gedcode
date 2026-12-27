import { describe, expect, it } from "vite-plus/test";

import { isHostedPairingLocation, readHostedPairingRequest } from "./hostedPairing";

describe("hostedPairing", () => {
  it("reads hosted pairing host and query token parameters", () => {
    const url = new URL("https://app.t3.codes/pair?host=100.64.1.2:3773&token=ABCD1234");

    expect(readHostedPairingRequest(url)).toEqual({
      host: "100.64.1.2:3773",
      token: "ABCD1234",
      label: "",
    });
    expect(isHostedPairingLocation(url)).toBe(true);
  });

  it("keeps hosted pairing active after the credential is removed", () => {
    const hosted = new URL("https://app.t3.codes/pair?host=100.64.1.2:3773");
    expect(isHostedPairingLocation(hosted)).toBe(true);
    expect(readHostedPairingRequest(hosted)).toBeNull();
    expect(
      isHostedPairingLocation(new URL("https://backend.example.com/pair#token=ABCD1234")),
    ).toBe(false);
  });
});
