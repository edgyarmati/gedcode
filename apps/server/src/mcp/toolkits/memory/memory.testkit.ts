import { CommandId, MessageId, RunId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { makeMcpTestBaseLayer } from "../../../../testkit/McpToolkitSupport.ts";
import { makeRun, runEvent, threadCreatedEvent } from "../../../../testkit/PersistenceFixtures.ts";
import * as EventSink from "../../../orchestration-v2/EventSink.ts";
import * as Project from "../../../project/ProjectService.ts";
import { idleThreadProjection, liveThreadShell } from "../../McpToolAccess.testkit.ts";
import * as OrchestratorMcpService from "../../OrchestratorMcpService.ts";

export const layerMemoryTest = (
  root: string,
  threadId: ThreadId,
  installed: ReadonlyArray<string> = [],
) => {
  const support = Layer.effectDiscard(
    Effect.gen(function* () {
      const shell = liveThreadShell(threadId);
      const projects = yield* Project.ProjectService;
      yield* projects.create({
        commandId: CommandId.make("ged-project"),
        projectId: shell.projectId,
        title: "Ged",
        workspaceRoot: root,
      });
      const sink = yield* EventSink.EventSinkV2;
      const run = makeRun(shell.id, RunId.make("ged-run"), shell.createdAt, {
        providerInstanceId: shell.providerInstanceId,
        modelSelection: shell.modelSelection,
        userMessageId: MessageId.make("ged-message"),
        status: "running",
        startedAt: null,
      });
      yield* sink.write({
        events: [
          threadCreatedEvent(
            "ged-thread",
            idleThreadProjection({ ...shell, worktreePath: root }).thread,
          ),
          runEvent("ged-run", "run.created", run),
        ],
      });
    }),
  ).pipe(Layer.provideMerge(makeMcpTestBaseLayer({ name: "ged-memory" })));
  return Layer.effect(
    OrchestratorMcpService.OrchestratorMcpService,
    Effect.map(OrchestratorMcpService.OrchestratorMcpService, (real) =>
      OrchestratorMcpService.OrchestratorMcpService.of({
        ...real,
        capabilities: (scope) =>
          real.capabilities(scope).pipe(
            Effect.map((result) => ({
              ...result,
              providers: installed.map((kind) => ({
                providerInstanceId: ProviderInstanceId.make(kind),
                driverKind: ProviderDriverKind.make(kind),
                displayName: null,
                models: [],
                canRunChildTask: true,
                canRunCrossProviderChildTask: true,
                constraints: [],
              })),
            })),
          ),
      }),
    ),
  ).pipe(Layer.provide(OrchestratorMcpService.layer), Layer.provideMerge(support));
};
