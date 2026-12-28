"use client";

import { useState, type RefObject } from "react";

import type { ShellSection } from "./app-sidebar";
import { BuildHelperPanel, type BuiltWorkflow } from "./build-helper-panel";
import { BuildNudge } from "./build-nudge";
import { useBuildSession } from "./build-session";
import { CredentialsPanel } from "./credentials-panel";
import { StarterCards } from "./starter-cards";
import { TriggerPicker } from "./trigger-picker";
import { useIdleNudge } from "./use-idle-nudge";
import { PlanChangeLink } from "./plan-change-link";
import { Button } from "@/components/ui/button";
import {
  BUILD_HELPER_DESCRIPTION,
  BUILD_HELPER_LABEL,
} from "@/lib/experiments/workflow-canvas/build-helper";
import type { NamedWorkflow } from "@/lib/experiments/workflow-canvas/credentials";
import {
  blankFlow,
  type WorkflowTemplate,
} from "@/lib/experiments/workflow-canvas/templates";
import { color } from "@/lib/experiments/workflow-canvas/tokens";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]";

const QUIET: Record<
  Exclude<ShellSection, "home" | "workflows" | "credentials">,
  { title: string; body: string }
> = {
  executions: {
    title: "Executions",
    body: "Runs stay on the canvas in this prototype. No run history is stored.",
  },
  settings: {
    title: "Settings",
    body: "Settings are not part of this prototype.",
  },
};

type FirstRunShellProps = {
  section: ShellSection;
  addStepRef: RefObject<HTMLButtonElement | null>;
  nudgePaused: boolean;
  onOpenTemplates: () => void;
  onChooseTrigger: (nodeTypeId: string) => void;
  onOpenBuilt: (result: BuiltWorkflow) => void;
  onOpenTemplate: (template: WorkflowTemplate, label: string) => void;
  workflows: readonly NamedWorkflow[];
  /** Name of the workflow this browser keeps, if any. */
  savedName?: string;
  onContinueSaved: () => void;
  onDiscardSaved: () => void;
};

export function FirstRunShell({
  section,
  addStepRef,
  nudgePaused,
  onOpenTemplates,
  onChooseTrigger,
  onOpenBuilt,
  onOpenTemplate,
  workflows,
  savedName,
  onContinueSaved,
  onDiscardSaved,
}: FirstRunShellProps) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      {section === "home" ? (
        <HomeCanvas
          addStepRef={addStepRef}
          nudgePaused={nudgePaused}
          onOpenTemplates={onOpenTemplates}
          onChooseTrigger={onChooseTrigger}
          onOpenBuilt={onOpenBuilt}
          onOpenTemplate={onOpenTemplate}
          savedName={savedName}
          onContinueSaved={onContinueSaved}
          onDiscardSaved={onDiscardSaved}
        />
      ) : null}
      {section === "workflows" ? (
        <WorkflowsEmpty onOpenTemplates={onOpenTemplates} />
      ) : null}
      {section === "credentials" ? (
        <CredentialsPanel workflows={workflows} />
      ) : null}
      {section !== "home" &&
      section !== "workflows" &&
      section !== "credentials" ? (
        <QuietPanel title={QUIET[section].title} body={QUIET[section].body} />
      ) : null}
    </div>
  );
}

function HomeCanvas({
  addStepRef,
  nudgePaused,
  onOpenTemplates,
  onChooseTrigger,
  onOpenBuilt,
  onOpenTemplate,
  savedName,
  onContinueSaved,
  onDiscardSaved,
}: {
  addStepRef: RefObject<HTMLButtonElement | null>;
  nudgePaused: boolean;
  onOpenTemplates: () => void;
  onChooseTrigger: (nodeTypeId: string) => void;
  onOpenBuilt: (result: BuiltWorkflow) => void;
  onOpenTemplate: (template: WorkflowTemplate, label: string) => void;
  savedName?: string;
  onContinueSaved: () => void;
  onDiscardSaved: () => void;
}) {
  const [helperOpen, setHelperOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const session = useBuildSession();
  const emptyIdle = !nudgePaused && !pickerOpen && !helperOpen;

  useIdleNudge({
    active: emptyIdle,
    context: "empty-canvas",
    delayMs: session.nudgeDelayMs,
    used: session.nudge.used.includes("empty-canvas"),
    onDue: session.showNudge,
  });
  useIdleNudge({
    active: pickerOpen && !nudgePaused,
    context: "trigger-picker",
    delayMs: session.nudgeDelayMs,
    used: session.nudge.used.includes("trigger-picker"),
    onDue: session.showNudge,
  });

  function openPicker() {
    setHelperOpen(false);
    setPickerOpen(true);
    session.dismissNudge();
  }

  function closePicker() {
    setPickerOpen(false);
    addStepRef.current?.focus();
  }

  function chooseTrigger(nodeTypeId: string) {
    setPickerOpen(false);
    onChooseTrigger(nodeTypeId);
  }

  const showEmptyNudge =
    session.nudge.visible === "empty-canvas" && emptyIdle;
  const showPickerNudge =
    session.nudge.visible === "trigger-picker" && pickerOpen;

  return (
    <>
      <header
        className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-5"
        style={{ borderColor: color.border, background: color.surface }}
      >
        <nav
          aria-label="Workflow location"
          className="flex min-w-0 flex-1 items-center gap-2 text-[14px]"
        >
          <span style={{ color: color.muted }}>Personal</span>
          <span aria-hidden style={{ color: color.muted }}>
            /
          </span>
          <h1
            className="truncate font-semibold"
            style={{ color: color.ink }}
          >
            Untitled workflow
          </h1>
        </nav>
        <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
          {nudgePaused ? null : <PlanChangeLink />}
          <HomeRunActions />
        </div>
      </header>
      <div className="canvas-dots flex min-h-0 flex-1 flex-col overflow-auto">
        <div className="m-auto flex w-full max-w-3xl flex-col items-center gap-3 px-4 py-8">
          {savedName ? (
            <SavedWorkflow
              name={savedName}
              onContinue={onContinueSaved}
              onDiscard={onDiscardSaved}
            />
          ) : null}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              className={`h-[84px] rounded-[12px] border-[1.5px] bg-surface px-4 text-left ${focusRing}`}
              style={{ borderColor: color.border, color: color.ink }}
              aria-expanded={helperOpen}
              aria-controls="build-helper"
              aria-describedby="build-helper-blurb"
              onClick={() => {
                setPickerOpen(false);
                setHelperOpen((open) => !open);
                session.dismissNudge();
              }}
            >
              <span className="block text-[13px] font-semibold">
                {BUILD_HELPER_LABEL}
              </span>
            </button>
            <button
              ref={addStepRef}
              type="button"
              className={`grid h-[84px] w-[min(300px,calc(100%-1rem))] place-items-center rounded-[12px] border-[1.5px] border-dashed bg-transparent text-[13px] ${focusRing}`}
              style={{ borderColor: color.dashed, color: color.faint }}
              aria-haspopup="dialog"
              aria-expanded={pickerOpen}
              onClick={openPicker}
            >
              + Add first step
            </button>
          </div>
          <p
            id="build-helper-blurb"
            className="max-w-md text-center text-[13px] leading-[1.4]"
            style={{ color: color.muted }}
          >
            {BUILD_HELPER_DESCRIPTION}
          </p>
          {helperOpen ? (
            <BuildHelperPanel
              flow={blankFlow()}
              alwaysAllow={session.alwaysAllow}
              onAlwaysAllow={session.setAlwaysAllow}
              onRecord={session.record}
              onApplied={onOpenBuilt}
              onClose={() => {
                setHelperOpen(false);
              }}
            />
          ) : null}
          {pickerOpen ? (
            <TriggerPicker onChoose={chooseTrigger} onClose={closePicker} />
          ) : null}
          {showEmptyNudge || showPickerNudge ? (
            <BuildNudge
              onHelp={() => {
                setPickerOpen(false);
                setHelperOpen(true);
                session.dismissNudge();
              }}
              onDismiss={session.dismissNudge}
            />
          ) : null}
          <StarterCards onOpen={onOpenTemplate} />
          <button
            type="button"
            className={`relative after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] text-[13px] font-medium underline-offset-2 hover:underline ${focusRing}`}
            style={{ color: color.ink }}
            onClick={onOpenTemplates}
          >
            Browse all templates
          </button>
        </div>
      </div>
      <div
        className="flex shrink-0 items-center gap-2 border-t px-3 py-2 md:hidden"
        style={{ borderColor: color.border, background: color.surface }}
      >
        {nudgePaused ? null : <PlanChangeLink />}
        <div className="ml-auto flex items-center gap-2">
          <HomeRunActions />
        </div>
      </div>
    </>
  );
}

/** Start over asks once, in place, because the saved workflow cannot be brought back. */
function SavedWorkflow({
  name,
  onContinue,
  onDiscard,
}: {
  name: string;
  onContinue: () => void;
  onDiscard: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const quiet =
    "h-[34px] rounded-[8px] border-[var(--line)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-ink shadow-none";
  const primary =
    "h-[34px] rounded-[8px] bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--surface)] hover:bg-[var(--accent-hover)]";
  return (
    <section
      aria-label="Saved workflow"
      className="mb-3 flex w-full flex-wrap items-center justify-between gap-3 rounded-[12px] border bg-surface px-4 py-3"
      style={{ borderColor: color.border }}
    >
      <p
        className="min-w-0 text-[13px] leading-[1.4]"
        style={{ color: color.muted }}
        role="status"
      >
        {confirming ? "Delete " : null}
        <span className="font-semibold" style={{ color: color.ink }}>
          {name}
        </span>
        {confirming
          ? "? It cannot be brought back."
          : " is saved in this browser."}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className={quiet}
          onClick={() => setConfirming(!confirming)}
        >
          {confirming ? "Keep it" : "Start over"}
        </Button>
        <Button
          type="button"
          className={primary}
          onClick={confirming ? onDiscard : onContinue}
        >
          {confirming ? "Delete" : "Continue"}
        </Button>
      </div>
    </section>
  );
}

function HomeRunActions() {
  return (
      <Button
        type="button"
        variant="outline"
        disabled
        className="h-[34px] rounded-[8px] border-[var(--line)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-ink shadow-none"
      >
        Test run
      </Button>
  );
}

function WorkflowsEmpty({
  onOpenTemplates,
}: {
  onOpenTemplates: () => void;
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header
        className="flex h-14 shrink-0 items-center border-b px-5"
        style={{ borderColor: color.border, background: color.surface }}
      >
        <h1 className="text-[14px] font-semibold" style={{ color: color.ink }}>
          Workflows
        </h1>
      </header>
      <div className="canvas-dots flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <p
          className="max-w-sm text-[13px] leading-[1.4]"
          style={{ color: color.muted }}
        >
          No workflows yet. Pick a template or start from scratch.
        </p>
        <Button
          type="button"
          className="h-[34px] rounded-[8px] bg-[var(--accent)] px-3.5 text-[13px] font-medium text-[var(--surface)] hover:bg-[var(--accent-hover)]"
          onClick={onOpenTemplates}
        >
          Create a workflow
        </Button>
      </div>
    </section>
  );
}

function QuietPanel({ title, body }: { title: string; body: string }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header
        className="flex h-14 shrink-0 items-center border-b px-5"
        style={{ borderColor: color.border, background: color.surface }}
      >
        <h1 className="text-[14px] font-semibold" style={{ color: color.ink }}>
          {title}
        </h1>
      </header>
      <div className="canvas-dots flex flex-1 items-center justify-center px-6">
        <p
          className="max-w-sm text-center text-[13px] leading-[1.4]"
          style={{ color: color.muted }}
        >
          {body}
        </p>
      </div>
    </section>
  );
}
