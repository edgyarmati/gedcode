import { useAtomValue } from "@effect/atom-react";
import {
  secretRequestAnswerInput,
  secretRequestDisplay,
  secretRequestFailureMessage,
  secretRequestInputs,
  secretRequestLink,
  secretRequestPrivacyNote,
  secretRequestReference,
  secretRequestSources,
  type SecretRequestItem,
  type SecretRequestReply,
  type SecretRequestSource,
} from "@t3tools/client-runtime/secret-request";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  isHandoffRequestActivityGroup,
  isLinkRequestActivityGroup,
  isSecretRequestActivityGroup,
  type ThreadFeedEntry,
} from "@t3tools/client-runtime/work-log/thread-feed";
import {
  AuthProvidersManageScope,
  type EnvironmentId,
  type OrchestrationV2ProjectedTurnItem,
  type SecretProviderId,
} from "@t3tools/contracts";
import { msg } from "gt-i18n";
import { useRef, useState } from "react";
import { Text, View } from "nitro-ui-renderer";

import { m as mNow, useMessages } from "../../i18n/messages.ts";
import { openUrl } from "../../platform/native.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment, useEnvironmentScope } from "../../state/server.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useTheme } from "../../ui/theme.ts";
import { promptSecrets } from "../../ui/uikit.ts";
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
  return <View layout={{ paddingLeft: 16, paddingRight: 16, paddingBottom: 12 }}>{content}</View>;
}

/** A selectable chip, like apps/mobile's small Chip. */
function Chip(props: {
  readonly label: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => {
        if (!props.disabled) props.onPress();
      }}
      layout={{
        height: 32,
        justifyContent: "center",
        paddingLeft: 12,
        paddingRight: 12,
        borderWidth: 1,
      }}
      style={{
        background: props.selected ? `${theme.primary}1a` : theme.inputBackground,
        borderColor: props.selected ? theme.primary : theme.border,
        cornerRadius: 16,
        opacity: props.disabled ? 0.5 : 1,
      }}
    >
      <Text
        fontSize={14}
        fontWeight="medium"
        color={props.selected ? theme.foreground : theme.secondary}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

const NO_SOURCES: ReadonlyArray<SecretRequestSource> = [];
const answerOptions = { reportFailure: false, reportDefect: false } as const;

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
      label={`${item.label} · ${display.label}`}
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
  const config = useAtomValue(serverEnvironment.configValueAtom(props.environmentId));
  // The server accepts a reference answer only with this scope; without it the card is typed.
  const canUseReferences = useEnvironmentScope(props.environmentId, AuthProvidersManageScope);
  // A reference answers one value, so a card with fields is always typed.
  const sources =
    multiple || !canUseReferences
      ? NO_SOURCES
      : secretRequestSources(config, config?.settings.secretProviders ?? {}, m);
  const [sourceId, setSourceId] = useState<SecretProviderId | null>(null);
  const source = sources.find((candidate) => candidate.id === sourceId) ?? null;
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A tap can land while the alert or an answer is still open; this guard is synchronous.
  const inFlight = useRef(false);
  const privacyNote = secretRequestPrivacyNote(item, m);
  const link = secretRequestLink(item);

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
  const enterValues = () =>
    guarded(async () => {
      const typed = await promptSecrets({
        title: item.label,
        message: privacyNote,
        fields: inputs.map((input) => ({
          label: multiple ? input.label : item.label,
          // An alert's fields have no labels of their own.
          placeholder: !multiple
            ? input.placeholder
            : input.placeholder
              ? `${input.label} (${input.placeholder})`
              : input.label,
          secure: input.secret,
        })),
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
      <RequestTitle title={item.label} detail={item.reason} />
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
        <View layout={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="checkmark.shield" size={13} color={theme.iconSubtle} />
          <Text fontSize={12} color={theme.muted} layout={{ flex: 1 }}>
            {privacyNote}
          </Text>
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
