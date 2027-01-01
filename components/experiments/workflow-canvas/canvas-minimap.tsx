"use client";

import { useId, useMemo, useState, type PointerEvent } from "react";

import {
  formatZoomPercent,
  minimapLayout,
  minimapToWorld,
  unionRects,
  visibleWorldRect,
  worldToMinimap,
  type CanvasNodeBox,
  type CanvasViewMetrics,
  type Rect,
} from "@/lib/experiments/workflow-canvas/canvas-view";
import {
  accent,
  color,
  stepTint,
  type TypeTintKey,
} from "@/lib/experiments/workflow-canvas/tokens";

export type MinimapNode = CanvasNodeBox & {
  label: string;
  kind: TypeTintKey;
  asksHuman?: boolean;
};

type CanvasMinimapProps = {
  nodes: MinimapNode[];
  metrics: CanvasViewMetrics;
  activeId: string | null;
  compact?: boolean;
  raised?: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  onPanToNode: (id: string) => void;
  onPanToWorld: (point: { x: number; y: number }) => void;
};

function kindTint(node: MinimapNode) {
  return stepTint(Boolean(node.asksHuman));
}

export function CanvasMinimap({
  nodes,
  metrics,
  activeId,
  compact = false,
  raised = false,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFit,
  onPanToNode,
  onPanToWorld,
}: CanvasMinimapProps) {
  const labelId = useId();
  // The map covers the step fields on a phone, so it waits for a tap there.
  const [phoneMapOpen, setPhoneMapOpen] = useState(false);
  const mapOpen = !compact || phoneMapOpen;
  const mapWidth = compact ? 112 : 148;
  const mapHeight = compact ? 78 : 104;
  const world = useMemo(() => {
    const bounds = unionRects(nodes);
    if (!bounds) {
      return {
        x: 0,
        y: 0,
        width: Math.max(1, metrics.contentWidth),
        height: Math.max(1, metrics.contentHeight),
      };
    }
    const pad = 24;
    return {
      x: bounds.x - pad,
      y: bounds.y - pad,
      width: bounds.width + pad * 2,
      height: bounds.height + pad * 2,
    };
  }, [metrics.contentHeight, metrics.contentWidth, nodes]);
  const layout = minimapLayout(world, mapWidth, mapHeight);
  const viewport = worldToMinimap(visibleWorldRect(metrics), layout);
  const edges = nodes.slice(0, -1).map((node, index) => {
    const next = nodes[index + 1];
    const from = worldToMinimap(node, layout);
    const to = worldToMinimap(next, layout);
    return {
      id: `${node.id}-${next.id}`,
      x1: from.x + from.width / 2,
      y1: from.y + from.height,
      x2: to.x + to.width / 2,
      y2: to.y,
    };
  });

  function panFromPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    onPanToWorld(
      minimapToWorld(event.clientX - bounds.left, event.clientY - bounds.top, layout),
    );
  }

  return (
    <div
      data-canvas-minimap=""
      className={`pointer-events-none absolute right-3 z-20 ${raised ? "bottom-16" : "bottom-3"}`}
    >
      <div
        className="pointer-events-auto flex flex-col gap-1.5 rounded-[12px] border bg-surface p-1.5 shadow-card"
        style={{ borderColor: color.border }}
      >
        {mapOpen ? (
        <div
          role="navigation"
          aria-labelledby={labelId}
          className="relative overflow-hidden rounded-[8px]"
          style={{
            width: mapWidth,
            height: mapHeight,
            background: color.canvas,
            boxShadow: `inset 0 0 0 1px ${color.border}`,
          }}
          onPointerDown={panFromPointer}
        >
          <p id={labelId} className="sr-only">
            Workflow minimap
          </p>
          <svg
            aria-hidden
            width={mapWidth}
            height={mapHeight}
            className="absolute inset-0"
          >
            {edges.map((edge) => (
              <line
                key={edge.id}
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke={color.dashed}
                strokeWidth={1.25}
              />
            ))}
          </svg>
          {nodes.map((node) => {
            const box = worldToMinimap(node, layout);
            const tint = kindTint(node);
            const active = node.id === activeId;
            return (
              <button
                key={node.id}
                type="button"
                data-minimap-node={node.id}
                data-minimap-active={active ? "true" : undefined}
                aria-label={`Go to ${node.label}`}
                aria-current={active ? "step" : undefined}
                className="focus-ring-icon absolute rounded-[3px] border-0 p-0"
                style={{
                  left: box.x,
                  top: box.y,
                  width: box.width,
                  height: Math.max(6, box.height),
                  background: active
                    ? `color-mix(in srgb, ${accent} 28%, ${tint.tint})`
                    : tint.tint,
                  boxShadow: active
                    ? `0 0 0 2px ${accent}`
                    : `inset 0 0 0 1px ${tint.ink}`,
                }}
                onClick={() => onPanToNode(node.id)}
              />
            );
          })}
          <ViewportMark rect={viewport} mapWidth={mapWidth} mapHeight={mapHeight} />
        </div>
        ) : (
          <p id={labelId} className="sr-only">
            Workflow minimap
          </p>
        )}
        <div
          role="group"
          aria-label="Canvas zoom"
          className="flex items-center gap-0.5"
        >
          {compact ? (
            <button
              type="button"
              className="focus-ring h-6 rounded-[6px] px-1.5 text-[11px] font-medium"
              style={{ color: color.ink, background: color.field }}
              aria-expanded={mapOpen}
              onClick={() => setPhoneMapOpen((open) => !open)}
            >
              {mapOpen ? "Hide map" : "Map"}
            </button>
          ) : null}
          <ZoomButton label="Zoom out" onClick={onZoomOut}>
            −
          </ZoomButton>
          <button
            type="button"
            className="focus-ring h-6 min-w-[44px] rounded-[6px] px-1 text-[11px] font-medium tabular-nums"
            style={{ color: color.ink }}
            aria-label={`Reset zoom to 100 percent, currently ${formatZoomPercent(metrics.zoom)}`}
            onClick={onResetZoom}
          >
            {formatZoomPercent(metrics.zoom)}
          </button>
          <ZoomButton label="Zoom in" onClick={onZoomIn}>
            +
          </ZoomButton>
          <button
            type="button"
            className="focus-ring ml-auto h-6 rounded-[6px] px-1.5 text-[11px] font-medium"
            style={{ color: color.ink, background: color.field }}
            aria-label="Fit to view"
            onClick={onFit}
          >
            {compact ? "Fit" : "Fit to view"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ZoomButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="focus-ring flex size-6 items-center justify-center rounded-[6px] text-[13px] font-medium"
      style={{ color: color.ink, background: color.field }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ViewportMark({
  rect,
  mapWidth,
  mapHeight,
}: {
  rect: Rect;
  mapWidth: number;
  mapHeight: number;
}) {
  const left = Math.max(0, rect.x);
  const top = Math.max(0, rect.y);
  const right = Math.min(mapWidth, rect.x + rect.width);
  const bottom = Math.min(mapHeight, rect.y + rect.height);
  return (
    <span
      aria-hidden
      data-minimap-viewport=""
      className="pointer-events-none absolute rounded-[3px]"
      style={{
        left,
        top,
        width: Math.max(8, right - left),
        height: Math.max(8, bottom - top),
        border: `1.5px solid ${accent}`,
        background: `color-mix(in srgb, ${accent} 12%, transparent)`,
      }}
    />
  );
}
