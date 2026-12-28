"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type PlanStepFrameProps = {
  children: ReactNode;
  /** 0 hides the step, 1 shows it at full size. */
  grow?: number;
  /** 0 is the earlier card, 1 is fully shrunk and faded. */
  shrink?: number;
};

/**
 * Height, scale, and opacity for a step that is appearing or leaving
 * while the plan rebuilds. The inner card keeps its natural size so the
 * connector can follow the clipped frame.
 */
export function PlanStepFrame({
  children,
  grow,
  shrink,
}: PlanStepFrameProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [natural, setNatural] = useState(0);
  const growing = grow != null;
  // A leaving step stays readable while it shrinks. Height only eases in,
  // so the card does not collapse into a clipped strip.
  const amount = growing ? grow : 1 - 0.42 * (shrink ?? 0);
  const visible = Math.min(1, Math.max(0, amount));

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) {
      return;
    }
    function measure() {
      setNatural(inner?.scrollHeight ?? 0);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  const scale = growing ? 0.9 + 0.1 * visible : 0.9 + 0.1 * visible;
  const opacity = growing
    ? visible <= 0
      ? 0
      : Math.min(1, 0.4 + 0.6 * visible)
    : 0.22 + 0.78 * Math.min(1, Math.max(0, 1 - (shrink ?? 0)));
  const height = natural > 0 ? natural * visible : undefined;

  return (
    <div
      data-plan-frame={growing ? "grow" : "shrink"}
      data-plan-frame-amount={visible.toFixed(2)}
      className="flex w-full flex-col items-center overflow-hidden"
      style={{
        height,
        opacity,
        pointerEvents: visible < 0.98 ? "none" : undefined,
      }}
    >
      <div
        ref={innerRef}
        className="flex w-full flex-col items-center"
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "center top",
        }}
      >
        {children}
      </div>
    </div>
  );
}
