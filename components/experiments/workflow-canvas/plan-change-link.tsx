"use client";

import {
  PLAN_CHANGE_LINK_LABEL,
  planChangeHref,
} from "@/lib/experiments/workflow-canvas/plan-change";
import { color } from "@/lib/experiments/workflow-canvas/tokens";

/** Opens the revised plan. A real link so the address bar matches the screen. */
export function PlanChangeLink({ className = "" }: { className?: string }) {
  return (
    <a
      href={planChangeHref()}
      className={`focus-ring inline-flex h-7 shrink-0 items-center rounded-[6px] px-2.5 text-[12px] font-medium ${className}`}
      style={{ background: color.field, color: color.ink }}
    >
      {PLAN_CHANGE_LINK_LABEL}
    </a>
  );
}
