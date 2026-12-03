import { CLASSIFY_STEP_ID, SEED_CONDITION, SEED_EMAIL, TRIGGER } from "./data";
import { defaultNodeAutonomy, getNodeType } from "./node-types";
import { idleRun, type Run } from "./run-machine";
import {
  CONDITION_DEFAULT_WIDTH,
  TRIGGER_DEFAULT_WIDTH,
  type ActionNode,
  type ConditionNode,
  type ConditionRow,
  type Flow,
  type TriggerNode,
} from "./types";

/** Query value for `?state=`. Opens the revised plan, ready to screenshot. */
export const PLAN_CHANGED_STATE = "plan-changed";

export const PLAN_CHANGE_LINK_LABEL = "See a plan change";

// [DENYS: the reason in the "Plan changed:" caption.]
export const PLAN_CHANGE_REASON =
  "Don't email her yet. Look her up first.";

export const PLAN_LOOKUP_ID = "plan-lookup";

export const PLAN_CHANGED_NOTE = "Was lifetime value over 5,000";

export type PlanView = "before" | "after";

export type PlanDiffKind = "added" | "removed" | "changed";

export type PlanDiff = {
  id: string;
  kind: PlanDiffKind;
  note?: string;
};

/**
 * Revision colours. Green, red, and blue mark added, removed, and changed.
 * They are not the type tints, and they are not the accent.
 */
export const planDiffTone = {
  added: { wash: "#E3F6EA", ink: "#166534", line: "#15803D", label: "Added" },
  removed: { wash: "#FDE8E8", ink: "#991B1B", line: "#DC2626", label: "Removed" },
  changed: { wash: "#E8EEF9", ink: "#1E40AF", line: "#2563EB", label: "Changed" },
} as const;

export function isPlanChangedState(value: string | null): boolean {
  return value === PLAN_CHANGED_STATE;
}

export function readPlanView(value: string | null): PlanView {
  return value === "before" ? "before" : "after";
}

export function planChangedCaption(
  reason: string = PLAN_CHANGE_REASON,
): string {
  return `Plan changed: ${reason}`;
}

export function planChangeHref(view: PlanView = "after"): string {
  const params = new URLSearchParams();
  params.set("state", PLAN_CHANGED_STATE);
  if (view === "before") {
    params.set("compare", "before");
  }
  return `/experiments/workflow-canvas?${params.toString()}`;
}

export function applyPlanView(params: URLSearchParams, view: PlanView): void {
  params.set("state", PLAN_CHANGED_STATE);
  if (view === "before") {
    params.set("compare", "before");
  } else {
    params.delete("compare");
  }
}

export function planDiffs(view: PlanView): PlanDiff[] {
  if (view === "before") {
    return [];
  }
  return [
    {
      id: SEED_CONDITION.id,
      kind: "changed",
      note: PLAN_CHANGED_NOTE,
    },
    { id: PLAN_LOOKUP_ID, kind: "added" },
    { id: SEED_EMAIL.id, kind: "removed" },
  ];
}

/** Idle run that keeps the built-in classify step off this comparison. */
export function planReviewRun(): Run {
  return {
    ...idleRun,
    nodeStates: { [CLASSIFY_STEP_ID]: "skipped" },
  };
}

function triggerNode(): TriggerNode {
  return {
    id: "trigger",
    title: TRIGGER.title,
    description: TRIGGER.description,
    width: TRIGGER_DEFAULT_WIDTH,
  };
}

function conditionNode(rows: ConditionRow[]): ConditionNode {
  return {
    id: SEED_CONDITION.id,
    conjunction: SEED_CONDITION.conjunction,
    width: CONDITION_DEFAULT_WIDTH,
    rows: rows.map((row) => ({ ...row })),
  };
}

function actionNode(
  id: string,
  nodeTypeId: string,
  credentialId?: string,
): ActionNode {
  const definition = getNodeType(nodeTypeId);
  const node: ActionNode = {
    id,
    kind: "action",
    nodeTypeId,
    title: definition?.title ?? nodeTypeId,
    subtitle: definition?.subtitle ?? "",
    width: CONDITION_DEFAULT_WIDTH,
    autonomy: defaultNodeAutonomy(nodeTypeId),
  };
  if (credentialId) {
    node.credentialId = credentialId;
  }
  return node;
}

function originalRows(): ConditionRow[] {
  return SEED_CONDITION.rows.map((row) => ({ ...row }));
}

function revisedRows(): ConditionRow[] {
  const channel = SEED_CONDITION.rows[0];
  return [
    { ...channel },
    {
      id: "seed-row-2",
      source: "ticket",
      field: "priority",
      operator: "is",
      value: "high",
    },
  ];
}

function emailNode(): ActionNode {
  return actionNode(
    SEED_EMAIL.id,
    SEED_EMAIL.nodeTypeId,
    SEED_EMAIL.credentialId,
  );
}

function lookupNode(): ActionNode {
  return actionNode(PLAN_LOOKUP_ID, "look-up-customer");
}

/**
 * Before is the seeded plan. After is that plan with the condition tightened,
 * a customer lookup added, and the email held back. The removed step stays
 * in the after list so one screen shows every kind of change.
 */
export function planFlow(view: PlanView): Flow {
  const trigger = triggerNode();
  if (view === "before") {
    return {
      trigger,
      steps: [conditionNode(originalRows()), emailNode()],
    };
  }
  return {
    trigger,
    steps: [
      conditionNode(revisedRows()),
      lookupNode(),
      emailNode(),
    ],
  };
}
