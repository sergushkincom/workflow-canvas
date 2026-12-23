import { expect, test } from "@playwright/test";

test("the site opens on the editor, not on a page that links to it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("dialog")).toContainText("Start with a template");
  await page.getByRole("button", { name: /Edit this template/ }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: /Test run/ })).toBeVisible();
});
