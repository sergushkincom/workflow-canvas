"use client";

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
  typeTint,
  type TypeTintKey,
} from "@/lib/experiments/workflow-canvas/tokens";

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
  diffKind?: PlanDiffKind;
  diffNote?: string;
  autonomy: Autonomy;
  onAutonomyToggle?: () => void;
};

export function NodeShell({
  chip,
  tintKey,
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
  diffKind,
  diffNote,
  autonomy,
  onAutonomyToggle,
}: NodeShellProps) {
  const tint = typeTint[tintKey];
  const diff = diffKind ? planDiffTone[diffKind] : null;
  const diffId = useId();

  return (
    <div
      data-build-highlight={highlighted ? "true" : undefined}
      data-plan-diff={diffKind}
      className={cn(
        "group/node relative flex flex-col items-start",
        dimmed && "opacity-40",
        className,
      )}
      style={{
        width,
        maxWidth: "100%",
        gap: 6,
        outline: highlighted && !diff ? `2px solid ${accent}` : undefined,
        outlineOffset: highlighted && !diff ? 3 : undefined,
        borderRadius: highlighted && !diff ? 14 : undefined,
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
        <article
          role="option"
          aria-selected={selected}
          aria-disabled={dimmed || undefined}
          aria-keyshortcuts={onStartRename ? "F2" : undefined}
          aria-describedby={
            diff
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
          style={{
            background: diff
              ? `linear-gradient(90deg, ${diff.wash}, ${color.surface} 32%)`
              : color.surface,
            boxShadow: diff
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
        </article>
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
