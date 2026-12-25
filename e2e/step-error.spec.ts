import { expect, test } from "@playwright/test";

test("a test run stops at send email, then a retry continues", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await page.getByRole("button", { name: "Test run" }).click();

  const error = page.getByRole("group", { name: "Step error" });
  await expect(error).toBeVisible({ timeout: 20_000 });
  await expect(error.getByRole("button", { name: "Retry step" })).toBeFocused();
  await expect(page.locator("[data-edge-flow=halted]")).toHaveCount(1);
  await expect(page.getByText("Step stopped", { exact: true })).toBeVisible();

  // The canvas is still scrolling to the stopped step, so all three boxes have
  // to come from the same frame.
  const { nodeBox, cardBox, minimapBox } = await page.evaluate(() => {
    const box = (selector: string) =>
      document.querySelector(selector)?.getBoundingClientRect().toJSON() as
        | DOMRect
        | undefined;
    return {
      nodeBox: box("[data-step-id=seed-email] .node-card"),
      cardBox: box('[role=group][aria-label="Step error"]'),
      minimapBox: box("[data-canvas-minimap]"),
    };
  });
  expect(nodeBox).toBeDefined();
  expect(cardBox).toBeDefined();
  expect(minimapBox).toBeDefined();
  expect(cardBox!.y).toBeGreaterThanOrEqual(nodeBox!.y + nodeBox!.height - 1);
  const overlapsMinimap =
    cardBox!.x < minimapBox!.x + minimapBox!.width &&
    cardBox!.x + cardBox!.width > minimapBox!.x &&
    cardBox!.y < minimapBox!.y + minimapBox!.height &&
    cardBox!.y + cardBox!.height > minimapBox!.y;
  expect(overlapsMinimap).toBe(false);

  await error.getByRole("button", { name: "Retry step" }).click();
  await expect(error).toHaveCount(0);
  await expect(page.locator("[data-edge-flow=halted]")).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Send email decision" }),
  ).toBeVisible({ timeout: 20_000 });
});

test.describe("reduced motion", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });

  test("a stopped step does not shake, and the card stays on the phone", async ({
    page,
  }) => {
    await page.goto("/experiments/workflow-canvas?flow=support-triage");
    await page.getByRole("button", { name: "Test run" }).click();

    const error = page.getByRole("group", { name: "Step error" });
    await expect(error).toBeVisible();
    const shake = page.locator("[data-step-id=seed-email] .animate-node-shake");
    await expect(shake).toBeVisible();
    const animation = await shake.evaluate(
      (node) => getComputedStyle(node).animationName,
    );
    expect(animation).toBe("none");

    const canvas = page.locator("[data-workflow-canvas]");
    await error.scrollIntoViewIfNeeded();
    const canvasBox = await canvas.boundingBox();
    const cardBox = await error.boundingBox();
    expect(canvasBox).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(cardBox!.x).toBeGreaterThanOrEqual(canvasBox!.x - 1);
    expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(
      canvasBox!.x + canvasBox!.width + 1,
    );

    await error.getByRole("button", { name: "Retry step" }).click();
    await expect(
      page.getByRole("group", { name: "Send email decision" }),
    ).toBeVisible();
  });
});
