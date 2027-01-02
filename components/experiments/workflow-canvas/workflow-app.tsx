"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  AppSidebar,
  SIDEBAR_COLLAPSE_QUERY,
  SIDEBAR_RAIL_PX,
  SIDEBAR_WIDTH_PX,
  type ShellSection,
} from "./app-sidebar";
import type { BuiltWorkflow } from "./build-helper-panel";
import { BuildSessionProvider } from "./build-session";
import { FirstRunShell } from "./first-run-shell";
import {
  MorphEditorShell,
  TemplateMorphLayer,
  TemplateMorphRoot,
} from "./template-morph";
import { TemplatesModal } from "./templates-modal";
import { ShareToast } from "./share-toast";
import { IDLE_NUDGE_MS } from "@/lib/experiments/workflow-canvas/build-helper";
import {
  LINK_INVALID,
  LINK_OPEN_TOO_LONG,
  decodeCanvasHash,
  flowFromSnapshot,
  type CanvasSnapshot,
  type DecodeResult,
  type ShareViewport,
} from "@/lib/experiments/workflow-canvas/canvas-link";
import {
  clearSavedCanvas,
  isSavedCanvas,
  readSavedCanvas,
  saveCanvas,
  type SavedCanvas,
} from "@/lib/experiments/workflow-canvas/saved-canvas";
import type { NamedWorkflow } from "@/lib/experiments/workflow-canvas/credentials";
import { initialFlowState } from "@/lib/experiments/workflow-canvas/flow-reducer";
import {
  planFlow,
  type PlanView,
} from "@/lib/experiments/workflow-canvas/plan-change";
import { getNodeType } from "@/lib/experiments/workflow-canvas/node-types";
import {
  BLANK_WORKFLOW_NAME,
  blankFlow,
  materializeTemplate,
  resolveDirectOpen,
  templatePreview,
  type PreviewKind,
  type WorkflowTemplate,
} from "@/lib/experiments/workflow-canvas/templates";
import {
  TEMPLATE_MORPH_MS,
  morphCanvasNodeIds,
  prefersReducedMotion,
  readTemplateCardMorph,
  type TemplateMorphOrigin,
} from "@/lib/experiments/workflow-canvas/template-morph";
import type { CaptureState } from "@/lib/experiments/workflow-canvas/capture-snapshots";
import type { Flow } from "@/lib/experiments/workflow-canvas/types";

const WorkflowCanvas = dynamic(
  () =>
    import("./canvas").then((module) => ({
      default: module.WorkflowCanvas,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col bg-page">
        <div className="h-12 shrink-0 border-b border-[var(--line)] bg-surface" />
        <div className="canvas-dots min-h-0 flex-1" />
      </div>
    ),
  },
);

type TemplateMorphState = {
  template: WorkflowTemplate;
  kinds: PreviewKind[];
  origin: TemplateMorphOrigin;
  phase: "hold" | "expand";
};

type EditorSession = {
  key: string;
  name: string;
  flow: Flow;
  autoFocusTitle: boolean;
  viewport?: ShareViewport;
  askBelow?: number;
  /** Built or restored here, so the browser keeps it. Links and previews are not. */
  own?: boolean;
  highlight?: {
    ids: string[];
    summary: string;
    undoFlow: Flow;
  };
};

function readIncomingShare(captureState: CaptureState | undefined): DecodeResult {
  if (captureState || typeof window === "undefined") {
    return { ok: false, reason: "empty" };
  }
  try {
    return decodeCanvasHash(window.location.hash, window.location.href.length);
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

function editorFromSaved(saved: SavedCanvas, key = "saved"): EditorSession {
  return { key, ...saved, autoFocusTitle: false, own: true };
}

function editorFromShare(
  snapshot: CanvasSnapshot,
  key = "shared",
): EditorSession {
  return {
    key,
    name: snapshot.name,
    flow: flowFromSnapshot(snapshot),
    autoFocusTitle: false,
    viewport: snapshot.viewport,
    askBelow: snapshot.askBelow,
    own: isSavedCanvas(snapshot, readSavedCanvas()),
  };
}

function sessionFromProps(
  captureState: CaptureState | undefined,
  flowId: string | null | undefined,
  planChange: boolean,
  planView: PlanView,
): EditorSession | null {
  if (planChange) {
    return {
      key: "plan-changed",
      name: "Support triage",
      flow: planFlow(planView),
      autoFocusTitle: false,
    };
  }
  if (captureState) {
    return {
      key: "capture",
      name: "Support triage",
      flow: structuredClone(initialFlowState.flow),
      autoFocusTitle: false,
    };
  }
  const direct = resolveDirectOpen(flowId);
  if (!direct) {
    return null;
  }
  return {
    key: `direct-${flowId}`,
    name: direct.name,
    flow: direct.flow,
    autoFocusTitle: false,
  };
}

/**
 * Copy link leaves the link in the address bar. Once the workflow moves on, a
 * reload would open that older copy instead of the saved one, so drop it.
 */
function dropOutdatedLink(saved: SavedCanvas) {
  try {
    const link = decodeCanvasHash(
      window.location.hash,
      window.location.href.length,
    );
    if (!link.ok || isSavedCanvas(link.snapshot, saved)) {
      return;
    }
    const url = new URL(window.location.href);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  } catch {
    // The address bar keeps the older link. The saved workflow is still there.
  }
}

function useNarrowShell() {
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(SIDEBAR_COLLAPSE_QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(SIDEBAR_COLLAPSE_QUERY);
    function onChange() {
      setNarrow(media.matches);
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return narrow;
}

export function WorkflowApp({
  captureState,
  flowId,
  nudgeDelayMs = IDLE_NUDGE_MS,
  planChange = false,
  planView = "after",
}: {
  captureState?: CaptureState;
  flowId?: string | null;
  nudgeDelayMs?: number;
  planChange?: boolean;
  planView?: PlanView;
}) {
  const [incoming] = useState(() =>
    planChange
      ? { ok: false as const, reason: "empty" as const }
      : readIncomingShare(captureState),
  );
  const [saved, setSaved] = useState<SavedCanvas | null>(() =>
    readSavedCanvas(),
  );
  const [editor, setEditor] = useState<EditorSession | null>(() => {
    if (incoming.ok) {
      return editorFromShare(incoming.snapshot);
    }
    const session = sessionFromProps(
      captureState,
      flowId,
      planChange,
      planView,
    );
    // After a bad link the page starts fresh. Home still offers the saved workflow.
    return session ?? (saved && incoming.reason === "empty"
      ? editorFromSaved(saved)
      : null);
  });
  const [linkNotice, setLinkNotice] = useState<string | null>(() => {
    if (incoming.ok || incoming.reason === "empty") {
      return null;
    }
    return incoming.reason === "too-long" ? LINK_OPEN_TOO_LONG : LINK_INVALID;
  });
  const [showEditor, setShowEditor] = useState(editor != null);
  const [frozen, setFrozen] = useState(Boolean(captureState));
  const [modalOpen, setModalOpen] = useState(editor == null);
  const [morph, setMorph] = useState<TemplateMorphState | null>(null);
  const [section, setSection] = useState<ShellSection>(
    editor ? "workflows" : "home",
  );
  const narrow = useNarrowShell();
  const router = useRouter();
  const nextKey = useRef(1);
  const addStepRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"shell" | "editor" | null>(null);
  useEffect(() => {
    if (incoming.ok || incoming.reason === "empty") {
      return;
    }
    try {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    } catch {
      // A bad address is already ignored. Leave the bar alone.
    }
  }, [incoming]);

  useEffect(() => {
    function applyHash() {
      let result: DecodeResult;
      try {
        result = decodeCanvasHash(
          window.location.hash,
          window.location.href.length,
        );
      } catch {
        result = { ok: false, reason: "invalid" };
      }
      if (!result.ok) {
        if (result.reason === "empty") {
          return;
        }
        setEditor(null);
        setShowEditor(false);
        setSection("home");
        setModalOpen(true);
        setLinkNotice(
          result.reason === "too-long" ? LINK_OPEN_TOO_LONG : LINK_INVALID,
        );
        try {
          const url = new URL(window.location.href);
          url.hash = "";
          window.history.replaceState(null, "", `${url.pathname}${url.search}`);
        } catch {
          // The toast still explains the bad link.
        }
        return;
      }
      if (result.ok) {
        const key = `shared-${nextKey.current}`;
        nextKey.current += 1;
        setFrozen(false);
        setEditor(editorFromShare(result.snapshot, key));
        setShowEditor(true);
        setSection("workflows");
        setModalOpen(false);
        setLinkNotice(null);
      }
    }
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const collapsed = (showEditor && morph?.phase !== "hold") || narrow;
  const sidebarWidth = collapsed ? SIDEBAR_RAIL_PX : SIDEBAR_WIDTH_PX;

  useEffect(() => {
    void import("./canvas");
  }, []);

  const finishMorph = useCallback(() => {
    setMorph(null);
  }, []);

  const startMorphExpand = useCallback(() => {
    setModalOpen(false);
    setMorph((current) =>
      current && current.phase === "hold"
        ? { ...current, phase: "expand" }
        : current,
    );
  }, []);

  useEffect(() => {
    if (!morph || morph.phase !== "expand") {
      return;
    }
    const timer = window.setTimeout(finishMorph, TEMPLATE_MORPH_MS + 40);
    return () => window.clearTimeout(timer);
  }, [finishMorph, morph]);

  function openEditor(
    name: string,
    flow: Flow,
    highlight?: EditorSession["highlight"],
    keepModal = false,
  ) {
    const key = `editor-${nextKey.current}`;
    nextKey.current += 1;
    pendingFocus.current = "editor";
    setFrozen(false);
    setEditor({ key, name, flow, autoFocusTitle: true, own: true, highlight });
    setShowEditor(true);
    setSection("workflows");
    if (!keepModal) {
      setModalOpen(false);
    }
  }

  function leavePlanChange() {
    router.push("/experiments/workflow-canvas");
  }

  function onSection(next: ShellSection) {
    if (planChange) {
      leavePlanChange();
      return;
    }
    if (next === "workflows" && editor) {
      setShowEditor(true);
      setSection("workflows");
      return;
    }
    setShowEditor(false);
    setSection(next);
  }

  function useTemplate(template: WorkflowTemplate) {
    const flow = materializeTemplate(template);
    if (prefersReducedMotion()) {
      setMorph(null);
      openEditor(template.name, flow);
      return;
    }
    const origin = readTemplateCardMorph(template.id);
    if (!origin) {
      setMorph(null);
      openEditor(template.name, flow);
      return;
    }
    setMorph({
      template,
      kinds: templatePreview(template),
      origin,
      phase: "hold",
    });
    openEditor(template.name, flow, undefined, true);
  }

  function startBlank() {
    openEditor(BLANK_WORKFLOW_NAME, blankFlow());
  }

  function chooseTrigger(nodeTypeId: string) {
    const definition = getNodeType(nodeTypeId);
    const flow = blankFlow();
    if (definition) {
      flow.trigger = {
        ...flow.trigger,
        nodeTypeId: definition.id,
        title: definition.title,
        description: definition.subtitle,
      };
    }
    openEditor(BLANK_WORKFLOW_NAME, flow);
  }

  function openBuilt(result: BuiltWorkflow) {
    openEditor(
      result.name,
      result.flow,
      result.summary
        ? {
            ids: result.highlightedIds,
            summary: result.summary,
            undoFlow: result.undoFlow,
          }
        : undefined,
    );
  }

  function openStarter(template: WorkflowTemplate, label: string) {
    openEditor(label, materializeTemplate(template));
  }

  const onHome = !showEditor;
  const workflows: NamedWorkflow[] = editor
    ? [{ name: editor.name, flow: editor.flow }]
    : [];
  const editorName = editor?.name;
  const ownEditor = editor?.own === true;
  const rememberCanvas = useCallback(
    (flow: Flow, askBelow: number) => {
      setEditor((current) => {
        if (
          !current ||
          (current.flow === flow && current.askBelow === askBelow)
        ) {
          return current;
        }
        return { ...current, flow, askBelow };
      });
      if (!ownEditor || editorName === undefined) {
        return;
      }
      const next = { name: editorName, flow, askBelow };
      setSaved(saveCanvas(next) ? next : null);
      dropOutdatedLink(next);
    },
    [editorName, ownEditor],
  );

  function continueSaved() {
    if (!saved) {
      return;
    }
    if (!ownEditor) {
      const key = `saved-${nextKey.current}`;
      nextKey.current += 1;
      setFrozen(false);
      setEditor(editorFromSaved(saved, key));
    }
    setShowEditor(true);
    setSection("workflows");
  }

  function discardSaved() {
    clearSavedCanvas();
    setSaved(null);
    if (ownEditor) {
      setEditor(null);
    }
  }

  return (
    <BuildSessionProvider nudgeDelayMs={nudgeDelayMs}>
    <TemplateMorphRoot>
    <div className="flex h-full min-h-0 min-w-0 overflow-x-hidden">
      <AppSidebar
        section={showEditor ? "workflows" : section}
        collapsed={collapsed}
        modalOpen={modalOpen}
        onSection={onSection}
        onOpenTemplates={() => {
          if (planChange) {
            leavePlanChange();
            return;
          }
          setModalOpen(true);
        }}
      />
      <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        {showEditor && editor ? (
          <MorphEditorShell
            active={morph?.phase === "expand"}
            holding={morph?.phase === "hold"}
          >
          <WorkflowCanvas
            key={editor.key}
            captureState={frozen ? captureState : undefined}
            initialFlow={frozen ? undefined : editor.flow}
            title={editor.name}
            autoFocusTitle={editor.autoFocusTitle && !morph}
            initialHighlight={editor.highlight}
            initialViewport={editor.viewport}
            initialAskBelow={editor.askBelow}
            onCanvasChange={rememberCanvas}
            savedInBrowser={ownEditor && saved != null}
            planChange={planChange}
            initialPlanView={planView}
            morphPreview={morph?.phase === "expand" ? morph.kinds : undefined}
          />
          </MorphEditorShell>
        ) : (
          <FirstRunShell
            section={section}
            addStepRef={addStepRef}
            nudgePaused={modalOpen}
            onOpenTemplates={() => setModalOpen(true)}
            onChooseTrigger={chooseTrigger}
            onOpenBuilt={openBuilt}
            onOpenTemplate={openStarter}
            workflows={workflows}
            savedName={saved?.name}
            onContinueSaved={continueSaved}
            onDiscardSaved={discardSaved}
          />
        )}
      </main>
      {frozen ? null : (
        <TemplatesModal
          open={modalOpen}
          morphHold={morph?.phase === "hold"}
          sidebarWidth={sidebarWidth}
          onOpenChange={(open) => {
            if (!open && pendingFocus.current !== "editor") {
              pendingFocus.current = onHome ? "shell" : null;
            }
            setModalOpen(open);
          }}
          onUseTemplate={useTemplate}
          onStartBlank={startBlank}
          onCloseAutoFocus={(event) => {
            const target = pendingFocus.current;
            pendingFocus.current = null;
            if (target === "editor") {
              event.preventDefault();
              return;
            }
            if (target === "shell" && addStepRef.current) {
              event.preventDefault();
              addStepRef.current.focus();
            }
          }}
        />
      )}
      {morph ? (
        <TemplateMorphLayer
          kinds={morph.kinds}
          origin={morph.origin}
          phase={morph.phase}
          sidebarWidth={sidebarWidth}
          nodeCount={
            editor ? morphCanvasNodeIds(editor.flow).length : 0
          }
          onReady={startMorphExpand}
        />
      ) : null}
      {linkNotice ? (
        <ShareToast
          message={linkNotice}
          align="start"
          onDone={() => setLinkNotice(null)}
        />
      ) : null}
    </div>
    </TemplateMorphRoot>
    </BuildSessionProvider>
  );
}
