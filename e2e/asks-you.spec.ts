import { expect, test } from "@playwright/test";

const PLAN_CHANGE =
  "Plan changed: Hold the email · you said Don't email her yet";

test("an asking step can be toggled, paused, and sent back", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();

  const askSteps = page.getByRole("radiogroup", { name: "Action steps" });
  const slider = page.getByRole("slider", { name: "Ask me below" });
  await expect(slider).toHaveValue("80");
  await expect(askSteps.getByRole("radio", { name: "All" })).toBeChecked();

  const email = page.locator("[data-step-id=seed-email]");
  await email.getByRole("button", { name: "Asks you" }).click();
  await expect(email.getByRole("button", { name: "Runs alone" })).toBeVisible();
  await expect(askSteps.getByRole("radio", { name: "None" })).toBeChecked();
  await expect(slider).toHaveValue("80");

  await email.getByRole("button", { name: "Runs alone" }).click();
  await expect(email.getByRole("button", { name: "Asks you" })).toBeVisible();
  await expect(askSteps.getByRole("radio", { name: "All" })).toBeChecked();

  await page
    .locator("[data-node-palette]")
    .getByRole("button", { name: "Look up customer" })
    .click();
  const lookup = page
    .locator("[data-step-id]")
    .filter({ hasText: "Look up customer" });
  await expect(lookup.getByRole("button", { name: "Runs alone" })).toBeVisible();
  await expect(askSteps.getByRole("radio", { name: "Some" })).toBeChecked();

  await askSteps.getByRole("radio", { name: "None" }).click();
  await expect(email.getByRole("button", { name: "Runs alone" })).toBeVisible();
  await expect(lookup.getByRole("button", { name: "Runs alone" })).toBeVisible();

  await askSteps.getByRole("radio", { name: "All" }).click();
  await expect(email.getByRole("button", { name: "Asks you" })).toBeVisible();
  await expect(lookup.getByRole("button", { name: "Asks you" })).toBeVisible();

  await askSteps.getByRole("radio", { name: "Some" }).click();
  await expect(email.getByRole("button", { name: "Asks you" })).toBeVisible();
  await expect(lookup.getByRole("button", { name: "Runs alone" })).toBeVisible();
  await expect(slider).toHaveValue("80");

  await slider.fill("50");
  await expect(askSteps.getByRole("radio", { name: "Some" })).toBeChecked();

  await page.getByRole("button", { name: "Test run" }).click();
  await page.getByRole("button", { name: "Retry step" }).click();
  const decision = page.getByRole("group", { name: "Send email decision" });
  await expect(decision).toBeVisible({ timeout: 20_000 });
  await expect(decision.getByRole("button", { name: "Approve" })).toBeVisible();
  await expect(
    decision.getByRole("button", { name: "Route to a human" }),
  ).toBeVisible();
  const sendBack = decision.getByRole("button", { name: "Send back" });
  await expect(sendBack).toBeDisabled();

  await decision.getByRole("textbox", { name: "Reason" }).fill(
    "Don't email her yet",
  );
  await expect(sendBack).toBeEnabled();
  await sendBack.click();

  await expect(page.getByText(PLAN_CHANGE)).toBeVisible();
  await expect(page.getByText("decided at 62%")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByLabel(PLAN_CHANGE)).toBeVisible();
  await expect(page.getByText("Run complete")).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Classify intent decision" }),
  ).toHaveCount(0);
  await expect(page.getByText("confirmed by you")).toHaveCount(0);
});

test("routing an asking step to a person ends the run", async ({ page }) => {
  await page.goto("/experiments/workflow-canvas?flow=support-triage");
  await expect(
    page.getByRole("heading", { name: "Support triage" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Test run" }).click();
  const error = page.getByRole("group", { name: "Step error" });
  await expect(error).toBeVisible({ timeout: 20_000 });
  await expect(error).toContainText(
    "The mailbox didn't answer. The note was not sent.",
  );
  await expect(page.locator("[data-edge-flow=halted]")).toHaveCount(1);
  await error.getByRole("button", { name: "Retry step" }).click();
  await expect(error).toHaveCount(0);
  const decision = page.getByRole("group", { name: "Send email decision" });
  await expect(decision).toBeVisible({ timeout: 20_000 });
  await decision.getByRole("button", { name: "Route to a human" }).click();

  await expect(
    page.getByText("Sent to triage queue · no automatic routing applied"),
  ).toBeVisible();
  await expect(page.getByText("Sent to a person")).toBeVisible();
  await expect(page.getByText("Run complete")).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Classify intent decision" }),
  ).toHaveCount(0);
  await expect(page.getByText("confirmed by you")).toHaveCount(0);
});
