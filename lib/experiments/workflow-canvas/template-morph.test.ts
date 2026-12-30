import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { materializeTemplate, TEMPLATES } from "./templates";
import {
  morphCanvasNodeIds,
  morphChipTargets,
  morphNodeLayoutId,
  morphStepLayoutId,
} from "./template-morph";

describe("template morph mapping", () => {
  test("preview chips land on the matching canvas nodes", () => {
    const digest = TEMPLATES.find(
      (template) => template.id === "daily-inbox-digest",
    );
    assert.ok(digest);
    const flow = materializeTemplate(digest);
    const targets = morphChipTargets(digest, flow);
    // The last chip is the classify step that closes every flow. It fades.
    assert.equal(targets.length, morphCanvasNodeIds(flow).length + 1);
    assert.deepEqual(
      targets.map((target) =>
        "nodeIndex" in target ? target.nodeIndex : "fade",
      ),
      [...morphCanvasNodeIds(flow).map((_, index) => index), "fade"],
    );
  });

  test("the triage classify chip fades because that step is not on the canvas yet", () => {
    const triage = TEMPLATES[0];
    assert.equal(triage?.id, "triage-support-tickets");
    const flow = materializeTemplate(triage!);
    const targets = morphChipTargets(triage!, flow);
    assert.deepEqual(targets.at(-1), { chipIndex: 3, fade: true });
    assert.equal(morphCanvasNodeIds(flow).length, 3);
    assert.equal(
      morphNodeLayoutId(0, ["trigger", "condition", "action", "ai"]),
      morphStepLayoutId(0),
    );
    assert.equal(
      morphNodeLayoutId(3, ["trigger", "condition", "action", "ai"]),
      morphStepLayoutId(3),
    );
    assert.equal(morphNodeLayoutId(4, ["trigger", "condition"]), undefined);
  });
});
