export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 2;
export const ZOOM_STEP = 0.1;
export const ZOOM_DEFAULT = 1;
export const FIT_PADDING = 32;

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CanvasNodeBox = Rect & {
  id: string;
};

export type CanvasViewMetrics = {
  zoom: number;
  viewWidth: number;
  viewHeight: number;
  contentWidth: number;
  contentHeight: number;
  scrollLeft: number;
  scrollTop: number;
};

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return ZOOM_DEFAULT;
  }
  const rounded = Math.round(zoom * 100) / 100;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, rounded));
}

export function stepZoom(zoom: number, direction: 1 | -1): number {
  return clampZoom(zoom + direction * ZOOM_STEP);
}

export function formatZoomPercent(zoom: number): string {
  return `${Math.round(clampZoom(zoom) * 100)}%`;
}

/** Horizontal shift that keeps the scaled flow centered when zoomed out. */
export function contentOffsetX(viewWidth: number, zoom: number): number {
  const scaled = viewWidth * zoom;
  const sizer = Math.max(viewWidth, scaled);
  return (sizer - scaled) / 2;
}

export function sizerSize(
  viewWidth: number,
  viewHeight: number,
  contentWidth: number,
  contentHeight: number,
  zoom: number,
): { width: number; height: number } {
  return {
    width: Math.max(viewWidth, contentWidth * zoom),
    height: Math.max(viewHeight, contentHeight * zoom),
  };
}

export function unionRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) {
    return null;
  }
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const rect of rects) {
    left = Math.min(left, rect.x);
    top = Math.min(top, rect.y);
    right = Math.max(right, rect.x + rect.width);
    bottom = Math.max(bottom, rect.y + rect.height);
  }
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function fitZoom(
  bounds: Rect,
  viewWidth: number,
  viewHeight: number,
  padding = FIT_PADDING,
): number {
  const innerW = Math.max(1, viewWidth - padding * 2);
  const innerH = Math.max(1, viewHeight - padding * 2);
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  // Fit never enlarges past 100%. A short flow stays at the default size.
  return clampZoom(Math.min(ZOOM_DEFAULT, innerW / width, innerH / height));
}

export function visibleWorldRect(metrics: CanvasViewMetrics): Rect {
  const offsetX = contentOffsetX(metrics.viewWidth, metrics.zoom);
  return {
    x: (metrics.scrollLeft - offsetX) / metrics.zoom,
    y: metrics.scrollTop / metrics.zoom,
    width: metrics.viewWidth / metrics.zoom,
    height: metrics.viewHeight / metrics.zoom,
  };
}

export function scrollToCenterRect(
  rect: Rect,
  metrics: Omit<CanvasViewMetrics, "scrollLeft" | "scrollTop">,
): { left: number; top: number } {
  const offsetX = contentOffsetX(metrics.viewWidth, metrics.zoom);
  const centerX = offsetX + (rect.x + rect.width / 2) * metrics.zoom;
  const centerY = (rect.y + rect.height / 2) * metrics.zoom;
  const maxLeft = Math.max(
    0,
    sizerSize(
      metrics.viewWidth,
      metrics.viewHeight,
      metrics.contentWidth,
      metrics.contentHeight,
      metrics.zoom,
    ).width - metrics.viewWidth,
  );
  const maxTop = Math.max(
    0,
    sizerSize(
      metrics.viewWidth,
      metrics.viewHeight,
      metrics.contentWidth,
      metrics.contentHeight,
      metrics.zoom,
    ).height - metrics.viewHeight,
  );
  return {
    left: Math.min(maxLeft, Math.max(0, centerX - metrics.viewWidth / 2)),
    top: Math.min(maxTop, Math.max(0, centerY - metrics.viewHeight / 2)),
  };
}

export function scrollAfterZoom(
  metrics: CanvasViewMetrics,
  nextZoom: number,
): { left: number; top: number } {
  const zoom = clampZoom(nextZoom);
  const world = visibleWorldRect(metrics);
  const center = {
    x: world.x + world.width / 2,
    y: world.y + world.height / 2,
    width: 0,
    height: 0,
  };
  return scrollToCenterRect(center, {
    zoom,
    viewWidth: metrics.viewWidth,
    viewHeight: metrics.viewHeight,
    contentWidth: metrics.contentWidth,
    contentHeight: metrics.contentHeight,
  });
}

export type MinimapLayout = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export function minimapLayout(
  world: Rect,
  mapWidth: number,
  mapHeight: number,
  padding = 8,
): MinimapLayout {
  const innerW = Math.max(1, mapWidth - padding * 2);
  const innerH = Math.max(1, mapHeight - padding * 2);
  const scale = Math.min(
    innerW / Math.max(1, world.width),
    innerH / Math.max(1, world.height),
  );
  return {
    scale,
    offsetX: padding + (innerW - world.width * scale) / 2 - world.x * scale,
    offsetY: padding + (innerH - world.height * scale) / 2 - world.y * scale,
  };
}

export function worldToMinimap(rect: Rect, layout: MinimapLayout): Rect {
  return {
    x: layout.offsetX + rect.x * layout.scale,
    y: layout.offsetY + rect.y * layout.scale,
    width: Math.max(2, rect.width * layout.scale),
    height: Math.max(2, rect.height * layout.scale),
  };
}

export function minimapToWorld(
  x: number,
  y: number,
  layout: MinimapLayout,
): { x: number; y: number } {
  return {
    x: (x - layout.offsetX) / layout.scale,
    y: (y - layout.offsetY) / layout.scale,
  };
}
