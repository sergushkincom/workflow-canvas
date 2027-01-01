"use client";

import { useId } from "react";

import {
  formatElapsed,
} from "@/lib/experiments/workflow-canvas/run-machine";
import {
  nudgeTimeline,
  segmentAtTime,
  segmentResult,
  type RunTimeline,
  type TimelineKind,
  type TimelineSegment,
} from "@/lib/experiments/workflow-canvas/run-timeline";
import {
  color,
  failure,
  humanTint,
  typeTint,
} from "@/lib/experiments/workflow-canvas/tokens";

const KIND_INK: Record<TimelineKind, string> = {
  trigger: typeTint.neutral.ink,
  condition: typeTint.neutral.ink,
  action: typeTint.neutral.ink,
  ai: humanTint.ink,
};

function segmentFill(segment: TimelineSegment, active: boolean): string {
  if (segment.state === "failed") {
    return active
      ? failure.wash
      : `color-mix(in srgb, ${failure.line} 16%, white)`;
  }
  const ink = KIND_INK[segment.kind];
  return `color-mix(in srgb, ${ink} ${active ? 32 : 16}%, white)`;
}

export function RunTimeline({
  timeline,
  timeMs,
  onTime,
  onInteract,
}: {
  timeline: RunTimeline;
  timeMs: number;
  onTime: (timeMs: number) => void;
  onInteract?: (kind: "pointer" | "key") => void;
}) {
  const inputId = useId();
  const active = segmentAtTime(timeline, timeMs);
  const result = segmentResult(active);
  const atEnd = timeMs >= timeline.totalMs;
  // At the end the canvas already shows each result. Repeating those
  // sentences here makes them look like a second copy of the step.
  const detail = atEnd ? formatElapsed(active.durationMs) : result;
  const caption = `${active.label}, ${formatElapsed(timeMs)} of ${formatElapsed(timeline.totalMs)}. ${result}`;

  return (
    <div
      data-run-timeline=""
      className="shrink-0 border-t"
      style={{ borderColor: color.border, background: color.surface }}
    >
      <div className="flex items-baseline justify-between gap-3 px-3 pt-2.5">
        <p
          className="text-[11px] font-medium tracking-[0.04em] uppercase"
          style={{ color: color.faint }}
        >
          Replay
        </p>
        <p
          className="shrink-0 text-[11px] tabular-nums"
          style={{ color: color.faint }}
        >
          {formatElapsed(timeMs)} / {formatElapsed(timeline.totalMs)}
        </p>
      </div>
      <div className="run-timeline-track relative mx-3 mt-2 h-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 flex h-3 -translate-y-1/2 gap-px overflow-hidden rounded-[6px]"
          style={{ background: color.field }}
        >
          {timeline.segments.map((segment) => {
            const current = segment.id === active.id;
            return (
              <div
                key={segment.id}
                data-timeline-segment={segment.id}
                data-duration-ms={segment.durationMs}
                data-simulated={segment.simulated ? "true" : "false"}
                data-active={current ? "true" : "false"}
                className="h-full min-w-0"
                style={{
                  flexGrow: segment.durationMs,
                  flexBasis: 0,
                  background: segmentFill(segment, current),
                  boxShadow: current
                    ? `inset 0 -2px 0 ${
                        segment.state === "failed"
                          ? failure.line
                          : KIND_INK[segment.kind]
                      }`
                    : undefined,
                }}
              />
            );
          })}
        </div>
        <input
          id={inputId}
          className="run-timeline-range"
          type="range"
          min={0}
          max={timeline.totalMs}
          step={1}
          value={timeMs}
          aria-label="Run replay"
          aria-valuetext={caption}
          onPointerDown={() => onInteract?.("pointer")}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
              return;
            }
            event.preventDefault();
            onInteract?.("key");
            onTime(
              nudgeTimeline(
                timeline,
                timeMs,
                event.key === "ArrowLeft" ? "back" : "forward",
              ),
            );
          }}
          onChange={(event) => {
            onTime(Number(event.target.value));
          }}
        />
      </div>
      <p
        className="line-clamp-2 px-3 pt-1.5 pb-2.5 text-[12px] leading-[1.4]"
        style={{ color: color.muted }}
      >
        <span className="font-medium" style={{ color: color.ink }}>
          {active.label}
        </span>
        {detail !== active.label ? <span> · {detail}</span> : null}
      </p>
    </div>
  );
}
