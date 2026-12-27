import { assert, it } from "@effect/vitest";
import {
  MACOS_MANAGED_PREFERENCES_DOMAIN,
  WINDOWS_POLICY_GROUPS,
  WINDOWS_POLICY_LISTS,
  WINDOWS_POLICY_VALUES,
} from "@t3tools/shared/managedPolicyFile";

import { macosProfile, windowsAdmx } from "./policyTemplates.ts";

it("installs the profile and template under GedCode's names, where its reader looks", () => {
  const profile = macosProfile(
    { schemaVersion: 1, organization: "Example Corp" },
    { profile: "profile-uuid", payload: "payload-uuid" },
  );
  assert.equal(profile._tag, "Valid");
  const xml = profile._tag === "Valid" ? profile.profile : "";
  assert.include(xml, `<string>${MACOS_MANAGED_PREFERENCES_DOMAIN}</string>`);
  assert.notInclude(xml, "t3tools");
  assert.include(windowsAdmx(), '<target prefix="gedcode" namespace="GedCode.Policies.GedCode" />');
});

it("exposes all supported Windows controls and accepts the retired telemetry key only on read", () => {
  const admx = windowsAdmx();
  for (const name of Object.keys(WINDOWS_POLICY_VALUES)) {
    if (name === "Telemetry") {
      assert.notInclude(admx, `valueName="${name}"`);
    } else {
      assert.include(admx, `valueName="${name}"`);
    }
  }
  for (const key of Object.keys(WINDOWS_POLICY_LISTS)) {
    assert.include(admx, `key="SOFTWARE\\Policies\\GedCode\\GedCode\\${key}"`);
  }
  for (const name of Object.keys(WINDOWS_POLICY_GROUPS)) {
    if (name === "Telemetry") {
      assert.notInclude(admx, `valueName="${name}"`);
    } else {
      assert.include(admx, `valueName="${name}"`);
    }
  }
});

// Shipped Group Policy registry keys: renaming or removing one breaks deployed GPOs.
it("keeps shipped Windows Group Policy registry names intact", () => {
  assert.includeMembers(Object.keys(WINDOWS_POLICY_VALUES), [
    "Organization",
    "SupportUrl",
    "Settings",
    "MaxRuntimeMode",
    "Connect",
    "WebhookTasks",
    "Telemetry",
    "BrowserCookieImport",
    "PreviewTunnel",
    "WorktreeLayoutCommands",
    "LinkedEnvironments",
    "ProviderInstances",
    "UpdatesMode",
    "UpdatesFeedUrl",
    "AllowNightly",
  ]);
  assert.includeMembers(Object.keys(WINDOWS_POLICY_LISTS), ["Clients", "AllowedDrivers"]);
  assert.includeMembers(Object.keys(WINDOWS_POLICY_GROUPS), [
    "Clients",
    "AllowedDrivers",
    "Updates",
  ]);
});
