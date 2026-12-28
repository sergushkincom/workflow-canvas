"use client";

import {
  DndContext,
  DragOverlay,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";

import { actionDoneLine } from "@/lib/experiments/workflow-canvas/action-copy";
import { ActionNodeCard } from "./action-node";
import {
  BuildHelperPanel,
  ChangeSummary,
  type BuiltWorkflow,
} from "./build-helper-panel";
import { BuildNudge } from "./build-nudge";
import { useBuildSession } from "./build-session";
import { PlanChangeBanner } from "./plan-change-banner";
import { ConditionNodeCard } from "./condition-node";
import { Connector } from "./connector";
import { CanvasMinimap, type MinimapNode } from "./canvas-minimap";
import { NodePalette, PaletteCardPreview } from "./node-palette";
import { useCanvasView } from "./use-canvas-view";
import { useMediaQuery } from "./use-media-query";
import { useRecentNodeTypes } from "./use-recent-nodes";
import { AiStepNode } from "./run/ai-step-node";
import type { DecisionLabel } from "./run/decision-panel";
import { ResultCard } from "./run/result-card";
import { SampleTicketCard } from "./run/sample-ticket-card";
import { copyCanvasLink } from "./copy-canvas-link";
import { ShareToast } from "./share-toast";
import { EditorActionBar, TopBar } from "./top-bar";
import { TriggerPicker } from "./trigger-picker";
import { TriggerNodeCard } from "./trigger-node";
import { useIdleNudge } from "./use-idle-nudge";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  DEFAULT_ASK_BELOW,
  STEP_CONFIDENCE,
  autonomyFor,
} from "@/lib/experiments/workflow-canvas/autonomy";
import {
  CLASSIFY_REASONING,
  CLASSIFY_STEP_ID,
  SEED_CONDITION,
  SEED_EMAIL,
} from "@/lib/experiments/workflow-canvas/data";
import {
  getNodeType,
  nodeTypeIsTrigger,
  nodeTypePaletteLabel,
} from "@/lib/experiments/workflow-canvas/node-types";
import {
  askCoverage,
  flowReducer,
  initialFlowState,
} from "@/lib/experiments/workflow-canvas/flow-reducer";
import {
  ACTION_MS,
  CONDITION_MS,
  TRIGGER_MS,
  evaluateConditionNode,
  idsBelow,
  idleRun,
  classifyStreamDurationMs,
  firstAttemptFailure,
  nextPendingId,
  orderedRunIds,
  runReducer,
  runningId,
  triggerOutput,
  type Run,
  type RunAction,
  type StaleReason,
} from "@/lib/experiments/workflow-canvas/run-machine";
import {
  STALE_HINT,
  changedConfigNodeId,
  hasStaleResults,
  humanizeIssue,
  isStructuralEdit,
} from "@/lib/experiments/workflow-canvas/stale";
import {
  captureRunSnapshot,
  type CaptureState,
} from "@/lib/experiments/workflow-canvas/capture-snapshots";
import {
  applyPlanProgress,
  clampPlanProgress,
  planBannerView,
  planDiffsForMorph,
  planFlow,
  planMorph,
  planReviewRun,
  planRewriteRows,
  PLAN_LOOKUP_ID,
  type PlanDiff,
} from "@/lib/experiments/workflow-canvas/plan-change";
import { PlanStepFrame } from "./plan-step-frame";
import { edgeFlowForTarget } from "@/lib/experiments/workflow-canvas/edge-flow";
import {
  buildRunTimeline,
  replayMoment,
} from "@/lib/experiments/workflow-canvas/run-timeline";
import { RunTimeline } from "./run-timeline";
import {
  AI_THINK_DELAY_MS,
  RESULT_CARD_DELAY_MS,
  STREAM_CHAR_MS,
} from "@/lib/experiments/workflow-canvas/run-timings";
import {
  snapshotFromFlow,
  type ShareViewport,
} from "@/lib/experiments/workflow-canvas/canvas-link";
import type {
  AskCoverage,
  Flow,
  FlowAction,
} from "@/lib/experiments/workflow-canvas/types";
import {
  incompleteStepCount,
  isActionNode,
  isConditionNode,
  stepCount,
  stepDisplayName,
  triggerDisplayName,
} from "@/lib/experiments/workflow-canvas/types";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readPaletteNodeTypeId(
  data: { current?: { nodeTypeId?: unknown } } | null | undefined,
): string | null {
  const value = data?.current?.nodeTypeId;
  return typeof value === "string" ? value : null;
}

const paletteCollisionDetection: CollisionDetection = (args) => {
  const nodeTypeId = readPaletteNodeTypeId(args.active.data);
  if (!nodeTypeId || nodeTypeIsTrigger(nodeTypeId)) {
    return [];
  }
  const pointer = args.pointerCoordinates;
  if (!pointer || typeof document === "undefined") {
    return [];
  }
  const canvas = document.querySelector("[data-workflow-canvas]");
  if (!(canvas instanceof HTMLElement)) {
    return [];
  }
  const bounds = canvas.getBoundingClientRect();
  const overCanvas =
    pointer.x >= bounds.left &&
    pointer.x <= bounds.right &&
    pointer.y >= bounds.top &&
    pointer.y <= bounds.bottom;
  if (!overCanvas) {
    return [];
  }

  let nearestId: (typeof args.droppableContainers)[number]["id"] | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const container of args.droppableContainers) {
    if (container.disabled) {
      continue;
    }
    if (typeof container.data.current?.insertIndex !== "number") {
      continue;
    }
    const rect = args.droppableRects.get(container.id);
    if (!rect) {
      continue;
    }
    const distance = Math.abs(rect.top + rect.height / 2 - pointer.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestId = container.id;
    }
  }
  return nearestId == null ? [] : [{ id: nearestId }];
}

function paletteTitle(data: { current?: { nodeTypeId?: unknown } } | null | undefined) {
  const nodeTypeId = readPaletteNodeTypeId(data);
  if (!nodeTypeId) {
    return undefined;
  }
  const nodeType = getNodeType(nodeTypeId);
  return nodeType ? nodeTypePaletteLabel(nodeType) : undefined;
}

const paletteAnnouncements: Announcements = {
  onDragStart({ active }) {
    const nodeTypeId = readPaletteNodeTypeId(active.data);
    if (nodeTypeId && nodeTypeIsTrigger(nodeTypeId)) {
      return "This flow already has a trigger.";
    }
    const title = paletteTitle(active.data);
    return title ? `Picked up ${title}.` : undefined;
  },
  onDragOver({ active, over }) {
    const nodeTypeId = readPaletteNodeTypeId(active.data);
    if (nodeTypeId && nodeTypeIsTrigger(nodeTypeId)) {
      return "This flow already has a trigger.";
    }
    const title = paletteTitle(active.data);
    const index = over?.data.current?.insertIndex;
    if (!title || typeof index !== "number") {
      return title ? `${title} is not over the flow.` : undefined;
    }
    return `${title} will insert at position ${index + 1}.`;
  },
  onDragEnd({ active, over }) {
    const nodeTypeId = readPaletteNodeTypeId(active.data);
    if (nodeTypeId && nodeTypeIsTrigger(nodeTypeId)) {
      return "This flow already has a trigger.";
    }
    const title = paletteTitle(active.data);
    if (!title || typeof over?.data.current?.insertIndex !== "number") {
      return title ? `${title} was not added.` : undefined;
    }
    return `${title} added.`;
  },
  onDragCancel({ active }) {
    const title = paletteTitle(active.data);
    return title ? `Cancelled dragging ${title}.` : "Drag cancelled.";
  },
};;

class TimerBag {
  private timeouts = new Set<number>();
  private intervals = new Set<number>();

  setTimeout(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timeouts.delete(id);
      fn();
    }, ms);
    this.timeouts.add(id);
  }

  setInterval(fn: () => void, ms: number): number {
    const id = window.setInterval(fn, ms);
    this.intervals.add(id);
    return id;
  }

  clearInterval(id: number): void {
    window.clearInterval(id);
    this.intervals.delete(id);
  }

  clearAll(): void {
    for (const id of this.timeouts) {
      window.clearTimeout(id);
    }
    for (const id of this.intervals) {
      window.clearInterval(id);
    }
    this.timeouts.clear();
    this.intervals.clear();
  }
}

function useRunDriver(
  flow: Flow,
  run: Run,
  dispatchRun: Dispatch<RunAction>,
  startedAtRef: MutableRefObject<Record<string, number>>,
  setStartedAt: Dispatch<SetStateAction<Record<string, number>>>,
  askBelow: number,
) {
  const bag = useRef(new TimerBag());
  const runRef = useRef(run);
  const flowRef = useRef(flow);
  const askBelowRef = useRef(askBelow);

  // Keep the "latest value" refs in sync after each render (refs must not be
  // written during render). Declared first so it runs before the effects below.
  useEffect(() => {
    runRef.current = run;
    flowRef.current = flow;
    askBelowRef.current = askBelow;
  });

  const activeId = runningId(run);
  const nodeStateKey = Object.entries(run.nodeStates)
    .map(([id, value]) => `${id}:${value}`)
    .join(",");

  useEffect(() => {
    const timers = bag.current;
    return () => timers.clearAll();
  }, []);

  useEffect(() => {
    if (
      run.phase === "idle" ||
      run.phase === "done" ||
      run.phase === "failed"
    ) {
      bag.current.clearAll();
    }
  }, [run.phase]);

  useEffect(() => {
    if (run.phase !== "running") {
      return;
    }
    if (runningId(run)) {
      return;
    }
    const next = nextPendingId(run, orderedRunIds(flow));
    if (next) {
      if (!startedAtRef.current[next]) {
        startedAtRef.current = {
          ...startedAtRef.current,
          [next]: Date.now(),
        };
        setStartedAt({ ...startedAtRef.current });
      }
      dispatchRun({ type: "markRunning", id: next });
    }
  }, [run.phase, nodeStateKey, flow, dispatchRun, run, startedAtRef, setStartedAt]);

  useEffect(() => {
    if (run.phase !== "running" || !activeId) {
      return;
    }

    const timers = bag.current;
    timers.clearAll();
    const reduced = prefersReducedMotion();
    const ordered = orderedRunIds(flowRef.current);

    if (activeId === "trigger") {
      timers.setTimeout(() => {
        dispatchRun({
          type: "finishNode",
          id: "trigger",
          state: "done",
          output: triggerOutput(),
          elapsedMs: TRIGGER_MS,
        });
      }, reduced ? 0 : TRIGGER_MS);
      return () => timers.clearAll();
    }

    if (activeId === CLASSIFY_STEP_ID) {
      const finishClassify = () => {
        const started = startedAtRef.current[CLASSIFY_STEP_ID];
        const elapsedMs =
          started != null
            ? Math.max(0, Date.now() - started)
            : classifyStreamDurationMs();
        if (autonomyFor(askBelowRef.current) === "alone") {
          dispatchRun({
            type: "decideAlone",
            elapsedMs,
            confidence: STEP_CONFIDENCE,
          });
          return;
        }
        dispatchRun({
          type: "enterAwaiting",
          id: CLASSIFY_STEP_ID,
        });
      };

      if (reduced) {
        timers.setTimeout(finishClassify, 0);
        return () => timers.clearAll();
      }

      timers.setTimeout(() => {
        const interval = timers.setInterval(() => {
          const nextLen = runRef.current.streamedText.length + 1;
          dispatchRun({
            type: "appendStream",
            fullText: CLASSIFY_REASONING,
          });
          if (nextLen >= CLASSIFY_REASONING.length) {
            timers.clearInterval(interval);
            finishClassify();
          }
        }, STREAM_CHAR_MS);
      }, AI_THINK_DELAY_MS);

      return () => timers.clearAll();
    }

    const node = flowRef.current.steps.find((item) => item.id === activeId);
    // Action steps run. They are not conditions, so a miss must not skip the rest.
    if (node && isActionNode(node)) {
      const nodeTypeId = node.nodeTypeId;
      const asks = node.autonomy === "ask";
      timers.setTimeout(() => {
        const failure = firstAttemptFailure(
          activeId,
          runRef.current.retried,
        );
        if (failure) {
          dispatchRun({
            type: "failStep",
            id: activeId,
            message: failure,
            elapsedMs: ACTION_MS,
          });
          return;
        }
        if (asks) {
          dispatchRun({ type: "enterAwaiting", id: activeId });
          return;
        }
        dispatchRun({
          type: "finishNode",
          id: activeId,
          state: "done",
          output: actionDoneLine(nodeTypeId),
          elapsedMs: ACTION_MS,
        });
      }, reduced ? 0 : ACTION_MS);
      return () => timers.clearAll();
    }

    const condition = node && isConditionNode(node) ? node : null;
    timers.setTimeout(() => {
      const passed = condition ? evaluateConditionNode(condition) : false;
      if (passed) {
        dispatchRun({
          type: "finishNode",
          id: activeId,
          state: "passed",
          output: "Condition met",
          elapsedMs: CONDITION_MS,
        });
      } else {
        dispatchRun({
          type: "finishNode",
          id: activeId,
          state: "skipped",
          output: "Condition not met",
          elapsedMs: CONDITION_MS,
          skipBelowIds: idsBelow(ordered, activeId),
        });
      }
    }, reduced ? 0 : CONDITION_MS);

    return () => timers.clearAll();
  }, [run.phase, activeId, dispatchRun, startedAtRef]);
}

export function WorkflowCanvas({
  captureState,
  initialFlow,
  title = "Support triage",
  onOpenTemplates,
  autoFocusTitle = false,
  initialHighlight,
  initialViewport,
  initialAskBelow,
  onFlowChange,
  planChange = false,
  initialPlanProgress = 1,
}: {
  captureState?: CaptureState;
  initialFlow?: Flow;
  title?: string;
  onOpenTemplates?: () => void;
  autoFocusTitle?: boolean;
  initialHighlight?: {
    ids: string[];
    summary: string;
    undoFlow: Flow;
  };
  initialViewport?: ShareViewport;
  initialAskBelow?: number;
  onFlowChange?: (flow: Flow) => void;
  /** Opens straight onto a revised plan, with before and after. */
  planChange?: boolean;
  initialPlanProgress?: number;
}) {
  const frozen = Boolean(captureState);
  const reviewingPlan = planChange && !captureState;
  const [state, dispatch] = useReducer(
    flowReducer,
    initialFlow,
    (flow: Flow | undefined) =>
      flow
        ? { flow, selectedId: null, triggerHintVisible: false }
        : initialFlowState,
  );
  const [askBelow, setAskBelow] = useState(
    initialAskBelow ?? DEFAULT_ASK_BELOW,
  );
  const [run, dispatchRun] = useReducer(
    runReducer,
    captureState
      ? captureRunSnapshot(captureState)
      : reviewingPlan
        ? planReviewRun()
        : idleRun,
  );
  const [planProgress, setPlanProgress] = useState(() =>
    clampPlanProgress(initialPlanProgress),
  );
  const [planPlaying, setPlanPlaying] = useState(false);
  const planProgressRef = useRef(clampPlanProgress(initialPlanProgress));
  const planPlayRef = useRef<number | null>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [enteringId, setEnteringId] = useState<string | null>(null);
  const [exitingId, setExitingId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<Record<string, number>>({});
  const startedAtRef = useRef<Record<string, number>>({});
  const resultRef = useRef<HTMLDivElement | null>(null);
  const [assistantId, setAssistantId] = useState<string | null>(null);
  const [assistantMinimized, setAssistantMinimized] = useState(false);
  const [assistantNarrow, setAssistantNarrow] = useState(false);
  const session = useBuildSession();
  const [helperOpen, setHelperOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const phone = useMediaQuery("(max-width: 767px)");
  const [highlightIds, setHighlightIds] = useState<string[]>(
    () => initialHighlight?.ids ?? [],
  );
  const [changeSummary, setChangeSummary] = useState<string | null>(
    () => initialHighlight?.summary ?? null,
  );
  const undoRef = useRef<Flow | null>(initialHighlight?.undoFlow ?? null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null,
  );
  const [scrub, setScrub] = useState<{ key: string; ms: number | null }>({
    key: "",
    ms: null,
  });
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasContentRef = useRef<HTMLDivElement>(null);
  const canvasView = useCanvasView(canvasRef, canvasContentRef);
  const {
    zoomIn,
    zoomOut,
    resetZoom,
    fitToView,
  } = canvasView;
  const scrubKind = useRef<"pointer" | "key">("key");
  const [dragTypeId, setDragTypeId] = useState<string | null>(null);
  const [overDropId, setOverDropId] = useState<string | null>(null);
  const recentNodes = useRecentNodeTypes();

  const incomplete = incompleteStepCount(state.flow);
  const editingLocked =
    reviewingPlan ||
    run.phase === "running" ||
    run.phase === "awaiting-decision" ||
    run.phase === "failed";
  const hideEditChrome = editingLocked;
  const canAddSteps = !editingLocked;
  const assistantEnabled = run.phase === "idle" && !reviewingPlan;

  useIdleNudge({
    active: pickerOpen && !frozen,
    context: "trigger-picker",
    delayMs: session.nudgeDelayMs,
    used: session.nudge.used.includes("trigger-picker"),
    onDue: session.showNudge,
  });

  useEffect(() => {
    if (!autoFocusTitle) {
      return;
    }
    document.getElementById("workflow-title")?.focus();
  }, [autoFocusTitle]);

  useEffect(() => {
    onFlowChange?.(state.flow);
  }, [onFlowChange, state.flow]);

  useEffect(() => {
    return () => {
      if (planPlayRef.current != null) {
        cancelAnimationFrame(planPlayRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const node = canvasRef.current;
    if (!node || !initialViewport) {
      return;
    }
    node.scrollLeft = initialViewport.x;
    node.scrollTop = initialViewport.y;
  }, [initialViewport]);

  useEffect(() => {
    if (!captureState) {
      return;
    }
    const now = Date.now();
    if (captureState === "running") {
      const stamp = { [SEED_CONDITION.id]: now - 450 };
      startedAtRef.current = stamp;
      // Intentional: Date.now() must run on the client after hydration.
      // TODO: refactor so start times are set by the event that starts a step.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStartedAt(stamp);
    }
    if (captureState === "awaiting") {
      const stamp = { [CLASSIFY_STEP_ID]: now - 2600 };
      startedAtRef.current = stamp;
      setStartedAt(stamp);
    }
  }, [captureState]);

  useRunDriver(
    state.flow,
    frozen ? { ...run, phase: "idle" } : run,
    dispatchRun,
    startedAtRef,
    setStartedAt,
    askBelow,
  );

  useEffect(() => {
    if (run.phase === "idle") {
      startedAtRef.current = {};
      // Intentional: reset step timers whenever the run returns to idle.
      // TODO: move this reset into the reset/restart handlers.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStartedAt({});
    }
  }, [run.phase]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 899px)");
    function sync() {
      setAssistantNarrow(media.matches);
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // After Confirm / Escalate, reveal the result card and scroll it into view.
  useEffect(() => {
    if (run.phase !== "done" || !run.resultText) {
      return;
    }
    const reduced = prefersReducedMotion();
    const delay = reduced ? 0 : RESULT_CARD_DELAY_MS;
    const id = window.setTimeout(() => {
      resultRef.current?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "nearest",
      });
    }, delay);
    return () => window.clearTimeout(id);
  }, [run.phase, run.resultText]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (run.phase === "awaiting-decision" && event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (editingLocked) {
        return;
      }
      if (event.key !== "Backspace" && event.key !== "Delete") {
        return;
      }
      if (isTypingTarget(event.target)) {
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        (event.target.closest("[data-node-palette]") ||
          event.target.closest("[data-build-helper]") ||
          event.target.closest("[data-trigger-picker]"))
      ) {
        return;
      }
      if (!state.selectedId) {
        return;
      }
      event.preventDefault();
      if (state.selectedId === "trigger") {
        dispatch({ type: "showTriggerHint" });
        return;
      }
      if (exitingId) {
        return;
      }
      const id = state.selectedId;
      if (run.phase === "done") {
        stopRun();
      }
      if (assistantId === id) {
        closeAssistant();
      }
      setExitingId(id);
      window.setTimeout(() => {
        dispatch({ type: "deleteNode", id });
        setExitingId(null);
      }, 100);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state.selectedId, exitingId, editingLocked, run.phase, assistantId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomIn();
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        zoomOut();
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        resetZoom();
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        fitToView();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fitToView, resetZoom, zoomIn, zoomOut]);

  const timeline = buildRunTimeline(state.flow, run);
  const timelineKey = timeline
    ? `${run.phase}:${timeline.segments
        .map((segment) => `${segment.id}:${segment.durationMs}`)
        .join("|")}`
    : "";
  if (scrub.key !== timelineKey) {
    setScrub({ key: timelineKey, ms: null });
  }
  const scrubMs = scrub.key === timelineKey ? scrub.ms : null;
  const moment =
    timeline && scrubMs != null && scrubMs < timeline.totalMs
      ? replayMoment(state.flow, run, timeline, scrubMs)
      : null;
  const replayId = moment?.activeId ?? null;

  useEffect(() => {
    if (!replayId) {
      return;
    }
    const target = canvasRef.current?.querySelector(
      `[data-replay-target="${CSS.escape(replayId)}"]`,
    );
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const reduced = prefersReducedMotion();
    target.scrollIntoView({
      behavior:
        reduced || scrubKind.current === "pointer" ? "auto" : "smooth",
      block: "nearest",
    });
  }, [replayId]);

  function presented(id: string) {
    if (!moment) {
      return {
        runState: run.nodeStates[id],
        output: run.outputs[id],
        elapsedMs: run.elapsed[id],
        startedAt: startedAt[id] ?? null,
        replayActive: false,
      };
    }
    return {
      runState: moment.nodeStates[id] ?? ("pending" as const),
      output: moment.outputs[id],
      elapsedMs: moment.elapsed[id],
      startedAt: null,
      replayActive: moment.activeId === id,
    };
  }

  async function onCopyLink() {
    const scroller = canvasRef.current;
    const snapshot = snapshotFromFlow(
      title,
      state.flow,
      {
        x: scroller?.scrollLeft ?? 0,
        y: scroller?.scrollTop ?? 0,
      },
      askBelow,
    );
    const message = await copyCanvasLink(window.location.href, snapshot);
    setToast({ id: Date.now(), message });
  }

  function closeAssistant() {
    setAssistantId(null);
    setAssistantMinimized(false);
  }

  function stopRun() {
    dispatchRun({ type: "stop" });
    startedAtRef.current = {};
    setStartedAt({});
  }

  function onActionAsk(next: AskCoverage) {
    if (editingLocked || next === askCoverage(state.flow)) {
      return;
    }
    commitEdit({ type: "setActionAsk", coverage: next });
  }

  function onAskBelow(next: number) {
    if (editingLocked || next === askBelow) {
      return;
    }
    setAskBelow(next);
    if (run.phase === "done") {
      dispatchRun({
        type: "markConfigStale",
        id: CLASSIFY_STEP_ID,
        orderedIds: orderedRunIds(state.flow),
      });
    }
  }

  function retryFailedStep(id: string) {
    if (run.failure?.id !== id) {
      return;
    }
    const next = { ...startedAtRef.current };
    delete next[id];
    startedAtRef.current = next;
    setStartedAt(next);
    dispatchRun({ type: "retryStep", id });
  }

  function startRun() {
    if (incomplete > 0) {
      return;
    }
    closeAssistant();
    setHelperOpen(false);
    setPickerOpen(false);
    setPaletteOpen(false);
    setStartedAt({});
    startedAtRef.current = {};
    dispatchRun({ type: "start", flow: state.flow });
  }

  function commitEdit(action: FlowAction) {
    if (editingLocked) {
      return;
    }
    // Selection and the trigger hint stay put so a click that lands on the
    // canvas after Confirm doesn't throw the result away. A configuration
    // edit keeps the last output and marks it stale. Adding or removing a
    // step changes the graph, so that still clears the run.
    if (run.phase === "done") {
      if (isStructuralEdit(action)) {
        stopRun();
      } else {
        const editedId = changedConfigNodeId(state, action);
        if (editedId) {
          dispatchRun({
            type: "markConfigStale",
            id: editedId,
            orderedIds: orderedRunIds(state.flow),
          });
        }
      }
    }
    dispatch(action);
  }

  function addCondition() {
    if (editingLocked) {
      return;
    }
    const id = crypto.randomUUID();
    commitEdit({
      type: "addConditionNode",
      id,
      rowId: crypto.randomUUID(),
    });
    setEnteringId(id);
    recentNodes.record("condition");
  }

  function insertNodeAt(nodeTypeId: string, index: number) {
    if (nodeTypeIsTrigger(nodeTypeId) && state.flow.trigger) {
      setNotice("This flow already has a trigger.");
      return;
    }
    if (editingLocked || !getNodeType(nodeTypeId)) {
      return;
    }
    setNotice(null);
    const id = crypto.randomUUID();
    commitEdit({ type: "insertNode", id, nodeTypeId, index });
    setEnteringId(id);
    recentNodes.record(nodeTypeId);
  }

  function clearPaletteDrag() {
    setDragTypeId(null);
    setOverDropId(null);
  }

  function onPaletteDragStart(event: DragStartEvent) {
    const nodeTypeId = readPaletteNodeTypeId(event.active.data);
    setDragTypeId(nodeTypeId);
    if (nodeTypeId && nodeTypeIsTrigger(nodeTypeId) && state.flow.trigger) {
      setNotice("This flow already has a trigger.");
      return;
    }
    setNotice(null);
  }

  function onPaletteDragOver(event: DragOverEvent) {
    const index = event.over?.data.current?.insertIndex;
    setOverDropId(
      typeof index === "number" && event.over ? String(event.over.id) : null,
    );
  }

  function onPaletteDragEnd(event: DragEndEvent) {
    const nodeTypeId = readPaletteNodeTypeId(event.active.data);
    const index = event.over?.data.current?.insertIndex;
    clearPaletteDrag();
    if (!nodeTypeId || typeof index !== "number") {
      if (nodeTypeId && nodeTypeIsTrigger(nodeTypeId) && state.flow.trigger) {
        setNotice("This flow already has a trigger.");
      }
      return;
    }
    insertNodeAt(nodeTypeId, index);
  }

  function onDragEnd(event: DragEndEvent, nodeId: string) {
    if (editingLocked) {
      return;
    }
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    commitEdit({
      type: "reorderRows",
      nodeId,
      activeId: String(active.id),
      overId: String(over.id),
    });
  }

  const resultsStale = run.phase === "done" && hasStaleResults(run.stale);
  const staleNote = resultsStale ? humanizeIssue(STALE_HINT) : undefined;

  function staleFooter(id: string): {
    staleReason?: StaleReason;
    onRunAgain?: () => void;
    runAgainDisabled?: boolean;
  } {
    const staleReason = run.stale[id];
    if (!staleReason) {
      return {};
    }
    return {
      staleReason,
      onRunAgain: startRun,
      runAgainDisabled: incomplete > 0,
    };
  }

  const classifyState = presented(CLASSIFY_STEP_ID).runState;
  const showClassify = classifyState !== "skipped";
  const morph = reviewingPlan
    ? planMorph(planProgress, reducedMotion)
    : planMorph(1);
  const planMarks = reviewingPlan ? planDiffsForMorph(morph) : [];
  const rewriteRows = planRewriteRows();
  const lookupGrowing =
    reviewingPlan && morph.added > 0 && morph.added < 1;
  const emailLeaving =
    reviewingPlan && morph.removed > 0 && morph.settle < 1;
  const emailShrink = emailLeaving
    ? morph.removed * (1 - morph.settle)
    : 0;

  function planMark(id: string): PlanDiff | undefined {
    return planMarks.find((mark) => mark.id === id);
  }

  function writePlanProgress(next: number) {
    const params = new URLSearchParams(window.location.search);
    applyPlanProgress(params, next);
    const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function applyPlanProgressValue(next: number) {
    const value = clampPlanProgress(next);
    const previous = planProgressRef.current;
    planProgressRef.current = value;
    setPlanProgress(value);
    if ((previous <= 0) !== (value <= 0)) {
      dispatch({
        type: "replaceFlow",
        flow: planFlow(value <= 0 ? "before" : "after"),
      });
    }
    writePlanProgress(value);
  }

  function stopPlanPlay() {
    if (planPlayRef.current != null) {
      cancelAnimationFrame(planPlayRef.current);
      planPlayRef.current = null;
    }
    setPlanPlaying(false);
  }

  function animatePlanProgress(target: number) {
    stopPlanPlay();
    const end = clampPlanProgress(target);
    if (reducedMotion || Math.abs(end - planProgressRef.current) < 0.001) {
      applyPlanProgressValue(end);
      canvasRef.current?.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    const start = planProgressRef.current;
    const startedAt = performance.now();
    const duration = Math.max(320, Math.abs(end - start) * 1800);
    setPlanPlaying(true);
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - t) * (1 - t);
      applyPlanProgressValue(start + (end - start) * eased);
      if (t < 1) {
        planPlayRef.current = requestAnimationFrame(tick);
        return;
      }
      planPlayRef.current = null;
      setPlanPlaying(false);
    };
    planPlayRef.current = requestAnimationFrame(tick);
  }

  function showPlan(next: "before" | "after") {
    if (!reviewingPlan) {
      return;
    }
    animatePlanProgress(next === "before" ? 0 : 1);
  }

  function scrubPlan(next: number) {
    if (!reviewingPlan) {
      return;
    }
    stopPlanPlay();
    applyPlanProgressValue(next);
  }

  function playPlanChange() {
    if (!reviewingPlan) {
      return;
    }
    if (planPlaying) {
      stopPlanPlay();
      return;
    }
    if (reducedMotion) {
      applyPlanProgressValue(planProgressRef.current >= 1 ? 0 : 1);
      return;
    }
    if (planProgressRef.current >= 0.999) {
      applyPlanProgressValue(0);
    }
    animatePlanProgress(1);
  }
  const classifyAutonomy = autonomyFor(askBelow);
  const dragPreview = dragTypeId ? getNodeType(dragTypeId) : undefined;
  const activeMinimapId =
    replayId ??
    run.failure?.id ??
    runningId(run) ??
    Object.entries(run.nodeStates).find(([, nodeState]) => nodeState === "awaiting")?.[0] ??
    null;
  const minimapNodes: MinimapNode[] = [];
  for (const box of canvasView.view.nodes) {
    if (box.id === "trigger") {
      minimapNodes.push({
        ...box,
        label: triggerDisplayName(state.flow.trigger),
        kind: "trigger",
      });
      continue;
    }
    if (box.id === CLASSIFY_STEP_ID) {
      minimapNodes.push({
        ...box,
        label: "Classify intent",
        kind: "aiStep",
      });
      continue;
    }
    const step = state.flow.steps.find((node) => node.id === box.id);
    if (!step) {
      continue;
    }
    minimapNodes.push({
      ...box,
      label: stepDisplayName(step),
      kind: isConditionNode(step) ? "condition" : "neutral",
    });
  }

  return (
    <TooltipProvider delayDuration={200}>
      <DndContext
        sensors={sensors}
        collisionDetection={paletteCollisionDetection}
        autoScroll={false}
        accessibility={{
          announcements: paletteAnnouncements,
          screenReaderInstructions: {
            draggable:
              "Press enter on the card to add it at the end of the flow. Drag the handle onto the canvas to choose a position.",
          },
        }}
        onDragStart={onPaletteDragStart}
        onDragOver={onPaletteDragOver}
        onDragEnd={onPaletteDragEnd}
        onDragCancel={clearPaletteDrag}
      >
      <div className="relative flex h-full min-w-0 bg-page">
        {reviewingPlan ? null : (
          <NodePalette
            notice={notice}
            locked={editingLocked}
            recentTypes={recentNodes.types}
            sheet={phone}
            sheetOpen={paletteOpen}
            onSheetClose={() => setPaletteOpen(false)}
            onAppend={(nodeTypeId) =>
              insertNodeAt(nodeTypeId, state.flow.steps.length)
            }
          />
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar
          title={title}
          onOpenTemplates={reviewingPlan ? undefined : onOpenTemplates}
          onCopyLink={frozen || reviewingPlan ? undefined : onCopyLink}
          helperOpen={helperOpen}
          onToggleHelper={
            frozen || reviewingPlan
              ? undefined
              : () => {
                  setPickerOpen(false);
                  setHelperOpen((open) => !open);
                  session.dismissNudge();
                }
          }
          stepCount={stepCount(state.flow)}
          incompleteCount={incomplete}
          runPhase={run.phase}
          totalMs={run.totalMs}
          resultsStale={resultsStale}
          onTestRun={startRun}
          onStop={stopRun}
          askBelow={askBelow}
          askBelowDisabled={frozen || editingLocked}
          onAskBelow={onAskBelow}
          actionAsk={askCoverage(state.flow)}
          actionAskDisabled={frozen || editingLocked}
          onActionAsk={onActionAsk}
          planChange={reviewingPlan}
          showPlanChangeLink={!frozen && !reviewingPlan}
        />
        {reviewingPlan ? (
          <PlanChangeBanner
            view={planBannerView(planProgress)}
            progress={planProgress}
            playing={planPlaying}
            onView={showPlan}
            onProgress={scrubPlan}
            onPlay={playPlanChange}
          />
        ) : null}
        <div className="relative min-h-0 min-w-0 flex-1">
        <div
          ref={canvasRef}
          data-workflow-canvas=""
          data-canvas-zoom={canvasView.zoom}
          className="canvas-dots absolute inset-0 overflow-x-auto overflow-y-auto"
          onClick={(event) => {
            if (editingLocked) {
              return;
            }
            if (
              event.target === event.currentTarget ||
              (event.target instanceof HTMLElement &&
                event.target.hasAttribute("data-canvas-sizer"))
            ) {
              commitEdit({ type: "select", id: null });
            }
          }}
        >
          {notice ? (
            <p
              aria-hidden
              className="pointer-events-none absolute top-4 left-4 z-30 rounded-[6px] bg-surface px-2.5 py-1 text-[13px] leading-tight text-ink-2 shadow-card"
            >
              {notice}
            </p>
          ) : null}
          <div
            data-canvas-sizer=""
            className="relative"
            style={{
              width: canvasView.view.viewWidth
                ? canvasView.sizer.width
                : "100%",
              height: canvasView.view.viewHeight
                ? canvasView.sizer.height
                : "100%",
              minHeight: "100%",
            }}
          >
          <div
            ref={canvasContentRef}
            data-canvas-content=""
            style={{
              width: canvasView.view.viewWidth || "100%",
              minHeight: canvasView.view.viewHeight
                ? canvasView.view.viewHeight / canvasView.zoom
                : "100%",
              transform: `scale(${canvasView.zoom})`,
              transformOrigin: "top left",
              position: canvasView.view.viewWidth ? "absolute" : "relative",
              left: canvasView.offsetX,
              top: 0,
            }}
          >
          <div
            role="listbox"
            aria-label="Workflow steps"
            className={
              reviewingPlan
                ? "canvas-flow mx-auto flex min-h-full w-full min-w-0 max-w-3xl flex-col items-center px-3 pt-4 pb-48 md:px-4"
                : "canvas-flow mx-auto flex min-h-full w-full min-w-0 max-w-3xl flex-col items-center px-3 pt-6 pb-44 md:px-4"
            }
            onClick={(event) => {
              if (editingLocked) {
                return;
              }
              if (event.target === event.currentTarget) {
                commitEdit({ type: "select", id: null });
              }
            }}
          >
            {run.phase !== "idle" ? (
              <div className="w-full min-w-0 max-w-full" style={{ marginBottom: 20 }}>
                <SampleTicketCard />
              </div>
            ) : null}

            <TriggerNodeCard
              node={state.flow.trigger}
              selected={state.selectedId === "trigger"}
              hintVisible={state.triggerHintVisible}
              onSelect={() => commitEdit({ type: "select", id: "trigger" })}
              dispatch={commitEdit}
              readOnly={editingLocked}
              runState={presented("trigger").runState}
              output={presented("trigger").output}
              elapsedMs={presented("trigger").elapsedMs}
              startedAt={presented("trigger").startedAt}
              replayActive={presented("trigger").replayActive}
              runDurationMs={TRIGGER_MS}
              {...(moment ? {} : staleFooter("trigger"))}
              highlighted={highlightIds.includes(state.flow.trigger.id)}
              diffKind={planMark(state.flow.trigger.id)?.kind}
              diffNote={planMark(state.flow.trigger.id)?.note}
              triggerPickerOpen={pickerOpen}
              onChooseTrigger={
                frozen || editingLocked
                  ? undefined
                  : () => {
                      setHelperOpen(false);
                      setPickerOpen((open) => !open);
                      session.dismissNudge();
                    }
              }
            />

            {state.flow.steps.map((node, index) => {
              const isLast = index === state.flow.steps.length - 1;
              if (
                reviewingPlan &&
                node.id === PLAN_LOOKUP_ID &&
                morph.added <= 0
              ) {
                return null;
              }
              const lookupReveal =
                reviewingPlan &&
                (node.id === PLAN_LOOKUP_ID ||
                  (node.id === SEED_EMAIL.id &&
                    morph.added > 0 &&
                    morph.added < 1))
                  ? morph.added
                  : undefined;
              const card = isConditionNode(node) ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event) => onDragEnd(event, node.id)}
                  >
                    <SortableContext
                      items={node.rows.map((row) => row.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ConditionNodeCard
                        node={node}
                        selected={state.selectedId === node.id}
                        entering={enteringId === node.id}
                        exiting={exitingId === node.id}
                        onSelect={() =>
                          commitEdit({ type: "select", id: node.id })
                        }
                        dispatch={commitEdit}
                        readOnly={editingLocked}
                        hideEditChrome={hideEditChrome}
                        runState={presented(node.id).runState}
                        output={presented(node.id).output}
                        elapsedMs={presented(node.id).elapsedMs}
                        startedAt={presented(node.id).startedAt}
                        replayActive={presented(node.id).replayActive}
                        runDurationMs={CONDITION_MS}
                        {...(moment ? {} : staleFooter(node.id))}
                        assistantEnabled={assistantEnabled}
                        assistantOpen={assistantId === node.id}
                        assistantMinimized={
                          assistantId === node.id && assistantMinimized
                        }
                        assistantNarrow={assistantNarrow}
                        onAssistantOpen={() => {
                          setAssistantId(node.id);
                          setAssistantMinimized(false);
                        }}
                        onAssistantClose={() => {
                          setAssistantId(null);
                          setAssistantMinimized(false);
                        }}
                        onAssistantMinimize={() => {
                          setAssistantId(node.id);
                          setAssistantMinimized(true);
                        }}
                        highlighted={highlightIds.includes(node.id)}
                        diffKind={planMark(node.id)?.kind}
                        diffNote={planMark(node.id)?.note}
                        planRewrite={
                          reviewingPlan && morph.rewrite < 1
                            ? {
                                amount: morph.rewrite,
                                from: rewriteRows.from,
                                to: rewriteRows.to,
                              }
                            : undefined
                        }
                      />
                    </SortableContext>
                  </DndContext>
              ) : (
                    <ActionNodeCard
                      node={node}
                      selected={state.selectedId === node.id}
                      entering={enteringId === node.id}
                      exiting={exitingId === node.id}
                      onSelect={() =>
                        commitEdit({ type: "select", id: node.id })
                      }
                      dispatch={commitEdit}
                      readOnly={editingLocked}
                      highlighted={highlightIds.includes(node.id)}
                      diffKind={planMark(node.id)?.kind}
                      diffNote={planMark(node.id)?.note}
                      runState={presented(node.id).runState}
                      output={presented(node.id).output}
                      elapsedMs={presented(node.id).elapsedMs}
                      startedAt={presented(node.id).startedAt}
                      replayActive={presented(node.id).replayActive}
                      runDurationMs={ACTION_MS}
                      {...(moment ? {} : staleFooter(node.id))}
                      onApprove={(elapsedMs) =>
                        dispatchRun({
                          type: "approveStep",
                          id: node.id,
                          nodeTypeId: node.nodeTypeId,
                          elapsedMs,
                        })
                      }
                      onSendBack={(reason, elapsedMs) =>
                        dispatchRun({
                          type: "sendBack",
                          id: node.id,
                          nodeTypeId: node.nodeTypeId,
                          reason,
                          elapsedMs,
                        })
                      }
                      onRouteToHuman={(elapsedMs) =>
                        dispatchRun({
                          type: "routeToHuman",
                          id: node.id,
                          elapsedMs,
                        })
                      }
                      failureMessage={
                        run.failure?.id === node.id &&
                        (!moment || moment.nodeStates[node.id] === "failed")
                          ? run.failure.message
                          : undefined
                      }
                      failureAutoFocus={scrubMs == null}
                      onRetry={
                        run.failure?.id === node.id
                          ? () => retryFailedStep(node.id)
                          : undefined
                      }
                    />
              );
              const framed =
                reviewingPlan && lookupGrowing && node.id === PLAN_LOOKUP_ID ? (
                  <PlanStepFrame grow={morph.added}>{card}</PlanStepFrame>
                ) : reviewingPlan &&
                  emailShrink > 0 &&
                  node.id === SEED_EMAIL.id ? (
                  <PlanStepFrame shrink={emailShrink}>{card}</PlanStepFrame>
                ) : (
                  card
                );
              return (
                <div
                  key={node.id}
                  className="flex w-full flex-col items-center"
                >
                  <Connector
                    dropId={`insert-${index}`}
                    insertIndex={index}
                    insertion={overDropId === `insert-${index}`}
                    flow={edgeFlowForTarget(presented(node.id).runState)}
                    draw={enteringId === node.id}
                    short={reviewingPlan}
                    reveal={lookupReveal}
                  />
                  {framed}
                  {isLast && !showClassify && !reviewingPlan ? (
                    <Connector
                      showAdd
                      hideAdd={!canAddSteps}
                      onAddCondition={addCondition}
                      dropId="insert-end"
                      insertIndex={state.flow.steps.length}
                      insertion={overDropId === "insert-end"}
                    />
                  ) : null}
                </div>
              );
            })}

            {state.flow.steps.length === 0 && !showClassify ? (
              <Connector
                showAdd
                hideAdd={!canAddSteps}
                onAddCondition={addCondition}
                dropId="insert-end"
                insertIndex={0}
                insertion={overDropId === "insert-end"}
              />
            ) : null}

            {showClassify ? (
              <>
                <Connector
                  dropId="insert-before-ai"
                  insertIndex={state.flow.steps.length}
                  insertion={overDropId === "insert-before-ai"}
                  flow={edgeFlowForTarget(presented(CLASSIFY_STEP_ID).runState)}
                />
                <AiStepNode
                  state={presented(CLASSIFY_STEP_ID).runState ?? "pending"}
                  autonomy={classifyAutonomy}
                  askBelow={askBelow}
                  streamedText={
                    moment &&
                    (moment.nodeStates[CLASSIFY_STEP_ID] ?? "pending") ===
                      "pending"
                      ? ""
                      : run.streamedText
                  }
                  output={presented(CLASSIFY_STEP_ID).output}
                  elapsedMs={presented(CLASSIFY_STEP_ID).elapsedMs}
                  startedAt={presented(CLASSIFY_STEP_ID).startedAt}
                  replayActive={presented(CLASSIFY_STEP_ID).replayActive}
                  {...(moment ? {} : staleFooter(CLASSIFY_STEP_ID))}
                  onConfirm={(label: DecisionLabel, elapsedMs: number) =>
                    dispatchRun({ type: "confirm", label, elapsedMs })
                  }
                  onEscalate={(elapsedMs: number) =>
                    dispatchRun({ type: "escalate", elapsedMs })
                  }
                />
              </>
            ) : null}

            {!moment && run.phase === "done" && run.resultText ? (
              <div ref={resultRef} className="w-full min-w-0 max-w-full">
                <ResultCard text={run.resultText} note={staleNote} />
              </div>
            ) : null}

            {showClassify && canAddSteps ? (
              <Connector
                showAdd
                onAddCondition={addCondition}
                dropId="insert-after-ai"
                insertIndex={state.flow.steps.length}
                insertion={overDropId === "insert-after-ai"}
              />
            ) : null}
          </div>
          </div>
          </div>
        </div>
          <CanvasMinimap
            nodes={minimapNodes}
            metrics={canvasView.view}
            activeId={
              run.phase === "idle" && !replayId ? null : activeMinimapId
            }
            compact={phone}
            raised={Boolean(changeSummary)}
            onZoomIn={canvasView.zoomIn}
            onZoomOut={canvasView.zoomOut}
            onResetZoom={canvasView.resetZoom}
            onFit={canvasView.fitToView}
            onPanToNode={canvasView.panToNode}
            onPanToWorld={canvasView.panToWorld}
          />
          {helperOpen && !frozen ? (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex justify-end">
              <div className="pointer-events-auto">
                <BuildHelperPanel
                  flow={state.flow}
                  alwaysAllow={session.alwaysAllow}
                  onAlwaysAllow={session.setAlwaysAllow}
                  onRecord={session.record}
                  onApplied={(result: BuiltWorkflow) => {
                    undoRef.current = result.undoFlow;
                    setHighlightIds(result.highlightedIds);
                    setChangeSummary(result.summary);
                    commitEdit({ type: "replaceFlow", flow: result.flow });
                  }}
                  onClose={() => setHelperOpen(false)}
                />
              </div>
            </div>
          ) : null}
          {pickerOpen && !frozen ? (
            <div className="absolute top-16 left-1/2 z-30 w-[min(320px,calc(100%-2rem))] -translate-x-1/2">
              <TriggerPicker
                onChoose={(nodeTypeId) => {
                  const definition = getNodeType(nodeTypeId);
                  if (!definition || editingLocked) {
                    return;
                  }
                  commitEdit({
                    type: "setTrigger",
                    nodeTypeId: definition.id,
                    title: definition.title,
                    description: definition.subtitle,
                  });
                  setPickerOpen(false);
                }}
                onClose={() => setPickerOpen(false)}
              />
            </div>
          ) : null}
          {session.nudge.visible === "trigger-picker" && pickerOpen ? (
            <div className="absolute inset-x-3 bottom-20 z-30 flex justify-center">
              <BuildNudge
                onHelp={() => {
                  setPickerOpen(false);
                  setHelperOpen(true);
                  session.dismissNudge();
                }}
                onDismiss={session.dismissNudge}
              />
            </div>
          ) : null}
          {changeSummary ? (
            <div className="absolute inset-x-3 bottom-3 z-30 flex justify-center">
              <ChangeSummary
                summary={changeSummary}
                onUndo={() => {
                  const previous = undoRef.current;
                  if (!previous) {
                    return;
                  }
                  undoRef.current = null;
                  setHighlightIds([]);
                  setChangeSummary(null);
                  session.record({ type: "undo" });
                  commitEdit({ type: "replaceFlow", flow: previous });
                }}
                onDismiss={() => {
                  undoRef.current = null;
                  setHighlightIds([]);
                  setChangeSummary(null);
                }}
              />
            </div>
          ) : null}
        </div>
        {timeline ? (
          <RunTimeline
            timeline={timeline}
            timeMs={scrubMs ?? timeline.totalMs}
            onInteract={(kind) => {
              scrubKind.current = kind;
            }}
            onTime={(ms) => setScrub({ key: timelineKey, ms })}
          />
        ) : null}
        {phone && !reviewingPlan ? (
          <EditorActionBar
            onOpenPalette={() => setPaletteOpen(true)}
            runPhase={run.phase}
            incompleteCount={incomplete}
            resultsStale={resultsStale}
            onTestRun={startRun}
            onStop={stopRun}
          />
        ) : null}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragPreview ? <PaletteCardPreview nodeType={dragPreview} /> : null}
      </DragOverlay>
      </DndContext>
      {toast ? (
        <ShareToast
          key={toast.id}
          message={toast.message}
          onDone={() => setToast(null)}
        />
      ) : null}
    </TooltipProvider>
  );
}
