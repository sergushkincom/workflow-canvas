import type { Autonomy } from "./autonomy";
import { actionStepRunnable } from "./node-types";

export type Conjunction = "and" | "or";

/** How many action steps that can ask are set to wait. */
export type AskCoverage = "none" | "some" | "all";

export type TriggerNode = {
  id: "trigger";
  title: string;
  description: string;
  width: number;
  /** Palette id when the trigger was chosen or set by the build helper. */
  nodeTypeId?: string;
  /** Custom label. Absent means the node shows `title`. */
  name?: string;
};

export type ConditionRow = {
  id: string;
  source?: string;
  field?: string;
  operator?: string;
  value?: string;
};

export type ConditionNode = {
  id: string;
  conjunction: Conjunction;
  rows: ConditionRow[];
  width: number;
  /** Custom label. Absent means the node shows the condition default. */
  name?: string;
};

export type ActionNode = {
  id: string;
  kind: "action";
  nodeTypeId: string;
  title: string;
  subtitle: string;
  width: number;
  /** Custom label. Absent means the node shows `title`. */
  name?: string;
  /** Mock account id for steps that send as a connected account. */
  credentialId?: string;
  /**
   * Whether this step waits for a person.
   * Steps that send or change default to asking. Read-only steps default to running alone.
   */
  autonomy: Autonomy;
};

export type StepNode = ConditionNode | ActionNode;

export type Flow = {
  trigger: TriggerNode;
  steps: StepNode[];
};

export type SelectedId = "trigger" | string | null;

export type FlowState = {
  flow: Flow;
  selectedId: SelectedId;
  triggerHintVisible: boolean;
};

export type FlowAction =
  | { type: "select"; id: SelectedId }
  | { type: "addConditionNode"; id: string; rowId: string }
  | { type: "deleteNode"; id: string }
  | { type: "addRow"; nodeId: string; rowId: string }
  | { type: "deleteRow"; nodeId: string; rowId: string }
  | { type: "reorderRows"; nodeId: string; activeId: string; overId: string }
  | { type: "moveRow"; nodeId: string; rowId: string; direction: "up" | "down" }
  | { type: "setConjunction"; nodeId: string; conjunction: Conjunction }
  | {
      type: "updateRow";
      nodeId: string;
      rowId: string;
      patch: Partial<Omit<ConditionRow, "id">>;
    }
  | { type: "appendRows"; nodeId: string; rows: ConditionRow[] }
  | { type: "resizeNode"; id: string; width: number }
  | { type: "renameNode"; id: string; name: string }
  | { type: "setNodeCredential"; id: string; credentialId: string }
  | { type: "setNodeAutonomy"; id: string; autonomy: Autonomy }
  | { type: "setActionAsk"; coverage: AskCoverage }
  | { type: "insertNode"; id: string; nodeTypeId: string; index: number }
  | { type: "showTriggerHint" }
  | { type: "clearTriggerHint" }
  | {
      type: "setTrigger";
      nodeTypeId: string;
      title: string;
      description: string;
    }
  | { type: "replaceFlow"; flow: Flow };

export function isConditionNode(node: StepNode): node is ConditionNode {
  return !("kind" in node);
}

export function isActionNode(node: StepNode): node is ActionNode {
  return "kind" in node && node.kind === "action";
}

export const TRIGGER_DEFAULT_WIDTH = 440;
export const CONDITION_DEFAULT_WIDTH = 440;
/** Shown when a condition node has no custom name. */
export const CONDITION_DEFAULT_NAME = "Condition";

export function triggerDisplayName(node: TriggerNode): string {
  const custom = node.name?.trim();
  return custom ? custom : node.title;
}

export function stepDisplayName(node: StepNode): string {
  const custom = node.name?.trim();
  if (custom) {
    return custom;
  }
  return isActionNode(node) ? node.title : CONDITION_DEFAULT_NAME;
}

export function stepDefaultName(node: StepNode): string {
  return isActionNode(node) ? node.title : CONDITION_DEFAULT_NAME;
}

export const NODE_MIN_WIDTH = 280;
export const NODE_MAX_WIDTH = 1200;

export function clampNodeWidth(width: number): number {
  return Math.min(NODE_MAX_WIDTH, Math.max(NODE_MIN_WIDTH, Math.round(width)));
}

export type ConditionSlot = "field" | "operator" | "value";

/** Patch that empties one slot. The reducer drops operator and value when the field is cleared. */
export function clearConditionSlot(
  slot: ConditionSlot,
): Partial<Omit<ConditionRow, "id">> {
  if (slot === "field") {
    return { field: undefined };
  }
  if (slot === "operator") {
    return { operator: undefined };
  }
  return { value: undefined };
}

export function isRowComplete(row: ConditionRow): boolean {
  if (!row.source || !row.field || !row.operator) {
    return false;
  }
  if (row.operator === "is empty") {
    return true;
  }
  return Boolean(row.value);
}

export function isNodeIncomplete(node: StepNode): boolean {
  if (isActionNode(node)) {
    return !actionStepRunnable(node.nodeTypeId, node.credentialId);
  }
  return node.rows.some((row) => !isRowComplete(row));
}

export function incompleteStepCount(flow: Flow): number {
  return flow.steps.filter(isNodeIncomplete).length;
}

/**
 * Steps the canvas draws: the trigger, the flow's own steps, and the seeded
 * "Classify intent" step that closes every flow. That last one lives outside
 * `flow`, and a skipped run or a plan comparison leaves it out.
 */
export function stepCount(flow: Flow, showClassify = true): number {
  return 1 + flow.steps.length + (showClassify ? 1 : 0);
}
