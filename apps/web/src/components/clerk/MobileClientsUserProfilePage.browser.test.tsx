import { expect, it } from "vite-plus/test";

import { render } from "../../../test/render";
import { EmptyMobileClients } from "./MobileClientsUserProfilePage";

it("shows the empty device list without promoting a mobile app in GedCode", async () => {
  await using screen = await render(<EmptyMobileClients />);

  await expect.element(screen.getByText("No mobile clients")).toBeVisible();
  await expect.element(screen.getByText(/Install T3 Code on your phone/)).not.toBeInTheDocument();
});
