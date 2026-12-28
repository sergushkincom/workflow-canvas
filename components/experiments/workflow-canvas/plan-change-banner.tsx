"use client";

import { useId } from "react";

import {
  planChangedCaption,
  type PlanBannerView,
} from "@/lib/experiments/workflow-canvas/plan-change";
import { color } from "@/lib/experiments/workflow-canvas/tokens";

type PlanChangeBannerProps = {
  view: PlanBannerView;
  progress: number;
  playing: boolean;
  onView: (view: "before" | "after") => void;
  onProgress: (progress: number) => void;
  onPlay: () => void;
};

export function PlanChangeBanner({
  view,
  progress,
  playing,
  onView,
  onProgress,
  onPlay,
}: PlanChangeBannerProps) {
  const caption = planChangedCaption();
  const sliderId = useId();
  const showing =
    view === "after"
      ? "Showing what changed"
      : view === "before"
        ? "Showing the earlier plan"
        : "Rebuilding the plan";
  const percent = Math.round(progress * 100);

  return (
    <div
      role="region"
      aria-label="Plan change"
      data-plan-view={view}
      data-plan-progress={progress.toFixed(2)}
      className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 sm:px-6"
      style={{ borderColor: color.border, background: color.surface }}
    >
      <div className="min-w-0 flex-1">
        <p
          className="text-[13px] font-semibold leading-tight"
          style={{ color: color.ink }}
        >
          {caption}
        </p>
        <p
          className="mt-0.5 text-[12px] leading-[1.4]"
          style={{ color: color.muted }}
          aria-live="polite"
        >
          {showing}
        </p>
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto sm:flex-none">
        <div
          role="group"
          aria-label="Compare before and after"
          className="flex w-full min-w-0 items-center gap-1 sm:w-auto"
        >
          <ViewButton
            label="Before"
            pressed={view === "before"}
            onClick={() => onView("before")}
          />
          <label className="sr-only" htmlFor={sliderId}>
            Plan rebuild
          </label>
          <input
            id={sliderId}
            className="plan-change-range min-w-0 flex-1 sm:flex-none"
            type="range"
            min={0}
            max={100}
            step={1}
            value={percent}
            aria-valuetext={`${percent}% of the way from the earlier plan to the revised plan`}
            onChange={(event) => {
              onProgress(Number(event.target.value) / 100);
            }}
          />
          <ViewButton
            label="After"
            pressed={view === "after"}
            onClick={() => onView("after")}
          />
        </div>
        <button
          type="button"
          className="plan-view-toggle h-7 rounded-[6px] px-2.5 text-[12px] font-medium"
          style={{
            background: playing ? "var(--accent)" : color.field,
            color: playing ? "var(--surface)" : color.ink,
          }}
          aria-pressed={playing}
          onClick={onPlay}
        >
          {playing ? "Playing" : "Play change"}
        </button>
        <a
          href="/experiments/workflow-canvas"
          className="focus-ring inline-flex h-7 items-center rounded-[6px] px-2.5 text-[12px] font-medium"
          style={{ background: color.field, color: color.ink }}
          aria-label="Back to the canvas"
        >
          Back
        </a>
      </div>
    </div>
  );
}

function ViewButton({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="plan-view-toggle h-7 rounded-[6px] px-2.5 text-[12px] font-medium"
      style={{
        background: pressed ? "var(--accent)" : color.field,
        color: pressed ? "var(--surface)" : color.ink,
      }}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
