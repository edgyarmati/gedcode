import { orchestrationProtocolCompatibilityError } from "@t3tools/client-runtime/connection";
import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { ORCHESTRATION_PROTOCOL_VERSION } from "@t3tools/contracts/environment";
import * as Cause from "effect/Cause";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";

const state = vi.hoisted(() => ({ connect: vi.fn() }));

vi.mock("../../connection/onboarding", () => ({ connectPairing: {} }));
vi.mock("../../state/use-atom-command", () => ({ useAtomCommand: () => state.connect }));
vi.mock("../../environments/primary", () => ({
  peekPairingTokenFromUrl: () => null,
  stripPairingTokenFromUrl: () => undefined,
  submitServerAuthCredential: () => Promise.resolve(),
}));
vi.mock("../../hostedPairing", () => ({
  readHostedPairingRequest: () => ({ host: "backend.example.com", token: "one-time", label: "" }),
}));

import { HostedPairingRouteSurface } from "./PairingRouteSurface";

it("sends a link's pairing token only after the user confirms the backend", async () => {
  state.connect.mockReset();
  state.connect.mockResolvedValue(AsyncResult.success(undefined));
  await using screen = await render(<HostedPairingRouteSurface />);

  await expect.element(screen.getByText("https://backend.example.com")).toBeVisible();
  expect(state.connect).not.toHaveBeenCalled();

  await screen.getByRole("button", { name: "Add backend" }).click();
  await vi.waitFor(() =>
    expect(state.connect).toHaveBeenCalledExactlyOnceWith({
      host: "backend.example.com",
      pairingCode: "one-time",
    }),
  );
});

it("links to the host update guide from a localized manual update failure", async () => {
  const error = orchestrationProtocolCompatibilityError({
    environmentId: EnvironmentId.make("homelab"),
    label: "Homelab",
    platform: { os: "linux", arch: "x64" },
    serverVersion: "0.7.0",
    orchestrationProtocolVersion: ORCHESTRATION_PROTOCOL_VERSION - 1,
    capabilities: { repositoryIdentity: true },
  });
  state.connect.mockReset();
  state.connect
    .mockResolvedValueOnce(AsyncResult.failure(Cause.fail(error)))
    .mockResolvedValueOnce(AsyncResult.success(undefined));
  await using screen = await render(<HostedPairingRouteSurface />, { locale: "de" });

  await screen.getByRole("button", { name: "Backend hinzufügen" }).click();
  await expect
    .element(screen.getByText(/Dieser Client benötigt einen neueren Server.*Homelab/))
    .toBeVisible();
  const guide = screen.getByRole("link", { name: "Anweisungen anzeigen" });
  await expect
    .element(guide)
    .toHaveAttribute(
      "href",
      "https://github.com/edgyarmati/gedcode/blob/main/docs/ged/user/remote-access.md#update-a-linux-server",
    );

  await screen.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect.element(screen.getByRole("heading", { name: "Backend gekoppelt" })).toBeVisible();
  await expect.element(guide).not.toBeInTheDocument();
});
