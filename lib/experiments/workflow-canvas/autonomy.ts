/** Confidence the classify step reaches on the sample ticket. */
export const STEP_CONFIDENCE = 62;

/**
 * Ask a person when that confidence is under this percent.
 * 80 keeps the demo waiting: 62 is under the line.
 */
export const DEFAULT_ASK_BELOW = 80;

export const ASK_BELOW_MIN = 0;
export const ASK_BELOW_MAX = 100;

export type Autonomy = "alone" | "ask";

export const AUTONOMY_LABEL: Record<Autonomy, string> = {
  alone: "Runs alone",
  ask: "Asks you",
};

/** Under the line the step waits. At or above it, the step decides. */
export function autonomyFor(
  askBelow: number,
  confidence = STEP_CONFIDENCE,
): Autonomy {
  return confidence < askBelow ? "ask" : "alone";
}

/** A share-link value. `null` when the field is present but not a whole percent from 0 to 100. */
export function readAskBelow(value: unknown): number | null {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < ASK_BELOW_MIN ||
    value > ASK_BELOW_MAX
  ) {
    return null;
  }
  return value;
}
