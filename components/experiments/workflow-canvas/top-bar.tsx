"use client";

import { useState } from "react";

import { ActionAskControl, AutonomyControl } from "./autonomy-control";
import { PlanChangeLink } from "./plan-change-link";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  formatElapsed,
  type RunPhase,
} from "@/lib/experiments/workflow-canvas/run-machine";
import {
  BUILD_HELPER_DESCRIPTION,
  BUILD_HELPER_LABEL,
} from "@/lib/experiments/workflow-canvas/build-helper";
import {
  COMPLETE_STEPS_TO_RUN,
  RUN_AGAIN_LABEL,
  humanizeIssue,
} from "@/lib/experiments/workflow-canvas/stale";
import { color } from "@/lib/experiments/workflow-canvas/tokens";
import type { AskCoverage } from "@/lib/experiments/workflow-canvas/types";

type TopBarProps = {
  title: string;
  /** The browser keeps this workflow. False for a link, a preview, or blocked storage. */
  savedInBrowser?: boolean;
  stepCount: number;
  incompleteCount: number;
  runPhase: RunPhase;
  totalMs?: number;
  onTestRun: () => void;
  onStop: () => void;
  /** A finished run whose output no longer matches the current steps. */
  resultsStale?: boolean;
  onOpenTemplates?: () => void;
  onCopyLink?: () => void;
  helperOpen?: boolean;
  onToggleHelper?: () => void;
  askBelow: number;
  askBelowDisabled?: boolean;
  onAskBelow: (value: number) => void;
  actionAsk: AskCoverage;
  actionAskDisabled?: boolean;
  onActionAsk: (coverage: AskCoverage) => void;
  /** Revised-plan review. Hides editing and run controls. */
  planChange?: boolean;
  showPlanChangeLink?: boolean;
};

function RunActions({
  runPhase,
  incompleteCount,
  resultsStale,
  onTestRun,
  onStop,
}: {
  runPhase: RunPhase;
  incompleteCount: number;
  resultsStale: boolean;
  onTestRun: () => void;
  onStop: () => void;
}) {
  const doneStale = resultsStale && runPhase === "done";
  const showStop = runPhase !== "idle";
  const showTestRun = runPhase === "idle";
  const runDisabled = incompleteCount > 0;
  const blocker = humanizeIssue(COMPLETE_STEPS_TO_RUN);

  const runButton = (label: string, onClick: () => void, disabled: boolean) => (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="focus-ring h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none focus-visible:ring-0"
      style={{ background: color.field, color: color.ink }}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </Button>
  );

  return (
    <>
      {doneStale ? (
        runDisabled ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                {runButton(RUN_AGAIN_LABEL, onTestRun, true)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{blocker}</TooltipContent>
          </Tooltip>
        ) : (
          runButton(RUN_AGAIN_LABEL, onTestRun, false)
        )
      ) : null}
      {showStop ? runButton("Stop", onStop, false) : null}
      {showTestRun ? (
        runDisabled ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                {runButton("Test run", onTestRun, true)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{blocker}</TooltipContent>
          </Tooltip>
        ) : (
          runButton("Test run", onTestRun, false)
        )
      ) : null}
    </>
  );
}

export function EditorActionBar({
  onOpenPalette,
  runPhase,
  incompleteCount,
  resultsStale,
  onTestRun,
  onStop,
}: {
  onOpenPalette: () => void;
  runPhase: RunPhase;
  incompleteCount: number;
  resultsStale: boolean;
  onTestRun: () => void;
  onStop: () => void;
}) {
  return (
    <div
      className="flex shrink-0 items-center gap-2 border-t px-3 py-2"
      style={{ borderColor: color.border, background: color.surface }}
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none"
        style={{ background: color.field, color: color.ink }}
        aria-haspopup="dialog"
        onClick={onOpenPalette}
      >
        Node palette
      </Button>
      <div className="ml-auto flex items-center gap-2">
        <RunActions
          runPhase={runPhase}
          incompleteCount={incompleteCount}
          resultsStale={resultsStale}
          onTestRun={onTestRun}
          onStop={onStop}
        />
      </div>
    </div>
  );
}

export function TopBar({
  title,
  savedInBrowser = false,
  stepCount,
  incompleteCount,
  runPhase,
  totalMs,
  onTestRun,
  onStop,
  resultsStale = false,
  onOpenTemplates,
  onCopyLink,
  helperOpen = false,
  onToggleHelper,
  askBelow,
  askBelowDisabled = false,
  onAskBelow,
  actionAsk,
  actionAskDisabled = false,
  onActionAsk,
  planChange = false,
  showPlanChangeLink = false,
}: TopBarProps) {
  const stepLabel = stepCount === 1 ? "1 step" : `${stepCount} steps`;
  const summary =
    incompleteCount > 0
      ? `${stepLabel} · ${incompleteCount} incomplete`
      : stepLabel;

  const doneStale = resultsStale && runPhase === "done";
  // Only matters below 768px, where the controls would take a fifth of the screen.
  const [controlsOpen, setControlsOpen] = useState(false);

  return (
    <header
      className="flex min-h-12 min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-3 py-1.5 sm:px-6"
      style={{ borderColor: color.border, background: color.surface }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <h1
          id="workflow-title"
          tabIndex={-1}
          className="truncate text-[13px] font-semibold leading-tight outline-none"
          style={{ color: color.ink }}
        >
          {title}
        </h1>
        <span
          className="inline-flex h-7 shrink-0 items-center rounded-[6px] px-2 text-[11px] font-medium"
          style={{ background: color.field, color: color.muted }}
        >
          {planChange
            ? "Revised"
            : "Draft"}
          {savedInBrowser && !planChange ? (
            <span
              className={`whitespace-pre ${controlsOpen ? "" : "max-md:sr-only"}`}
            >
              {" · saved in this browser"}
            </span>
          ) : null}
        </span>
      </div>
      {planChange ? null : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="order-3 h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none md:hidden"
          style={{ background: color.field, color: color.ink }}
          aria-expanded={controlsOpen}
          aria-controls="workflow-controls"
          onClick={() => setControlsOpen((open) => !open)}
        >
          Controls
        </Button>
      )}
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 max-md:contents">
        <div
          id="workflow-controls"
          className={`min-w-0 md:contents max-md:order-4 max-md:flex max-md:w-full max-md:flex-wrap max-md:items-center max-md:gap-2 ${
            controlsOpen || planChange ? "" : "max-md:hidden"
          }`}
        >
          {showPlanChangeLink ? <PlanChangeLink /> : null}
          {planChange ? null : (
            <>
              <AutonomyControl
                value={askBelow}
                disabled={askBelowDisabled}
                onChange={onAskBelow}
              />
              <ActionAskControl
                value={actionAsk}
                disabled={actionAskDisabled}
                onChange={onActionAsk}
              />
              {onToggleHelper ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none"
                  style={{ background: color.field, color: color.ink }}
                  aria-expanded={helperOpen}
                  aria-controls="build-helper"
                  aria-describedby="build-helper-desc"
                  title={BUILD_HELPER_DESCRIPTION}
                  onClick={onToggleHelper}
                >
                  {BUILD_HELPER_LABEL}
                </Button>
              ) : null}
              <span id="build-helper-desc" className="sr-only">
                {BUILD_HELPER_DESCRIPTION}
              </span>
              {onOpenTemplates ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none"
                  style={{ background: color.field, color: color.ink }}
                  aria-haspopup="dialog"
                  onClick={onOpenTemplates}
                >
                  Templates
                </Button>
              ) : null}
              {onCopyLink ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 shrink-0 rounded-[6px] px-2.5 text-[12px] font-medium shadow-none"
                  style={{ background: color.field, color: color.ink }}
                  onClick={onCopyLink}
                >
                  Copy link
                </Button>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 max-md:hidden">
                <RunActions
                  runPhase={runPhase}
                  incompleteCount={incompleteCount}
                  resultsStale={resultsStale}
                  onTestRun={onTestRun}
                  onStop={onStop}
                />
              </div>
            </>
          )}
        </div>
        <p
          className="inline-flex h-7 shrink-0 items-center rounded-[6px] px-2 text-[12px] font-medium max-md:order-2 max-md:ml-auto"
          style={{ background: color.field, color: color.muted }}
        >
          {planChange
            ? "Revised plan"
            : doneStale
              ? incompleteCount > 0
                ? `Step changed · ${incompleteCount} incomplete`
                : "Step changed · run again"
              : runPhase === "failed"
                ? "Step stopped"
                : runPhase === "done" && totalMs !== undefined
                  ? `Run complete · ${formatElapsed(totalMs)}`
                  : summary}
        </p>
      </div>
    </header>
  );
}
