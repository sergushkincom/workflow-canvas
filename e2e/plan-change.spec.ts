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
  const flow = page.locator(".plan-diff-swap");
  await expect(flow).toBeVisible();
  const animation = await flow.evaluate(
    (element) => getComputedStyle(element).animationName,
  );
  expect(animation).toBe("none");
  await expect(page.getByText("Lifetime value", { exact: true })).toBeVisible();
});
