import { expect, test } from "@playwright/test";

test("minimap and zoom controls move the canvas", async ({ page }) => {
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();

  const minimap = page.locator("[data-canvas-minimap]");
  await expect(minimap).toBeVisible();
  await expect(minimap.getByRole("button", { name: "Zoom out" })).toBeVisible();
  await expect(minimap.getByRole("button", { name: "Zoom in" })).toBeVisible();
  await expect(minimap.getByRole("button", { name: "Fit to view" })).toBeVisible();
  await expect(page.locator("[data-minimap-viewport]")).toBeVisible();
  await expect(page.locator("[data-minimap-node]")).toHaveCount(4);

  await minimap.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.locator("[data-workflow-canvas]")).toHaveAttribute(
    "data-canvas-zoom",
    "1.1",
  );
  await expect(
    minimap.getByRole("button", { name: /Reset zoom to 100 percent, currently 110%/ }),
  ).toBeVisible();

  await minimap.getByRole("button", { name: /Reset zoom to 100 percent/ }).click();
  await expect(page.locator("[data-workflow-canvas]")).toHaveAttribute(
    "data-canvas-zoom",
    "1",
  );

  await page.setViewportSize({ width: 1280, height: 480 });
  const canvas = page.locator("[data-workflow-canvas]");
  await minimap.getByRole("button", { name: "Fit to view" }).click();
  await expect
    .poll(async () =>
      Number(await canvas.getAttribute("data-canvas-zoom")),
    )
    .toBeLessThan(1);

  await minimap.getByRole("button", { name: /Reset zoom to 100 percent/ }).click();
  await canvas.evaluate((element) => {
    element.scrollTop = 0;
  });
  await minimap.getByRole("button", { name: "Go to Classify intent" }).click();
  await expect
    .poll(() => canvas.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
});

test("a test run highlights the active step on the minimap", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas?flow=support-triage&still=5");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Test run" }).click();
  await expect(page.locator("[data-minimap-active=true]")).toBeVisible({
    timeout: 20_000,
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the minimap stays clear of the phone action bar", async ({ page }) => {
    await page.goto("/experiments/workflow-canvas?flow=support-triage");
    await expect(
      page.getByRole("heading", { name: "Support triage" }),
    ).toBeVisible();
    const minimap = page.locator("[data-canvas-minimap]");
    const palette = page.getByRole("button", { name: "Node palette" });
    await expect(minimap).toBeVisible();
    await minimap.getByRole("button", { name: "Hide map" }).click();
    await expect(page.locator("[data-minimap-node]")).toHaveCount(0);
    await minimap.getByRole("button", { name: "Map" }).click();
    await expect(page.locator("[data-minimap-node]")).toHaveCount(4);
    const minimapBox = await minimap.boundingBox();
    const paletteBox = await palette.boundingBox();
    expect(minimapBox).not.toBeNull();
    expect(paletteBox).not.toBeNull();
    expect(minimapBox!.y + minimapBox!.height).toBeLessThanOrEqual(
      paletteBox!.y + 1,
    );

    await page.getByRole("button", { name: "Test run" }).click();
    const retry = page.getByRole("button", { name: "Retry step" });
    await expect(retry).toBeVisible({ timeout: 20_000 });
    await retry.scrollIntoViewIfNeeded();
    const retryBox = await retry.boundingBox();
    const minimapAfter = await minimap.boundingBox();
    expect(retryBox).not.toBeNull();
    expect(minimapAfter).not.toBeNull();
    const overlaps =
      retryBox!.x < minimapAfter!.x + minimapAfter!.width &&
      retryBox!.x + retryBox!.width > minimapAfter!.x &&
      retryBox!.y < minimapAfter!.y + minimapAfter!.height &&
      retryBox!.y + retryBox!.height > minimapAfter!.y;
    expect(overlaps).toBe(false);
    const wider = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(wider).toBe(false);
  });
});
