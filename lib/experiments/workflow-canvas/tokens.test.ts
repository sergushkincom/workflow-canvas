import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { accent, color, humanTint, typeTint } from "./tokens";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light! + 0.05) / (dark! + 0.05);
}

const AA = 4.5;

describe("token contrast", () => {
  test("each step type reads on its own tint", () => {
    for (const [name, { tint, ink }] of Object.entries(typeTint)) {
      assert.ok(contrast(ink, tint) >= AA, `${name} ${contrast(ink, tint)}`);
    }
  });

  test("text greys read on every surface", () => {
    for (const surface of [color.surface, color.canvas, color.field]) {
      for (const text of [color.ink, color.muted, color.faint]) {
        assert.ok(contrast(text, surface) >= AA, `${text} on ${surface}`);
      }
    }
  });

  test("type inks never borrow the state accent", () => {
    const inks: string[] = Object.values(typeTint).map(({ ink }) => ink);
    assert.ok(!inks.includes(accent));
  });

  test("a step that asks a person reads on the human tint", () => {
    assert.ok(contrast(humanTint.ink, humanTint.tint) >= AA);
    assert.equal(humanTint.ink, accent);
  });
});
