import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { CLASSIFY_STEP_ID } from "./data";
import {
  ACTION_MS,
  CONDITION_MS,
  TRIGGER_MS,
  classifyStreamDurationMs,
  idleRun,
  type Run,
} from "./run-machine";
import {
  buildRunTimeline,
  nudgeTimeline,
  replayMoment,
  segmentAtTime,
  type RunTimeline,
} from "./run-timeline";
import type { Flow } from "./types";

function flow(): Flow {
  return {
    trigger: {
      id: "trigger",
      title: "New ticket received",
      description: "Runs when a ticket arrives",
      width: 440,
    },
    steps: [
      {
        id: "cond",
        conjunction: "and",
        width: 440,
        rows: [],
      },
      {
        id: "email",
        kind: "action",
        nodeTypeId: "send-email",
        title: "Send email",
        subtitle: "Sends a message",
        width: 440,
        autonomy: "ask",
      },
    ],
  };
}

function baseRun(patch: Partial<Run>): Run {
  return {
    ...idleRun,
    phase: "done",
    nodeStates: {
      trigger: "done",
      cond: "passed",
      email: "done",
      [CLASSIFY_STEP_ID]: "done",
    },
    outputs: {
      trigger: "Ticket #4821 received",
      cond: "Condition met",
      email: "Email sent",
      [CLASSIFY_STEP_ID]: "Classified as Billing dispute · confirmed by you",
    },
    elapsed: {
      trigger: TRIGGER_MS,
      cond: CONDITION_MS,
      email: 2400,
      [CLASSIFY_STEP_ID]: 1800,
    },
    ...patch,
  };
}

function requireTimeline(run: Run): RunTimeline {
  const timeline = buildRunTimeline(flow(), run);
  assert.ok(timeline);
  return timeline;
}

describe("buildRunTimeline", () => {
  test("uses the duration the run recorded for each step", () => {
    const timeline = requireTimeline(baseRun({}));
    assert.deepEqual(
      timeline.segments.map((segment) => [segment.id, segment.durationMs, segment.simulated]),
      [
        ["trigger", TRIGGER_MS, false],
        ["cond", CONDITION_MS, false],
        ["email", 2400, false],
        [CLASSIFY_STEP_ID, 1800, false],
      ],
    );
    assert.equal(
      timeline.totalMs,
      TRIGGER_MS + CONDITION_MS + 2400 + 1800,
    );
    assert.equal(timeline.segments[0]?.label, "New ticket received");
    assert.equal(timeline.segments[2]?.label, "Send email");
    assert.equal(timeline.segments[3]?.label, "Classify intent");
  });

  test("a missing duration uses the time that step would have waited", () => {
    const timeline = requireTimeline(
      baseRun({
        elapsed: {
          trigger: TRIGGER_MS,
          email: ACTION_MS,
        },
      }),
    );
    const condition = timeline.segments.find((segment) => segment.id === "cond");
    const classify = timeline.segments.find(
      (segment) => segment.id === CLASSIFY_STEP_ID,
    );
    assert.equal(condition?.simulated, true);
    assert.equal(condition?.durationMs, CONDITION_MS);
    assert.equal(classify?.simulated, true);
    assert.equal(classify?.durationMs, classifyStreamDurationMs());
    const trigger = timeline.segments.find((segment) => segment.id === "trigger");
    assert.equal(trigger?.simulated, false);
    assert.equal(trigger?.durationMs, TRIGGER_MS);
  });

  test("a stopped run keeps the failed step and leaves later steps off the bar", () => {
    const timeline = requireTimeline(
      baseRun({
        phase: "failed",
        nodeStates: {
          trigger: "done",
          cond: "passed",
          email: "failed",
          [CLASSIFY_STEP_ID]: "pending",
        },
        outputs: {
          trigger: "Ticket #4821 received",
          cond: "Condition met",
        },
        elapsed: {
          trigger: TRIGGER_MS,
          cond: CONDITION_MS,
          email: ACTION_MS,
        },
        failure: { id: "email", message: "The mailbox didn't answer." },
        resultText: undefined,
      }),
    );
    assert.deepEqual(
      timeline.segments.map((segment) => segment.id),
      ["trigger", "cond", "email"],
    );
    assert.equal(timeline.segments[2]?.failureMessage, "The mailbox didn't answer.");
    assert.equal(timeline.segments[2]?.state, "failed");
  });

  test("a step that was skipped without running is not a segment", () => {
    const timeline = requireTimeline(
      baseRun({
        nodeStates: {
          trigger: "done",
          cond: "skipped",
          email: "skipped",
          [CLASSIFY_STEP_ID]: "skipped",
        },
        outputs: {
          trigger: "Ticket #4821 received",
          cond: "Condition not met",
        },
        elapsed: {
          trigger: TRIGGER_MS,
          cond: CONDITION_MS,
        },
      }),
    );
    assert.deepEqual(
      timeline.segments.map((segment) => segment.id),
      ["trigger", "cond"],
    );
  });

  test("an unfinished run has no timeline", () => {
    assert.equal(buildRunTimeline(flow(), idleRun), null);
    assert.equal(
      buildRunTimeline(flow(), baseRun({ phase: "running" })),
      null,
    );
    assert.equal(
      buildRunTimeline(flow(), baseRun({ phase: "awaiting-decision" })),
      null,
    );
  });
});

describe("replay", () => {
  test("the playhead selects the step that was running, and later results stay hidden", () => {
    const timeline = requireTimeline(baseRun({}));
    const early = replayMoment(flow(), baseRun({}), timeline, TRIGGER_MS - 1);
    assert.equal(early.activeId, "trigger");
    assert.equal(early.outputs.trigger, "Ticket #4821 received");
    assert.equal(early.nodeStates.cond, "pending");
    assert.equal(early.outputs.cond, undefined);
    assert.equal(early.nodeStates.email, "pending");

    const atCondition = replayMoment(flow(), baseRun({}), timeline, TRIGGER_MS);
    assert.equal(atCondition.activeId, "cond");
    assert.equal(atCondition.nodeStates.trigger, "done");
    assert.equal(atCondition.outputs.cond, "Condition met");
    assert.equal(atCondition.nodeStates.email, "pending");

    const atEnd = segmentAtTime(timeline, timeline.totalMs);
    assert.equal(atEnd.id, CLASSIFY_STEP_ID);
  });

  test("skipped steps appear only after the step that skipped them has finished", () => {
    const run = baseRun({
      nodeStates: {
        trigger: "done",
        cond: "skipped",
        email: "skipped",
        [CLASSIFY_STEP_ID]: "skipped",
      },
      outputs: {
        trigger: "Ticket #4821 received",
        cond: "Condition not met",
      },
      elapsed: {
        trigger: TRIGGER_MS,
        cond: CONDITION_MS,
      },
    });
    const timeline = requireTimeline(run);
    const during = replayMoment(flow(), run, timeline, TRIGGER_MS);
    assert.equal(during.activeId, "cond");
    assert.equal(during.nodeStates.email, "pending");
    assert.equal(during.nodeStates[CLASSIFY_STEP_ID], "pending");

    const after = replayMoment(
      flow(),
      run,
      timeline,
      TRIGGER_MS + CONDITION_MS,
    );
    assert.equal(after.nodeStates.cond, "skipped");
    assert.equal(after.nodeStates.email, "skipped");
    assert.equal(after.nodeStates[CLASSIFY_STEP_ID], "skipped");
  });

  test("arrow keys move one step at a time", () => {
    const timeline = requireTimeline(baseRun({}));
    assert.equal(nudgeTimeline(timeline, 0, "forward"), TRIGGER_MS);
    assert.equal(nudgeTimeline(timeline, TRIGGER_MS + 20, "back"), TRIGGER_MS);
    assert.equal(nudgeTimeline(timeline, TRIGGER_MS, "back"), 0);
    assert.equal(nudgeTimeline(timeline, timeline.totalMs, "back"), timeline.segments[3]?.startMs);
    assert.equal(
      nudgeTimeline(timeline, timeline.segments[3]?.startMs ?? 0, "forward"),
      timeline.totalMs,
    );
    assert.equal(nudgeTimeline(timeline, 0, "back"), 0);
  });
});
