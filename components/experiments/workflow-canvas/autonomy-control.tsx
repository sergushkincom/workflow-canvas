"use client";

import {
  ASK_BELOW_MAX,
  ASK_BELOW_MIN,
  STEP_CONFIDENCE,
} from "@/lib/experiments/workflow-canvas/autonomy";
import { color } from "@/lib/experiments/workflow-canvas/tokens";
import type { AskCoverage } from "@/lib/experiments/workflow-canvas/types";

const ASK_COVERAGE: { id: AskCoverage; label: string }[] = [
  { id: "none", label: "None" },
  { id: "some", label: "Some" },
  { id: "all", label: "All" },
];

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

type ActionAskControlProps = {
  value: AskCoverage;
  disabled?: boolean;
  onChange: (value: AskCoverage) => void;
};

export function ActionAskControl({
  value,
  disabled = false,
  onChange,
}: ActionAskControlProps) {
  return (
    <div
      className="flex h-7 shrink-0 items-center gap-2"
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      {/* [DENYS: the short label beside none / some / all] */}
      <span
        id="action-ask-label"
        className="text-[12px] font-medium whitespace-nowrap"
        style={{ color: color.muted }}
      >
        Action steps
      </span>
      <div
        role="radiogroup"
        aria-labelledby="action-ask-label"
        className="flex h-7 items-center rounded-[6px] p-0.5"
        style={{ background: color.field }}
        onKeyDown={(event) => {
          if (disabled) {
            return;
          }
          const index = ASK_COVERAGE.findIndex((option) => option.id === value);
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            onChange(ASK_COVERAGE[(index + 1) % ASK_COVERAGE.length].id);
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            onChange(
              ASK_COVERAGE[
                (index - 1 + ASK_COVERAGE.length) % ASK_COVERAGE.length
              ].id,
            );
          }
        }}
      >
        {ASK_COVERAGE.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              className="focus-ring h-6 rounded-[4px] px-2 text-[12px] font-medium outline-none"
              style={{
                background: selected ? color.surface : "transparent",
                color: selected ? color.ink : color.muted,
                boxShadow: selected
                  ? `0 0 0 1px ${color.border}`
                  : undefined,
              }}
              onClick={() => onChange(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
