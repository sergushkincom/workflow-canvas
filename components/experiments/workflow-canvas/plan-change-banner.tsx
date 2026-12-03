"use client";

import {
  planChangedCaption,
  type PlanView,
} from "@/lib/experiments/workflow-canvas/plan-change";
import { color } from "@/lib/experiments/workflow-canvas/tokens";

type PlanChangeBannerProps = {
  view: PlanView;
  onView: (view: PlanView) => void;
};

export function PlanChangeBanner({ view, onView }: PlanChangeBannerProps) {
  const caption = planChangedCaption();
  const showing =
    view === "after" ? "Showing what changed" : "Showing the earlier plan";

  return (
    <div
      role="region"
      aria-label="Plan change"
      data-plan-view={view}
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
      <div className="flex shrink-0 items-center gap-2">
        <div
          role="group"
          aria-label="Compare before and after"
          className="flex items-center gap-1"
        >
          <ViewButton
            label="Before"
            pressed={view === "before"}
            onClick={() => onView("before")}
          />
          <ViewButton
            label="After"
            pressed={view === "after"}
            onClick={() => onView("after")}
          />
        </div>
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
