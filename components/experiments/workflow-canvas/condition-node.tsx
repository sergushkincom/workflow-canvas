"use client";

import { useEffect, useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Filter, Sparkles } from "lucide-react";

import { ConditionAssistantPanel } from "./condition-assistant";
import { ConditionRowItem } from "./condition-row";
import { useChipMenu } from "./field-select";
import { NodeShell } from "./node-shell";
import { NodeTitle, type NodeTitleHandle } from "./node-title";
import { RunNodeFooter } from "./run/run-node-footer";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  isNodeIncomplete,
  stepDefaultName,
  stepDisplayName,
  type ConditionNode,
  type ConditionRow,
  type FlowAction,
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

type ConditionNodeCardProps = {
  node: ConditionNode;
  selected: boolean;
  entering: boolean;
  exiting: boolean;
  onSelect: () => void;
  dispatch: (action: FlowAction) => void;
  readOnly?: boolean;
  hideEditChrome?: boolean;
  runState?: NodeRunState;
  output?: string;
  elapsedMs?: number;
  startedAt?: number | null;
  runDurationMs?: number;
  staleReason?: StaleReason;
  onRunAgain?: () => void;
  runAgainDisabled?: boolean;
  assistantEnabled?: boolean;
  assistantOpen?: boolean;
  assistantMinimized?: boolean;
  assistantNarrow?: boolean;
  highlighted?: boolean;
  replayActive?: boolean;
  diffKind?: PlanDiffKind;
  diffNote?: string;
  /** Crossfade the second row from the earlier condition to the revised one. */
  planRewrite?: {
    amount: number;
    from: ConditionRow;
    to: ConditionRow;
  };
  onAssistantOpen?: () => void;
  onAssistantClose?: () => void;
  onAssistantMinimize?: () => void;
};

export function ConditionNodeCard({
  node,
  selected,
  entering,
  exiting,
  onSelect,
  dispatch,
  readOnly = false,
  hideEditChrome = false,
  runState,
  output,
  elapsedMs,
  startedAt = null,
  runDurationMs,
  staleReason,
  onRunAgain,
  runAgainDisabled = false,
  assistantEnabled = false,
  assistantOpen = false,
  assistantMinimized = false,
  assistantNarrow = false,
  highlighted = false,
  replayActive = false,
  diffKind,
  diffNote,
  planRewrite,
  onAssistantOpen,
  onAssistantClose,
  onAssistantMinimize,
}: ConditionNodeCardProps) {
  // A half-built row stays a quiet marker, including after a run whose
  // result is still on screen. It is hidden only while this step is executing.
  const incomplete = isNodeIncomplete(node) && runState !== "running";
  const menu = useChipMenu();
  const skipped = runState === "skipped";
  const tint = typeTint.condition;
  const ticking = runState === "running";
  const sparklesRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<NodeTitleHandle>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !assistantOpen) {
      sparklesRef.current?.focus();
    }
    wasOpen.current = assistantOpen;
  }, [assistantOpen]);

  return (
    <div
      className={cn(
        "relative flex w-full flex-col items-center",
        entering && "animate-node-in",
        exiting && "animate-node-out",
        skipped && "opacity-60",
      )}
      data-replay-target={node.id}
      data-replay={replayActive ? "active" : undefined}
      data-plan-rewrite={
        planRewrite && planRewrite.amount > 0 && planRewrite.amount < 1
          ? planRewrite.amount.toFixed(2)
          : undefined
      }
    >
      <div
        className="relative min-w-0 max-w-full"
        style={{ width: node.width, maxWidth: "100%" }}
      >
        <NodeShell
        chip="If / Else"
        tintKey="condition"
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
        running={runState === "running"}
        runDurationMs={runDurationMs}
        highlighted={highlighted}
        replayActive={replayActive}
        diffKind={diffKind}
        diffNote={diffNote}
        autonomy="alone"
      >
        <div
          className="flex items-center gap-2.5 border-b"
          style={{ borderColor: color.border, padding: 16 }}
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
            <Filter
              size={tokenStyle.iconTile.icon}
              strokeWidth={tokenStyle.iconTile.stroke}
              aria-hidden
            />
          </span>
          <h2 className="m-0 min-w-0 flex-1">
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
          </h2>
          {assistantEnabled && assistantOpen && assistantMinimized ? (
            <button
              type="button"
              className="ml-auto inline-flex h-6 items-center rounded-[6px] px-2 text-[11px] font-medium"
              style={{ background: color.field, color: color.muted }}
              onClick={(event) => {
                event.stopPropagation();
                onAssistantOpen?.();
              }}
            >
              Assistant
            </button>
          ) : assistantEnabled ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  ref={sparklesRef}
                  type="button"
                  aria-label="Ask the condition assistant"
                  className="focus-ring-icon ml-auto flex size-6 shrink-0 items-center justify-center rounded-[6px] outline-none hover:bg-field"
                  style={{ color: color.muted }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect();
                    onAssistantOpen?.();
                  }}
                >
                  <Sparkles
                    size={tokenStyle.chromeIcon.size}
                    strokeWidth={tokenStyle.chromeIcon.stroke}
                    aria-hidden
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">Ask the condition assistant</TooltipContent>
            </Tooltip>
          ) : null}
        </div>

        <div
          className="flex min-w-0 flex-col"
          style={{ gap: 12, padding: 16 }}
        >
          <ul className="flex min-w-0 flex-col" style={{ gap: 12 }}>
            {node.rows.map((row, index) =>
              planRewrite &&
              index === 1 &&
              planRewrite.amount > 0 &&
              planRewrite.amount < 1 ? (
                <RewriteRow
                  key={row.id}
                  node={node}
                  index={index}
                  rewrite={planRewrite}
                  openId={menu.openId}
                  onToggleMenu={menu.toggle}
                  onCloseMenu={menu.close}
                  readOnly={readOnly}
                  hideEditChrome={hideEditChrome}
                />
              ) : (
                <SortableRow
                  key={row.id}
                  node={
                    planRewrite && index === 1 && planRewrite.amount <= 0
                      ? {
                          ...node,
                          rows: node.rows.map((item, rowIndex) =>
                            rowIndex === 1 ? planRewrite.from : item,
                          ),
                        }
                      : node
                  }
                  rowId={row.id}
                  index={index}
                  openId={menu.openId}
                  onToggleMenu={menu.toggle}
                  onCloseMenu={menu.close}
                  dispatch={dispatch}
                  readOnly={readOnly}
                  hideEditChrome={hideEditChrome}
                />
              ),
            )}
          </ul>

          <button
            type="button"
            tabIndex={hideEditChrome ? -1 : 0}
            className={cn(
              "self-start px-0.5 text-[13px] leading-tight transition-opacity",
              hideEditChrome && "pointer-events-none opacity-0",
            )}
            style={{ color: color.muted }}
            onClick={(event) => {
              event.stopPropagation();
              if (hideEditChrome || readOnly) {
                return;
              }
              dispatch({
                type: "addRow",
                nodeId: node.id,
                rowId: crypto.randomUUID(),
              });
            }}
          >
            + Add condition
          </button>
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

        {incomplete ? (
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
            Incomplete
          </p>
        ) : null}
      </NodeShell>
        {assistantEnabled && assistantOpen ? (
          <ConditionAssistantPanel
            node={node}
            minimized={assistantMinimized}
            narrow={assistantNarrow}
            dispatch={dispatch}
            onClose={() => onAssistantClose?.()}
            onMinimize={() => onAssistantMinimize?.()}
          />
        ) : null}
      </div>
    </div>
  );
}

function SortableRow({
  node,
  rowId,
  index,
  openId,
  onToggleMenu,
  onCloseMenu,
  dispatch,
  readOnly = false,
  hideEditChrome = false,
}: {
  node: ConditionNode;
  rowId: string;
  index: number;
  openId: string | null;
  onToggleMenu: (id: string) => void;
  onCloseMenu: () => void;
  dispatch: (action: FlowAction) => void;
  readOnly?: boolean;
  hideEditChrome?: boolean;
}) {
  const row = node.rows.find((item) => item.id === rowId);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: rowId, disabled: readOnly || hideEditChrome });

  if (!row) {
    return null;
  }

  const style = {
    transform: CSS.Transform.toString(
      transform ? { ...transform, scaleX: 1, scaleY: 1 } : null,
    ),
    transition,
  };

  return (
    <li ref={setNodeRef} style={style} className="min-w-0 max-w-full">
      <ConditionRowItem
        row={row}
        index={index}
        conjunction={node.conjunction}
        isDragging={isDragging}
        openId={openId}
        onToggleMenu={onToggleMenu}
        onCloseMenu={onCloseMenu}
        readOnly={readOnly}
        hideEditChrome={hideEditChrome}
        handleProps={{
          ...attributes,
          ...listeners,
          ref: (element: HTMLElement | null) => {
            setActivatorNodeRef(element);
          },
        }}
        onConjunctionChange={() =>
          dispatch({
            type: "setConjunction",
            nodeId: node.id,
            conjunction: node.conjunction === "and" ? "or" : "and",
          })
        }
        onMove={(direction) =>
          dispatch({
            type: "moveRow",
            nodeId: node.id,
            rowId: row.id,
            direction,
          })
        }
        onDelete={() =>
          dispatch({
            type: "deleteRow",
            nodeId: node.id,
            rowId: row.id,
          })
        }
        onPatch={(patch) =>
          dispatch({
            type: "updateRow",
            nodeId: node.id,
            rowId: row.id,
            patch,
          })
        }
      />
    </li>
  );
}

function RewriteRow({
  node,
  index,
  rewrite,
  openId,
  onToggleMenu,
  onCloseMenu,
  readOnly,
  hideEditChrome,
}: {
  node: ConditionNode;
  index: number;
  rewrite: { amount: number; from: ConditionRow; to: ConditionRow };
  openId: string | null;
  onToggleMenu: (id: string) => void;
  onCloseMenu: () => void;
  readOnly?: boolean;
  hideEditChrome?: boolean;
}) {
  // Swap at the midpoint. A long crossfade leaves the taller earlier row
  // ghosted under the new one.
  const outgoing = rewrite.amount < 0.5 ? 1 : 0;
  const shared = {
    index,
    conjunction: node.conjunction,
    isDragging: false,
    openId,
    onToggleMenu,
    onCloseMenu,
    readOnly,
    hideEditChrome,
    handleProps: {
      ref: () => undefined,
    },
    onConjunctionChange: () => undefined,
    onMove: () => undefined,
    onDelete: () => undefined,
    onPatch: () => undefined,
  };

  return (
    <li
      className="grid min-w-0 max-w-full"
      data-plan-rewrite-row=""
    >
      {outgoing ? (
        <div className="min-w-0" style={{ gridArea: "1 / 1" }}>
          <ConditionRowItem row={rewrite.from} {...shared} />
        </div>
      ) : (
        <div className="min-w-0" style={{ gridArea: "1 / 1" }}>
          <ConditionRowItem row={rewrite.to} {...shared} />
        </div>
      )}
    </li>
  );
}
