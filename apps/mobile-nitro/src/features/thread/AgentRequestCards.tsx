import { useAtomValue } from "@effect/atom-react";
import {
  secretRequestAnswerInput,
  secretRequestDisplay,
  secretRequestFailureMessage,
  secretRequestInputs,
  secretRequestLink,
  secretRequestPrivacyLabel,
  secretRequestPrivacyNote,
  secretRequestReference,
  configuredSecretSources,
  type SecretRequestItem,
  type SecretRequestReply,
  type SecretRequestSource,
} from "@t3tools/client-runtime/secret-request";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { hasFeatureFlag } from "@t3tools/client-runtime/state/server";
import {
  isHandoffRequestActivityGroup,
  isLinkRequestActivityGroup,
  isSecretRequestActivityGroup,
  type ThreadFeedEntry,
} from "@t3tools/client-runtime/work-log/thread-feed";
import { AuthProvidersManageScope } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ProjectedTurnItem } from "@t3tools/contracts/orchestrationV2";
import type { SecretProviderId } from "@t3tools/contracts/secretReference";
import type { ServerSettings } from "@t3tools/contracts/settings";
import {
  POP_DIRECTIONAL_ISOLATE,
  textDirectionIsolate,
  withTextDirectionMark,
} from "@t3tools/shared/textDirection";
import { msg } from "gt-i18n";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Text, View } from "nitro-ui-renderer";

import { m as mNow, useMessages } from "../../i18n/messages.ts";
import { openUrl } from "../../platform/native.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment, useEnvironmentScope } from "../../state/server.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { MenuOverlay } from "../../ui/MenuButton.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useTheme } from "../../ui/theme.ts";
import { alert, confirmAlert, promptSecrets } from "../../ui/uikit.ts";
import { HandoffRequestCard } from "./HandoffRequestCard.tsx";
import { LinkRequestCard } from "./LinkRequestCard.tsx";
import { Card, RequestError, RequestField, RequestOutcome, RequestTitle } from "./RequestCards.tsx";

type ActivityGroup = Extract<ThreadFeedEntry, { type: "activity-group" }>;

/** The feed entries apps/mobile draws as an agent's request card instead of work rows. */
export const isAgentRequestActivityGroup = (entry: ActivityGroup) =>
  isSecretRequestActivityGroup(entry) ||
  isHandoffRequestActivityGroup(entry) ||
  isLinkRequestActivityGroup(entry);

/** apps/mobile's SecretRequestCard, HandoffRequestCard and LinkRequestCard. */
export function AgentRequestCard(props: {
  readonly environmentId: EnvironmentId;
  readonly projectedItem: OrchestrationV2ProjectedTurnItem;
}) {
  const { projectedItem } = props;
  const content =
    projectedItem.item.type === "secret_request" ? (
      <SecretRequestCard environmentId={props.environmentId} projectedItem={projectedItem} />
    ) : projectedItem.item.type === "handoff_request" ? (
      <HandoffRequestCard environmentId={props.environmentId} projectedItem={projectedItem} />
    ) : projectedItem.item.type === "link_request" ? (
      <LinkRequestCard environmentId={props.environmentId} projectedItem={projectedItem} />
    ) : null;
  return (
    // The timeline reuses its rows, and what one card was set to must not carry over to the next.
    <View
      key={projectedItem.item.id}
      layout={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 12 }}
    >
      {content}
    </View>
  );
}

/** A selectable chip, like apps/mobile's small Chip. */
export function Chip(props: {
  readonly label: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      layout={{
        height: 32,
        justifyContent: "center",
        paddingLeft: 12,
        paddingRight: 12,
        borderWidth: 1,
      }}
      style={{
        background: props.selected ? theme.primary : theme.groupedCard,
        borderColor: props.selected ? theme.primary : theme.groupedCard,
        cornerRadius: 16,
        opacity: props.disabled ? 0.5 : 1,
      }}
    >
      <Text
        fontSize={14}
        fontWeight="medium"
        color={props.selected ? theme.primaryForeground : theme.muted}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

const NO_SOURCES: ReadonlyArray<SecretRequestSource> = [];
const EMPTY_SECRET_PROVIDERS: ServerSettings["secretProviders"] = {};
const answerOptions = { reportFailure: false, reportDefect: false } as const;

type FillSecret = (value: string, consume: () => void) => boolean;
const pendingRequests = new Map<string, Set<FillSecret>>();

/** apps/mobile's paste fill: the newest pending one-value request in the thread takes the key. */
export function fillPendingSecretRequest(
  environmentId: EnvironmentId,
  threadId: string,
  value: string,
  /** Takes the key out of the draft; called only once the user confirms. */
  consume: () => void,
) {
  const requests = pendingRequests.get(`${environmentId}\u0000${threadId}`);
  return requests ? [...requests].reverse().some((fill) => fill(value, consume)) : false;
}

function SecretRequestCard(props: {
  readonly environmentId: EnvironmentId;
  readonly projectedItem: OrchestrationV2ProjectedTurnItem;
}) {
  const m = useMessages();
  const { item, visibility } = props.projectedItem;
  if (item.type !== "secret_request") return null;
  const display = secretRequestDisplay(item, visibility, m);
  if (display.kind === "pending") {
    return <PendingSecretRequest environmentId={props.environmentId} item={item} />;
  }
  return (
    <RequestOutcome
      icon={
        display.kind === "pending-elsewhere"
          ? "lock"
          : display.outcome === "saved"
            ? "checkmark"
            : "minus"
      }
      label={`${textDirectionIsolate(item.label)}${item.label}${POP_DIRECTIONAL_ISOLATE} · ${display.label}`}
    />
  );
}

/**
 * The value is typed into a native secure alert (no inline field: alpha.17's TextInput cannot
 * mask), handed straight to the RPC and dropped; it never enters React state, so a failed
 * answer asks for it again instead of keeping it.
 */
function PendingSecretRequest(props: {
  readonly environmentId: EnvironmentId;
  readonly item: SecretRequestItem;
}) {
  const theme = useTheme();
  const m = useMessages();
  const { item } = props;
  const inputs = secretRequestInputs(item, m);
  const multiple = item.fields !== undefined;
  const configAtom = serverEnvironment.configValueAtom(props.environmentId);
  const supportsReferences = useAtomValue(
    configAtom,
    (config) =>
      hasFeatureFlag(config, "secretProviders") && config?.secretRequestReferences === true,
  );
  const secretProviders = useAtomValue(
    configAtom,
    (config) => config?.settings.secretProviders ?? EMPTY_SECRET_PROVIDERS,
  );
  // The server accepts a reference answer only with this scope; without it the card is typed.
  const canUseReferences = useEnvironmentScope(props.environmentId, AuthProvidersManageScope);
  // A reference answers one value, so a card with fields is always typed.
  const sources =
    multiple || !canUseReferences || !supportsReferences
      ? NO_SOURCES
      : configuredSecretSources(secretProviders, m);
  const [sourceId, setSourceId] = useState<SecretProviderId | null>(null);
  const source = sources.find((candidate) => candidate.id === sourceId) ?? null;
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A tap can land while the alert or an answer is still open; this guard is synchronous.
  const inFlight = useRef(false);
  const privacyLabel = secretRequestPrivacyLabel(item, m);
  const privacyNote = secretRequestPrivacyNote(item, m);
  const link = secretRequestLink(item);
  const alertTitle = withTextDirectionMark(item.label);

  const send = async (reply: SecretRequestReply) => {
    const input = secretRequestAnswerInput(item, reply);
    if (input === null) return;
    setSubmitting(true);
    setError(null);
    const result = await runAtomCommand(
      appAtomRegistry,
      serverEnvironment.answerSecretRequest,
      { environmentId: props.environmentId, input },
      // The failure cause holds the request; keep it out of the console.
      answerOptions,
    );
    setSubmitting(false);
    if (result._tag === "Success") {
      setReference("");
    } else if (!isAtomCommandInterrupted(result)) {
      setError(secretRequestFailureMessage(squashAtomCommandFailure(result), mNow));
    }
  };
  const guarded = async (run: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await run();
    } finally {
      inFlight.current = false;
    }
  };
  // With no inline field to fill, a pasted key is confirmed in an alert, then answers the request.
  const fill = useEffectEvent((value: string, consume: () => void) => {
    const [input] = inputs;
    if (inFlight.current || source !== null || multiple || input === undefined) return false;
    void guarded(async () => {
      const confirmed = await confirmAlert({
        title: alertTitle,
        message: privacyNote,
        confirmTitle: mNow(msg("Save securely")),
      });
      if (!confirmed) return;
      consume();
      await send({ type: "save", values: { [input.key]: value } });
    });
    return true;
  });
  const requestKey = `${props.environmentId}\u0000${item.threadId}`;
  // Registers the mounted request as a paste target for this thread.
  useEffect(() => {
    const requests = pendingRequests.get(requestKey) ?? new Set<FillSecret>();
    const take: FillSecret = (value, consume) => fill(value, consume);
    pendingRequests.set(requestKey, requests.add(take));
    return () => {
      requests.delete(take);
      if (!requests.size) pendingRequests.delete(requestKey);
    };
  }, [requestKey]);
  const enterValues = () =>
    guarded(async () => {
      const typed = await promptSecrets({
        title: alertTitle,
        message: privacyNote,
        fields: inputs.map((input) => {
          const label = withTextDirectionMark(input.label, input.labelDirection);
          return {
            label,
            // An alert's fields have no labels of their own.
            placeholder: !multiple
              ? input.placeholder
              : input.placeholder
                ? `${label} (${input.placeholder})`
                : label,
            secure: input.secret,
          };
        }),
        confirmText: mNow(msg("Save securely")),
      });
      if (typed === undefined) return;
      await send({
        type: "save",
        values: Object.fromEntries(inputs.map((input, index) => [input.key, typed[index] ?? ""])),
      });
    });
  const saveReference = () =>
    guarded(async () => {
      if (source === null) return;
      if (secretRequestReference(source, reference) === undefined) {
        setError(source.invalidReferenceMessage);
        return;
      }
      await send({ type: "reference", source, reference });
    });

  return (
    <Card>
      <RequestTitle title={item.label} detail={item.reason} singleLine />
      {link !== null ? (
        <View layout={{ gap: 6 }}>
          <Button
            label={m(msg`Open ${{ host: link.host }}`)}
            tone="secondary"
            fullWidth
            onPress={() => openUrl(link.href)}
          />
          {/* A link found in the reason is already shown there. */}
          {item.url !== undefined ? (
            <Text fontSize={12} color={theme.muted}>
              {item.url}
            </Text>
          ) : null}
        </View>
      ) : null}
      {sources.length > 0 ? (
        <View layout={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip
            label={m(msg({ context: "noun, enter the secret value directly" })`Value`)}
            selected={source === null}
            disabled={submitting}
            onPress={() => {
              setSourceId(null);
              setError(null);
            }}
          />
          {sources.map((candidate) => (
            <Chip
              key={candidate.id}
              label={candidate.label}
              selected={candidate.id === source?.id}
              disabled={submitting}
              onPress={() => {
                setSourceId(candidate.id);
                setError(null);
              }}
            />
          ))}
        </View>
      ) : null}
      {source === null ? null : (
        <RequestField
          key={source.id}
          placeholder={source.referencePlaceholder}
          editable={!submitting}
          onChange={(text) => {
            setReference(text);
            setError(null);
          }}
        />
      )}
      <RequestError message={error} />
      {source === null ? (
        <Button
          label={multiple ? m(msg("Enter values securely")) : m(msg("Enter securely"))}
          icon="lock"
          tone="primary"
          fullWidth
          disabled={submitting}
          onPress={() => void enterValues()}
        />
      ) : (
        <Button
          label={m(msg("Save securely"))}
          tone="primary"
          fullWidth
          disabled={submitting || reference.trim().length === 0}
          onPress={() => void saveReference()}
        />
      )}
      <View layout={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          layout={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Icon name="checkmark.shield" size={13} color={theme.iconSubtle} />
          <Text fontSize={12} color={theme.muted} numberOfLines={1} layout={{ flex: 1 }}>
            {privacyLabel}
          </Text>
          <MenuOverlay
            items={[]}
            onSelect={() => {}}
            accessibilityTitle={privacyLabel}
            onPress={() => alert(alertTitle, privacyNote)}
          />
        </View>
        <Button
          label={m(msg({ context: "verb, refuses the secret request" })`Decline`)}
          tone="text"
          compact
          disabled={submitting}
          onPress={() => void guarded(() => send({ type: "decline" }))}
        />
      </View>
    </Card>
  );
}
