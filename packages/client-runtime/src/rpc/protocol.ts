import { WS_METHODS } from "@t3tools/contracts";
import { CLI_RELEASE_REPOSITORY } from "@t3tools/shared/cliRelease";
import * as Effect from "effect/Effect";
import { RpcClient } from "effect/rpc";

import { WsRpcClientGroup } from "./clientGroup.ts";

const makeClient = RpcClient.make(WsRpcClientGroup);
export type WsRpcProtocolClient = Effect.Success<typeof makeClient>;

export const makeWsRpcProtocolClient = makeClient.pipe(
  Effect.map((client): WsRpcProtocolClient => ({
    ...client,
    [WS_METHODS.serverUpdateServer]: (input, options) =>
      client[WS_METHODS.serverUpdateServer](
        { ...input, releaseRepository: CLI_RELEASE_REPOSITORY },
        options,
      ),
    [WS_METHODS.serverUpdateServerWithProgress]: (input, options) =>
      client[WS_METHODS.serverUpdateServerWithProgress](
        { ...input, releaseRepository: CLI_RELEASE_REPOSITORY },
        options,
      ),
  })),
);

// A server busy for a few seconds stops answering pings. Allow 15 seconds
// without any frame before dropping the socket.
export const PING_TIMEOUT = "15 seconds";
