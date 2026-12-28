"use client";

import { useDroppable } from "@dnd-kit/core";
import { useEffect, useId, useState, type CSSProperties } from "react";

import { AddStepMenu } from "./add-step-menu";
import { cn } from "@/lib/utils";
import type { EdgeFlow } from "@/lib/experiments/workflow-canvas/edge-flow";
import {
  accent,
  color,
  NODE_WIDTH,
} from "@/lib/experiments/workflow-canvas/tokens";

/** Fixed span between steps. The draw-on stroke uses this as its length. */
const CONNECTOR_HEIGHT = 48;
const SHORT_CONNECTOR_HEIGHT = 24;

type ConnectorProps = {
  showAdd?: boolean;
  onAddCondition?: () => void;
  hideAdd?: boolean;
  dropId?: string;
  insertIndex?: number;
  insertion?: boolean;
  /**
   * Test-run read of this connector. `rest` and `solid` keep the existing
   * stroke colour. `flowing` draws accent dashes toward the step below.
   * `halted` freezes those dashes when the step stops with an error.
   */
  flow?: EdgeFlow;
  /**
   * Stroke this edge in from the step above. Set for the connector that
   * leads into a step that was just added.
   */
  draw?: boolean;
  /** Shorter gap, used when a comparison has to fit on one screen. */
  short?: boolean;
  /**
   * 0–1 stroke for a connector that is redrawing as a plan rebuilds.
   * Unset keeps the usual full line, or the timed draw-on for a new step.
   */
  reveal?: number;
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function Connector({
  showAdd = false,
  onAddCondition,
  hideAdd = false,
  dropId,
  insertIndex,
  insertion = false,
  flow = "rest",
  draw = false,
  short = false,
  reveal,
}: ConnectorProps) {
  const fullLength = short ? SHORT_CONNECTOR_HEIGHT : CONNECTOR_HEIGHT;
  const shown =
    reveal == null ? 1 : Math.min(1, Math.max(0, reveal));
  const length = Math.max(1, Math.round(fullLength * shown));
  const gap = short ? 8 : 20;
  const fallbackId = useId();
  const { setNodeRef } = useDroppable({
    id: dropId ?? fallbackId,
    disabled: dropId == null || insertIndex == null,
    data: { insertIndex },
  });

  return (
    <div
      ref={setNodeRef}
      className="group/connector relative flex w-full items-center justify-center"
      style={{
        height: reveal == null ? fullLength : length,
        marginBlock: reveal == null ? gap : Math.round(gap * shown),
        opacity: reveal == null ? 1 : Math.max(shown, 0.001),
      }}
    >
      <ConnectorLine
        flow={flow}
        draw={draw}
        length={reveal == null ? fullLength : length}
        reveal={reveal}
      />
      {insertion ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center"
          style={{ width: NODE_WIDTH, maxWidth: "100%" }}
        >
          <span className="animate-insertion-in flex w-full items-center">
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ background: accent }}
            />
            <span
              className="h-[2px] min-w-0 flex-1"
              style={{ background: accent }}
            />
          </span>
        </span>
      ) : null}
      {showAdd && onAddCondition ? (
        <div
          className={cn(
            "relative z-10 transition-opacity",
            hideAdd && "pointer-events-none opacity-0",
          )}
        >
          <AddStepMenu onAddCondition={onAddCondition} />
      </div>
    ) : null}
    </div>
  );
}

function ConnectorLine({
  flow,
  draw,
  length,
  reveal,
}: {
  flow: EdgeFlow;
  draw: boolean;
  length: number;
  reveal?: number;
}) {
  const [reduced] = useState(prefersReducedMotion);
  const [running, setRunning] = useState(false);
  const animate = draw && !reduced && flow !== "flowing" && reveal == null;

  // Paint the line fully hidden, then start the dashoffset keyframes on
  // the next frame so the stroke actually travels instead of appearing whole.
  useEffect(() => {
    if (!animate) {
      return;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setRunning(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [animate]);

  if (flow === "flowing" || flow === "halted") {
    return (
      <span
        aria-hidden
        data-edge-flow={flow}
        className={cn(
          "absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2",
          flow === "halted" ? "edge-halted" : "edge-flow",
        )}
      />
    );
  }

  const drawn = reveal == null ? 1 : Math.min(1, Math.max(0, reveal));
  const lineStyle = {
    "--edge-length": `${length}px`,
    ...(reveal == null
      ? {}
      : {
          strokeDasharray: length,
          strokeDashoffset: length * (1 - drawn),
        }),
  } as CSSProperties;

  return (
    <svg
      aria-hidden
      data-edge-flow={flow}
      data-edge-draw={
        reveal != null
          ? "rebuild"
          : animate
            ? running
              ? "run"
              : "hold"
            : undefined
      }
      width={2}
      height={length}
      viewBox={`0 0 2 ${length}`}
      className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2"
    >
      <line
        x1="1"
        y1="0"
        x2="1"
        y2={length}
        stroke={color.dashed}
        strokeWidth="1.25"
        className={animate ? (running ? "edge-draw" : "edge-draw-hold") : undefined}
        style={lineStyle}
      />
    </svg>
  );
}
