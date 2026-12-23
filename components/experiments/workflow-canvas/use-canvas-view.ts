"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import {
  ZOOM_DEFAULT,
  clampZoom,
  contentOffsetX,
  fitZoom,
  scrollAfterZoom,
  scrollToCenterRect,
  sizerSize,
  stepZoom,
  unionRects,
  type CanvasNodeBox,
  type CanvasViewMetrics,
} from "@/lib/experiments/workflow-canvas/canvas-view";

export type CanvasViewState = CanvasViewMetrics & {
  nodes: CanvasNodeBox[];
};

const EMPTY_VIEW: CanvasViewState = {
  zoom: ZOOM_DEFAULT,
  viewWidth: 0,
  viewHeight: 0,
  contentWidth: 0,
  contentHeight: 0,
  scrollLeft: 0,
  scrollTop: 0,
  nodes: [],
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readNodes(content: HTMLElement, zoom: number): CanvasNodeBox[] {
  const contentRect = content.getBoundingClientRect();
  const boxes: CanvasNodeBox[] = [];
  for (const node of content.querySelectorAll<HTMLElement>("[data-replay-target]")) {
    const id = node.getAttribute("data-replay-target");
    if (!id) {
      continue;
    }
    const rect = node.getBoundingClientRect();
    boxes.push({
      id,
      x: (rect.left - contentRect.left) / zoom,
      y: (rect.top - contentRect.top) / zoom,
      width: rect.width / zoom,
      height: rect.height / zoom,
    });
  }
  return boxes;
}

function readView(
  scroller: HTMLElement,
  content: HTMLElement,
  zoom: number,
): CanvasViewState {
  return {
    zoom,
    viewWidth: scroller.clientWidth,
    viewHeight: scroller.clientHeight,
    contentWidth: content.offsetWidth,
    contentHeight: content.offsetHeight,
    scrollLeft: scroller.scrollLeft,
    scrollTop: scroller.scrollTop,
    nodes: readNodes(content, zoom),
  };
}

export function useCanvasView(
  scrollerRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
) {
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [view, setView] = useState<CanvasViewState>(EMPTY_VIEW);
  const zoomRef = useRef(zoom);
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);

  const measure = useCallback(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) {
      return;
    }
    setView(readView(scroller, content, zoomRef.current));
  }, [contentRef, scrollerRef]);

  useLayoutEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) {
      return;
    }
    if (pendingScroll.current) {
      scroller.scrollLeft = pendingScroll.current.left;
      scroller.scrollTop = pendingScroll.current.top;
      pendingScroll.current = null;
    }
    measure();
    const observer = new ResizeObserver(() => measure());
    observer.observe(scroller);
    observer.observe(content);
    for (const node of content.querySelectorAll("[data-replay-target]")) {
      observer.observe(node);
    }
    const mutations = new MutationObserver(() => measure());
    mutations.observe(content, { childList: true, subtree: true });
    scroller.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      scroller.removeEventListener("scroll", measure);
    };
  }, [contentRef, measure, scrollerRef, zoom]);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const scroller = scrollerRef.current;
      const content = contentRef.current;
      const zoomed = clampZoom(nextZoom);
      if (!scroller || !content) {
        setZoom(zoomed);
        return;
      }
      const current = readView(scroller, content, zoomRef.current);
      pendingScroll.current = scrollAfterZoom(current, zoomed);
      setZoom(zoomed);
    },
    [contentRef, scrollerRef],
  );

  const zoomIn = useCallback(() => {
    applyZoom(stepZoom(zoomRef.current, 1));
  }, [applyZoom]);

  const zoomOut = useCallback(() => {
    applyZoom(stepZoom(zoomRef.current, -1));
  }, [applyZoom]);

  const resetZoom = useCallback(() => {
    applyZoom(ZOOM_DEFAULT);
  }, [applyZoom]);

  const panTo = useCallback(
    (left: number, top: number) => {
      const scroller = scrollerRef.current;
      if (!scroller) {
        return;
      }
      scroller.scrollTo({
        left,
        top,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    },
    [scrollerRef],
  );

  const panToNode = useCallback(
    (id: string) => {
      const scroller = scrollerRef.current;
      const content = contentRef.current;
      if (!scroller || !content) {
        return;
      }
      const current = readView(scroller, content, zoomRef.current);
      const node = current.nodes.find((item) => item.id === id);
      if (!node) {
        return;
      }
      const next = scrollToCenterRect(node, current);
      panTo(next.left, next.top);
    },
    [contentRef, panTo, scrollerRef],
  );

  const panToWorld = useCallback(
    (point: { x: number; y: number }) => {
      const scroller = scrollerRef.current;
      const content = contentRef.current;
      if (!scroller || !content) {
        return;
      }
      const current = readView(scroller, content, zoomRef.current);
      const next = scrollToCenterRect(
        { x: point.x, y: point.y, width: 0, height: 0 },
        current,
      );
      panTo(next.left, next.top);
    },
    [contentRef, panTo, scrollerRef],
  );

  const fitToView = useCallback(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) {
      return;
    }
    const current = readView(scroller, content, zoomRef.current);
    const bounds = unionRects(current.nodes);
    if (!bounds) {
      return;
    }
    const nextZoom = fitZoom(bounds, current.viewWidth, current.viewHeight);
    const nextScroll = scrollToCenterRect(bounds, {
      ...current,
      zoom: nextZoom,
    });
    pendingScroll.current = nextScroll;
    if (nextZoom === zoomRef.current) {
      scroller.scrollTo({
        left: nextScroll.left,
        top: nextScroll.top,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
      pendingScroll.current = null;
      measure();
      return;
    }
    setZoom(nextZoom);
  }, [contentRef, measure, scrollerRef]);

  const sizer = sizerSize(
    view.viewWidth,
    view.viewHeight,
    view.contentWidth || view.viewWidth,
    view.contentHeight || view.viewHeight,
    zoom,
  );

  return {
    zoom,
    view,
    sizer,
    offsetX: contentOffsetX(view.viewWidth, zoom),
    zoomIn,
    zoomOut,
    resetZoom,
    fitToView,
    panToNode,
    panToWorld,
    measure,
  };
}
