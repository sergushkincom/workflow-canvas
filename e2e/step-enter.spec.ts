import { expect, type Page, test } from "@playwright/test";

async function openBlankCanvas(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Start with a template" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Start from scratch" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-node-palette]")).toBeVisible();
}

function palette(page: Page) {
  return page.locator("[data-node-palette]");
}

test("a new step scales in and the edge above it draws on", async ({
  page,
}) => {
  await page.goto("/experiments/workflow-canvas");
  await openBlankCanvas(page);
  await expect(page.locator("[data-edge-draw]")).toHaveCount(0);

  await page.evaluate(() => {
    const target = window as Window & {
      __entrance?: Promise<{
        stepName: string;
        stepDuration: string;
        stepEasing: string;
        transforms: string[];
        edgeName: string;
        edgeDuration: string;
        offsets: string[];
      } | null>;
    };
    target.__entrance = new Promise((resolve) => {
      const nextFrame = () =>
        new Promise<void>((done) => {
          requestAnimationFrame(() => done());
        });
      const observer = new MutationObserver(() => {
        const step = document.querySelector("div[data-step-id]");
        if (!step) {
          return;
        }
        observer.disconnect();
        void (async () => {
          const transforms = new Set<string>();
          const offsets = new Set<string>();
          const sampleUntil = performance.now() + 640;
          while (performance.now() < sampleUntil) {
            transforms.add(getComputedStyle(step).transform);
            const line = document.querySelector("[data-edge-draw='run'] line");
            if (line) {
              offsets.add(getComputedStyle(line).strokeDashoffset);
            }
            await nextFrame();
          }
          const stepStyle = getComputedStyle(step);
          const line = document.querySelector("[data-edge-draw='run'] line");
          const lineStyle = line ? getComputedStyle(line) : null;
          resolve({
            stepName: stepStyle.animationName,
            stepDuration: stepStyle.animationDuration,
            stepEasing: stepStyle.animationTimingFunction.replaceAll(" ", ""),
            transforms: [...transforms],
            edgeName: lineStyle?.animationName ?? "",
            edgeDuration: lineStyle?.animationDuration ?? "",
            offsets: [...offsets],
          });
        })();
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
  });

  await palette(page).getByRole("button", { name: "Send email" }).click();
  const entrance = await page.evaluate(
    () =>
      (
        window as Window & {
          __entrance?: Promise<{
            stepName: string;
            stepDuration: string;
            stepEasing: string;
            transforms: string[];
            edgeName: string;
            edgeDuration: string;
            offsets: string[];
          } | null>;
        }
      ).__entrance ?? null,
  );
  expect(entrance).not.toBeNull();
  expect(entrance?.stepName).toBe("node-in");
  expect(entrance?.stepDuration).toBe("0.48s");
  expect(entrance?.stepEasing).toBe("cubic-bezier(0.34,1.56,0.64,1)");
  expect(entrance?.transforms.some((value) => value !== "none")).toBe(true);
  expect(entrance?.edgeName).toBe("edge-draw");
  expect(entrance?.edgeDuration).toBe("0.48s");
  expect((entrance?.offsets.length ?? 0) > 1).toBe(true);

  await expect(page.locator("svg[data-edge-flow='rest']")).toHaveCount(3);
  await expect(page.locator("[data-edge-draw]")).toHaveCount(1);
});

test("reduced motion shows the new step and its edge without the spring", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/experiments/workflow-canvas");
  await openBlankCanvas(page);

  await palette(page).getByRole("button", { name: "Wait" }).click();

  const step = page.locator("div[data-step-id]");
  await expect(step).toHaveCount(1);
  const entrance = await step.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      name: style.animationName,
      duration: style.animationDuration,
      easing: style.animationTimingFunction,
      transform: style.transform,
    };
  });
  expect(entrance.name).toBe("node-in");
  expect(entrance.duration).toBe("0.12s");
  expect(entrance.easing).toBe("ease-out");
  expect(entrance.transform).toBe("none");
  await expect(page.locator("[data-edge-draw]")).toHaveCount(0);
  await expect(page.locator("svg[data-edge-flow='rest'] line")).toHaveCount(3);
});
