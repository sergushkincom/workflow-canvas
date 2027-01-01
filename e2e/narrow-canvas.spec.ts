import { expect, test } from "@playwright/test";

async function expectNodeInsideCanvas(page: import("@playwright/test").Page) {
  const canvas = page.locator("[data-workflow-canvas]");
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  const cards = page.locator(".node-card");
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const cardBox = await cards.nth(index).boundingBox();
    expect(cardBox).not.toBeNull();
    expect(cardBox!.x).toBeGreaterThanOrEqual(canvasBox!.x - 1);
    expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(
      canvasBox!.x + canvasBox!.width + 1,
    );
  }
}

async function expectNoPageScroll(page: import("@playwright/test").Page) {
  const wider = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
  );
  expect(wider).toBe(false);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]) {
  test(`a waiting step can be confirmed at ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(
      "/experiments/workflow-canvas?flow=support-triage&still=5",
    );
    await expect(
      page.getByRole("heading", { name: "Support triage" }),
    ).toBeVisible();
    if (viewport.width < 768) {
      await page.getByRole("button", { name: "Controls" }).click();
    }
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(page.getByRole("slider", { name: "Ask me below" })).toBeVisible();
    await expectNodeInsideCanvas(page);
    await expectNoPageScroll(page);

    await page.getByRole("button", { name: "Test run" }).click();
    await page.getByRole("button", { name: "Retry step" }).click();
    const email = page.getByRole("group", { name: "Send email decision" });
    await expect(email).toBeVisible({ timeout: 20_000 });
    await email.getByRole("button", { name: "Approve" }).click();

    const decision = page.getByRole("group", {
      name: "Classify intent decision",
    });
    await expect(decision).toBeVisible({ timeout: 20_000 });
    await expect(decision.getByText("62% confident")).toBeVisible();
    await decision.getByRole("button", { name: "Confirm and continue" }).click();
    await expect(page.getByText("Run complete")).toBeVisible({ timeout: 20_000 });
    await expectNoPageScroll(page);
  });
}

test.describe("phone top bar", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("starts short, with the map closed and the controls a tap away", async ({
    page,
  }) => {
    await page.goto("/experiments/workflow-canvas?flow=support-triage&still=5");
    await expect(
      page.getByRole("heading", { name: "Support triage" }),
    ).toBeVisible();
    await expect(page.locator("[data-minimap-node]")).toHaveCount(0);

    const controls = page.getByRole("button", { name: "Controls" });
    const slider = page.getByRole("slider", { name: "Ask me below" });
    const header = page.locator("header", { has: controls });
    await expect(controls).toHaveAttribute("aria-expanded", "false");
    await expect(slider).toBeHidden();
    await expect(page.getByText("4 steps", { exact: true })).toBeVisible();
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(84);

    await controls.click();
    await expect(controls).toHaveAttribute("aria-expanded", "true");
    await expect(slider).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expectNoPageScroll(page);
    await controls.click();
    await expect(slider).toBeHidden();
  });
});

test.describe("reduced motion", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });

  test("the phone picker is in its final state", async ({ page }) => {
    await page.goto("/experiments/workflow-canvas");
    const dialog = page.getByRole("dialog", { name: "Start with a template" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("searchbox", { name: "Search templates" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Edit this template" }).click();
    await expect(
      page.getByRole("heading", { name: "Triage support tickets" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Test run" })).toBeEnabled();
  });
});
