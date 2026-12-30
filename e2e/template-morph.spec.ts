import { expect, test } from "@playwright/test";

test("a template card opens the canvas", async ({ page }) => {
  await page.goto("/experiments/workflow-canvas");
  const dialog = page.getByRole("dialog", { name: "Start with a template" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Edit this template" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Triage support tickets" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Test run" })).toBeEnabled();
  await expect(page.locator("[data-template-morph]")).toHaveCount(0);
});

test("reduced motion opens the template without the morph layer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/experiments/workflow-canvas");
  const dialog = page.getByRole("dialog", { name: "Start with a template" });
  await dialog.getByRole("button", { name: "Edit this template" }).click();
  await expect(page.locator("[data-template-morph]")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Triage support tickets" }),
  ).toBeVisible();
});
