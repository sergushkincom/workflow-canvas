"use client";

import { useEffect, useRef, useState } from "react";

import { CredentialSelect } from "./credential-select";
import { NodeShell } from "./node-shell";
import { NodeTitle, type NodeTitleHandle } from "./node-title";
import { PaletteIconTile } from "./node-palette";
import { ActionAskPanel } from "./run/decision-panel";
import { RunNodeFooter } from "./run/run-node-footer";
import { StepErrorCard } from "./run/step-error-card";
import { cn } from "@/lib/utils";
import { actionPlanLine } from "@/lib/experiments/workflow-canvas/action-copy";
import { nodeAcceptsCredential } from "@/lib/experiments/workflow-canvas/credentials";
import {
  getNodeType,
  nodeChoosesAutonomy,
  nodeTypeChip,
} from "@/lib/experiments/workflow-canvas/node-types";
import {
  formatClockTime,
  type NodeRunState,
  type StaleReason,
} from "@/lib/experiments/workflow-canvas/run-machine";
import { STILL_AFTER_MS } from "@/lib/experiments/workflow-canvas/run-timings";
import type { PlanDiffKind } from "@/lib/experiments/workflow-canvas/plan-change";
import {
  accent,
  color,
  type TypeTintKey,
} from "@/lib/experiments/workflow-canvas/tokens";
import {
  stepDefaultName,
  stepDisplayName,
  type ActionNode,
  type FlowAction,
} from "@/lib/experiments/workflow-canvas/types";

type StillWait = {
  runStartedAt: number;
  since: number;
};

function stillAfterMs(): number {
  if (typeof window === "undefined") {
    return STILL_AFTER_MS;
  }
  const raw = new URLSearchParams(window.location.search).get("still");
  if (raw == null) {
    return STILL_AFTER_MS;
  }
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) {
    return STILL_AFTER_MS;
  }
  return seconds * 1000;
}

type ActionNodeCardProps = {
  node: ActionNode;
  selected: boolean;
  entering: boolean;
  exiting: boolean;
  onSelect: () => void;
  dispatch: (action: FlowAction) => void;
  readOnly?: boolean;
  highlighted?: boolean;
  replayActive?: boolean;
  diffKind?: PlanDiffKind;
  diffNote?: string;
  runState?: NodeRunState;
  output?: string;
  elapsedMs?: number;
  startedAt?: number | null;
  runDurationMs?: number;
  staleReason?: StaleReason;
  onRunAgain?: () => void;
  runAgainDisabled?: boolean;
  onApprove?: (elapsedMs: number) => void;
  onSendBack?: (reason: string, elapsedMs: number) => void;
  onRouteToHuman?: (elapsedMs: number) => void;
  failureMessage?: string;
  onRetry?: () => void;
  /** When false, reopening the error during replay does not steal focus. */
  failureAutoFocus?: boolean;
  morphLayoutId?: string;
};

export function ActionNodeCard({
  node,
  selected,
  entering,
  exiting,
  onSelect,
  dispatch,
  readOnly = false,
  highlighted = false,
  replayActive = false,
  diffKind,
  diffNote,
  runState,
  output,
  elapsedMs,
  startedAt = null,
  runDurationMs,
  staleReason,
  onRunAgain,
  runAgainDisabled = false,
  onApprove,
  onSendBack,
  onRouteToHuman,
  failureMessage,
  onRetry,
  failureAutoFocus = true,
  morphLayoutId,
}: ActionNodeCardProps) {
  const definition = getNodeType(node.nodeTypeId);
  const tintKey: TypeTintKey = definition?.tint ?? "neutral";
  const icon = definition?.icon ?? "Search";
  const chip = definition ? nodeTypeChip(definition.group) : "Action";
  const titleRef = useRef<NodeTitleHandle>(null);
  const awaiting = runState === "awaiting";
  const running = runState === "running";
  const skipped = runState === "skipped";
  const failed = runState === "failed";
  const [stillWait, setStillWait] = useState<StillWait | null>(null);
  const still = awaiting && stillWait?.runStartedAt === startedAt;
  const ticking = running || (awaiting && !still);
  const canToggle = !readOnly && nodeChoosesAutonomy(node.nodeTypeId);
  const showAccount = nodeAcceptsCredential(node.nodeTypeId);

  useEffect(() => {
    if (!awaiting || startedAt == null) {
      return;
    }
    const waitStart = Date.now();
    const id = window.setTimeout(() => {
      setStillWait({ runStartedAt: startedAt, since: waitStart });
    }, stillAfterMs());
    return () => window.clearTimeout(id);
  }, [awaiting, startedAt]);

  const decisionElapsed = () =>
    startedAt != null ? Math.max(0, Date.now() - startedAt) : 0;

  return (
    <div
      data-step-id={node.id}
      data-replay-target={node.id}
      data-replay={replayActive ? "active" : undefined}
      className={cn(
        "flex w-full flex-col items-center",
        entering && "animate-node-in",
        exiting && "animate-node-out",
        skipped && "opacity-60",
      )}
    >
      <div
        className="step-error-anchor min-w-0"
        style={{ width: node.width, maxWidth: "100%" }}
      >
      <NodeShell
        morphLayoutId={morphLayoutId}
        chip={chip}
        tintKey={tintKey}
        selected={selected}
        width={node.width}
        onSelect={onSelect}
        onResize={(width) =>
          dispatch({ type: "resizeNode", id: node.id, width })
        }
        onStartRename={
          readOnly ? undefined : () => titleRef.current?.startRename()
        }
        readOnly={readOnly}
        highlighted={highlighted}
        replayActive={replayActive}
        diffKind={diffKind}
        diffNote={diffNote}
        running={running}
        runDurationMs={runDurationMs}
        failed={failed}
        autonomy={node.autonomy}
        onAutonomyToggle={
          canToggle
            ? () =>
                dispatch({
                  type: "setNodeAutonomy",
                  id: node.id,
                  autonomy: node.autonomy === "ask" ? "alone" : "ask",
                })
            : undefined
        }
      >
        <div className="flex items-center gap-2.5" style={{ padding: 16 }}>
          <PaletteIconTile icon={icon} tintKey={tintKey} />
          <span className="min-w-0 flex-1 text-left">
            <NodeTitle
              ref={titleRef}
              displayName={stepDisplayName(node)}
              defaultName={stepDefaultName(node)}
              selected={selected}
              readOnly={readOnly}
              onRename={(name) =>
                dispatch({ type: "renameNode", id: node.id, name })
              }
            />
            <span
              className="mt-0.5 block text-[12px] leading-[1.4]"
              style={{ color: color.muted }}
            >
              {node.subtitle}
            </span>
          </span>
          {awaiting ? (
            <span
              className={`size-[6px] shrink-0 rounded-full transition-opacity duration-700 ${
                still ? "opacity-100" : "animate-await-pulse"
              }`}
              style={{ background: accent }}
              aria-label={
                still && stillWait
                  ? `Waiting for your decision since ${formatClockTime(stillWait.since)}`
                  : "Awaiting decision"
              }
            />
          ) : null}
        </div>
        {showAccount ? (
          <div
            className="border-t"
            style={{
              borderColor: color.border,
              paddingInline: 12,
              paddingBlock: 10,
            }}
          >
            <CredentialSelect
              credentialId={node.credentialId}
              disabled={readOnly}
              onSelect={(credentialId) =>
                dispatch({
                  type: "setNodeCredential",
                  id: node.id,
                  credentialId,
                })
              }
            />
          </div>
        ) : nodeChoosesAutonomy(node.nodeTypeId) ? (
          <p
            className="border-t text-[12px] leading-[1.4]"
            style={{
              borderColor: color.border,
              color: color.muted,
              paddingInline: 16,
              paddingBlock: 10,
            }}
          >
            {actionPlanLine(node.nodeTypeId)}
          </p>
        ) : (
          <p
            className="flex items-center gap-1.5 border-t text-[12px] leading-[1.4]"
            style={{
              borderColor: color.border,
              color: color.muted,
              paddingInline: 16,
              paddingBlock: 10,
            }}
          >
            <span
              className="size-1.5 rounded-full"
              style={{ background: color.faint }}
              aria-hidden
            />
            Not configured yet
          </p>
        )}
        {awaiting && onApprove && onSendBack && onRouteToHuman ? (
          <ActionAskPanel
            title={stepDisplayName(node)}
            plan={actionPlanLine(node.nodeTypeId)}
            onApprove={() => onApprove(decisionElapsed())}
            onSendBack={(reason) => onSendBack(reason, decisionElapsed())}
            onRouteToHuman={() => onRouteToHuman(decisionElapsed())}
          />
        ) : null}
        <RunNodeFooter
          output={output}
          elapsedMs={elapsedMs}
          ticking={ticking}
          startedAt={startedAt}
          waitingSince={still && stillWait ? stillWait.since : null}
          staleReason={staleReason}
          onRunAgain={onRunAgain}
          runAgainDisabled={runAgainDisabled}
        />
      </NodeShell>
      {failed && failureMessage && onRetry ? (
        <StepErrorCard
          message={failureMessage}
          onRetry={onRetry}
          autoFocus={failureAutoFocus}
        />
      ) : null}
      </div>
    </div>
  );
}
