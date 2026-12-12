import { ConnectionBlockedError } from "@t3tools/client-runtime/connection";
import * as Schema from "effect/Schema";
import { T } from "gt-react";

export const REMOTE_SERVER_UPDATE_GUIDE_URL =
  "https://github.com/edgyarmati/gedcode/blob/main/docs/ged/user/remote-access.md#update-a-linux-server";

export type ManualHostUpdateError = ConnectionBlockedError & {
  readonly serverUpdateRequired: "manual";
};

const isConnectionBlockedError = Schema.is(ConnectionBlockedError);

export function isManualHostUpdateError(error: unknown): error is ManualHostUpdateError {
  return (
    isConnectionBlockedError(error) &&
    error.reason === "unsupported" &&
    error.serverUpdateRequired === "manual"
  );
}

export function RemoteServerUpdateGuideLink() {
  return (
    <a
      href={REMOTE_SERVER_UPDATE_GUIDE_URL}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2"
    >
      <T>View instructions</T>
    </a>
  );
}
