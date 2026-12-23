import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoom,
  contentOffsetX,
  fitZoom,
  formatZoomPercent,
  minimapLayout,
  minimapToWorld,
  scrollAfterZoom,
  scrollToCenterRect,
  sizerSize,
  stepZoom,
  unionRects,
  visibleWorldRect,
  worldToMinimap,
} from "./canvas-view";

describe("canvas zoom", () => {
  test("clamps and steps stay inside the allowed range", () => {
    assert.equal(clampZoom(0.1), ZOOM_MIN);
    assert.equal(clampZoom(4), ZOOM_MAX);
    assert.equal(clampZoom(Number.NaN), ZOOM_DEFAULT);
    assert.equal(stepZoom(1, 1), 1.1);
    assert.equal(stepZoom(ZOOM_MIN, -1), ZOOM_MIN);
    assert.equal(formatZoomPercent(1), "100%");
    assert.equal(formatZoomPercent(0.67), "67%");
  });

  test("fit zoom shows the whole graph and never goes above 100%", () => {
    const tall = { x: 40, y: 20, width: 440, height: 1600 };
    const zoom = fitZoom(tall, 800, 600);
    assert.ok(zoom < 1);
    assert.ok(zoom >= ZOOM_MIN);
    assert.equal(fitZoom({ x: 0, y: 0, width: 200, height: 200 }, 800, 600), 1);
  });

  test("zooming keeps the viewport center on the same world point", () => {
    const metrics = {
      zoom: 1,
      viewWidth: 800,
      viewHeight: 600,
      contentWidth: 800,
      contentHeight: 1600,
      scrollLeft: 0,
      scrollTop: 200,
    };
    const before = visibleWorldRect(metrics);
    const next = scrollAfterZoom(metrics, 1.2);
    const after = visibleWorldRect({
      ...metrics,
      zoom: 1.2,
      scrollLeft: next.left,
      scrollTop: next.top,
    });
    assert.ok(Math.abs(before.y + before.height / 2 - (after.y + after.height / 2)) < 1);
  });

  test("centering a node clamps to the scrollable area", () => {
    const scroll = scrollToCenterRect(
      { x: 180, y: 40, width: 440, height: 120 },
      {
        zoom: 1,
        viewWidth: 800,
        viewHeight: 600,
        contentWidth: 800,
        contentHeight: 1400,
      },
    );
    assert.equal(scroll.top, 0);
    const later = scrollToCenterRect(
      { x: 180, y: 1200, width: 440, height: 120 },
      {
        zoom: 1,
        viewWidth: 800,
        viewHeight: 600,
        contentWidth: 800,
        contentHeight: 1400,
      },
    );
    assert.ok(later.top > 0);
  });
});

describe("minimap mapping", () => {
  test("world boxes land inside the map and round-trip", () => {
    const world = unionRects([
      { x: 100, y: 20, width: 440, height: 80 },
      { x: 100, y: 180, width: 440, height: 120 },
    ]);
    assert.ok(world);
    const layout = minimapLayout(world!, 140, 100);
    const mapped = worldToMinimap(
      { x: 100, y: 20, width: 440, height: 80 },
      layout,
    );
    assert.ok(mapped.x >= 0);
    assert.ok(mapped.y >= 0);
    assert.ok(mapped.x + mapped.width <= 140);
    const back = minimapToWorld(mapped.x, mapped.y, layout);
    assert.ok(Math.abs(back.x - 100) < 0.01);
    assert.ok(Math.abs(back.y - 20) < 0.01);
  });

  test("zoomed-out content stays centered in the sizer", () => {
    assert.equal(contentOffsetX(800, 1), 0);
    assert.equal(contentOffsetX(800, 0.5), 200);
    assert.deepEqual(sizerSize(800, 600, 800, 1400, 0.5), {
      width: 800,
      height: 700,
    });
  });
});
