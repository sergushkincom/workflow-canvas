import {
  AUTONOMY_LABEL,
  type Autonomy,
} from "@/lib/experiments/workflow-canvas/autonomy";
import { accent, color } from "@/lib/experiments/workflow-canvas/tokens";

const HINT: Record<Autonomy, string> = {
  alone: "This step runs on its own",
  ask: "This step waits for you",
};

export function AutonomyBadge({ mode }: { mode: Autonomy }) {
  const asking = mode === "ask";

  return (
    <span
      className="autonomy-badge inline-flex shrink-0 items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium"
      data-autonomy={mode}
      title={HINT[mode]}
      style={{
        background: asking
          ? "color-mix(in srgb, var(--accent) 12%, white)"
          : color.field,
        color: asking ? accent : color.muted,
      }}
    >
      {AUTONOMY_LABEL[mode]}
    </span>
  );
}
