import { CLASSIFY_STEP_ID } from "./data";
import {
  ACTION_MS,
  CONDITION_MS,
  TRIGGER_MS,
  classifyStreamDurationMs,
  orderedRunIds,
  type NodeRunState,
  type Run,
} from "./run-machine";
import {
  isActionNode,
  isConditionNode,
  stepDisplayName,
  triggerDisplayName,
  type Flow,
} from "./types";

/**
 * A finished or stopped test run, laid out by how long each step took.
 *
 * `elapsed` on the run is the duration the driver stored. A positive value
 * is used as-is, including time a person spent on an approval. A missing or
 * non-positive value is treated as no timing and replaced with the duration
 * that step would have waited in the driver: trigger, condition, action, or
 * the classify stream.
 */
export type TimelineKind = "trigger" | "condition" | "action" | "ai";

export type TimelineSegment = {
  id: string;
  label: string;
  kind: TimelineKind;
  startMs: number;
  durationMs: number;
  /** True when this bar uses the driver's wait, not a stored elapsed time. */
  simulated: boolean;
  state: Extract<NodeRunState, "done" | "passed" | "skipped" | "failed">;
  output?: string;
  failureMessage?: string;
};

export type RunTimeline = {
  segments: TimelineSegment[];
  totalMs: number;
};

export type ReplayMoment = {
  timeMs: number;
  activeId: string;
  nodeStates: Record<string, NodeRunState>;
  outputs: Record<string, string>;
  elapsed: Record<string, number>;
  result: string;
};

export function nominalStepDurationMs(flow: Flow, id: string): number {
  if (id === "trigger") {
    return TRIGGER_MS;
  }
  if (id === CLASSIFY_STEP_ID) {
    return classifyStreamDurationMs();
  }
  const node = flow.steps.find((step) => step.id === id);
  if (node && isConditionNode(node)) {
    return CONDITION_MS;
  }
  if (node && isActionNode(node)) {
    return ACTION_MS;
  }
  return ACTION_MS;
}

function stepKind(flow: Flow, id: string): { label: string; kind: TimelineKind } {
  if (id === "trigger") {
    return { label: triggerDisplayName(flow.trigger), kind: "trigger" };
  }
  if (id === CLASSIFY_STEP_ID) {
    return { label: "Classify intent", kind: "ai" };
  }
  const node = flow.steps.find((step) => step.id === id);
  if (node && isConditionNode(node)) {
    return { label: stepDisplayName(node), kind: "condition" };
  }
  if (node && isActionNode(node)) {
    return { label: stepDisplayName(node), kind: "action" };
  }
  return { label: "Step", kind: "action" };
}

function recordedMs(run: Run, id: string): number | null {
  const value = run.elapsed[id];
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

export function buildRunTimeline(flow: Flow, run: Run): RunTimeline | null {
  if (run.phase !== "done" && run.phase !== "failed") {
    return null;
  }

  const segments: TimelineSegment[] = [];
  let cursor = 0;
  for (const id of orderedRunIds(flow)) {
    const state = run.nodeStates[id];
    if (
      state !== "done" &&
      state !== "passed" &&
      state !== "failed" &&
      state !== "skipped"
    ) {
      continue;
    }
    if (state === "skipped" && run.elapsed[id] == null) {
      continue;
    }
    const recorded = recordedMs(run, id);
    const simulated = recorded == null;
    const durationMs = recorded ?? nominalStepDurationMs(flow, id);
    const described = stepKind(flow, id);
    segments.push({
      id,
      label: described.label,
      kind: described.kind,
      startMs: cursor,
      durationMs,
      simulated,
      state,
      output: run.outputs[id],
      failureMessage:
        run.failure?.id === id ? run.failure.message : undefined,
    });
    cursor += durationMs;
  }

  if (segments.length === 0) {
    return null;
  }
  return { segments, totalMs: cursor };
}

function clampTime(timeline: RunTimeline, timeMs: number): number {
  if (!Number.isFinite(timeMs) || timeMs <= 0) {
    return 0;
  }
  if (timeMs >= timeline.totalMs) {
    return timeline.totalMs;
  }
  return timeMs;
}

/** The step that was running at `timeMs`. The end of the run stays on the last step. */
export function segmentAtTime(
  timeline: RunTimeline,
  timeMs: number,
): TimelineSegment {
  const time = clampTime(timeline, timeMs);
  const last = timeline.segments[timeline.segments.length - 1];
  if (time >= timeline.totalMs) {
    return last;
  }
  for (const segment of timeline.segments) {
    const end = segment.startMs + segment.durationMs;
    if (time >= segment.startMs && time < end) {
      return segment;
    }
  }
  return last;
}

export function segmentResult(segment: TimelineSegment): string {
  return segment.failureMessage ?? segment.output ?? segment.label;
}

/**
 * Arrow keys move between steps. Back from the end lands on the last step,
 * then on the one before it. Forward from a step lands on the next, and
 * forward from the last step returns to the end of the run.
 */
export function nudgeTimeline(
  timeline: RunTimeline,
  timeMs: number,
  direction: "back" | "forward",
): number {
  const time = clampTime(timeline, timeMs);
  const active = segmentAtTime(timeline, time);
  const index = timeline.segments.findIndex((segment) => segment.id === active.id);

  if (direction === "forward") {
    if (time >= timeline.totalMs) {
      return timeline.totalMs;
    }
    const next = timeline.segments[index + 1];
    return next ? next.startMs : timeline.totalMs;
  }

  if (time >= timeline.totalMs) {
    return active.startMs;
  }
  if (time > active.startMs) {
    return active.startMs;
  }
  const previous = timeline.segments[index - 1];
  return previous ? previous.startMs : 0;
}

/**
 * Canvas state at `timeMs`. Steps that have not started yet read as pending.
 * The step under the playhead keeps the result it produced. Steps the run
 * skipped without a duration stay pending until the step that skipped them
 * has finished.
 */
export function replayMoment(
  flow: Flow,
  run: Run,
  timeline: RunTimeline,
  timeMs: number,
): ReplayMoment {
  const time = clampTime(timeline, timeMs);
  const active = segmentAtTime(timeline, time);
  const byId = new Map(timeline.segments.map((segment) => [segment.id, segment]));
  const ordered = orderedRunIds(flow);
  const nodeStates: Record<string, NodeRunState> = {};
  const outputs: Record<string, string> = {};
  const elapsed: Record<string, number> = {};

  for (const id of ordered) {
    const segment = byId.get(id);
    if (segment && time >= segment.startMs) {
      nodeStates[id] = segment.state;
      if (segment.output) {
        outputs[id] = segment.output;
      }
      elapsed[id] = segment.durationMs;
      continue;
    }
    nodeStates[id] = "pending";
  }

  for (const id of ordered) {
    if (byId.has(id) || run.nodeStates[id] !== "skipped") {
      continue;
    }
    const index = ordered.indexOf(id);
    let cause: TimelineSegment | undefined;
    for (let earlier = index - 1; earlier >= 0; earlier -= 1) {
      const segment = byId.get(ordered[earlier]);
      if (segment) {
        cause = segment;
        break;
      }
    }
    if (cause && time >= cause.startMs + cause.durationMs) {
      nodeStates[id] = "skipped";
    }
  }

  return {
    timeMs: time,
    activeId: active.id,
    nodeStates,
    outputs,
    elapsed,
    result: segmentResult(active),
  };
}
