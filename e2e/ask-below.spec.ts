import { expect, test } from "@playwright/test";

import { LINK_COPIED } from "../lib/experiments/workflow-canvas/canvas-link";

test("lowering the line lets the classify step decide, and the link keeps it", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();

  const slider = page.getByRole("slider", { name: "Ask me below" });
  await expect(slider).toHaveValue("80");
  await expect(page.getByText("Asks you", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Runs alone", { exact: true })).toHaveCount(2);

  await slider.fill("50");
  await expect(slider).toHaveValue("50");
  await expect(page.getByText("Asks you", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Runs alone", { exact: true })).toHaveCount(3);

  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.locator("[data-canvas-toast]")).toHaveText(LINK_COPIED);
  const shared = page.url();

  await page.goto("about:blank");
  await page.goto(shared);
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();
  await expect(page.getByRole("slider", { name: "Ask me below" })).toHaveValue(
    "50",
  );
  await expect(page.getByText("Runs alone", { exact: true })).toHaveCount(3);

  await page.getByRole("button", { name: "Test run" }).click();
  await page.getByRole("button", { name: "Retry step" }).click();
  const emailDecision = page.getByRole("group", { name: "Send email decision" });
  await expect(emailDecision).toBeVisible({ timeout: 20_000 });
  await emailDecision.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("decided at 62%")).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole("group", { name: "Classify intent decision" }),
  ).toHaveCount(0);
  await expect(page.getByText("Run complete")).toBeVisible();
  await expect(page.getByText("confirmed by you")).toHaveCount(1);
});
