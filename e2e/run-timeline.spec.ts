import { expect, type Page, test } from "@playwright/test";

async function failTheSeededRun(page: Page) {
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();
  await expect(page.locator("[data-run-timeline]")).toHaveCount(0);
  await page.getByRole("button", { name: "Test run" }).click();
  await expect(page.getByRole("group", { name: "Step error" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator("[data-run-timeline]")).toBeVisible();
}

test("a finished run can be replayed from the timeline", async ({ page }) => {
  await failTheSeededRun(page);

  const segments = page.locator("[data-timeline-segment]");
  await expect(segments).toHaveCount(3);
  await expect(segments.nth(0)).toHaveAttribute("data-duration-ms", "600");
  await expect(segments.nth(1)).toHaveAttribute("data-duration-ms", "900");
  await expect(segments.nth(2)).toHaveAttribute("data-duration-ms", "700");
  await expect(page.locator("[data-edge-flow=halted]")).toHaveCount(1);

  const slider = page.getByRole("slider", { name: "Run replay" });
  await slider.focus();
  await slider.press("Home");
  await expect(
    page.locator("[data-replay-target=trigger][data-replay=active]"),
  ).toBeVisible();
  await expect(page.locator("[data-run-timeline]")).toContainText(
    "Ticket #4821 received",
  );
  await expect(page.getByRole("group", { name: "Step error" })).toHaveCount(0);

  await slider.press("ArrowRight");
  await expect(
    page.locator("[data-replay-target=seed-condition][data-replay=active]"),
  ).toBeVisible();
  await expect(page.locator("[data-run-timeline]")).toContainText(
    "Condition met",
  );

  const box = await slider.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width - 8, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + 10, box!.y + box!.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(
    page.locator("[data-replay=active]"),
  ).toBeVisible();

  await slider.press("End");
  await expect(page.locator("[data-replay=active]")).toHaveCount(0);
  const error = page.getByRole("group", { name: "Step error" });
  await expect(error).toBeVisible();
  await expect(error).toContainText(
    "The mailbox didn't answer. The note was not sent.",
  );
  await expect(page.locator("[data-edge-flow=halted]")).toHaveCount(1);
  await error.getByRole("button", { name: "Retry step" }).click();
  await expect(error).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Send email decision" }),
  ).toBeVisible({ timeout: 20_000 });
});

test.describe("phone and reduced motion", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });

  test("the timeline sits under the canvas and the stopped step still fits", async ({
    page,
  }) => {
    await failTheSeededRun(page);

    const canvas = page.locator("[data-workflow-canvas]");
    const timeline = page.locator("[data-run-timeline]");
    const error = page.getByRole("group", { name: "Step error" });
    await error.scrollIntoViewIfNeeded();

    const canvasBox = await canvas.boundingBox();
    const timelineBox = await timeline.boundingBox();
    const cardBox = await error.boundingBox();
    const palette = page.getByRole("button", { name: "Node palette" });
    const paletteBox = await palette.boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(timelineBox).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(paletteBox).not.toBeNull();

    expect(timelineBox!.y).toBeGreaterThanOrEqual(
      canvasBox!.y + canvasBox!.height - 1,
    );
    expect(timelineBox!.y + timelineBox!.height).toBeLessThanOrEqual(
      paletteBox!.y + 1,
    );
    expect(cardBox!.x).toBeGreaterThanOrEqual(canvasBox!.x - 1);
    expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(
      canvasBox!.x + canvasBox!.width + 1,
    );

    const wider = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(wider).toBe(false);

    const motion = await timeline.evaluate((node) => {
      const thumb = node.querySelector(".run-timeline-range");
      const style = thumb ? getComputedStyle(thumb) : null;
      return {
        transition: style?.transitionDuration ?? "",
        animation: style?.animationName ?? "",
      };
    });
    expect(motion.animation).toBe("none");
    expect(motion.transition === "0s" || motion.transition === "0s, 0s").toBe(
      true,
    );

    const slider = page.getByRole("slider", { name: "Run replay" });
    await slider.focus();
    await slider.press("ArrowLeft");
    await expect(
      page.locator("[data-replay-target=seed-email][data-replay=active]"),
    ).toBeVisible();
    await expect(error).toBeVisible();
  });
});
