import {
  AUTONOMY_LABEL,
  type Autonomy,
} from "@/lib/experiments/workflow-canvas/autonomy";
import { accent, color } from "@/lib/experiments/workflow-canvas/tokens";

const HINT: Record<Autonomy, string> = {
  alone: "This step runs on its own",
  ask: "This step waits for you",
};

export function AutonomyBadge({
  mode,
  onToggle,
}: {
  mode: Autonomy;
  onToggle?: () => void;
}) {
  const asking = mode === "ask";
  const className =
    "autonomy-badge inline-flex shrink-0 items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium";
  const style = {
    background: asking
      ? "color-mix(in srgb, var(--accent) 12%, var(--surface))"
      : color.field,
    color: asking ? accent : color.muted,
  };

  if (!onToggle) {
    return (
      <span
        className={className}
        data-autonomy={mode}
        title={HINT[mode]}
        style={style}
      >
        {AUTONOMY_LABEL[mode]}
      </span>
    );
  }

  const next: Autonomy = mode === "ask" ? "alone" : "ask";
  return (
    <button
      type="button"
      className={`${className} focus-ring cursor-pointer outline-none`}
      data-autonomy={mode}
      aria-pressed={asking}
      title={`Switch to ${AUTONOMY_LABEL[next]}`}
      style={style}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
    >
      {AUTONOMY_LABEL[mode]}
    </button>
  );
}
