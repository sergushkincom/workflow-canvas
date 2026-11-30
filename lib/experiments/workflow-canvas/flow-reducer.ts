import { rowSignature } from "./assistant";
import {
  findCredential,
  nodeAcceptsCredential,
} from "./credentials";
import { SEED_CONDITION, SEED_EMAIL, TRIGGER } from "./data";
import { defaultNodeAutonomy, getNodeType, nodeChoosesAutonomy } from "./node-types";
import type {
  ActionNode,
  AskCoverage,
  ConditionNode,
  ConditionRow,
  Flow,
  FlowAction,
  FlowState,
} from "./types";
import {
  CONDITION_DEFAULT_WIDTH,
  TRIGGER_DEFAULT_WIDTH,
  clampNodeWidth,
  isActionNode,
  isConditionNode,
  stepDefaultName,
} from "./types";

function emptyRow(id: string): ConditionRow {
  return { id };
}

function seededEmail(): ActionNode {
  const definition = getNodeType(SEED_EMAIL.nodeTypeId);
  return {
    id: SEED_EMAIL.id,
    kind: "action",
    nodeTypeId: SEED_EMAIL.nodeTypeId,
    title: definition?.title ?? "Send email",
    subtitle: definition?.subtitle ?? "Sends a message",
    width: CONDITION_DEFAULT_WIDTH,
    autonomy: defaultNodeAutonomy(SEED_EMAIL.nodeTypeId),
    credentialId: SEED_EMAIL.credentialId,
  };
}

export function askCoverage(flow: Flow): AskCoverage {
  const chosen = flow.steps.filter(
    (step): step is ActionNode =>
      isActionNode(step) && nodeChoosesAutonomy(step.nodeTypeId),
  );
  if (chosen.length === 0) {
    return "none";
  }
  const asking = chosen.filter((step) => step.autonomy === "ask").length;
  if (asking === 0) {
    return "none";
  }
  if (asking === chosen.length) {
    return "all";
  }
  return "some";
}

function autonomyForCoverage(
  nodeTypeId: string,
  coverage: AskCoverage,
): "ask" | "alone" {
  if (coverage === "all") {
    return "ask";
  }
  if (coverage === "none") {
    return "alone";
  }
  return defaultNodeAutonomy(nodeTypeId);
}

function emptyNode(id: string, rowId: string): ConditionNode {
  return {
    id,
    conjunction: "and",
    rows: [emptyRow(rowId)],
    width: CONDITION_DEFAULT_WIDTH,
  };
}

function mapNode(
  state: FlowState,
  nodeId: string,
  updater: (node: ConditionNode) => ConditionNode,
): FlowState {
  return {
    ...state,
    flow: {
      ...state.flow,
      steps: state.flow.steps.map((node) =>
        node.id === nodeId && isConditionNode(node) ? updater(node) : node,
      ),
    },
  };
}

/** Empty, whitespace, or the node's default label clears a custom name. */
function resolveCustomNodeName(
  raw: string,
  defaultName: string,
): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === defaultName) {
    return undefined;
  }
  return trimmed;
}

function withCustomName<T extends { name?: string }>(
  node: T,
  name: string | undefined,
): T {
  const next = { ...node };
  if (name) {
    next.name = name;
  } else {
    delete next.name;
  }
  return next;
}

function sameCustomName(current: string | undefined, next: string | undefined) {
  return (current || undefined) === next;
}

function renameTrigger(state: FlowState, raw: string): FlowState {
  const current = state.flow.trigger;
  const name = resolveCustomNodeName(raw, current.title);
  if (sameCustomName(current.name, name)) {
    return state;
  }
  return {
    ...state,
    flow: {
      ...state.flow,
      trigger: withCustomName(current, name),
    },
  };
}

function renameStep(state: FlowState, id: string, raw: string): FlowState {
  const index = state.flow.steps.findIndex((node) => node.id === id);
  const node = index < 0 ? undefined : state.flow.steps[index];
  if (!node) {
    return state;
  }
  const name = resolveCustomNodeName(raw, stepDefaultName(node));
  if (sameCustomName(node.name, name)) {
    return state;
  }
  const steps = state.flow.steps.slice();
  steps[index] = withCustomName(node, name);
  return {
    ...state,
    flow: {
      ...state.flow,
      steps,
    },
  };
}

function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items;
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export const initialFlowState: FlowState = {
  flow: {
    trigger: {
      id: "trigger",
      title: TRIGGER.title,
      description: TRIGGER.description,
      width: TRIGGER_DEFAULT_WIDTH,
    },
    steps: [
      {
        id: SEED_CONDITION.id,
        conjunction: SEED_CONDITION.conjunction,
        width: CONDITION_DEFAULT_WIDTH,
        rows: SEED_CONDITION.rows.map((row) => ({ ...row })),
      },
      seededEmail(),
    ],
  },
  selectedId: null,
  triggerHintVisible: false,
};

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case "select":
      return {
        ...state,
        selectedId: action.id,
        triggerHintVisible:
          action.id === "trigger" ? state.triggerHintVisible : false,
      };
    case "addConditionNode":
      return {
        ...state,
        triggerHintVisible: false,
        selectedId: action.id,
        flow: {
          ...state.flow,
          steps: [...state.flow.steps, emptyNode(action.id, action.rowId)],
        },
      };
    case "deleteNode": {
      if (action.id === "trigger") {
        return { ...state, triggerHintVisible: true, selectedId: "trigger" };
      }
      const exists = state.flow.steps.some((node) => node.id === action.id);
      if (!exists) {
        return state;
      }
      return {
        ...state,
        selectedId: state.selectedId === action.id ? null : state.selectedId,
        flow: {
          ...state.flow,
          steps: state.flow.steps.filter((node) => node.id !== action.id),
        },
      };
    }
    case "addRow":
      return mapNode(state, action.nodeId, (node) => ({
        ...node,
        rows: [...node.rows, emptyRow(action.rowId)],
      }));
    case "deleteRow":
      return mapNode(state, action.nodeId, (node) => {
        if (node.rows.length <= 1) {
          return { ...node, rows: [emptyRow(node.rows[0]?.id ?? action.rowId)] };
        }
        return {
          ...node,
          rows: node.rows.filter((row) => row.id !== action.rowId),
        };
      });
    case "reorderRows":
      return mapNode(state, action.nodeId, (node) => {
        const from = node.rows.findIndex((row) => row.id === action.activeId);
        const to = node.rows.findIndex((row) => row.id === action.overId);
        return { ...node, rows: moveItem(node.rows, from, to) };
      });
    case "moveRow":
      return mapNode(state, action.nodeId, (node) => {
        const from = node.rows.findIndex((row) => row.id === action.rowId);
        const to = action.direction === "up" ? from - 1 : from + 1;
        return { ...node, rows: moveItem(node.rows, from, to) };
      });
    case "setConjunction":
      return mapNode(state, action.nodeId, (node) => ({
        ...node,
        conjunction: action.conjunction,
      }));
    case "updateRow":
      return mapNode(state, action.nodeId, (node) => ({
        ...node,
        rows: node.rows.map((row) => {
          if (row.id !== action.rowId) {
            return row;
          }
          const next = { ...row, ...action.patch };
          if (action.patch.source !== undefined) {
            next.field = undefined;
            next.operator = undefined;
            next.value = undefined;
          } else if ("field" in action.patch) {
            next.operator = undefined;
            next.value = undefined;
          } else if (action.patch.operator === "is empty") {
            next.value = undefined;
          }
          return next;
        }),
      }));
    case "appendRows":
      return mapNode(state, action.nodeId, (node) => {
        const existing = new Set(node.rows.map(rowSignature));
        const extra = action.rows.filter(
          (row) => !existing.has(rowSignature(row)),
        );
        if (extra.length === 0) {
          return node;
        }
        return { ...node, rows: [...node.rows, ...extra] };
      });
    case "setNodeAutonomy": {
      let changed = false;
      const steps = state.flow.steps.map((node) => {
        if (
          !isActionNode(node) ||
          node.id !== action.id ||
          !nodeChoosesAutonomy(node.nodeTypeId) ||
          node.autonomy === action.autonomy
        ) {
          return node;
        }
        changed = true;
        return { ...node, autonomy: action.autonomy };
      });
      if (!changed) {
        return state;
      }
      return {
        ...state,
        flow: {
          ...state.flow,
          steps,
        },
      };
    }
    case "setActionAsk": {
      let changed = false;
      const steps = state.flow.steps.map((node) => {
        if (!isActionNode(node) || !nodeChoosesAutonomy(node.nodeTypeId)) {
          return node;
        }
        const autonomy = autonomyForCoverage(node.nodeTypeId, action.coverage);
        if (node.autonomy === autonomy) {
          return node;
        }
        changed = true;
        return { ...node, autonomy };
      });
      if (!changed) {
        return state;
      }
      return {
        ...state,
        flow: {
          ...state.flow,
          steps,
        },
      };
    }
    case "setNodeCredential": {
      if (!findCredential(action.credentialId)) {
        return state;
      }
      let changed = false;
      const steps = state.flow.steps.map((node) => {
        if (
          !isActionNode(node) ||
          node.id !== action.id ||
          !nodeAcceptsCredential(node.nodeTypeId) ||
          node.credentialId === action.credentialId
        ) {
          return node;
        }
        changed = true;
        return { ...node, credentialId: action.credentialId };
      });
      if (!changed) {
        return state;
      }
      return {
        ...state,
        flow: {
          ...state.flow,
          steps,
        },
      };
    }
    case "resizeNode": {
      const width = clampNodeWidth(action.width);
      if (action.id === "trigger") {
        if (state.flow.trigger.width === width) {
          return state;
        }
        return {
          ...state,
          flow: {
            ...state.flow,
            trigger: { ...state.flow.trigger, width },
          },
        };
      }
      return {
        ...state,
        flow: {
          ...state.flow,
          steps: state.flow.steps.map((node) =>
            node.id === action.id && node.width !== width
              ? { ...node, width }
              : node,
          ),
        },
      };
    }
    case "renameNode":
      return action.id === "trigger"
        ? renameTrigger(state, action.name)
        : renameStep(state, action.id, action.name);
    case "insertNode": {
      const definition = getNodeType(action.nodeTypeId);
      if (!definition || state.flow.steps.some((node) => node.id === action.id)) {
        return state;
      }
      if (definition.group === "Triggers" && state.flow.trigger) {
        return state;
      }
      const node: ActionNode = {
        id: action.id,
        kind: "action",
        nodeTypeId: definition.id,
        title: definition.title,
        subtitle: definition.subtitle,
        width: CONDITION_DEFAULT_WIDTH,
        autonomy: defaultNodeAutonomy(definition.id),
      };
      const index = Math.max(
        0,
        Math.min(action.index, state.flow.steps.length),
      );
      const steps = state.flow.steps.slice();
      steps.splice(index, 0, node);
      return {
        ...state,
        triggerHintVisible: false,
        selectedId: node.id,
        flow: {
          ...state.flow,
          steps,
        },
      };
    }
    case "showTriggerHint":
      return { ...state, triggerHintVisible: true, selectedId: "trigger" };
    case "clearTriggerHint":
      return { ...state, triggerHintVisible: false };
    case "setTrigger": {
      const current = state.flow.trigger;
      if (
        current.nodeTypeId === action.nodeTypeId &&
        current.title === action.title &&
        current.description === action.description
      ) {
        return state;
      }
      return {
        ...state,
        triggerHintVisible: false,
        selectedId: "trigger",
        flow: {
          ...state.flow,
          trigger: {
            ...withCustomName(current, undefined),
            nodeTypeId: action.nodeTypeId,
            title: action.title,
            description: action.description,
          },
        },
      };
    }
    case "replaceFlow":
      return {
        ...state,
        triggerHintVisible: false,
        selectedId: null,
        flow: action.flow,
      };
    default:
      return state;
  }
}
