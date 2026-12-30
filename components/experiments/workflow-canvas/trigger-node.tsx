"use client";

import { useRef } from "react";
import { Zap } from "lucide-react";

import { NodeShell } from "./node-shell";
import { NodeTitle, type NodeTitleHandle } from "./node-title";
import { RunNodeFooter } from "./run/run-node-footer";
import {
  triggerDisplayName,
  type FlowAction,
  type TriggerNode,
} from "@/lib/experiments/workflow-canvas/types";
import type {
  NodeRunState,
  StaleReason,
} from "@/lib/experiments/workflow-canvas/run-machine";
import type { PlanDiffKind } from "@/lib/experiments/workflow-canvas/plan-change";
import {
  color,
  tokenStyle,
  typeTint,
} from "@/lib/experiments/workflow-canvas/tokens";

type TriggerNodeCardProps = {
  node: TriggerNode;
  selected: boolean;
  hintVisible: boolean;
  onSelect: () => void;
  dispatch: (action: FlowAction) => void;
  readOnly?: boolean;
  runState?: NodeRunState;
  output?: string;
  elapsedMs?: number;
  startedAt?: number | null;
  runDurationMs?: number;
  staleReason?: StaleReason;
  onRunAgain?: () => void;
  runAgainDisabled?: boolean;
  highlighted?: boolean;
  replayActive?: boolean;
  diffKind?: PlanDiffKind;
  diffNote?: string;
  onChooseTrigger?: () => void;
  triggerPickerOpen?: boolean;
  morphLayoutId?: string;
};

export function TriggerNodeCard({
  node,
  selected,
  hintVisible,
  onSelect,
  dispatch,
  readOnly = false,
  runState,
  output,
  elapsedMs,
  startedAt = null,
  runDurationMs,
  staleReason,
  onRunAgain,
  runAgainDisabled = false,
  highlighted = false,
  replayActive = false,
  diffKind,
  diffNote,
  onChooseTrigger,
  triggerPickerOpen = false,
  morphLayoutId,
}: TriggerNodeCardProps) {
  const tint = typeTint.trigger;
  const ticking = runState === "running";
  const titleRef = useRef<NodeTitleHandle>(null);

  return (
    <div
      className="flex w-full flex-col items-center"
      data-replay-target="trigger"
      data-replay={replayActive ? "active" : undefined}
    >
      <NodeShell
        morphLayoutId={morphLayoutId}
        chip="Trigger"
        tintKey="trigger"
        selected={selected}
        width={node.width}
        onSelect={onSelect}
        onResize={(width) =>
          dispatch({ type: "resizeNode", id: "trigger", width })
        }
        onStartRename={
          readOnly ? undefined : () => titleRef.current?.startRename()
        }
        readOnly={readOnly}
        running={runState === "running"}
        runDurationMs={runDurationMs}
        highlighted={highlighted}
        replayActive={replayActive}
        diffKind={diffKind}
        diffNote={diffNote}
        autonomy="alone"
      >
        <div
          className="flex items-center gap-2.5"
          style={{ padding: 16 }}
        >
          <span
            className="flex shrink-0 items-center justify-center"
            style={{
              width: tokenStyle.iconTile.size,
              height: tokenStyle.iconTile.size,
              borderRadius: tokenStyle.iconTile.radius,
              background: tint.tint,
              color: tint.ink,
            }}
          >
            <Zap
              size={tokenStyle.iconTile.icon}
              strokeWidth={tokenStyle.iconTile.stroke}
              aria-hidden
            />
          </span>
          <span className="min-w-0 flex-1 text-left">
            <NodeTitle
              ref={titleRef}
              displayName={triggerDisplayName(node)}
              defaultName={node.title}
              selected={selected}
              readOnly={readOnly}
              onRename={(name) =>
                dispatch({ type: "renameNode", id: "trigger", name })
              }
            />
            <span
              className="mt-0.5 block text-[12px] leading-[1.4]"
              style={{ color: color.muted }}
            >
              {node.description}
            </span>
          </span>
        </div>
        <RunNodeFooter
          output={output}
          elapsedMs={elapsedMs}
          ticking={ticking}
          startedAt={startedAt}
          staleReason={staleReason}
          onRunAgain={onRunAgain}
          runAgainDisabled={runAgainDisabled}
        />
        {onChooseTrigger && !readOnly ? (
          <div
            className="border-t px-4 py-2.5"
            style={{ borderColor: color.border }}
          >
            <button
              type="button"
              className="rounded-[6px] px-2 py-1 text-[12px] font-medium hover:bg-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]"
              style={{ color: color.ink, background: color.field }}
              aria-haspopup="dialog"
              aria-expanded={triggerPickerOpen}
              onClick={(event) => {
                event.stopPropagation();
                onChooseTrigger();
              }}
            >
              Choose trigger
            </button>
          </div>
        ) : null}
      </NodeShell>
      {hintVisible ? (
        <p
          className="mt-2 text-[13px] leading-tight"
          style={{ color: color.muted }}
        >
          Every flow needs a trigger
        </p>
      ) : null}
    </div>
  );
}
