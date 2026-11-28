import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ASK_BELOW_MAX,
  ASK_BELOW_MIN,
  DEFAULT_ASK_BELOW,
  STEP_CONFIDENCE,
  autonomyFor,
  readAskBelow,
} from "./autonomy";

describe("autonomy", () => {
  test("the default line is above 62, so the sample step still asks", () => {
    assert.ok(DEFAULT_ASK_BELOW > STEP_CONFIDENCE);
    assert.equal(autonomyFor(DEFAULT_ASK_BELOW), "ask");
  });

  test("at the confidence, and above it, the step runs alone", () => {
    assert.equal(autonomyFor(STEP_CONFIDENCE), "alone");
    assert.equal(autonomyFor(STEP_CONFIDENCE - 1), "alone");
    assert.equal(autonomyFor(ASK_BELOW_MIN), "alone");
  });

  test("one percent under the line, the step asks", () => {
    assert.equal(autonomyFor(STEP_CONFIDENCE + 1), "ask");
    assert.equal(autonomyFor(ASK_BELOW_MAX), "ask");
  });

  test("readAskBelow accepts a whole percent and rejects anything else", () => {
    assert.equal(readAskBelow(0), 0);
    assert.equal(readAskBelow(62), 62);
    assert.equal(readAskBelow(100), 100);
    assert.equal(readAskBelow(62.5), null);
    assert.equal(readAskBelow(-1), null);
    assert.equal(readAskBelow(101), null);
    assert.equal(readAskBelow("80"), null);
    assert.equal(readAskBelow(undefined), null);
  });
});
