import { expect, test } from "@playwright/test";

import { PLAN_CHANGE_REASON } from "../lib/experiments/workflow-canvas/plan-change";

const caption = `Plan changed: ${PLAN_CHANGE_REASON}`;

test("a deep link opens the revised plan", async ({ page }) => {
  await page.goto("/experiments/workflow-canvas?state=plan-changed");

  await expect(page.getByRole("region", { name: "Plan change" })).toBeVisible();
  await expect(page.getByText(caption)).toBeVisible();
  await expect(
    page.getByRole("banner").getByText("Revised plan", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Showing what changed")).toBeVisible();
  await expect(page.locator("[data-plan-view='after']")).toBeVisible();
  await expect(page.locator("[data-plan-diff='changed']")).toBeInViewport();
  await expect(page.locator("[data-plan-diff='added']")).toBeInViewport();
  await expect(page.locator("[data-plan-diff='removed']")).toBeInViewport();
  await expect(page.getByText("Changed", { exact: true })).toBeVisible();
  await expect(page.getByText("Added", { exact: true })).toBeVisible();
  await expect(page.getByText("Removed", { exact: true })).toBeVisible();
  await expect(page.getByText("Was lifetime value over 5,000")).toBeVisible();
  await expect(page.getByText("Priority", { exact: true })).toBeVisible();
  await expect(page.getByText("Look up customer")).toBeVisible();
  await expect(page.getByText("Send email")).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Start with a template" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/state=plan-changed/);
  await expect(page).toHaveURL(/compare=before/);
  await expect(page.locator("[data-plan-view='before']")).toBeVisible();
  await expect(page.locator("[data-plan-diff]")).toHaveCount(0);
  await expect(page.getByText("Lifetime value", { exact: true })).toBeVisible();
  await expect(page.getByText("Look up customer")).toHaveCount(0);
  await expect(page.getByText(caption)).toBeVisible();

  await page.getByRole("button", { name: "After" }).click();
  await expect(page).not.toHaveURL(/compare=before/);
  await expect(page.locator("[data-plan-diff]")).toHaveCount(3);
  await expect(page.getByText("Look up customer")).toBeVisible();
});

test("compare=before opens the earlier plan", async ({ page }) => {
  await page.goto(
    "/experiments/workflow-canvas?state=plan-changed&compare=before",
  );
  await expect(page.locator("[data-plan-view='before']")).toBeVisible();
  await expect(page.getByText("Lifetime value", { exact: true })).toBeVisible();
  await expect(page.locator("[data-plan-diff]")).toHaveCount(0);
  await expect(page.getByText(caption)).toBeVisible();
});

test("the slider parks the rebuild and keeps it in the URL", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas?state=plan-changed");
  const slider = page.getByRole("slider", { name: "Plan rebuild" });
  await expect(slider).toBeVisible();
  await slider.fill("18");
  await expect(page).toHaveURL(/progress=0\.18/);
  await expect(page.locator("[data-plan-view='changing']")).toBeVisible();
  await expect(page.getByText("Rebuilding the plan")).toBeVisible();
  await expect(page.locator("[data-plan-rewrite]")).toBeVisible();
  await expect(page.getByText("Look up customer")).toHaveCount(0);

  await slider.fill("50");
  await expect(page).toHaveURL(/progress=0\.50/);
  await expect(page.locator("[data-plan-frame='grow']")).toBeVisible();
  await expect(page.getByText("Look up customer")).toBeVisible();

  await slider.fill("70");
  await expect(page).toHaveURL(/progress=0\.70/);
  await expect(page.locator("[data-plan-frame='grow']")).toBeVisible();
  await expect(page.locator("[data-edge-draw='rebuild']")).toHaveCount(2);
  await expect(page.getByText("Look up customer")).toBeVisible();

  await page.goto(
    "/experiments/workflow-canvas?state=plan-changed&progress=0.50",
  );
  await expect(page.locator("[data-plan-progress='0.50']")).toBeVisible();
  await expect(page.getByText("Rebuilding the plan")).toBeVisible();
});

test("play change rebuilds the plan from the earlier version", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas?state=plan-changed");
  await page.getByRole("button", { name: "Play change" }).click();
  await expect(page.getByRole("button", { name: "Playing" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play change" })).toBeVisible({
    timeout: 5_000,
  });
  await expect(page.locator("[data-plan-view='after']")).toBeVisible();
  await expect(page.locator("[data-plan-diff]")).toHaveCount(3);
  await expect(page).not.toHaveURL(/compare=before/);
  await expect(page).not.toHaveURL(/progress=/);
});

test("see a plan change is in the template picker and on the canvas", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas");
  const dialog = page.getByRole("dialog", { name: "Start with a template" });
  await dialog.getByRole("link", { name: "See a plan change" }).click();
  await expect(page).toHaveURL(/state=plan-changed/);
  await expect(page.getByText(caption)).toBeVisible();

  await page.getByRole("link", { name: "Back to the canvas" }).click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Start from scratch" }).click();
  await page.getByRole("link", { name: "See a plan change" }).click();
  await expect(page).toHaveURL(/state=plan-changed/);
  await expect(page.locator("[data-plan-diff='added']")).toBeVisible();
});

test("reduced motion shows the revised plan immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/experiments/workflow-canvas?state=plan-changed");
  const added = page.locator("[data-plan-diff='added']");
  await expect(added).toBeVisible();
  const opacity = await added.evaluate((element) => getComputedStyle(element).opacity);
  expect(opacity).toBe("1");

  await page.getByRole("button", { name: "Before" }).click();
  const earlier = page.getByText("Lifetime value", { exact: true });
  await expect(earlier).toBeVisible();
  const earlierOpacity = await earlier.evaluate(
    (element) => getComputedStyle(element).opacity,
  );
  expect(earlierOpacity).toBe("1");
  await expect(page.locator("[data-plan-frame]")).toHaveCount(0);

  await page.getByRole("button", { name: "Play change" }).click();
  await expect(page.locator("[data-plan-view='after']")).toBeVisible();
  await expect(page.getByText("Look up customer")).toBeVisible();
  await expect(page.locator("[data-plan-frame]")).toHaveCount(0);
});
