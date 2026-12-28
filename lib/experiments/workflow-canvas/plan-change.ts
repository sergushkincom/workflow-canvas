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

/** Banner state while the slider is between the two plans. */
export type PlanBannerView = PlanView | "changing";

export type PlanDiffKind = "added" | "removed" | "changed";

/** How far the rebuild has gone. 0 is the earlier plan, 1 is the revised one. */
export type PlanMorph = {
  progress: number;
  rewrite: number;
  added: number;
  removed: number;
  settle: number;
  marks: boolean;
};

const REWRITE_START = 0.04;
const REWRITE_END = 0.32;
const REMOVE_START = 0.26;
const REMOVE_END = 0.62;
const ADD_START = 0.32;
const ADD_END = 0.74;
const SETTLE_START = 0.76;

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

export function clampPlanProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.min(1, Math.max(0, value));
}

export function readPlanProgress(
  compare: string | null,
  progress: string | null,
): number {
  if (progress != null && progress !== "") {
    const parsed = Number(progress);
    if (Number.isFinite(parsed)) {
      return clampPlanProgress(parsed);
    }
  }
  return readPlanView(compare) === "before" ? 0 : 1;
}

export function planViewFromProgress(progress: number): PlanView {
  return clampPlanProgress(progress) < 0.5 ? "before" : "after";
}

export function planBannerView(progress: number): PlanBannerView {
  const value = clampPlanProgress(progress);
  if (value <= 0) {
    return "before";
  }
  if (value >= 1) {
    return "after";
  }
  return "changing";
}

function windowAmount(progress: number, start: number, end: number): number {
  if (progress <= start) {
    return 0;
  }
  if (progress >= end) {
    return 1;
  }
  return (progress - start) / (end - start);
}

/**
 * Slider amounts for the rebuild. Reduced motion snaps to the nearer plan
 * so Before / After stays an instant switch.
 */
export function planMorph(
  progress: number,
  reducedMotion = false,
): PlanMorph {
  const value = clampPlanProgress(progress);
  if (reducedMotion) {
    const after = value >= 0.5;
    return {
      progress: value,
      rewrite: after ? 1 : 0,
      added: after ? 1 : 0,
      removed: after ? 1 : 0,
      settle: after ? 1 : 0,
      marks: after,
    };
  }
  return {
    progress: value,
    rewrite: windowAmount(value, REWRITE_START, REWRITE_END),
    added: windowAmount(value, ADD_START, ADD_END),
    removed: windowAmount(value, REMOVE_START, REMOVE_END),
    settle: windowAmount(value, SETTLE_START, 1),
    marks: value >= SETTLE_START,
  };
}

export function formatPlanProgress(progress: number): string {
  return clampPlanProgress(progress).toFixed(2);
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
  applyPlanProgress(params, view === "before" ? 0 : 1);
}

export function applyPlanProgress(
  params: URLSearchParams,
  progress: number,
): void {
  const value = clampPlanProgress(progress);
  params.set("state", PLAN_CHANGED_STATE);
  params.delete("compare");
  params.delete("progress");
  if (value <= 0) {
    params.set("compare", "before");
    return;
  }
  if (value < 1) {
    params.set("progress", formatPlanProgress(value));
  }
}

export function planDiffs(view: PlanView): PlanDiff[] {
  if (view === "before") {
    return [];
  }
  return afterPlanDiffs();
}

export function planDiffsForMorph(morph: PlanMorph): PlanDiff[] {
  if (!morph.marks && morph.progress < 1) {
    const diffs: PlanDiff[] = [];
    if (morph.rewrite >= 1) {
      diffs.push({
        id: SEED_CONDITION.id,
        kind: "changed",
        note: PLAN_CHANGED_NOTE,
      });
    }
    if (morph.added > 0.15) {
      diffs.push({ id: PLAN_LOOKUP_ID, kind: "added" });
    }
    if (morph.removed > 0.2) {
      diffs.push({ id: SEED_EMAIL.id, kind: "removed" });
    }
    return diffs;
  }
  if (morph.progress <= 0) {
    return [];
  }
  return afterPlanDiffs();
}

function afterPlanDiffs(): PlanDiff[] {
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

/** Condition rows shown while the second row rewrites. */
export function planRewriteRows(): {
  from: ConditionRow;
  to: ConditionRow;
} {
  const before = originalRows()[1];
  const after = revisedRows()[1];
  if (!before || !after) {
    throw new Error("Plan rewrite needs both versions of the second row.");
  }
  return { from: before, to: after };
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
