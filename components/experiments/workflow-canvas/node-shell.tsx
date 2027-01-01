"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";

import { AutonomyBadge } from "./autonomy-badge";
import { ResizeHandles } from "./resize-handles";
import { cn } from "@/lib/utils";
import type { Autonomy } from "@/lib/experiments/workflow-canvas/autonomy";
import {
  planDiffTone,
  type PlanDiffKind,
} from "@/lib/experiments/workflow-canvas/plan-change";
import {
  accent,
  color,
  failure,
  stepTint,
  type TypeTintKey,
} from "@/lib/experiments/workflow-canvas/tokens";
import { TEMPLATE_MORPH_TRANSITION } from "@/lib/experiments/workflow-canvas/template-morph";

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

type NodeShellProps = {
  chip: string;
  tintKey: TypeTintKey;
  selected: boolean;
  width: number;
  children: ReactNode;
  onSelect: () => void;
  onResize: (width: number) => void;
  onStartRename?: () => void;
  className?: string;
  readOnly?: boolean;
  dimmed?: boolean;
  running?: boolean;
  runDurationMs?: number;
  highlighted?: boolean;
  /** Accent ring while the run timeline is parked on this step. */
  replayActive?: boolean;
  failed?: boolean;
  diffKind?: PlanDiffKind;
  diffNote?: string;
  autonomy: Autonomy;
  onAutonomyToggle?: () => void;
  morphLayoutId?: string;
};

export function NodeShell({
  chip,
  selected,
  width,
  children,
  onSelect,
  onResize,
  onStartRename,
  className,
  readOnly = false,
  dimmed = false,
  running = false,
  runDurationMs,
  highlighted = false,
  replayActive = false,
  failed = false,
  diffKind,
  diffNote,
  autonomy,
  onAutonomyToggle,
  morphLayoutId,
}: NodeShellProps) {
  const tint = stepTint(autonomy === "ask");
  const diff = diffKind ? planDiffTone[diffKind] : null;
  const diffId = useId();
  const failedId = useId();

  return (
    <div
      data-build-highlight={highlighted ? "true" : undefined}
      data-plan-diff={diffKind}
      data-failed={failed ? "true" : undefined}
      className={cn(
        "group/node relative flex flex-col items-start",
        dimmed && "opacity-40",
        failed && "animate-node-shake",
        className,
      )}
      style={{
        width,
        maxWidth: "100%",
        gap: 6,
        outline:
          replayActive || (highlighted && !diff)
            ? `2px solid ${accent}`
            : undefined,
        outlineOffset: replayActive || (highlighted && !diff) ? 3 : undefined,
        borderRadius: replayActive || (highlighted && !diff) ? 14 : undefined,
      }}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className="inline-flex items-center font-medium tracking-[0.04em] uppercase"
            style={{
              background: tint.tint,
              color: tint.ink,
              fontSize: 11,
              fontWeight: 500,
              borderRadius: 6,
              paddingInline: 8,
              paddingBlock: 2,
            }}
          >
            {chip}
          </span>
          {diff && diffKind ? (
            <span
              id={diffId}
              className="inline-flex items-center font-medium tracking-[0.04em] uppercase"
              style={{
                background: color.surface,
                color: diff.ink,
                border: `1px solid ${diff.line}`,
                fontSize: 11,
                fontWeight: 500,
                borderRadius: 6,
                paddingInline: 8,
                paddingBlock: 2,
              }}
            >
              {diff.label}
            </span>
          ) : null}
          {failed ? (
            <span
              id={failedId}
              className="inline-flex items-center font-medium tracking-[0.04em] uppercase"
              style={{
                background: color.surface,
                color: failure.ink,
                border: `1px solid ${failure.line}`,
                fontSize: 11,
                fontWeight: 500,
                borderRadius: 6,
                paddingInline: 8,
                paddingBlock: 2,
              }}
            >
              Stopped
            </span>
          ) : null}
        </span>
        <AutonomyBadge mode={autonomy} onToggle={onAutonomyToggle} />
      </span>
      {diff && diffNote ? (
        <p
          id={`${diffId}-note`}
          className="w-full text-[12px] leading-[1.4]"
          style={{ color: diff.ink }}
        >
          {diffNote}
        </p>
      ) : null}
      <div className="relative w-full">
        <motion.article
          layoutId={morphLayoutId}
          layout={morphLayoutId ? true : undefined}
          transition={morphLayoutId ? TEMPLATE_MORPH_TRANSITION : undefined}
          data-morph-node=""
          role="option"
          aria-selected={selected}
          aria-disabled={dimmed || undefined}
          aria-keyshortcuts={onStartRename ? "F2" : undefined}
          aria-describedby={
            failed
              ? failedId
              : diff
                ? diffNote
                  ? `${diffId} ${diffId}-note`
                  : diffId
                : undefined
          }
          tabIndex={readOnly || dimmed ? -1 : 0}
          onClick={(event) => {
            event.stopPropagation();
            if (!readOnly && !dimmed) {
              onSelect();
            }
          }}
          onKeyDown={(event) => {
            if (readOnly || dimmed) {
              return;
            }
            if (
              event.key === "F2" &&
              !event.repeat &&
              onStartRename &&
              !isTextEntry(event.target)
            ) {
              event.preventDefault();
              event.stopPropagation();
              onSelect();
              onStartRename();
              return;
            }
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelect();
            }
          }}
          className={cn(
            "node-card relative w-full overflow-hidden rounded-[12px] text-left outline-none transition-shadow duration-150",
            selected ? "" : "shadow-card hover:shadow-raised",
          )}
          data-selected={selected || undefined}
          data-failed={failed || undefined}
          style={{
            borderRadius: 12,
            background: failed
              ? `linear-gradient(90deg, ${failure.wash}, ${color.surface} 42%)`
              : diff
                ? `linear-gradient(90deg, ${diff.wash}, ${color.surface} 32%)`
                : color.surface,
            boxShadow: failed
              ? `inset 4px 0 0 ${failure.line}, var(--shadow-card)`
              : diff
                ? `inset 4px 0 0 ${diff.line}, var(--shadow-card)`
                : undefined,
          }}
        >
          {children}
          {running ? (
            <span
              aria-hidden
              className="animate-progress-travel pointer-events-none absolute right-0 bottom-0 left-0 h-[2px]"
              style={{
                background: accent,
                animationDuration: runDurationMs
                  ? `${runDurationMs}ms`
                  : undefined,
              }}
            />
          ) : null}
        </motion.article>
        {!readOnly ? (
          <ResizeHandles
            width={width}
            visible={selected}
            onResize={onResize}
            onResizeStart={onSelect}
          />
        ) : null}
      </div>
    </div>
  );
}
