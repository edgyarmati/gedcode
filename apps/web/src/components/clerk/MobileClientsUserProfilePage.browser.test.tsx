import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";
import { MobileClientsUserProfilePage } from "./MobileClientsUserProfilePage";

vi.mock(import("../../cloud/managedRelayState"), () => ({
  useManagedRelayDevices: () => ({
    accountId: "test-account",
    data: [],
    error: null,
    errorTraceId: null,
    isPending: false,
    refresh: () => {},
  }),
}));

it("shows the empty device list without promoting a mobile app in GedCode", async () => {
  await using screen = await render(<MobileClientsUserProfilePage />);

  await expect.element(screen.getByText("No mobile clients")).toBeVisible();
  await expect.element(screen.getByText(/Install T3 Code on your phone/)).not.toBeInTheDocument();
});
