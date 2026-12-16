"use client";

import { useEffect, useId, useRef } from "react";
import { CircleAlert } from "lucide-react";

import {
  accent,
  accentHover,
  color,
  failure,
  tokenStyle,
} from "@/lib/experiments/workflow-canvas/tokens";

type StepErrorCardProps = {
  message: string;
  onRetry: () => void;
  /** Focus the retry button when the card first appears. */
  autoFocus?: boolean;
};

export function StepErrorCard({
  message,
  onRetry,
  autoFocus = true,
}: StepErrorCardProps) {
  const messageId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    rootRef.current?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "nearest",
    });
    buttonRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <div
      ref={rootRef}
      className="step-error-card animate-error-card"
      role="group"
      aria-live="polite"
      aria-label="Step error"
      data-step-error=""
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      style={{
        background: color.surface,
        border: `1px solid ${color.border}`,
        borderRadius: 12,
        boxShadow: `inset 3px 0 0 ${failure.line}, var(--shadow-raised)`,
      }}
    >
      <div className="flex flex-col gap-3" style={{ padding: 16 }}>
        <div className="flex items-start gap-2.5">
          <span
            className="flex shrink-0 items-center justify-center"
            style={{
              width: tokenStyle.iconTile.size,
              height: tokenStyle.iconTile.size,
              borderRadius: tokenStyle.iconTile.radius,
              background: failure.wash,
              color: failure.ink,
            }}
          >
            <CircleAlert
              size={tokenStyle.iconTile.icon}
              strokeWidth={tokenStyle.iconTile.stroke}
              aria-hidden
            />
          </span>
          <span className="min-w-0 flex-1">
            <p
              className="text-[13px] leading-[1.25] font-semibold"
              style={{ color: failure.ink }}
            >
              This step stopped
            </p>
            <p
              id={messageId}
              className="mt-1 text-[13px] leading-[1.4]"
              style={{ color: color.ink }}
            >
              {message}
            </p>
          </span>
        </div>
        <div className="flex justify-end">
          <button
            ref={buttonRef}
            type="button"
            className="focus-ring h-8 rounded-[6px] px-3 text-[12px] font-medium text-white outline-none"
            style={{ background: accent }}
            aria-describedby={messageId}
            onMouseEnter={(event) => {
              event.currentTarget.style.background = accentHover;
            }}
            onMouseLeave={(event) => {
              event.currentTarget.style.background = accent;
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onRetry();
            }}
          >
            Retry step
          </button>
        </div>
      </div>
    </div>
  );
}
