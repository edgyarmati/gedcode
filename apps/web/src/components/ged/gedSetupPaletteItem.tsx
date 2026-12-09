import { msg, T, Var } from "gt-react";
import { NotebookPenIcon } from "lucide-react";

import type { MessageResolver } from "../../i18n/messages";
import { type CommandPaletteActionItem, ITEM_ICON_CLASS } from "../CommandPalette.logic";
import { type GedSetupTarget, requestGedSetup } from "./GedSetupDialog";

/** The command palette's "Set up Ged" action for the current project. */
export function gedSetupPaletteItem(
  target: GedSetupTarget,
  resolve: MessageResolver,
): CommandPaletteActionItem {
  return {
    kind: "action",
    value: "action:ged-setup",
    searchTerms: ["ged", "set up", "setup", "memory", "workflow", "land gate"],
    title: (
      <T>
        Set up Ged in{" "}
        <span className="font-semibold">
          <Var>{target.projectName}</Var>
        </span>
      </T>
    ),
    searchTitle: resolve(msg`Set up Ged in ${{ projectName: target.projectName }}`),
    icon: <NotebookPenIcon className={ITEM_ICON_CLASS} />,
    run: async () => requestGedSetup(target),
  };
}
