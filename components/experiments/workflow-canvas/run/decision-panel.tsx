"use client";

import { useEffect, useState } from "react";

import { STEP_CONFIDENCE } from "@/lib/experiments/workflow-canvas/autonomy";
import { accent, accentHover, color } from "@/lib/experiments/workflow-canvas/tokens";
import { cn } from "@/lib/utils";

export type DecisionLabel = "Billing dispute" | "Integration issue";

type DecisionPanelProps = {
  askBelow: number;
  onConfirm: (label: DecisionLabel) => void;
  onEscalate: () => void;
};

export function DecisionPanel({
  askBelow,
  onConfirm,
  onEscalate,
}: DecisionPanelProps) {
  const [choice, setChoice] = useState<DecisionLabel>("Billing dispute");

  useEffect(() => {
    document.getElementById("confirm-and-continue")?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-live="polite"
      aria-label="Classify intent decision"
      className="animate-decision-in flex flex-col gap-3 border-t"
      style={{
        borderColor: color.border,
        paddingInline: 16,
        paddingBlock: 12,
      }}
    >
      <div>
        <p
          className="text-[13px] font-medium"
          style={{ color: color.ink }}
        >
          {STEP_CONFIDENCE}% confident
        </p>
        <div
          className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full"
          style={{ background: color.border }}
        >
          <div
            className="animate-confidence-fill h-full rounded-full"
            style={{ ["--confidence" as string]: `${STEP_CONFIDENCE}%` }}
          />
        </div>
        <p className="mt-1.5 text-[12px]" style={{ color: color.faint }}>
          {STEP_CONFIDENCE}% is under the {askBelow}% line you set.
        </p>
      </div>

      <p
        className="text-[13px] leading-[1.4]"
        style={{ color: color.muted }}
      >
        I can route this to Billing. But two other tickets from this customer
        this month were about a failed integration, and I can&apos;t tell if
        this is the same problem. I&apos;m not confident enough to decide
        alone.
      </p>

      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">Proposed classification</legend>
        {(
          [
            "Billing dispute",
            "Integration issue",
          ] as const satisfies readonly DecisionLabel[]
        ).map((option) => (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-[8px] px-2 py-1.5 text-[13px]",
            )}
            style={{
              color: color.ink,
              background: choice === option ? color.field : "transparent",
            }}
          >
            <input
              type="radio"
              name="classify-label"
              value={option}
              checked={choice === option}
              onChange={() => setChoice(option)}
              className="size-3.5"
              style={{ accentColor: accent }}
            />
            {option}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          id="confirm-and-continue"
          type="button"
          className="focus-ring h-8 rounded-[6px] px-3 text-[12px] font-medium text-white outline-none"
          style={{ background: accent }}
          onMouseEnter={(event) => {
            event.currentTarget.style.background = accentHover;
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.background = accent;
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onConfirm(choice);
          }}
        >
          Confirm and continue
        </button>
        <button
          type="button"
          className="focus-ring h-8 rounded-[6px] bg-transparent px-3 text-[12px] font-medium outline-none"
          style={{ color: color.muted }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onEscalate();
          }}
        >
          Route to a human
        </button>
      </div>
    </div>
  );
}

type ActionAskPanelProps = {
  title: string;
  plan: string;
  onApprove: () => void;
  onSendBack: (reason: string) => void;
  onRouteToHuman: () => void;
};

export function ActionAskPanel({
  title,
  plan,
  onApprove,
  onSendBack,
  onRouteToHuman,
}: ActionAskPanelProps) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();

  useEffect(() => {
    document.getElementById("approve-step")?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-live="polite"
      aria-label={`${title} decision`}
      className="animate-decision-in flex flex-col gap-3 border-t"
      style={{
        borderColor: color.border,
        paddingInline: 16,
        paddingBlock: 12,
      }}
    >
      <p className="text-[13px] leading-[1.4]" style={{ color: color.ink }}>
        {plan}
      </p>
      <label className="flex flex-col gap-1.5" htmlFor="send-back-reason">
        <span className="text-[12px] font-medium" style={{ color: color.muted }}>
          Reason
        </span>
        <input
          id="send-back-reason"
          type="text"
          value={reason}
          maxLength={240}
          // [DENYS: placeholder for the reason you send a step back with]
          placeholder="Say what to change"
          className="focus-ring h-8 w-full rounded-[8px] px-2.5 text-[13px] leading-tight outline-none placeholder:text-[color:var(--ink-3)]"
          style={{
            background: color.surface,
            color: color.ink,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: color.border,
          }}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter" && trimmed) {
              event.preventDefault();
              onSendBack(trimmed);
            }
          }}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          id="approve-step"
          type="button"
          className="focus-ring h-8 rounded-[6px] px-3 text-[12px] font-medium text-white outline-none"
          style={{ background: accent }}
          onMouseEnter={(event) => {
            event.currentTarget.style.background = accentHover;
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.background = accent;
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onApprove();
          }}
        >
          Approve
        </button>
        <button
          type="button"
          className="focus-ring h-8 rounded-[6px] px-3 text-[12px] font-medium outline-none disabled:opacity-40"
          style={{
            background: color.field,
            color: color.ink,
          }}
          disabled={!trimmed}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (trimmed) {
              onSendBack(trimmed);
            }
          }}
        >
          Send back
        </button>
        <button
          type="button"
          className="focus-ring h-8 rounded-[6px] bg-transparent px-3 text-[12px] font-medium outline-none"
          style={{ color: color.muted }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRouteToHuman();
          }}
        >
          Route to a human
        </button>
      </div>
    </div>
  );
}
