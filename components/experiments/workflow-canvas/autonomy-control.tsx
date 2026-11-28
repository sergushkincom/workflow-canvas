"use client";

import {
  ASK_BELOW_MAX,
  ASK_BELOW_MIN,
  STEP_CONFIDENCE,
} from "@/lib/experiments/workflow-canvas/autonomy";
import { color } from "@/lib/experiments/workflow-canvas/tokens";

type AutonomyControlProps = {
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
};

export function AutonomyControl({
  value,
  disabled = false,
  onChange,
}: AutonomyControlProps) {
  return (
    <div className="flex h-7 shrink-0 items-center gap-2">
      <label
        htmlFor="ask-below"
        className="text-[12px] font-medium whitespace-nowrap"
        style={{ color: color.muted }}
      >
        Ask me below
      </label>
      <input
        id="ask-below"
        className="autonomy-slider"
        type="range"
        min={ASK_BELOW_MIN}
        max={ASK_BELOW_MAX}
        step={1}
        value={value}
        disabled={disabled}
        aria-valuemin={ASK_BELOW_MIN}
        aria-valuemax={ASK_BELOW_MAX}
        aria-valuenow={value}
        aria-valuetext={`${value} percent`}
        aria-describedby="ask-below-hint"
        onChange={(event) => {
          const next = Number(event.currentTarget.value);
          if (Number.isInteger(next)) {
            onChange(next);
          }
        }}
      />
      <span
        className="w-9 text-right text-[12px] font-medium tabular-nums"
        style={{ color: color.ink }}
        aria-hidden
      >
        {value}%
      </span>
      <span id="ask-below-hint" className="sr-only">
        The classify step reaches {STEP_CONFIDENCE} percent on this ticket.
        Under this line it waits for you. At or above it, the step decides.
      </span>
    </div>
  );
}
