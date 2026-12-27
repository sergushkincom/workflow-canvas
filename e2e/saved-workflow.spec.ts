import { expect, test, type Page } from "@playwright/test";

const CANVAS = "/experiments/workflow-canvas";

async function openTemplate(page: Page) {
  await page.goto(CANVAS);
  await page
    .getByRole("button", { name: /Edit this template/ })
    .first()
    .click();
  await expect(page.locator("[data-workflow-canvas]")).toBeVisible();
  const name = await page.locator("#workflow-title").innerText();
  await expect(page.getByText("Draft · saved in this browser")).toBeVisible();
  return name;
}

test("a workflow survives a reload with its edits", async ({ page }) => {
  const name = await openTemplate(page);
  const steps = page.getByText(/^\d+ steps?( · \d+ incomplete)?$/);
  const before = await steps.innerText();
  await page.getByRole("button", { name: /^Send email/ }).first().click();
  await expect(steps).not.toHaveText(before);
  const after = await steps.innerText();

  await page.reload();
  await expect(page.locator("#workflow-title")).toHaveText(name);
  await expect(steps).toHaveText(after);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("an edit after Copy link is what a reload brings back", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openTemplate(page);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page).toHaveURL(/#c\./);

  const steps = page.getByText(/^\d+ steps?( · \d+ incomplete)?$/);
  const before = await steps.innerText();
  await page.getByRole("button", { name: /^Send email/ }).first().click();
  await expect(steps).not.toHaveText(before);
  await expect(page).not.toHaveURL(/#c\./);
  const after = await steps.innerText();

  await page.reload();
  await expect(steps).toHaveText(after);
});

test("opening someone else's link leaves the saved workflow alone", async ({
  page,
}) => {
  const name = await openTemplate(page);
  await page.goto(`${CANVAS}?flow=support-triage`);
  await expect(page.locator("#workflow-title")).toHaveText("Support triage");
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();

  await page.goto(CANVAS);
  await expect(page.locator("#workflow-title")).toHaveText(name);
});

test("start over asks once, then forgets the workflow", async ({ page }) => {
  const name = await openTemplate(page);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  const card = page.getByRole("region", { name: "Saved workflow" });
  await expect(card).toContainText(`${name} is saved in this browser.`);

  await card.getByRole("button", { name: "Start over" }).click();
  await card.getByRole("button", { name: "Keep it" }).click();
  await card.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#workflow-title")).toHaveText(name);

  await page.getByRole("button", { name: "Home", exact: true }).click();
  await card.getByRole("button", { name: "Start over" }).click();
  await card.getByRole("button", { name: "Delete" }).click();
  await expect(card).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Start with a template" }),
  ).toBeVisible();
});
