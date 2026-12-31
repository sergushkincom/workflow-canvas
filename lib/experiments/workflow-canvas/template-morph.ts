import type { Flow } from "./types";
import {
  templatePreview,
  type PreviewKind,
  type WorkflowTemplate,
} from "./templates";

export const TEMPLATE_MORPH_SURFACE = "template-morph-surface";
export const TEMPLATE_MORPH_TITLE = "template-morph-title";

export const TEMPLATE_MORPH_MS = 720;

export const TEMPLATE_MORPH_TRANSITION = {
  type: "spring" as const,
  bounce: 0.12,
  visualDuration: 0.58,
};

export function morphStepLayoutId(index: number): string {
  return `template-morph-step-${index}`;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Editable canvas nodes, in the same order the preview chips try to follow. */
export function morphCanvasNodeIds(flow: Flow): string[] {
  return ["trigger", ...flow.steps.map((step) => step.id)];
}

export type MorphChipTarget =
  | { chipIndex: number; nodeIndex: number }
  | { chipIndex: number; fade: true };

/**
 * Pair each preview chip with a canvas node. The last chip is the classify
 * step that closes every flow. It is not one of the editable nodes, so it
 * fades instead of landing on one.
 */
export function morphChipTargets(
  template: WorkflowTemplate,
  flow: Flow,
): MorphChipTarget[] {
  const kinds = templatePreview(template);
  const nodeCount = morphCanvasNodeIds(flow).length;
  return kinds.map((_, chipIndex) =>
    chipIndex < nodeCount
      ? { chipIndex, nodeIndex: chipIndex }
      : { chipIndex, fade: true },
  );
}

export function morphNodeLayoutId(
  nodeIndex: number,
  preview: readonly PreviewKind[],
): string | undefined {
  if (nodeIndex < 0 || nodeIndex >= preview.length) {
    return undefined;
  }
  return morphStepLayoutId(nodeIndex);
}

export type MorphRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export type TemplateMorphOrigin = {
  card: MorphRect;
  title: MorphRect;
  chips: MorphRect[];
};

function rectOf(node: Element): MorphRect {
  const box = node.getBoundingClientRect();
  return {
    top: box.top,
    left: box.left,
    width: box.width,
    height: box.height,
  };
}

export function readTemplateCardMorph(
  templateId: string,
): TemplateMorphOrigin | null {
  if (typeof document === "undefined") {
    return null;
  }
  const card = document.querySelector(
    `[data-template-card="${CSS.escape(templateId)}"]`,
  );
  if (!card) {
    return null;
  }
  const title = card.querySelector("[data-template-title]");
  const chips = [...card.querySelectorAll("[data-template-chip]")];
  if (!title || chips.length === 0) {
    return null;
  }
  return {
    card: rectOf(card),
    title: rectOf(title),
    chips: chips.map(rectOf),
  };
}
