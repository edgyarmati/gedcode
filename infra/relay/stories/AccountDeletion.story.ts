import { describe, expect, it } from "@effect/vitest";
import { eq } from "drizzle-orm";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import * as RelaySchema from "../src/persistence/schema.ts";
import * as Crypto from "../testkit/story/Crypto.ts";
import * as Story from "../testkit/story/Story.ts";

const START_TIME_ISO = "2026-11-24T12:00:00.000Z";
const START_TIME = Date.parse(START_TIME_ISO);

describe("Spec: Account Deletion", () => {
  const story = Story.make({ name: "account-deletion", startTime: START_TIME });

  it.effect(
    "verifies Clerk webhooks, tears down all user resources + active tunnels + T3 Chat, waits for token expiry, and retries or abandons email notices",
    () => {
      const doomed = Story.User.ref("user_doomed", { email: "doomed@example.test" });
      const survivor = Story.User.ref("user_survivor", { email: "survivor@example.test" });
      const doomedBox = Story.Host.ref("env-doomed");
      const survivorBox = Story.Host.ref("env-survivor");
      const doomedPhone = Story.Device.ios("doomed-ios", {
        label: "Doomed iPhone",
        pushToken: "doomed-apns",
      });
      const survivorPhone = Story.Device.ios("survivor-ios", {
        label: "Survivor iPhone",
        pushToken: "survivor-apns",
      });

      return story(
        Story.External.setT3ChatLink(doomed, { email: "doomed@t3.chat", plan: "pro" }),
        Story.User.link(doomed, doomedBox),
        Story.User.listHostRequests(doomed),
        Story.ok(),
        Story.User.link(survivor, survivorBox),
        // Keep an active connector attached to prove deletion force-disconnects tunnels.
        Story.Cloudflare.setConnections(doomedBox, 1),
        Story.User.registerDevice(doomed, doomedPhone),
        Story.ok(),
        Story.User.registerDevice(survivor, survivorPhone),
        Story.ok(),
        Story.User.registerLiveActivity(doomed, doomedPhone, "doomed-la"),
        Story.ok(),
        Story.do("seed tunnel limit, activity row, and delivery attempt for doomed user", (state) =>
          Effect.gen(function* () {
            const pubKey = state.ensureHost(doomedBox).publicKeyPem.trim();
            yield* Effect.promise(() =>
              state.ctx.db.insert(RelaySchema.relayManagedTunnelLimits).values({
                userId: doomed.userId,
                maxTunnels: 5,
                createdAt: START_TIME_ISO,
                updatedAt: START_TIME_ISO,
              }),
            );
            yield* Effect.promise(() =>
              state.ctx.db.insert(RelaySchema.relayAgentActivityRows).values({
                environmentId: doomedBox.id,
                environmentPublicKey: pubKey,
                threadId: "thread-doomed",
                stateJson: Crypto.makeActivityState(doomedBox.id, "thread-doomed", {
                  updatedAt: START_TIME_ISO,
                }),
                updatedAt: START_TIME_ISO,
                createdAt: START_TIME_ISO,
              }),
            );
            yield* Effect.promise(() =>
              state.ctx.db.insert(RelaySchema.relayDeliveryAttempts).values({
                id: "att-doomed",
                createdAt: START_TIME_ISO,
                userId: doomed.userId,
                environmentId: doomedBox.id,
                threadId: "thread-doomed",
                deviceId: "doomed-ios",
                kind: "push_notification",
                sourceJobId: "job-doomed",
              }),
            );
          }),
        ),

        // Bad Svix signature returns 401; non-deletion event returns 204.
        Story.Webhook.clerk(
          { type: "user.deleted", data: { id: doomed.userId } },
          { invalidSignature: true },
        ),
        Story.status(401),
        Story.Webhook.clerk({ type: "user.updated", data: { id: doomed.userId } }),
        Story.status(204),

        // Valid user.deleted records the deletion with primary email.
        Story.Webhook.clerk({
          type: "user.deleted",
          data: {
            id: doomed.userId,
            deleted: true,
            user: {
              primary_email_address_id: "email_1",
              email_addresses: [{ id: "email_1", email_address: "doomed@example.test" }],
            },
          },
        }),
        Story.ok(),

        // Immediate cron deletes all user rows, tunnels, inbox, and T3 Chat, leaving survivor intact,
        // while keeping completedAt null until DPoP tokens expire.
        Story.cron(),
        Story.expect(
          "doomed state wiped, survivor intact, completion waits for token TTL",
          (state) =>
            Effect.gen(function* () {
              const tunnelId = state.getLinkedHost(doomedBox).tunnelId!;
              expect(state.ctx.cloudflare.tunnels.get(tunnelId)?.deletedAt).not.toBeNull();
              expect(state.ctx.hookInbox.clearedEndpoints.length).toBeGreaterThanOrEqual(1);
              expect(state.ctx.http.t3ChatUnlinks).toContain(doomed.userId);

              const emptyChecks = yield* Effect.promise(() =>
                Promise.all([
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayHostRequestAddresses)
                    .where(eq(RelaySchema.relayHostRequestAddresses.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayEnvironmentLinks)
                    .where(eq(RelaySchema.relayEnvironmentLinks.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayEnvironmentCredentials)
                    .where(eq(RelaySchema.relayEnvironmentCredentials.environmentId, doomedBox.id)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayAgentActivityRows)
                    .where(eq(RelaySchema.relayAgentActivityRows.environmentId, doomedBox.id)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayMobileDevices)
                    .where(eq(RelaySchema.relayMobileDevices.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayLiveActivities)
                    .where(eq(RelaySchema.relayLiveActivities.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayDeliveryAttempts)
                    .where(eq(RelaySchema.relayDeliveryAttempts.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayManagedTunnelLimits)
                    .where(eq(RelaySchema.relayManagedTunnelLimits.userId, doomed.userId)),
                  state.ctx.db
                    .select()
                    .from(RelaySchema.relayManagedEndpointAllocations)
                    .where(eq(RelaySchema.relayManagedEndpointAllocations.userId, doomed.userId)),
                ]),
              );
              for (const rows of emptyChecks) expect(rows).toEqual([]);

              const survivorLinks = yield* Effect.promise(() =>
                state.ctx.db
                  .select()
                  .from(RelaySchema.relayEnvironmentLinks)
                  .where(eq(RelaySchema.relayEnvironmentLinks.userId, survivor.userId)),
              );
              expect(survivorLinks).toHaveLength(1);
              expect(survivorLinks[0]?.revokedAt).toBeNull();

              const survivorDevices = yield* Effect.promise(() =>
                state.ctx.db
                  .select()
                  .from(RelaySchema.relayMobileDevices)
                  .where(eq(RelaySchema.relayMobileDevices.userId, survivor.userId)),
              );
              expect(survivorDevices.map((d) => d.deviceId)).toEqual(["survivor-ios"]);

              const deletionRow = yield* Effect.promise(() =>
                state.ctx.db
                  .select()
                  .from(RelaySchema.relayAccountDeletions)
                  .where(eq(RelaySchema.relayAccountDeletions.userId, doomed.userId)),
              );
              expect(deletionRow[0]?.completedAt).toBeNull();
              expect(state.ctx.emails.sent).toEqual([]);
            }),
        ),

        // After tokens expire (+65m), transient email error records notifyFailedAt and retries once.
        Story.advance("65 minutes"),
        Story.External.failNextEmail("smtp transient"),
        Story.cron(),
        Story.expect("completedAt and notifyFailedAt set after email failure", ({ ctx }) =>
          Effect.promise(() =>
            ctx.db
              .select()
              .from(RelaySchema.relayAccountDeletions)
              .where(eq(RelaySchema.relayAccountDeletions.userId, doomed.userId)),
          ).pipe(
            Effect.map((rows) => {
              expect(rows[0]?.completedAt).not.toBeNull();
              expect(rows[0]?.notifyFailedAt).not.toBeNull();
              expect(ctx.emails.sent).toEqual([]);
            }),
          ),
        ),

        Story.advance("5 minutes"),
        Story.cron(),
        Story.expect("notice sent once", ({ ctx }) => {
          expect(ctx.emails.sent).toHaveLength(1);
          expect(ctx.emails.sent[0]?.to).toBe("doomed@example.test");
        }),

        // Subsequent cron does not duplicate the notice.
        Story.advance("5 minutes"),
        Story.cron(),
        Story.expect("notice not duplicated", ({ ctx }) => {
          expect(ctx.emails.sent).toHaveLength(1);
        }),

        // Notice still failing after 24 hours is abandoned (notifyEmail cleared).
        Story.do("seed 25h-old unnotified deletion", ({ ctx }) => {
          const staleAt = DateTime.formatIso(
            DateTime.makeUnsafe(START_TIME - 25 * 60 * 60 * 1_000),
          );
          return Effect.promise(() =>
            ctx.db.insert(RelaySchema.relayAccountDeletions).values({
              userId: "user_old_notice",
              requestedAt: staleAt,
              completedAt: staleAt,
              notifyEmail: "never@example.test",
              attempts: 1,
            }),
          );
        }),
        Story.cron(),
        Story.expect("25h-old notice abandoned without sending", ({ ctx }) =>
          Effect.promise(() =>
            ctx.db
              .select()
              .from(RelaySchema.relayAccountDeletions)
              .where(eq(RelaySchema.relayAccountDeletions.userId, "user_old_notice")),
          ).pipe(
            Effect.map((rows) => {
              expect(rows[0]?.notifyEmail).toBeNull();
              expect(ctx.emails.sent.find((m) => m.to === "never@example.test")).toBeUndefined();
            }),
          ),
        ),
      );
    },
  );
});
