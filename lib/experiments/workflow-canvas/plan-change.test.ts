import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { CLASSIFY_STEP_ID, SEED_CONDITION, SEED_EMAIL } from "./data";
import {
  PLAN_CHANGED_NOTE,
  PLAN_CHANGED_STATE,
  PLAN_CHANGE_LINK_LABEL,
  PLAN_CHANGE_REASON,
  PLAN_LOOKUP_ID,
  applyPlanProgress,
  applyPlanView,
  isPlanChangedState,
  planBannerView,
  planChangeHref,
  planChangedCaption,
  planDiffs,
  planDiffsForMorph,
  planFlow,
  planMorph,
  planReviewRun,
  planRewriteRows,
  planViewFromProgress,
  readPlanProgress,
  readPlanView,
} from "./plan-change";
import { isActionNode, isConditionNode } from "./types";

describe("plan change", () => {
  test("the caption names the reason", () => {
    assert.equal(
      planChangedCaption(),
      `Plan changed: ${PLAN_CHANGE_REASON}`,
    );
    assert.equal(planChangedCaption("Hold the email"), "Plan changed: Hold the email");
  });

  test("the deep link is a state query", () => {
    assert.equal(isPlanChangedState(PLAN_CHANGED_STATE), true);
    assert.equal(isPlanChangedState("done"), false);
    assert.equal(isPlanChangedState("plan-change"), false);
    assert.equal(isPlanChangedState(null), false);
    assert.equal(readPlanView(null), "after");
    assert.equal(readPlanView("after"), "after");
    assert.equal(readPlanView("before"), "before");
    assert.equal(readPlanView("side"), "after");
    assert.equal(
      planChangeHref(),
      "/experiments/workflow-canvas?state=plan-changed",
    );
    assert.equal(
      planChangeHref("before"),
      "/experiments/workflow-canvas?state=plan-changed&compare=before",
    );
    assert.equal(PLAN_CHANGE_LINK_LABEL, "See a plan change");
  });

  test("compare updates the query without dropping other params", () => {
    const params = new URLSearchParams("still=5");
    applyPlanView(params, "before");
    assert.equal(params.get("state"), "plan-changed");
    assert.equal(params.get("compare"), "before");
    assert.equal(params.get("still"), "5");
    applyPlanView(params, "after");
    assert.equal(params.get("compare"), null);
    assert.equal(params.get("still"), "5");
  });

  test("slider progress can live in the query", () => {
    assert.equal(readPlanProgress(null, null), 1);
    assert.equal(readPlanProgress("before", null), 0);
    assert.equal(readPlanProgress("before", "0.40"), 0.4);
    assert.equal(readPlanProgress(null, "1.4"), 1);
    assert.equal(readPlanProgress(null, "nope"), 1);
    assert.equal(planViewFromProgress(0.2), "before");
    assert.equal(planViewFromProgress(0.8), "after");
    assert.equal(planBannerView(0), "before");
    assert.equal(planBannerView(0.4), "changing");
    assert.equal(planBannerView(1), "after");

    const params = new URLSearchParams("still=5&compare=before");
    applyPlanProgress(params, 0.42);
    assert.equal(params.get("state"), "plan-changed");
    assert.equal(params.get("progress"), "0.42");
    assert.equal(params.get("compare"), null);
    assert.equal(params.get("still"), "5");
    applyPlanProgress(params, 0);
    assert.equal(params.get("compare"), "before");
    assert.equal(params.get("progress"), null);
    applyPlanProgress(params, 1);
    assert.equal(params.get("compare"), null);
    assert.equal(params.get("progress"), null);
  });

  test("the rebuild rewrites, removes, then grows the new step", () => {
    const start = planMorph(0);
    assert.equal(start.rewrite, 0);
    assert.equal(start.added, 0);
    assert.equal(start.removed, 0);
    assert.equal(start.marks, false);

    const rewriting = planMorph(0.18);
    assert.ok(rewriting.rewrite > 0 && rewriting.rewrite < 1);
    assert.equal(rewriting.added, 0);

    const removing = planMorph(0.5);
    assert.equal(removing.rewrite, 1);
    assert.ok(removing.removed > 0 && removing.removed < 1);
    assert.ok(removing.added > 0 && removing.added < 1);

    const growing = planMorph(0.7);
    assert.ok(growing.added > 0 && growing.added < 1);
    assert.equal(growing.settle, 0);

    const end = planMorph(1);
    assert.equal(end.rewrite, 1);
    assert.equal(end.added, 1);
    assert.equal(end.removed, 1);
    assert.equal(end.settle, 1);
    assert.equal(end.marks, true);

    const snapped = planMorph(0.7, true);
    assert.equal(snapped.rewrite, 1);
    assert.equal(snapped.added, 1);
    assert.equal(snapped.marks, true);
    assert.equal(planMorph(0.2, true).marks, false);

    const rows = planRewriteRows();
    assert.equal(rows.from.field, "lifetime-value");
    assert.equal(rows.to.field, "priority");
    assert.deepEqual(
      planDiffsForMorph(planMorph(0)).map((diff) => diff.kind),
      [],
    );
    assert.deepEqual(
      planDiffsForMorph(planMorph(1)).map((diff) => diff.kind),
      ["changed", "added", "removed"],
    );
  });

  test("before is the original plan and after shows each kind of change", () => {
    const before = planFlow("before");
    const after = planFlow("after");

    assert.equal(before.trigger.title, after.trigger.title);
    assert.deepEqual(
      before.steps.map((step) => step.id),
      [SEED_CONDITION.id, SEED_EMAIL.id],
    );
    assert.deepEqual(
      after.steps.map((step) => step.id),
      [SEED_CONDITION.id, PLAN_LOOKUP_ID, SEED_EMAIL.id],
    );

    const beforeCondition = before.steps[0];
    const afterCondition = after.steps[0];
    assert.ok(beforeCondition && isConditionNode(beforeCondition));
    assert.ok(afterCondition && isConditionNode(afterCondition));
    assert.equal(beforeCondition.rows[1]?.field, "lifetime-value");
    assert.equal(afterCondition.rows[1]?.field, "priority");
    assert.equal(afterCondition.rows[1]?.value, "high");
    assert.equal(beforeCondition.rows[0]?.field, afterCondition.rows[0]?.field);

    const lookup = after.steps[1];
    assert.ok(lookup && isActionNode(lookup));
    assert.equal(lookup.nodeTypeId, "look-up-customer");

    const removed = after.steps[2];
    assert.ok(removed && isActionNode(removed));
    assert.equal(removed.nodeTypeId, "send-email");
    assert.equal(removed.credentialId, SEED_EMAIL.credentialId);

    assert.deepEqual(planDiffs("before"), []);
    assert.deepEqual(
      planDiffs("after").map((diff) => [diff.id, diff.kind]),
      [
        [SEED_CONDITION.id, "changed"],
        [PLAN_LOOKUP_ID, "added"],
        [SEED_EMAIL.id, "removed"],
      ],
    );
    assert.equal(planDiffs("after")[0]?.note, PLAN_CHANGED_NOTE);

    for (const diff of planDiffs("after")) {
      assert.ok(after.steps.some((step) => step.id === diff.id));
    }
  });

  test("the review opens still, with the classify step hidden", () => {
    const run = planReviewRun();
    assert.equal(run.phase, "idle");
    assert.equal(run.nodeStates[CLASSIFY_STEP_ID], "skipped");
  });
});
