"use client";

/**
 * Shared-layout morph from a template card into the canvas.
 * Adapted from Motion Primitives Morphing Dialog
 * https://motion-primitives.com/docs/morphing-dialog
 * Copyright (c) 2024 ibelick. MIT License.
 */

import { LayoutGroup, motion, MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";

import {
  TEMPLATE_MORPH_SURFACE,
  TEMPLATE_MORPH_TRANSITION,
  type MorphRect,
  type TemplateMorphOrigin,
} from "@/lib/experiments/workflow-canvas/template-morph";
import {
  PREVIEW_LABEL,
  previewTint,
  type PreviewKind,
} from "@/lib/experiments/workflow-canvas/templates";
import { typeTint } from "@/lib/experiments/workflow-canvas/tokens";

export function TemplateMorphRoot({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup id="template-morph">{children}</LayoutGroup>
    </MotionConfig>
  );
}

function place(rect: MorphRect) {
  return {
    position: "fixed" as const,
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  };
}

export function TemplateMorphLayer({
  kinds,
  origin,
  phase,
  sidebarWidth,
  nodeCount,
  onReady,
}: {
  kinds: PreviewKind[];
  origin: TemplateMorphOrigin;
  phase: "hold" | "expand";
  sidebarWidth: number;
  nodeCount: number;
  onReady: () => void;
}) {
  useEffect(() => {
    if (phase !== "hold") {
      return;
    }
    let frames = 0;
    let raf = 0;
    const tick = () => {
      const nodes = document.querySelectorAll("[data-morph-node]");
      if (nodes.length > 0 || frames > 45) {
        onReady();
        return;
      }
      frames += 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onReady, phase]);

  return (
    <motion.div
      layoutRoot
      data-template-morph={phase}
      className="pointer-events-none fixed inset-y-0 right-0"
      style={{ left: sidebarWidth, zIndex: phase === "hold" ? 60 : 30 }}
    >
      {phase === "hold" ? null : (
        <>
          <MorphCanvasSurface />
          {kinds.map((kind, index) => {
            const chip = origin.chips[index];
            if (!chip || index < nodeCount) {
              return null;
            }
            const tint = typeTint[previewTint(kind)];
            return (
              <motion.span
                key={`fade-${kind}-${index}`}
                className="fixed flex items-center justify-center rounded-[6px] text-[11px] font-semibold tracking-[0.04em] uppercase"
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: 0, scale: 0.86 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                style={{
                  ...place(chip),
                  background: tint.tint,
                  color: tint.ink,
                }}
              >
                {PREVIEW_LABEL[kind]}
              </motion.span>
            );
          })}
        </>
      )}
    </motion.div>
  );
}

function MorphCanvasSurface() {
  const canvas =
    typeof document === "undefined"
      ? null
      : document.querySelector("[data-workflow-canvas]");
  const box = canvas?.getBoundingClientRect();
  if (!box) {
    return null;
  }
  return (
    <motion.div
      layoutId={TEMPLATE_MORPH_SURFACE}
      transition={{
        ...TEMPLATE_MORPH_TRANSITION,
        opacity: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
      }}
      className="fixed overflow-hidden"
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        borderRadius: 0,
        backgroundColor: "var(--page)",
        backgroundImage: "radial-gradient(var(--dot) 1px, transparent 1px)",
        backgroundSize: "16px 16px",
        zIndex: 1,
      }}
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
    />
  );
}

export function MorphEditorShell({
  active,
  holding,
  children,
}: {
  active: boolean;
  holding: boolean;
  children: ReactNode;
}) {
  return (
    <motion.div
      className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col"
      style={{ zIndex: holding || active ? 40 : undefined }}
      initial={false}
      animate={{ opacity: holding ? 0 : 1 }}
      transition={{ duration: 0 }}
    >
      {children}
    </motion.div>
  );
}
