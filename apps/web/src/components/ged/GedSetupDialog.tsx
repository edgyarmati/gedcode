import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { GedSetupPreviewResult } from "@t3tools/contracts/ged";
import { type M, msg, part, plural, T, useGT, useMessages, Var } from "gt-react";
import { useEffect, useState } from "react";
import { create } from "zustand";

import { gedSetupApply, gedSetupPreview, gedSetupStatus } from "../../state/ged";
import { useAtomCommand } from "../../state/use-atom-command";
import { useEnvironmentQuery } from "../../state/query";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { toastManager } from "../ui/toast";

/**
 * Previews the starter `.ged/` files a project lacks and adds them on
 * confirmation. Opened from Project settings and the command palette through
 * `requestGedSetup`; `GedSetupDialogHost` is mounted once at the root.
 */

export interface GedSetupTarget {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly projectName: string;
}

const useTarget = create<{ target: GedSetupTarget | null }>(() => ({ target: null }));

export function requestGedSetup(target: GedSetupTarget): void {
  useTarget.setState({ target });
}

function close() {
  useTarget.setState({ target: null });
}

export function GedSetupDialogHost() {
  const target = useTarget((state) => state.target);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Release the global dialog request when its root host unmounts.
  useEffect(() => () => close(), []);
  return target ? (
    <GedSetupDialog key={`${target.environmentId}:${target.cwd}`} target={target} />
  ) : null;
}

function errorMessage(error: unknown, m: M): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : m(msg("An error occurred."));
}

type PreviewState =
  | { readonly _tag: "loading" }
  | { readonly _tag: "ready"; readonly plan: GedSetupPreviewResult }
  | { readonly _tag: "failed"; readonly message: string };

function GedSetupDialog({ target }: { readonly target: GedSetupTarget }) {
  const gt = useGT();
  const m = useMessages();
  const preview = useEnvironmentQuery(
    gedSetupPreview({ environmentId: target.environmentId, input: { cwd: target.cwd } }),
  );
  const apply = useAtomCommand(gedSetupApply, { reportFailure: false });
  const canApply = useAtomValue(gedSetupApply.permissionAtom(target.environmentId));
  const refreshStatus = useAtomRefresh(
    gedSetupStatus({ environmentId: target.environmentId, input: { cwd: target.cwd } }),
  );
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const error = applyError ?? preview.error;
  const state: PreviewState = error
    ? { _tag: "failed", message: error }
    : preview.data
      ? { _tag: "ready", plan: preview.data }
      : { _tag: "loading" };

  const missing = state._tag === "ready" ? state.plan.missing : [];

  const runApply = async () => {
    setApplying(true);
    const result = await apply({ environmentId: target.environmentId, input: { cwd: target.cwd } });
    setApplying(false);
    if (result._tag === "Failure") {
      if (!isAtomCommandInterrupted(result))
        setApplyError(errorMessage(squashAtomCommandFailure(result), m));
      return;
    }
    const count = result.value.written.length;
    toastManager.add({
      type: "success",
      title: m(msg`Ged is set up in ${{ projectName: target.projectName }}`),
      description: m(
        msg`${plural(
          { count },
          {
            one: part`Added ${{ count }} starter file.`,
            other: part`Added ${{ count }} starter files.`,
          },
        )}`,
      ),
    });
    refreshStatus();
    close();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            <T>Set up Ged</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Adds the starter <code>.ged/</code> files <Var>{target.projectName}</Var> lacks:
              project memory, standards, a plan index, and the land gate. Existing files are never
              changed.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {state._tag === "loading" ? (
            <p className="text-muted-foreground text-sm">
              <T>Checking the project…</T>
            </p>
          ) : state._tag === "failed" ? (
            <p className="text-destructive text-sm">{state.message}</p>
          ) : missing.length === 0 ? (
            <p className="text-sm">
              <T>Ged is already set up here. Nothing to add.</T>
            </p>
          ) : (
            <div className="flex flex-col gap-2 text-sm">
              <p>
                <T>These files will be added:</T>
              </p>
              <ul className="flex flex-col gap-0.5 font-mono text-xs">
                {missing.map((path) => (
                  <li key={path}>{path}</li>
                ))}
              </ul>
              {state.plan.present.length > 0 ? (
                <p className="text-muted-foreground">
                  <T>
                    <Var>{state.plan.present.length}</Var> already present and left as they are.
                  </T>
                </p>
              ) : null}
            </div>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {missing.length === 0 ? gt`Close` : gt`Cancel`}
          </Button>
          {missing.length > 0 ? (
            <Button type="button" disabled={applying || !canApply} onClick={() => void runApply()}>
              {applying ? gt`Setting up…` : gt`Set up Ged`}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
