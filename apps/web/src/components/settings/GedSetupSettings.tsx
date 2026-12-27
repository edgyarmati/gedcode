import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { T, useGT } from "gt-react";

import { requestGedSetup } from "../ged/GedSetupDialog";
import { Button } from "../ui/button";
import { SettingsRow, SettingsSection } from "./settingsLayout";

export function GedSetupSettings(props: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly projectName: string;
}) {
  const gt = useGT();
  return (
    // oxlint-disable-next-line t3code/no-untranslated-copy -- Ged is the project workflow's name.
    <SettingsSection title="Ged">
      <SettingsRow
        title={gt`Set up Ged`}
        description={gt`Adds the starter ${{ starterDir: ".ged/" }} files this project lacks, so agents plan, verify and land work the Ged way here. Shows what it will add first and never changes existing files.`}
        control={
          <Button size="sm" variant="outline" type="button" onClick={() => requestGedSetup(props)}>
            <T>Set up…</T>
          </Button>
        }
      />
    </SettingsSection>
  );
}
